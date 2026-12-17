import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Info } from "lucide-react-native";
import {
  Button,
  Card,
  Input,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { signUpWithEmail } from "@/services/authService";
import { getReadableErrorMessage } from "@/services/errors";
import { isSupabaseConfigured } from "@/services/supabase";
import { AccountType } from "@/types/domain";
import { registerSchema } from "@/utils/validators";
import { colors, radius, spacing, typography } from "@/theme/tokens";

type RegisterFormValues = z.infer<typeof registerSchema>;

const ACCOUNT_TYPES: Array<{ value: AccountType; label: string }> = [
  { value: "household", label: "Household" },
  { value: "gardener", label: "Community Gardener" },
  { value: "artisan", label: "Upcycle Artisan" },
  { value: "ngo_school", label: "NGO / School" },
  { value: "recycler", label: "Recycler" },
];

export default function RegisterScreen() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      accountType: "household",
      neighborhoodLabel: "",
    },
  });

  const selectedAccountType = watch("accountType");

  const onSubmit = async (values: RegisterFormValues) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await signUpWithEmail({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        accountType: values.accountType,
        neighborhoodLabel: values.neighborhoodLabel,
      });

      if (result.session) {
        router.replace("/(tabs)/home");
      } else {
        setConfirmationSent(true);
      }
    } catch (err) {
      setSubmitError(getReadableErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer
      title="Create Account"
      subtitle="Join your local EcoLoop circular community"
      showBack
      keyboardAvoiding
    >
      {!isSupabaseConfigured ? (
        <ServiceUnavailableCard
          serviceName="Supabase Auth"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      ) : confirmationSent ? (
        <Card variant="mint" style={styles.successCard}>
          <Text style={styles.successTitle}>Check your inbox</Text>
          <Text style={styles.successText}>
            Your EcoLoop account was created. Confirm your email address via the verification link we sent, then sign in.
          </Text>
          <Button
            title="Go to Sign In"
            fullWidth
            onPress={() => router.replace("/(auth)/login")}
          />
        </Card>
      ) : (
        <View style={styles.form}>
          <Controller
            control={control}
            name="fullName"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Full Name"
                placeholder="e.g., Asha Nair"
                autoCapitalize="words"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.fullName?.message}
              />
            )}
          />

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
                placeholder="Min 8 chars, 1 uppercase, 1 number"
                secureTextEntry
                autoCapitalize="none"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="neighborhoodLabel"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Neighborhood / Sector"
                placeholder="e.g., Indiranagar Sector 2"
                helperText="Public area label only — never enter your exact street or house number."
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.neighborhoodLabel?.message}
              />
            )}
          />

          <Text style={styles.sectionLabel}>Account Type</Text>
          <Controller
            control={control}
            name="accountType"
            render={({ field: { onChange, value } }) => (
              <View style={styles.chipsWrap}>
                {ACCOUNT_TYPES.map((item) => {
                  const selected = value === item.value;
                  return (
                    <Pressable
                      key={item.value}
                      onPress={() => onChange(item.value)}
                      style={[
                        styles.chip,
                        selected && styles.chipSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextSelected,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          />

          {selectedAccountType !== "household" ? (
            <Card variant="mint" style={styles.roleNoteCard}>
              <View style={styles.roleNoteRow}>
                <Info size={18} color={colors.forest} />
                <Text style={styles.roleNoteText}>
                  Non-household roles ({selectedAccountType.replace("_", " ")}) start as household-level until verified by an administrator.
                </Text>
              </View>
            </Card>
          ) : null}

          {submitError ? (
            <Text style={styles.errorBanner}>{submitError}</Text>
          ) : null}

          <Button
            title="Create EcoLoop Account"
            size="lg"
            fullWidth
            loading={submitting}
            onPress={handleSubmit(onSubmit)}
          />

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <Pressable onPress={() => router.replace("/(auth)/login")}>
              <Text style={styles.linkText}>Sign In</Text>
            </Pressable>
          </View>
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.xs,
  },
  sectionLabel: {
    ...typography.label,
    color: colors.charcoal,
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  chipSelected: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  chipText: {
    ...typography.caption,
    fontWeight: "600",
    color: colors.charcoal,
  },
  chipTextSelected: {
    color: colors.surface,
  },
  roleNoteCard: {
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  roleNoteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  roleNoteText: {
    ...typography.caption,
    color: colors.forest,
    flex: 1,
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
    marginTop: spacing.lg,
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
  successCard: {
    gap: spacing.md,
  },
  successTitle: {
    ...typography.h2,
    color: colors.forest,
  },
  successText: {
    ...typography.body,
    color: colors.charcoal,
  },
});
