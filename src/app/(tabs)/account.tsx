import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import {
  Avatar,
  BottomSheet,
  Card,
  HeroCard,
  HeroPane,
  Dialog,
  Divider,
  ListRow,
  ScreenScroll,
  SegmentedControl,
  Text,
} from '@/components/ui';
import { Glyph, type GlyphName } from '@/components/icons/Glyph';
import { Company } from '@/data/site';
import { promptInstall, useInstall } from '@/lib/install';
import { useRiderMeQuery } from '@/store/rider-api';
import { useLocationSharing } from '@/store/location';
import { useSession } from '@/store/session';
import { SlateGlass, Spacing, useTheme, type ThemePreference } from '@/theme';

export default function Account() {
  const router = useRouter();
  const { preference, setPreference } = useTheme();
  const { user, signOut } = useSession();
  const location = useLocationSharing();
  const { data: meData, refetch } = useRiderMeQuery();

  const [confirmOut, setConfirmOut] = useState(false);
  const install = useInstall();
  const [installGuide, setInstallGuide] = useState(false);
  const { colors: c } = useTheme();

  const rider = meData?.rider;
  const name = rider?.name || user?.name || 'Rider';
  const email = rider?.email || user?.email || '—';
  const phone = rider?.phone || user?.phone_number || '—';
  const riderCode = rider?.rider_code ? `Rider ${rider.rider_code}` : 'Logistics Rider';

  return (
    <>
      <ScreenScroll
        title="Account"
        contentContainerStyle={styles.scroll}
        onRefresh={async () => {
          await refetch();
        }}
      >
        {/* ---- Profile: the slate-glass hero, like Home's duty card ---- */}
        <Animated.View>
          <HeroCard>
            <View style={styles.profile}>
              <Avatar name={name} size={64} uri={rider?.photo_url || undefined} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text variant="subheading" style={{ color: SlateGlass.text }}>
                  {name}
                </Text>
                <Text variant="caption" style={{ color: SlateGlass.muted }} numberOfLines={1}>
                  {email}
                </Text>
                <Text variant="caption" style={{ color: SlateGlass.muted }} numberOfLines={1}>
                  {phone}
                </Text>
              </View>
            </View>
            <View style={styles.chips}>
              <HeroPane style={styles.chip}>
                <View style={[styles.dot, { backgroundColor: rider?.is_available ? '#34D399' : 'rgba(255,255,255,0.45)' }]} />
                <Text variant="caption" style={{ color: SlateGlass.text }}>
                  {rider?.is_available ? 'On duty' : 'Off duty'}
                </Text>
              </HeroPane>
              <HeroPane style={styles.chip}>
                <Glyph name="person-outline" size={14} color={SlateGlass.muted} />
                <Text variant="caption" style={{ color: SlateGlass.text }}>
                  {riderCode}
                </Text>
              </HeroPane>
              {rider?.vehicle_type ? (
                <HeroPane style={styles.chip}>
                  <Glyph name="bicycle-outline" size={14} color={SlateGlass.muted} />
                  <Text variant="caption" style={{ color: SlateGlass.text, textTransform: 'capitalize' }}>
                    {rider.vehicle_type}
                  </Text>
                </HeroPane>
              ) : null}
            </View>
          </HeroCard>
        </Animated.View>

        {/* ---- Vehicle & Territory ---- */}
        <Animated.View style={{ gap: Spacing.md }}>
          <Text variant="label" tone="muted">
            Dispatch assignment
          </Text>
          <Card padded={false}>
            <ListRow
              icon="person-outline"
              title="Rider details"
              subtitle={
                meData?.onboarding?.complete === false
                  ? 'Finish your onboarding'
                  : 'Personal, ID, vehicle and payment details'
              }
              onPress={() => router.push('/onboarding')}
            />
            <Divider inset={Spacing.md} />
            <ListRow
              icon="bicycle-outline"
              title="Vehicle"
              subtitle={
                rider?.vehicle_registration
                  ? `${rider.vehicle_type || 'Vehicle'} · ${rider.vehicle_registration}`
                  : rider?.vehicle_type || 'Not assigned'
              }
            />
            <Divider inset={Spacing.md} />
            <ListRow
              icon="map-outline"
              title="Service regions"
              subtitle={
                rider?.service_cities && rider.service_cities.length > 0
                  ? rider.service_cities.join(', ')
                  : 'Lagos hubs'
              }
            />
          </Card>
        </Animated.View>

        {/* ---- Vehicle ---- */}
        <Animated.View style={{ gap: Spacing.md }}>
          <Text variant="label" tone="muted">
            Vehicle
          </Text>
          <Card padded={false}>
            <ListRow icon="fuel-outline" title="Fuel" subtitle="Log a fill-up with the receipt, and see your fuel log" onPress={() => router.push('/fuel')} />
          </Card>
        </Animated.View>

        {/* ---- Security ---- */}
        <Animated.View style={{ gap: Spacing.md }}>
          <Text variant="label" tone="muted">
            Security
          </Text>
          <Card padded={false}>
            <ListRow
              icon="key-outline"
              title="Change password"
              subtitle="Update your account password"
              onPress={() => router.push('/(auth)/change-password')}
            />
            <Divider inset={Spacing.md} />
            <ListRow
              icon="navigate-outline"
              title="Location sharing"
              subtitle={
                location.state === 'sharing'
                  ? 'On — shared while you are on duty'
                  : location.permission === 'granted'
                    ? 'Allowed — starts when you go online'
                    : location.permission === 'denied'
                      ? 'Blocked — tap to fix'
                      : 'Not allowed yet — tap to set up'
              }
              onPress={() => router.push('/location-permission')}
            />
          </Card>
        </Animated.View>

        {/* ---- App (web version only: install it on the phone) ---- */}
        {install !== 'native' && (
          <Animated.View style={{ gap: Spacing.md }}>
            <Text variant="label" tone="muted">
              App
            </Text>
            <Card padded={false}>
              <ListRow
                icon="download-outline"
                title={install === 'installed' ? 'App installed' : 'Install app'}
                subtitle={
                  install === 'installed'
                    ? 'You are using the installed app'
                    : 'Add KOOL Logistics to your home screen, like any app'
                }
                onPress={
                  install === 'installed'
                    ? undefined
                    : async () => {
                        if (install === 'prompt' && (await promptInstall())) return;
                        if (install !== 'prompt') setInstallGuide(true);
                      }
                }
              />
            </Card>
          </Animated.View>
        )}

        {/* ---- Appearance ---- */}
        <Animated.View style={{ gap: Spacing.md }}>
          <Text variant="label" tone="muted">
            Appearance
          </Text>
          <Card>
            <View style={{ gap: Spacing.md }}>
              <SegmentedControl
                segments={[
                  { label: 'Auto', value: 'auto' },
                  { label: 'Light', value: 'light' },
                  { label: 'Dark', value: 'dark' },
                ]}
                value={preference}
                onChange={(v) => setPreference(v as ThemePreference)}
              />
              <Text variant="caption" tone="secondary">
                {preference === 'auto'
                  ? 'Following your device appearance.'
                  : `Always ${preference}, regardless of device settings.`}
              </Text>
            </View>
          </Card>
        </Animated.View>

        {/* ---- Support ---- */}
        <Animated.View style={{ gap: Spacing.md }}>
          <Text variant="label" tone="muted">
            Support
          </Text>
          <Card padded={false}>
            <ListRow
              icon="help-circle-outline"
              title="Help centre"
              subtitle="FAQs, contact and opening hours"
              onPress={() => router.push('/help')}
            />
            <Divider inset={Spacing.md} />
            <ListRow
              icon="call-outline"
              title="Call dispatch"
              subtitle={Company.phone}
              onPress={() => Linking.openURL(`tel:${Company.phoneDial}`).catch(() => {})}
            />
          </Card>
        </Animated.View>

        {/* ---- Sign Out ---- */}
        <Animated.View>
          <Card padded={false}>
            <ListRow
              icon="log-out-outline"
              title="Sign out"
              destructive
              onPress={() => setConfirmOut(true)}
            />
          </Card>
        </Animated.View>

        <Text variant="caption" tone="muted" center>
          KOOL Logistics · v1.0.0
        </Text>
      </ScreenScroll>

      <BottomSheet visible={installGuide} onClose={() => setInstallGuide(false)} title="Install KOOL Logistics">
        <View style={{ gap: Spacing.base, paddingBottom: Spacing.base }}>
          {(install === 'ios'
            ? [
                { icon: 'share-outline', text: 'Tap the Share button in Safari (the square with an arrow).' },
                { icon: 'download-outline', text: 'Scroll down and tap “Add to Home Screen”, then “Add”.' },
                { icon: 'checkmark-circle', text: 'Open KOOL Logistics from your home screen: full screen, like any app.' },
              ]
            : [
                { icon: 'settings-outline', text: 'Open your browser menu (⋮ at the top right in Chrome).' },
                { icon: 'download-outline', text: 'Tap “Install app” or “Add to Home screen”.' },
                { icon: 'checkmark-circle', text: 'Open KOOL Logistics from your home screen: full screen, like any app.' },
              ]
          ).map((step, i) => (
            <View key={i} style={styles.step}>
              <View style={[styles.stepIcon, { backgroundColor: c.brandSoft }]}>
                <Glyph name={step.icon as GlyphName} size={20} color={c.brand} />
              </View>
              <Text variant="body" style={{ flex: 1 }}>
                {step.text}
              </Text>
            </View>
          ))}
          {install === 'ios' && (
            <Text variant="caption" tone="muted">
              On iPhone this only works in Safari.
            </Text>
          )}
        </View>
      </BottomSheet>

      <Dialog
        visible={confirmOut}
        onClose={() => setConfirmOut(false)}
        title="Sign out?"
        message="You'll need your email and password to sign back in."
        confirmLabel="Sign out"
        destructive
        onConfirm={() => {
          setConfirmOut(false);
          signOut();
          router.replace('/(auth)/sign-in');
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { gap: Spacing.xl },
  profile: { flexDirection: 'row', alignItems: 'center', gap: Spacing.base },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: Spacing.md, borderRadius: 999 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  step: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  stepIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
