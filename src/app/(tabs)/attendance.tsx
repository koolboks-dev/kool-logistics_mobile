import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button, Card, Dialog, Divider, EmptyState, Input, ScreenScroll, Skeleton, Text, useToast } from '@/components/ui';
import { clearCrmSession, loadCrmSession, onCrmSessionChange, readCrmSession } from '@/lib/crm-session';
import {
  crmErrorMessage,
  useAttendanceTodayQuery,
  useClockInMutation,
  useClockOutMutation,
  useCrmLoginMutation,
  useMyAttendanceQuery,
  useUploadAttendancePhotoMutation,
  type AttendanceRecord,
} from '@/store/crm-api';
import { Radius, Spacing, useTheme } from '@/theme';

const time = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' }) : '—');
const day = (ymd: string) => new Date(`${ymd}T12:00:00`).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' });
const lateText = (r: AttendanceRecord) => (r.minutesLate ? `${r.minutesLate} min late` : r.minutesEarly ? `${r.minutesEarly} min early` : 'On time');

function useCrmSession() {
  return useSyncExternalStore(onCrmSessionChange, readCrmSession, readCrmSession);
}

/** Where the phone is now, with a street address when the phone can name it. Null when location is off. */
async function whereAmI(): Promise<{ lat: number; lng: number; address: string | null } | null> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) return null;
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  const { latitude: lat, longitude: lng } = pos.coords;
  let address: string | null = null;
  try {
    const [p] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    if (p) address = [p.name !== p.street ? p.name : null, p.street, p.district ?? p.subregion, p.city, p.region].filter(Boolean).join(', ').slice(0, 300) || null;
  } catch {
    // No address on this phone (or on the web): the CRM still gets the coordinates.
  }
  return { lat, lng, address };
}

/** The selfie as multipart `photo` (a file on the phone, a blob on the web). */
async function selfieForm(uri: string): Promise<FormData> {
  const form = new FormData();
  const name = `clock-in-${Date.now()}.jpg`;
  if (Platform.OS === 'web') {
    form.append('photo', await (await fetch(uri)).blob(), name);
  } else {
    form.append('photo', { uri, name, type: 'image/jpeg' } as unknown as Blob);
  }
  return form;
}

/**
 * Clock in: the driver's attendance in the Koolboks CRM, the same as clocking
 * in on the CRM website. A selfie and where they are; it shows on the CRM's
 * Logistics → Attendance with the photo. They sign in to the CRM once (their
 * CRM User ID or email and password).
 */
export default function Attendance() {
  const session = useCrmSession();
  useEffect(() => {
    void loadCrmSession();
  }, []);

  return session ? <ClockIn name={session.name} /> : <CrmSignIn />;
}

function CrmSignIn() {
  const toast = useToast();
  const [login, { isLoading }] = useCrmLoginMutation();
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!id.trim() || !password) return setError('Enter your CRM User ID or email and your password.');
    try {
      const s = await login({ login: id, password }).unwrap();
      if (!s.token) return setError("The CRM didn't sign you in. Try again.");
      toast.show(`Signed in to the CRM as ${s.name}.`, 'success');
    } catch (err) {
      setError(crmErrorMessage(err, "Couldn't sign you in to the CRM. Try again."));
    }
  };

  return (
    <ScreenScroll title="Clock in" contentContainerStyle={styles.scroll}>
      <Card style={{ gap: Spacing.md }}>
        <View style={{ gap: Spacing.xs }}>
          <Text variant="subheading">Sign in to the CRM</Text>
          <Text variant="body" tone="secondary">
            Your attendance is kept in the Koolboks CRM. Sign in once with the CRM User ID or email and password you use on the CRM website.
          </Text>
        </View>
        <Input
          label="CRM User ID or email"
          value={id}
          onChangeText={setId}
          autoCapitalize="none"
          autoCorrect={false}
          leftIcon="person-outline"
          placeholder="e.g. KB1234 or you@koolboks.com"
        />
        <Input label="Password" value={password} onChangeText={setPassword} password leftIcon="lock-closed-outline" onSubmitEditing={submit} />
        {error ? (
          <Text variant="caption" tone="danger">
            {error}
          </Text>
        ) : null}
        <Button label={isLoading ? 'Signing in…' : 'Sign in to the CRM'} icon="key-outline" loading={isLoading} onPress={submit} />
        <Text variant="caption" tone="muted">
          Forgot it? Ask your logistics admin to reset your CRM password.
        </Text>
      </Card>
    </ScreenScroll>
  );
}

