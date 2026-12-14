import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Chip, ChipGroup, DetailRow, Input, StatusOrb, StatusPill, Text, useToast } from '@/components/ui';
import { CRM_API_BASE_URL } from '@/lib/api-config';
import { useSession } from '@/store/session';
import { Layout, Spacing, useTheme } from '@/theme';

type Params = {
  /** delivered | scan | scan_rejected */
  status?: string;
  ref?: string;
  id?: string;
  delivery?: string;
  pickup?: string;
  dropoff?: string;
  warning?: string;
  reason?: string;
  /** 'freezer' for a freezer deployment (Task 9), else a stock delivery. */
  kind?: string;
};

const RATING_TAGS = [
  { key: 'punctual', label: 'Punctual' },
  { key: 'polite', label: 'Polite' },
  { key: 'careful_handling', label: 'Careful handling' },
  { key: 'professional', label: 'Professional' },
  { key: 'late_delivery', label: 'Late delivery' },
  { key: 'damaged_item', label: 'Damaged item' },
];

/** Outcome screen: a completed handover (with Customer Driver Rating), or the result of a waybill scan. */
export default function Result() {
  const p = useLocalSearchParams<Params>();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { user } = useSession();

  const scan = p.status === 'scan';
  const rejected = p.status === 'scan_rejected';
  const foreign = scan && Boolean(p.warning);
  const freezer = p.kind === 'freezer';
  const completedDelivery = !scan && !rejected;

  const [stars, setStars] = useState(0);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [feedback, setFeedback] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingDone, setRatingDone] = useState(false);

  const toggleTag = (k: string) =>
    setSelectedTags((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));

  const submitRating = async () => {
    if (stars < 1) {
      toast.show('Tap 1 to 5 stars to rate this delivery', 'error');
      return;
    }
    setSubmittingRating(true);
    try {
      const res = await fetch(`${CRM_API_BASE_URL}/logistics/public/ratings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rider_id: user?.id || 'rider',
          rider_name: user?.name || 'Rider / Driver',
          delivery_id: p.id || undefined,
          order_number: p.ref || undefined,
          customer_name: customerName.trim() || 'Customer',
          rating: stars,
          tags: selectedTags,
          feedback: feedback.trim() || undefined,
          is_complaint: stars <= 2 || selectedTags.includes('damaged_item'),
        }),
      });
      if (!res.ok) throw new Error('Could not save rating');
      setRatingDone(true);
      toast.show('Thank you! Customer rating saved.', 'success');
    } catch {
      toast.show('Could not submit rating right now. Please try again.', 'error');
    } finally {
      setSubmittingRating(false);
    }
  };

  const title = rejected
    ? 'Scan not accepted'
    : scan
      ? foreign
        ? 'Not your delivery'
        : 'Delivery found'
      : freezer
        ? 'Freezer installed'
        : 'Delivery completed';

  const body = rejected
    ? p.reason || 'This code does not match a delivery you can handle.'
    : scan
      ? foreign
        ? p.warning
        : `${p.ref ?? 'This delivery'} is assigned to you.`
      : freezer
        ? `${p.ref ?? 'The freezer'} was installed. Ask the customer to rate this delivery below.`
        : `${p.ref ?? 'The order'} was handed over. Ask the customer to rate this delivery below.`;

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top + Spacing.xl }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.center}>
          <StatusOrb tone={rejected || foreign ? 'danger' : 'success'} size={96} />

          <Animated.View style={styles.copy}>
            <Text variant="title" center>
              {title}
            </Text>
            <Text variant="body" tone="secondary" center style={{ maxWidth: 320 }}>
              {body}
            </Text>
          </Animated.View>

          {scan && (
            <Animated.View style={{ alignSelf: 'stretch' }}>
              <Card>
                <View style={styles.cardHead}>
                  <Text variant="bodyStrong" style={{ flex: 1 }}>
                    {p.ref}
                  </Text>
                  {p.delivery ? <StatusPill status={p.delivery} size="sm" /> : null}
                </View>
                {p.pickup ? <DetailRow label={freezer ? 'Depot' : 'Pickup'} value={p.pickup} /> : null}
                {p.dropoff ? <DetailRow label={freezer ? 'Install at' : 'Deliver to'} value={p.dropoff} /> : null}
              </Card>
            </Animated.View>
          )}

          {completedDelivery && (
            <Card style={{ alignSelf: 'stretch', gap: Spacing.md }}>
              <Text variant="bodyStrong">Rate your Rider / Driver</Text>
              {ratingDone ? (
                <Text variant="body" tone="secondary">
                  Thank you for rating {user?.name || 'your driver'} ({stars}/5). Your feedback has been sent to Koolboks Logistics.
                </Text>
              ) : (
                <>
                  <View style={styles.starRow}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Pressable
                        key={n}
                        onPress={() => setStars(n)}
                        accessibilityLabel={`Rate ${n} out of 5`}
                        style={styles.starBtn}
                      >
                        <Text variant="title" style={{ color: n <= stars ? '#F59E0B' : colors.border }}>
                          ★
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <ChipGroup>
                    {RATING_TAGS.map((t) => (
                      <Chip
                        key={t.key}
                        label={t.label}
                        selected={selectedTags.includes(t.key)}
                        onPress={() => toggleTag(t.key)}
                      />
                    ))}
                  </ChipGroup>
                  <Input
                    label="Customer name (optional)"
                    placeholder="Recipient name"
                    value={customerName}
                    onChangeText={setCustomerName}
                  />
                  <Input
                    label="Feedback or complaint (optional)"
                    placeholder="How was the delivery experience?"
                    value={feedback}
                    onChangeText={setFeedback}
                  />
                  <Button
                    label={submittingRating ? 'Submitting…' : 'Submit Customer Rating'}
                    loading={submittingRating}
                    onPress={() => void submitRating()}
                  />
                </>
              )}
            </Card>
          )}
        </View>
      </ScrollView>

      <Animated.View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.lg }]}>
        {scan && !foreign && p.id ? (
          <Button
            label="Open delivery"
            icon="arrow-forward"
            iconPosition="right"
            onPress={() => router.replace({ pathname: '/order/[id]', params: { id: p.id! } })}
          />
        ) : scan || rejected ? (
          <Button label="Scan again" icon="scan-outline" onPress={() => router.replace('/(tabs)/scan')} />
        ) : (
          <Button label="Back to deliveries" onPress={() => router.replace('/(tabs)/orders')} />
        )}
        <Button label="Go to dashboard" variant="ghost" size="md" onPress={() => router.replace('/(tabs)/home')} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: Layout.screenPadding },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: Spacing.md },
  center: { alignItems: 'center', justifyContent: 'center', gap: Spacing.lg, maxWidth: Layout.maxContentWidth, width: '100%', alignSelf: 'center' },
  copy: { alignItems: 'center', gap: Spacing.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.xs },
  starRow: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm },
  starBtn: { padding: Spacing.xs },
  footer: { gap: Spacing.sm, maxWidth: Layout.maxContentWidth, width: '100%', alignSelf: 'center', paddingTop: Spacing.sm },
});
