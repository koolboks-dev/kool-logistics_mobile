import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Input, Text, useToast } from "@/components/ui";
import { useSession } from "@/store/session";
import { Layout, LogoRatio, Spacing, useTheme } from "@/theme";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?\d[\d\s-]{6,16}$/;

function normalizeIdentifier(raw: string): string {
  const s = raw.trim();
  if (EMAIL_RE.test(s)) return s.toLowerCase();
  const digits = s.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 11) {
    return `rider.234${digits.slice(1)}@koollogistics.local`;
  }
  if (digits.length >= 10) {
    return `rider.${digits}@koollogistics.local`;
  }
  return s;
}

export default function SignIn() {
  const router = useRouter();
  const { mode, colors } = useTheme();
  const { signIn, notice, clearNotice, mustChangePassword } = useSession();
  const insets = useSafeAreaInsets();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (notice) {
      toast.show(notice, "error");
    }
  }, [notice, toast]);

  const submit = async () => {
    let ok = true;

    const trimmed = email.trim();
    if (!EMAIL_RE.test(trimmed) && !PHONE_RE.test(trimmed)) {
      setEmailError("Enter a valid phone number or email address");
      ok = false;
    }
    if (password.length < 4) {
      setPasswordError("Password must be at least 4 characters");
      ok = false;
    }
    if (!ok) return;

    setBusy(true);
    clearNotice();
    try {
      const res = await signIn(normalizeIdentifier(trimmed), password);
      setBusy(false);
      if (!res.ok) {
        toast.show(res.message, "error");
        return;
      }
      toast.show("Welcome back", "success");
      if (mustChangePassword) {
        router.replace("/(auth)/change-password");
      } else {
        router.replace("/(tabs)/home");
      }
    } catch {
      setBusy(false);
      toast.show("Sign in failed. Check your network and try again.", "error");
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: insets.top + Spacing.lg },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View>
            <Image
              source={
                mode === "dark"
                  ? require("@/assets/images/logo/logo-white-bg.png")
                  : require("@/assets/images/logo/logo.png")
              }
              style={{ width: 92, height: 92 / LogoRatio }}
              contentFit="contain"
            />
          </Animated.View>

          <Animated.View>
            <Text variant="title">Hi there</Text>
            <Text variant="caption" tone="secondary">
              Sign in with your Koolboks Rider / Driver phone or email
            </Text>
          </Animated.View>

          {notice && (
            <Animated.View
              style={[
                styles.noticeBox,
                {
                  backgroundColor: colors.dangerSoft,
                  borderColor: colors.danger,
                },
              ]}
            >
              <Text variant="caption" style={{ color: colors.danger }}>
                {notice}
              </Text>
            </Animated.View>
          )}

          <Animated.View style={styles.form}>
            <Input
              label="Phone number or email"
              placeholder="e.g. 0801 234 5678 or name@email.com"
              leftIcon="call-outline"
              keyboardType="default"
              autoCapitalize="none"
              autoComplete="username"
              autoCorrect={false}
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                setEmailError(undefined);
              }}
              error={emailError}
              returnKeyType="next"
            />

            <Input
              label="Password"
              placeholder="Enter your password"
              leftIcon="lock-closed-outline"
              password
              autoCapitalize="none"
              autoComplete="password"
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                setPasswordError(undefined);
              }}
              error={passwordError}
              returnKeyType="go"
              onSubmitEditing={submit}
            />

            <Pressable
              onPress={() => router.push("/(auth)/forgot-password")}
              style={{ alignSelf: "flex-end", paddingVertical: Spacing.xs }}
            >
              <Text variant="caption" tone="brand">
                Forgot password?
              </Text>
            </Pressable>
          </Animated.View>

          <Animated.View style={styles.action}>
            <Button
              label={busy ? "Logging in…" : "Log In"}
              loading={busy}
              onPress={submit}
            />
            <Pressable
              onPress={() => router.push("/(auth)/sign-up")}
              style={{ alignSelf: "center", paddingVertical: Spacing.md }}
            >
              <Text variant="caption" tone="secondary">
                New to Koolboks?{" "}
                <Text variant="caption" tone="brand">
                  Create a rider / driver account
                </Text>
              </Text>
            </Pressable>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: Layout.screenPadding,
    paddingBottom: Spacing.xxl,
    gap: Spacing.xl,
    maxWidth: Layout.maxContentWidth,
    width: "100%",
    alignSelf: "center",
  },
  noticeBox: {
    padding: Spacing.md,
    borderRadius: Spacing.sm,
    borderWidth: 1,
  },
  form: { gap: Spacing.lg },
  action: { marginTop: Spacing.md },
});