function ClockIn({ name }: { name: string }) {
  const toast = useToast();
  const { colors } = useTheme();
  const today = useAttendanceTodayQuery();
  const history = useMyAttendanceQuery(30);
  const [upload] = useUploadAttendancePhotoMutation();
  const [clockIn] = useClockInMutation();
  const [clockOut, { isLoading: clockingOut }] = useClockOutMutation();
  const [step, setStep] = useState<null | 'photo' | 'location' | 'saving'>(null);
  const [confirmOut, setConfirmOut] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const record = today.data?.checkin ?? null;
  const shift = today.data?.shift ?? null;
  const past = (history.data ?? []).filter((r) => r.id !== record?.id);

  const startClockIn = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return toast.show('Allow the camera to take your clock-in photo.', 'error');
    setStep('photo');
    try {
      const shot = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        cameraType: ImagePicker.CameraType.front,
        quality: 0.6,
        exif: false,
      });
      if (shot.canceled || !shot.assets[0]?.uri) return setStep(null);
      setStep('location');
      const place = await whereAmI().catch(() => null);
      if (!place) toast.show("Couldn't get your location. You're clocked in without it; turn location on next time.", 'error');
      setStep('saving');
      const photoUrl = await upload(await selfieForm(shot.assets[0].uri)).unwrap();
      const r = await clockIn({ photoUrl, lat: place?.lat ?? null, lng: place?.lng ?? null, address: place?.address ?? null }).unwrap();
      toast.show(r.timingMessage || `Clocked in at ${time(r.checkInTime)}.`, r.timing === 'late' ? 'error' : 'success');
    } catch (err) {
      toast.show(crmErrorMessage(err, "Couldn't clock you in. Try again."), 'error');
    } finally {
      setStep(null);
    }
  };

  const doClockOut = async () => {
    setConfirmOut(false);
    try {
      const place = await whereAmI().catch(() => null);
      const r = await clockOut({ lat: place?.lat ?? null, lng: place?.lng ?? null, address: place?.address ?? null }).unwrap();
      toast.show(`Clocked out at ${time(r.clockOutTime)}.`, 'success');
    } catch (err) {
      toast.show(crmErrorMessage(err, "Couldn't clock you out. Try again."), 'error');
    }
  };

  const busy = step !== null;
  const busyLabel = step === 'photo' ? 'Taking your photo…' : step === 'location' ? 'Finding where you are…' : 'Clocking in…';

  return (
    <>
      <ScreenScroll
        title="Clock in"
        contentContainerStyle={styles.scroll}
        onRefresh={async () => {
          await Promise.all([today.refetch(), history.refetch()]);
        }}
      >
        <Text variant="caption" tone="secondary">
          Signed in to the CRM as {name}
        </Text>

        {today.isLoading ? (
          <Card>
            <Skeleton height={120} />
          </Card>
        ) : today.isError ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="Couldn't load today's attendance"
            description={crmErrorMessage(today.error, 'Check your connection and pull down to try again.')}
            actionLabel="Try again"
            onAction={() => void today.refetch()}
          />
        ) : !record ? (
          <Card style={{ gap: Spacing.md }}>
            <View style={{ gap: Spacing.xs }}>
              <Text variant="subheading">{today.data ? day(today.data.date) : 'Today'}: not clocked in yet</Text>
              <Text variant="body" tone="secondary">
                {shift
                  ? `Your shift: ${shift.name} (${shift.startTime}–${shift.endTime}).${shift.open ? '' : ' Clock-in isn’t open yet.'}`
                  : 'Take a selfie where you are. It goes to the CRM with your location, like clocking in on the CRM website.'}
              </Text>
            </View>
            <Button label={busy ? busyLabel : 'Clock in'} icon="camera-outline" size="lg" loading={busy} onPress={startClockIn} />
          </Card>
        ) : (
          <Card style={{ gap: Spacing.md }}>
            <View style={styles.today}>
              {record.photoUrl ? <Image source={{ uri: record.photoUrl }} style={styles.selfie} contentFit="cover" /> : null}
              <View style={{ flex: 1, gap: Spacing.xxs }}>
                <Text variant="subheading">{record.isClockedOut ? 'Day done' : 'Clocked in'}</Text>
                <Text variant="body">
                  In {time(record.checkInTime)}
                  {record.isClockedOut ? ` · Out ${time(record.clockOutTime)}${record.autoClockedOut ? ' (automatic)' : ''}` : ''}
                </Text>
                <Text variant="caption" style={{ color: record.minutesLate ? colors.danger : colors.success }}>
                  {lateText(record)}
                  {record.shiftName ? ` · ${record.shiftName}` : ''}
                </Text>
                {record.address ? (
                  <Text variant="caption" tone="secondary" numberOfLines={2}>
                    {record.address}
                  </Text>
                ) : null}
              </View>
            </View>
            {!record.isClockedOut ? (
              <Button label={clockingOut ? 'Clocking out…' : 'Clock out'} icon="log-out-outline" variant="secondary" loading={clockingOut} onPress={() => setConfirmOut(true)} />
            ) : null}
          </Card>
        )}

        <View style={{ gap: Spacing.sm }}>
          <Text variant="label" tone="muted">
            Last 30 days
          </Text>
          {history.isLoading ? (
            <Card>
              <Skeleton height={64} />
            </Card>
          ) : past.length === 0 ? (
            <Text variant="caption" tone="secondary">
              Your earlier clock-ins will show here.
            </Text>
          ) : (
            <Card padded={false}>
              {past.map((r, i) => (
                <View key={r.id}>
                  {i > 0 ? <Divider inset={Spacing.md} /> : null}
                  <View style={styles.row}>
                    {r.photoUrl ? <Image source={{ uri: r.photoUrl }} style={styles.thumb} contentFit="cover" /> : <View style={[styles.thumb, { backgroundColor: colors.surfaceSunken }]} />}
                    <View style={{ flex: 1, gap: Spacing.xxs }}>
                      <Text variant="bodyStrong">{day(r.date)}</Text>
                      <Text variant="caption" tone="secondary">
                        {time(r.checkInTime)} – {r.clockOutTime ? time(r.clockOutTime) : 'no clock-out'}
                      </Text>
                    </View>
                    <Text variant="caption" style={{ color: r.minutesLate ? colors.danger : colors.success }}>
                      {lateText(r)}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
          )}
        </View>

        <Button label="Sign out of the CRM" variant="ghost" size="sm" onPress={() => setConfirmSignOut(true)} />
      </ScreenScroll>

      <Dialog
        visible={confirmOut}
        title="Clock out now?"
        message="This ends your day in the CRM. You can't clock in again today."
        confirmLabel="Clock out"
        onConfirm={doClockOut}
        onClose={() => setConfirmOut(false)}
      />
      <Dialog
        visible={confirmSignOut}
        title="Sign out of the CRM?"
        message="You'll need your CRM User ID or email and password to clock in again."
        confirmLabel="Sign out"
        destructive
        onConfirm={() => {
          setConfirmSignOut(false);
          clearCrmSession();
        }}
        onClose={() => setConfirmSignOut(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { gap: Spacing.lg },
  today: { flexDirection: 'row', gap: Spacing.md, alignItems: 'center' },
  selfie: { width: 76, height: 76, borderRadius: Radius.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  thumb: { width: 44, height: 44, borderRadius: Radius.sm },
});
