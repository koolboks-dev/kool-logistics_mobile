import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import {
  Button,
  Card,
  DetailRow,
  Divider,
  EmptyState,
  FreezerBadge,
  HeroCard,
  Input,
  ScreenScroll,
  StatusPill,
  Text,
  Timeline,
  useToast,
} from '@/components/ui';
import { dropoffAddress, isFreezerDelivery, stageTimeline } from '@/lib/delivery';
import { tokenFromScan } from '@/lib/qr';
import { apiErrorCode, apiErrorMessage } from '@/store/base-api';
import { useScanDeliveryMutation, type ScanResult } from '@/store/rider-api';
import { FontFamily, Palette, SlateGlass, Spacing, useTheme } from '@/theme';
import { Glyph } from '@/components/icons/Glyph';

const STEPS = [
  { title: 'Scan or type the reference', text: 'The QR on the waybill, or the order number on the label.' },
  { title: 'Check the details', text: 'Pickup store, retailer, address and where it is now.' },
  { title: 'Open the delivery', text: 'Pick it up, deliver it and take the proof-of-delivery photo.' },
];

export default function Track() {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();

  const [scanDelivery, { isLoading: busy }] = useScanDeliveryMutation();
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<ScanResult | null>(null);
  const [searched, setSearched] = useState(false);

  const track = async () => {
    const raw = query.trim();
    if (raw.length < 3) {
      setError('Enter an order number or waybill token');
      return;
    }
    setError(undefined);

    const token = tokenFromScan(raw);
    try {
      const outcome = await scanDelivery(token).unwrap();
      setResult(outcome);
      setSearched(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      setResult(null);
      setSearched(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      toast.show(
        apiErrorCode(err) === 'unknown_token' ? 'No delivery found for that reference' : apiErrorMessage(err),
        'error',
      );
    }
  };

  return (
    <ScreenScroll
      title="Track a package"
      contentContainerStyle={styles.scroll}
      onRefresh={async () => {
        if (query.trim()) await track();
      }}
    >
      {/* ---- Hero: scan is the fastest way in ---- */}
      <HeroCard>
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}>
            <Glyph name="qr-code-outline" size={26} color={Palette.orange} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="subheading" style={{ color: SlateGlass.text }}>
              Find any delivery
            </Text>
            <Text variant="caption" style={{ color: SlateGlass.muted }}>
              Scan the waybill on the package, or type its order number below.
            </Text>
          </View>
        </View>
        <Button label="Scan waybill" icon="scan-outline" variant="brand" onPress={() => router.navigate('/(tabs)/scan')} />
      </HeroCard>

      <Card>
        <View style={{ gap: Spacing.base }}>
        <Input
          label="Order or Waybill #"
          placeholder="e.g. 100234 or QR token"
          autoCapitalize="characters"
          autoCorrect={false}
          leftIcon="cube-outline"
          value={query}
          onChangeText={(t) => {
            setQuery(t);
            setError(undefined);
          }}
          error={error}
          returnKeyType="search"
          onSubmitEditing={track}
        />

        <Button
          label={busy ? 'Locating delivery…' : 'Track Delivery'}
          icon="search-outline"
          loading={busy}
          onPress={track}
        />
        </View>
      </Card>

      {/* ---- Before the first search: how it works ---- */}
      {!result && !searched && (
        <View style={{ gap: Spacing.md }}>
          <Text variant="label" tone="muted">
            How it works
          </Text>
          <Card>
            <View style={{ gap: Spacing.base }}>
              {STEPS.map((step, i) => (
                <View key={step.title} style={styles.step}>
                  <View style={[styles.stepNum, { backgroundColor: colors.brandSoft }]}>
                    <Text variant="label" style={{ color: colors.brandText }}>
                      {i + 1}
                    </Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="body" style={{ fontFamily: FontFamily.semibold }}>
                      {step.title}
                    </Text>
                    <Text variant="caption" tone="secondary">
                      {step.text}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </Card>
        </View>
      )}

      {result ? (
        <Animated.View style={{ gap: Spacing.md }}>
          <Card>
            <View style={{ gap: Spacing.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                {isFreezerDelivery(result) ? (
                  <View style={{ gap: 2, flex: 1 }}>
                    <FreezerBadge label="Freezer deployment" />
                    <Text variant="subheading">{result.freezer?.model_name || result.items[0]?.name || 'Freezer'}</Text>
                  </View>
                ) : (
                  <View style={{ gap: 2 }}>
                    <Text variant="caption" tone="muted">
                      ORDER
                    </Text>
                    <Text variant="subheading">#{result.order_number || result.delivery_id.slice(0, 8)}</Text>
                  </View>
                )}
                <StatusPill status={result.status} size="sm" />
              </View>

              <Divider />

              {isFreezerDelivery(result) ? (
                <>
                  <DetailRow label="Depot" value={result.pickup.name || result.freezer?.depot_name || 'Depot'} />
                  <DetailRow label="Install at" value={result.customer?.name || result.dropoff.name || 'Retailer'} />
                  <DetailRow label="Destination" value={dropoffAddress(result)} />
                  {result.freezer?.serial_number ? (
                    <DetailRow label="Serial" value={result.freezer.serial_number} />
                  ) : null}
                </>
              ) : (
                <>
                  <DetailRow label="Pickup store" value={result.pickup.name || 'Store'} />
                  <DetailRow label="Retailer" value={result.customer?.name || result.dropoff.name || 'Retailer'} />
                  <DetailRow label="Destination" value={dropoffAddress(result)} />
                  <DetailRow label="Items" value={`${result.items_count} item(s)`} />
                </>
              )}

              {result.warning ? (
                <Text variant="caption" tone="danger">
                  {result.warning}
                </Text>
              ) : (
                <Button
                  label="Open delivery details"
                  icon="arrow-forward-outline"
                  onPress={() => router.push(`/order/${result.delivery_id}`)}
                  style={{ marginTop: Spacing.xs }}
                />
              )}
            </View>
          </Card>

          <Card>
            <View style={{ gap: Spacing.sm }}>
              <Text variant="label" tone="muted">
                {isFreezerDelivery(result) ? 'Deployment timeline' : 'Delivery timeline'}
              </Text>
              <Timeline steps={stageTimeline(result)} />
            </View>
          </Card>
        </Animated.View>
      ) : searched && !busy ? (
        <EmptyState
          icon="alert-circle-outline"
          title="No delivery found"
          description={`We couldn't find any delivery record matching "${query.trim()}".`}
        />
      ) : null}
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  scroll: { gap: Spacing.xl },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.base },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SlateGlass.pane,
    borderWidth: 1,
    borderColor: SlateGlass.line,
  },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  stepNum: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
