import { StyleSheet, View } from 'react-native';

import { Radius, Spacing, useColors } from '@/theme';
import { Text } from './Text';

/** A small neutral count beside a section title ("Up next  2", "Today  3"). */
export function CountPill({ count }: { count: number }) {
  const c = useColors();
  return (
    <View style={[styles.pill, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
      <Text variant="caption" tone="secondary" style={styles.text}>
        {count}
      </Text>
    </View>
  );
}

/** A section title with its count pill. */
export function SectionTitle({ title, count, variant = 'subheading' }: { title: string; count?: number; variant?: 'subheading' | 'label' }) {
  return (
    <View style={styles.row}>
      <Text variant={variant} tone={variant === 'label' ? 'muted' : undefined}>
        {title}
      </Text>
      {count !== undefined && count > 0 ? <CountPill count={count} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  pill: { minWidth: 24, height: 22, paddingHorizontal: 8, borderRadius: Radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  text: { fontWeight: '600', lineHeight: 16 },
});
