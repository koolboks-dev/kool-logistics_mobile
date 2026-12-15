import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { CompletedIcon, StackIcon } from '@/components/icons';
import { Glyph } from '@/components/icons/Glyph';
import {
  EmptyState,
  HeroCard,
  HeroPane,
  OrderCard,
  SectionTitle,
  Pagination,
  SearchBar,
  SegmentedControl,
  SkeletonList,
  ScreenScroll,
  Text,
  useToast,
} from '@/components/ui';
import { cardMeta, deliveryRef, dropoffAddress, isFreezerDelivery } from '@/lib/delivery';
import { useAssignedDeliveriesQuery, type RiderDelivery } from '@/store/rider-api';
import { Motion, Palette, SlateGlass, Spacing } from '@/theme';

const PAGE_SIZE = 8;

/** When a delivery happened, for grouping and the "today / this week" counts. */
const whenOf = (d: RiderDelivery) => d.delivered_at || d.closed_at || d.expected_delivery_at || d.assigned_at;

const startOfDay = (t: Date) => new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();

/** Delivered since midnight, and in the last 7 days. */
function recentCounts(closed: RiderDelivery[]): { today: number; week: number } {
  const now = Date.now();
  const midnight = startOfDay(new Date(now));
  let today = 0;
  let week = 0;
  for (const d of closed) {
    const t = d.delivered_at ? new Date(d.delivered_at).getTime() : 0;
    if (t >= midnight) today += 1;
    if (t >= now - 7 * 86_400_000) week += 1;
  }
  return { today, week };
}

