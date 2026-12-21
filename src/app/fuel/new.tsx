import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Chip, ChipGroup, EmptyState, Input, ScreenScroll, Select, Text, useToast } from '@/components/ui';
import { uploadLocalFile } from '@/lib/upload';
import { apiErrorMessage } from '@/store/base-api';
import { FUEL_TYPE_LABEL, naira, useFuelVehiclesQuery, useLogFuelMutation, type FuelType } from '@/store/fuel-api';
import { Radius, Spacing } from '@/theme';

const MAX_RECEIPTS = 3;
const FUEL_TYPES = Object.keys(FUEL_TYPE_LABEL) as FuelType[];
/** Digits and one decimal point. */
const decimal = (v: string) => v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');

/** The receipt photos, uploaded one by one; their stored links. */
async function uploadReceipts(uris: string[]): Promise<string[]> {
  const stamp = Date.now();
  const urls: string[] = [];
  for (const [n, uri] of uris.entries()) {
    urls.push(await uploadLocalFile(uri, { filename: `fuel-${stamp}-${n + 1}.jpg`, contentType: 'image/jpeg' }));
  }
  return urls;
}

/**
 * Log a fill-up: the vehicle (theirs), litres, amount, the odometer and a photo
 * of the receipt (required). Logistics reviews it; the rider is emailed.
 */
export default function LogFuel() {
  const router = useRouter();
  const toast = useToast();
  const vehicles = useFuelVehiclesQuery();
  const [logFuel, { isLoading }] = useLogFuelMutation();
  const [picked, setVehicleId] = useState('');
  const [fuelType, setFuelType] = useState<FuelType>('petrol');
  const [litres, setLitres] = useState('');
  const [amount, setAmount] = useState('');
  const [odometer, setOdometer] = useState('');
  const [station, setStation] = useState('');
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  const list = vehicles.data?.items ?? [];
  // One vehicle (the usual case): chosen already.
  const vehicleId = picked || (list.length === 1 ? list[0]!.id : '');
  const vehicle = list.find((v) => v.id === vehicleId);
  const perLitre = Number(litres) > 0 && Number(amount) > 0 ? Number(amount) / Number(litres) : null;

  const addPhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      toast.show('Camera access is needed to photograph the receipt.', 'error');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7, exif: false });
    if (result.canceled || !result.assets[0]?.uri) return;
    setPhotos((p) => [...p, result.assets[0]!.uri].slice(0, MAX_RECEIPTS));
  };

  const submit = async () => {
    if (!vehicleId) return toast.show('Choose the vehicle.', 'error');
    if (!(Number(litres) > 0)) return toast.show('Enter the litres.', 'error');
    if (!(Number(amount) > 0)) return toast.show('Enter the amount you paid.', 'error');
    if (photos.length === 0) return toast.show('Take a photo of the receipt.', 'error');
    if (odometer && vehicle?.last_odometer_km != null && Number(odometer) < vehicle.last_odometer_km) {
      return toast.show(`The odometer is lower than the last reading (${vehicle.last_odometer_km.toLocaleString('en-NG')} km).`, 'error');
    }
    try {
      setUploading(true);
      const urls = await uploadReceipts(photos);
      setUploading(false);
      await logFuel({
        vehicle_id: vehicleId,
        fuel_type: fuelType,
        litres: Number(litres),
        amount: Number(amount),
        odometer_km: odometer ? Number(odometer) : null,
        station: station.trim(),
        receipt_urls: urls,
        note: note.trim(),
      }).unwrap();
      toast.show('Fuel logged. Logistics will review it.', 'success');
      router.back();
    } catch (err) {
      setUploading(false);
      toast.show(apiErrorMessage(err, 'Could not log the fuel. Try again.'), 'error');
    }
  };

  if (!vehicles.isLoading && list.length === 0) {
    return (
      <ScreenScroll title="Log fuel" onBack={() => router.back()} contentContainerStyle={styles.scroll}>
        <EmptyState
          icon="fuel-outline"
          title={vehicles.isError ? "Couldn't load your vehicle" : 'No vehicle to log fuel for'}
          description={vehicles.isError ? 'Check your connection and try again.' : 'Ask logistics to set you as the driver of your vehicle in the fleet.'}
          actionLabel="Try again"
          onAction={() => void vehicles.refetch()}
        />
      </ScreenScroll>
    );
  }

  return (
    <ScreenScroll title="Log fuel" onBack={() => router.back()} contentContainerStyle={styles.scroll}>
      <Select
        label="Vehicle"
        placeholder="Choose the vehicle"
        options={list.map((v) => ({ value: v.id, label: `${v.registration} · ${v.label}` }))}
        value={vehicleId}
        onChange={setVehicleId}
      />

      <View style={{ gap: Spacing.xs }}>
        <Text variant="label" tone="muted">
          Fuel
        </Text>
        <ChipGroup>
          {FUEL_TYPES.map((t) => (
            <Chip key={t} label={FUEL_TYPE_LABEL[t]} selected={fuelType === t} onPress={() => setFuelType(t)} />
          ))}
        </ChipGroup>
      </View>

      <View style={styles.pair}>
        <View style={styles.half}>
          <Input label="Litres" keyboardType="decimal-pad" value={litres} onChangeText={(v) => setLitres(decimal(v))} placeholder="e.g. 25" />
        </View>
        <View style={styles.half}>
          <Input label="Amount paid (₦)" keyboardType="decimal-pad" value={amount} onChangeText={(v) => setAmount(decimal(v))} placeholder="e.g. 23750" />
        </View>
      </View>
      {perLitre ? (
        <Text variant="caption" tone="secondary">
          {naira(perLitre.toFixed(2))} per litre
        </Text>
      ) : null}

      <Input
        label="Odometer (km)"
        keyboardType="number-pad"
        value={odometer}
        onChangeText={(v) => setOdometer(v.replace(/\D/g, ''))}
        placeholder={vehicle?.last_odometer_km != null ? `Last: ${vehicle.last_odometer_km.toLocaleString('en-NG')} km` : 'The reading on the dashboard'}
      />
      <Input label="Station" value={station} onChangeText={setStation} placeholder="e.g. NNPC, Allen Avenue" />

      <View style={{ gap: Spacing.xs }}>
        <Text variant="label" tone="muted">
          Receipt photo (required, up to {MAX_RECEIPTS})
        </Text>
        {photos.length > 0 ? (
          <View style={styles.photos}>
            {photos.map((uri) => (
              <Pressable key={uri} onPress={() => setPhotos((p) => p.filter((x) => x !== uri))} accessibilityLabel="Remove photo">
                <Image source={{ uri }} style={styles.photo} contentFit="cover" />
              </Pressable>
            ))}
          </View>
        ) : null}
        {photos.length < MAX_RECEIPTS ? <Button label="Photograph the receipt" icon="camera-outline" variant="secondary" onPress={addPhoto} /> : null}
      </View>

      <Input label="Note (optional)" placeholder="Anything logistics should know" multiline numberOfLines={3} value={note} onChangeText={setNote} />

      <Button label={uploading ? 'Uploading the receipt…' : isLoading ? 'Logging…' : 'Log fuel'} loading={uploading || isLoading} onPress={submit} style={{ marginTop: Spacing.sm }} />
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  scroll: { gap: Spacing.md },
  pair: { flexDirection: 'row', gap: Spacing.md },
  half: { flex: 1 },
  photos: { flexDirection: 'row', gap: Spacing.sm },
  photo: { width: 64, height: 64, borderRadius: Radius.sm },
});
