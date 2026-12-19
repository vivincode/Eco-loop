import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Leaf } from "lucide-react-native";
import {
  Button,
  Input,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { signInWithEmail } from "@/services/authService";
import { getReadableErrorMessage } from "@/services/errors";
import {
  DEMO_ACCOUNT_EMAIL,
  DEMO_ACCOUNT_PASSWORD,
  isDemoAccountConfigured,
  isSupabaseConfigured,
} from "@/services/supabase";
import { loginSchema } from "@/utils/validators";
import { colors, radius, spacing, typography } from "@/theme/tokens";

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await signInWithEmail(values.email, values.password);
      router.replace("/(tabs)/home");
    } catch (err) {
      setSubmitError(getReadableErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    if (!isDemoAccountConfigured) return;
    setValue("email", DEMO_ACCOUNT_EMAIL);
    setValue("password", DEMO_ACCOUNT_PASSWORD);
    setDemoSubmitting(true);
    setSubmitError(null);
    try {
      await signInWithEmail(DEMO_ACCOUNT_EMAIL, DEMO_ACCOUNT_PASSWORD);
      router.replace("/(tabs)/home");
    } catch (err) {
      setSubmitError(getReadableErrorMessage(err));
    } finally {
      setDemoSubmitting(false);
    }
  };

  return (
    <ScreenContainer keyboardAvoiding edges={["top", "bottom"]}>
      <View style={styles.brandHeader}>
        <View style={styles.logoBadge}>
          <Leaf size={28} color={colors.surface} />
        </View>
        <Text style={styles.title}>Sign in to EcoLoop</Text>
        <Text style={styles.subtitle}>
          Scan waste, exchange reusable items, and track your real community impact.
        </Text>
      </View>

      {!isSupabaseConfigured ? (
        <ServiceUnavailableCard
          serviceName="Supabase Auth"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      ) : (
        <View style={styles.form}>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Email Address"
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.email?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Password"
                placeholder="Enter your password"
                secureTextEntry
                autoCapitalize="none"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
              />
            )}
          />

          <Pressable
            onPress={() => router.push("/(auth)/forgot-password")}
            style={styles.forgotLink}
          >
            <Text style={styles.linkText}>Forgot password?</Text>
          </Pressable>

          {submitError ? (
            <Text style={styles.errorBanner}>{submitError}</Text>
          ) : null}

          <Button
            title="Sign In"
            size="lg"
            fullWidth
            loading={submitting}
            disabled={demoSubmitting}
            onPress={handleSubmit(onSubmit)}
          />

          {isDemoAccountConfigured ? (
            <View style={styles.demoBlock}>
              <Button
                title="Demo Login (Live Test Account)"
                variant="outline"
                size="lg"
                fullWidth
                loading={demoSubmitting}
                disabled={submitting}
                onPress={() => void handleDemoLogin()}
              />
              <Text style={styles.demoHint}>
                Signs into verified test user ({DEMO_ACCOUNT_EMAIL}) with live Supabase &amp; Cloud AI.
              </Text>
            </View>
          ) : null}

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>New to EcoLoop?</Text>
            <Pressable onPress={() => router.push("/(auth)/register")}>
              <Text style={styles.linkText}>Create Account</Text>
            </Pressable>
          </View>
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  brandHeader: {
    marginTop: spacing.xl,
    marginBottom: spacing.xxl,
    gap: spacing.sm,
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.h1,
    color: colors.charcoal,
  },
  subtitle: {
    ...typography.body,
    color: colors.mutedText,
  },
  form: {
    gap: spacing.xs,
  },
  forgotLink: {
    alignSelf: "flex-end",
    marginBottom: spacing.lg,
  },
  errorBanner: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerBg,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.xl,
  },
  demoBlock: {
    marginTop: spacing.md,
    gap: spacing.xs,
  },
  demoHint: {
    ...typography.caption,
    color: colors.mutedText,
    textAlign: "center",
  },
  footerText: {
    ...typography.body,
    color: colors.mutedText,
  },
  linkText: {
    ...typography.bodyMedium,
    color: colors.forest,
    fontWeight: "700",
  },
});