/** "Today", "Yesterday", or "Mon 14 Dec". */
function dayLabel(iso: string | null): string {
  if (!iso) return 'Earlier';
  const t = new Date(iso);
  const days = Math.round((startOfDay(new Date()) - startOfDay(t)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days === -1) return 'Tomorrow';
  return t.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function Orders() {
  const router = useRouter();
  const toast = useToast();

  const {
    data: activeList = [],
    refetch: refetchActive,
    isLoading: loadingActive,
  } = useAssignedDeliveriesQuery({ active: true });

  const {
    data: closedList = [],
    refetch: refetchClosed,
    isLoading: loadingClosed,
  } = useAssignedDeliveriesQuery({ active: false });

  const [segment, setSegment] = useState('active');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const allDeliveries = useMemo(() => {
    return [...activeList, ...closedList];
  }, [activeList, closedList]);

  const filtered = useMemo(() => {
    let list: RiderDelivery[] = [];
    if (segment === 'active') {
      list = activeList;
    } else if (segment === 'closed') {
      list = closedList;
    } else {
      list = allDeliveries;
    }

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((d) => {
        const orderNum = (d.order_number || '').toLowerCase();
        const ref = (d.delivery_id || '').toLowerCase();
        const name = (d.customer?.name || d.dropoff?.name || '').toLowerCase();
        const addr = dropoffAddress(d).toLowerCase();
        const freezer = d.freezer
          ? `freezer ${d.freezer.model_name} ${d.freezer.serial_number} ${d.freezer.depot_name}`.toLowerCase()
          : '';
        return (
          orderNum.includes(q) || ref.includes(q) || name.includes(q) || addr.includes(q) || freezer.includes(q)
        );
      });
    }
    return list;
  }, [segment, activeList, closedList, allDeliveries, search]);

  // The summary card: delivered today / in the last 7 days.
  const { today, week } = useMemo(() => recentCounts(closedList), [closedList]);

  const filters = [
    { label: `Active${activeList.length ? ` · ${activeList.length}` : ''}`, value: 'active' },
    { label: `Completed${closedList.length ? ` · ${closedList.length}` : ''}`, value: 'closed' },
    { label: 'All', value: 'all' },
  ];

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const reset = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setPage(1);
  };

  const onRefresh = async () => {
    await Promise.all([refetchActive(), refetchClosed()]);
    toast.show('Deliveries up to date', 'success');
  };

  return (
    <ScreenScroll title="Orders" contentContainerStyle={styles.scroll} onRefresh={onRefresh}>
      {/* ---- Summary: the slate-glass card, like Home's duty card ---- */}
      <HeroCard style={{ gap: Spacing.base }}>
        <View style={{ gap: 2 }}>
          <Text variant="caption" style={{ color: SlateGlass.muted }}>
            Your deliveries
          </Text>
          <Text variant="heading" style={{ color: SlateGlass.text }}>
            {activeList.length
              ? `${activeList.length} on the go`
              : today
                ? `${today} delivered today`
                : 'All clear for now'}
          </Text>
        </View>
        <HeroPane style={styles.stats}>
          <Stat icon={<StackIcon size={18} color={Palette.orange} />} value={activeList.length} label="Active" />
          <View style={styles.statLine} />
          <Stat icon={<CompletedIcon size={18} color="#3DDC97" />} value={today} label="Today" />
          <View style={styles.statLine} />
          <Stat icon={<Glyph name="checkmark-done" size={18} color="rgba(255,255,255,0.85)" />} value={week} label="This week" />
        </HeroPane>
      </HeroCard>

      <SearchBar value={search} onChangeText={reset(setSearch)} placeholder="Search order number, customer or address" />

      <SegmentedControl segments={filters} value={segment} onChange={reset(setSegment)} />

      {search ? (
        <View style={styles.countRow}>
          <Text variant="caption" tone="secondary">
            {filtered.length} {filtered.length === 1 ? 'result' : 'results'}
          </Text>
        </View>
      ) : null}

      {(segment === 'active' ? loadingActive : segment === 'closed' ? loadingClosed : loadingActive || loadingClosed) ? (
        <SkeletonList count={4} />
      ) : visible.length === 0 ? (
        <EmptyState
          art={search ? 'search' : segment === 'active' ? 'deliveries' : segment === 'closed' ? 'completed' : 'history'}
          title={
            search
              ? 'No matching deliveries'
              : segment === 'active'
                ? 'No active deliveries'
                : segment === 'closed'
                  ? 'No completed deliveries yet'
                  : 'No delivery history yet'
          }
          description={
            search
              ? `No result for "${search}". Check the reference or customer name.`
              : segment === 'active'
                ? 'You have no active orders. Check with dispatch or switch to Completed.'
                : 'Completed and closed deliveries will show up here.'
          }
        />
      ) : (
        <Animated.View layout={LinearTransition.duration(Motion.base)} style={styles.list}>
          {visible.map((d, i) => {
            // Completed and All: a heading for each day ("Today", "Yesterday", "Mon 14 Dec").
            const label = segment === 'active' ? null : dayLabel(whenOf(d));
            const showHead = label !== null && (i === 0 || dayLabel(whenOf(visible[i - 1])) !== label);
            const groupCount = showHead ? visible.filter((x) => dayLabel(whenOf(x)) === label).length : 0;
            return (
            <Animated.View
              key={d.delivery_id}
              layout={LinearTransition.duration(Motion.base)}
              style={{ gap: Spacing.md }}
            >
              {showHead ? (
                <View style={[styles.dayHead, i > 0 && { marginTop: Spacing.sm }]}>
                  <SectionTitle title={label!} count={groupCount} variant="label" />
                </View>
              ) : null}
              <OrderCard
                order={{
                  id: d.delivery_id,
                  reference: deliveryRef(d, { hash: true }),
                  recipient: d.customer?.name || d.dropoff?.name || 'Retailer',
                  address: dropoffAddress(d),
                  status: d.status,
                  delayed: d.is_delayed,
                  meta: cardMeta(d),
                  freezer: isFreezerDelivery(d),
                }}
                onPress={() => router.push(`/order/${d.delivery_id}`)}
              />
            </Animated.View>
            );
          })}
        </Animated.View>
      )}

      {pageCount > 1 && <Pagination page={current} pageCount={pageCount} onChange={setPage} />}
    </ScreenScroll>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <View style={styles.stat}>
      {icon}
      <Text variant="title" style={{ color: SlateGlass.text, marginTop: 6 }}>
        {value}
      </Text>
      <Text variant="caption" style={{ color: SlateGlass.muted }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { gap: Spacing.base },
  countRow: { paddingHorizontal: Spacing.xs },
  list: { gap: Spacing.md },
  dayHead: { paddingHorizontal: Spacing.xs },
  stats: { flexDirection: 'row', alignItems: 'stretch', paddingVertical: Spacing.md },
  stat: { flex: 1, alignItems: 'flex-start', paddingHorizontal: Spacing.sm },
  statLine: { width: 1, backgroundColor: SlateGlass.line },
});
