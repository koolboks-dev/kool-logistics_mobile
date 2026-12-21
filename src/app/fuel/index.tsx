import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Divider, EmptyState, ScreenScroll, Skeleton, StatCard, Text } from '@/components/ui';
import { FUEL_STATUS_LABEL, FUEL_TYPE_LABEL, naira, useMyFuelQuery, type FuelFill, type FuelStatus } from '@/store/fuel-api';
import { Radius, Spacing, useTheme } from '@/theme';

const when = (iso: string) => new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** The rider's fuel log: this month's totals, each fill-up and what logistics made of it. */
export default function FuelLog() {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useMyFuelQuery();
  const items = data?.items ?? [];

  return (
    <ScreenScroll
      title="Fuel"
      onBack={() => router.back()}
      onRefresh={async () => {
        await refetch();
      }}
      right={<Button label="Log fuel" icon="fuel-outline" onPress={() => router.push('/fuel/new')} />}
      contentContainerStyle={styles.scroll}
    >
      <View style={styles.stats}>
        <View style={styles.stat}>
          <StatCard icon="truck" label="This month" value={data ? naira(data.month.amount) : '—'} caption={data ? `${data.month.fills} fill-ups` : undefined} tone="brand" />
        </View>
        <View style={styles.stat}>
          <StatCard icon="truck" label="Litres" value={data ? `${Number(data.month.litres).toLocaleString('en-NG')} L` : '—'} tone="info" />
        </View>
      </View>

      {isLoading ? (
        <Card>
          <Skeleton height={64} />
        </Card>
      ) : isError ? (
        <EmptyState icon="cloud-offline-outline" title="Couldn't load your fuel log" description="Check your connection and pull down to try again." actionLabel="Try again" onAction={() => void refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="fuel-outline"
          title="No fill-ups yet"
          description="Each time you buy fuel for your vehicle, log it here with a photo of the receipt."
          actionLabel="Log fuel"
          onAction={() => router.push('/fuel/new')}
        />
      ) : (
        <Card padded={false}>
          {items.map((f, i) => (
            <View key={f.id}>
              {i > 0 ? <Divider inset={Spacing.md} /> : null}
              <FillRow fill={f} />
            </View>
          ))}
        </Card>
      )}
    </ScreenScroll>
  );
}

function FillRow({ fill }: { fill: FuelFill }) {
  const { colors } = useTheme();
  const tone: Record<FuelStatus, { fg: string; bg: string }> = {
    pending: { fg: colors.warning, bg: colors.warningSoft },
    approved: { fg: colors.success, bg: colors.successSoft },
    flagged: { fg: colors.danger, bg: colors.dangerSoft },
  };
  const t = tone[fill.status];
  return (
    <View style={styles.row}>
      <View style={styles.rowTop}>
        <View style={{ flex: 1, gap: Spacing.xxs }}>
          <Text variant="bodyStrong">{fill.vehicle.registration}</Text>
          <Text variant="caption" tone="secondary">
            {when(fill.filled_at)} · {FUEL_TYPE_LABEL[fill.fuel_type]}
            {fill.station ? ` · ${fill.station}` : ''}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: Spacing.xxs }}>
          <Text variant="bodyStrong">{naira(fill.amount)}</Text>
          <Text variant="caption" tone="secondary">
            {Number(fill.litres).toLocaleString('en-NG')} L
          </Text>
        </View>
      </View>
      <View style={[styles.pill, { backgroundColor: t.bg, borderRadius: Radius.pill }]}>
        <Text variant="caption" style={{ color: t.fg }}>
          {FUEL_STATUS_LABEL[fill.status]}
        </Text>
      </View>
      {fill.status === 'flagged' && fill.review_note ? (
        <Text variant="caption" tone="danger">
          {fill.review_note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { gap: Spacing.lg },
  stats: { flexDirection: 'row', gap: Spacing.md },
  stat: { flex: 1 },
  row: { padding: Spacing.md, gap: Spacing.sm },
  rowTop: { flexDirection: 'row', gap: Spacing.md },
  pill: { alignSelf: 'flex-start', paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xxs },
});
