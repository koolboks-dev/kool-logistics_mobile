import { LinearGradient } from 'expo-linear-gradient';
import { useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Elevation, Palette, Radius, SlateGlass, Spacing } from '@/theme';

/**
 * The dark slate-glass card from Home's duty card (gradient, a warm orange
 * glow from the top right, a cool one from the bottom left, and a sheen):
 * one per screen at most, for the screen's headline content.
 * Text on it uses SlateGlass.text / SlateGlass.muted.
 */
export function HeroCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  // Several on one page (or across mounted tabs on web) need their own gradient ids.
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={[styles.hero, Elevation.md, style]}>
      <LinearGradient colors={SlateGlass.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <RadialGradient id={`glow${id}`} cx="92%" cy="0%" rx="70%" ry="80%">
            <Stop offset="0" stopColor={Palette.orange} stopOpacity={0.45} />
            <Stop offset="0.55" stopColor={Palette.orange} stopOpacity={0.08} />
            <Stop offset="1" stopColor={Palette.orange} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`cool${id}`} cx="0%" cy="100%" rx="60%" ry="60%">
            <Stop offset="0" stopColor="#7DD3FC" stopOpacity={0.14} />
            <Stop offset="1" stopColor="#7DD3FC" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#glow${id})`} />
        <Rect width="100%" height="100%" fill={`url(#cool${id})`} />
      </Svg>
      <LinearGradient colors={SlateGlass.sheen} locations={[0, 0.45, 1]} style={styles.sheen} pointerEvents="none" />
      {children}
    </View>
  );
}

/** A frosted pane inside a HeroCard (stats, a status line). */
export function HeroPane({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.pane, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: SlateGlass.edge,
    backgroundColor: SlateGlass.gradient[1],
  },
  sheen: { position: 'absolute', top: 0, left: 0, right: 0, height: '55%' },
  pane: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: SlateGlass.line,
    backgroundColor: SlateGlass.pane,
    padding: Spacing.md,
  },
});
