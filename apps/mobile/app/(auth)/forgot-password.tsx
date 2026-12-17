import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Button,
  Card,
  Input,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { sendPasswordReset } from "@/services/authService";
import { getReadableErrorMessage } from "@/services/errors";
import { isSupabaseConfigured } from "@/services/supabase";
import { forgotPasswordSchema } from "@/utils/validators";
import { colors, radius, spacing, typography } from "@/theme/tokens";

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordValues) => {
    setSubmitting(true);
    setError(null);
    try {
      await sendPasswordReset(values.email);
      setSent(true);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer
      title="Reset Password"
      subtitle="Recover access to your EcoLoop account"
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
      ) : sent ? (
        <Card variant="mint" style={styles.sentCard}>
          <Text style={styles.sentTitle}>Recovery email sent</Text>
          <Text style={styles.sentBody}>
            If an account exists for that email address, you will receive a password reset link shortly.
          </Text>
          <Button
            title="Back to Sign In"
            fullWidth
            onPress={() => router.replace("/(auth)/login")}
          />
        </Card>
      ) : (
        <View style={styles.form}>
          <Text style={styles.instructions}>
            Enter the email address associated with your EcoLoop account and we will send you a password recovery link.
          </Text>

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

          {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

          <Button
            title="Send Recovery Link"
            size="lg"
            fullWidth
            loading={submitting}
            onPress={handleSubmit(onSubmit)}
          />
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.md,
  },
  instructions: {
    ...typography.body,
    color: colors.mutedText,
  },
  errorBanner: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerBg,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  sentCard: {
    gap: spacing.md,
  },
  sentTitle: {
    ...typography.h2,
    color: colors.forest,
  },
  sentBody: {
    ...typography.body,
    color: colors.charcoal,
  },
});
