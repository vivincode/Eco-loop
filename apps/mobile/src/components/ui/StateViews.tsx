import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import {
  AlertTriangle,
  Inbox,
  ServerCrash,
  WifiOff,
} from "lucide-react-native";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { colors, radius, spacing, typography } from "@/theme/tokens";
import { Button } from "./Button";
import { Card } from "./Card";

export function OfflineBanner() {
  const { isOnline } = useNetworkStatus();
  if (isOnline) return null;

  return (
    <View style={styles.offlineBanner} accessibilityLiveRegion="polite">
      <WifiOff size={16} color={colors.amber} />
      <Text style={styles.offlineText}>
        You are offline. Live sync, AI scans, and messaging are paused until your connection returns.
      </Text>
    </View>
  );
}

export function LoadingView({ message = "Loading..." }: { message?: string }) {
  return (
    <View style={styles.centered}>
      <ActivityIndicator size="large" color={colors.forest} />
      <Text style={styles.loadingText}>{message}</Text>
    </View>
  );
}

export function ErrorView({
  title = "Something went wrong",
  message,
  onRetry,
  retryLabel = "Try Again",
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <Card variant="default" style={styles.stateCard}>
      <View style={styles.iconCircleDanger}>
        <AlertTriangle size={24} color={colors.danger} />
      </View>
      <Text style={styles.stateTitle}>{title}</Text>
      <Text style={styles.stateMessage}>{message}</Text>
      {onRetry ? (
        <Button
          title={retryLabel}
          variant="primary"
          onPress={onRetry}
          style={styles.stateBtn}
        />
      ) : null}
    </Card>
  );
}

export function EmptyView({
  title,
  description,
  icon,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <Card variant="muted" style={styles.stateCard}>
      <View style={styles.iconCircleMint}>
        {icon ?? <Inbox size={24} color={colors.forest} />}
      </View>
      <Text style={styles.stateTitle}>{title}</Text>
      <Text style={styles.stateMessage}>{description}</Text>
      {actionLabel && onAction ? (
        <Button
          title={actionLabel}
          variant="primary"
          onPress={onAction}
          style={styles.stateBtn}
        />
      ) : null}
    </Card>
  );
}

export function ServiceUnavailableCard({
  serviceName = "Backend Service",
  missingVars = ["EXPO_PUBLIC_SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_ANON_KEY"],
  description,
  onRetry,
}: {
  serviceName?: string;
  missingVars?: string[];
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <Card variant="default" style={styles.unconfiguredCard}>
      <View style={styles.iconCircleAmber}>
        <ServerCrash size={24} color={colors.amber} />
      </View>
      <Text style={styles.stateTitle}>{serviceName} Not Configured</Text>
      <Text style={styles.stateMessage}>
        {description ??
          `Live ${serviceName.toLowerCase()} features require real backend environment configuration. EcoLoop never displays demo or simulated data when a service is unconfigured.`}
      </Text>
      <View style={styles.envBox}>
        <Text style={styles.envHeading}>Required environment variables:</Text>
        {missingVars.map((envVar) => (
          <Text key={envVar} style={styles.envItem}>
            • {envVar}
          </Text>
        ))}
      </View>
      {onRetry ? (
        <Button
          title="Retry Connection"
          variant="outline"
          onPress={onRetry}
          style={styles.stateBtn}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.amberBg,
    borderBottomWidth: 1,
    borderBottomColor: "#FDE68A",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  offlineText: {
    ...typography.caption,
    color: colors.amber,
    fontWeight: "600",
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xxl,
  },
  loadingText: {
    ...typography.body,
    color: colors.mutedText,
    marginTop: spacing.md,
    textAlign: "center",
  },
  stateCard: {
    alignItems: "center",
    padding: spacing.xl,
    marginVertical: spacing.md,
  },
  unconfiguredCard: {
    alignItems: "center",
    padding: spacing.xl,
    marginVertical: spacing.md,
    borderColor: "#FCD34D",
    borderWidth: 1,
  },
  iconCircleDanger: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: colors.dangerBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  iconCircleMint: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  iconCircleAmber: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: colors.amberBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  stateTitle: {
    ...typography.h3,
    color: colors.charcoal,
    textAlign: "center",
    marginBottom: spacing.xs,
  },
  stateMessage: {
    ...typography.body,
    color: colors.mutedText,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  envBox: {
    width: "100%",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  envHeading: {
    ...typography.label,
    color: colors.charcoal,
    marginBottom: spacing.xs,
  },
  envItem: {
    ...typography.caption,
    color: colors.forest,
    fontWeight: "600",
    marginTop: 2,
  },
  stateBtn: {
    minWidth: 160,
  },
});
