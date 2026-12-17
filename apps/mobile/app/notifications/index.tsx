import React from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Bell } from "lucide-react-native";
import {
  Badge,
  Card,
  EmptyView,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import {
  useMarkNotificationRead,
  useNotifications,
} from "@/features/messaging/useMessaging";
import { isSupabaseConfigured } from "@/services/supabase";
import { AppNotification } from "@/types/domain";
import { colors, spacing, typography } from "@/theme/tokens";

export default function NotificationsScreen() {
  const router = useRouter();
  const notificationsQuery = useNotifications();
  const markReadMutation = useMarkNotificationRead();

  if (!isSupabaseConfigured || notificationsQuery.isServiceUnconfigured) {
    return (
      <ScreenContainer title="Notifications" showBack>
        <ServiceUnavailableCard
          serviceName="Notifications"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const handleTap = (item: AppNotification) => {
    if (!item.read_at) {
      markReadMutation.mutate(item.id);
    }
    const txId = item.data?.transaction_id;
    const listingId = item.data?.listing_id;
    const requestId = item.data?.request_id;
    const convId = item.data?.conversation_id;

    if (typeof txId === "string" && txId) {
      router.push(`/transactions/${txId}`);
    } else if (typeof convId === "string" && convId) {
      router.push(`/messaging/${convId}`);
    } else if (typeof requestId === "string" && requestId) {
      router.push(`/requests/${requestId}`);
    } else if (typeof listingId === "string" && listingId) {
      router.push(`/marketplace/${listingId}`);
    }
  };

  const notifications = notificationsQuery.data ?? [];

  return (
    <ScreenContainer
      title="Notifications"
      subtitle={
        notificationsQuery.unreadCount > 0
          ? `${notificationsQuery.unreadCount} unread`
          : "All caught up"
      }
      showBack
      scrollable={false}
    >
      {notificationsQuery.isLoading ? (
        <LoadingView message="Loading notifications..." />
      ) : notificationsQuery.error ? (
        <ErrorView
          message={
            notificationsQuery.errorMessage ?? "Unable to load notifications."
          }
          onRetry={() => void notificationsQuery.refetch()}
        />
      ) : notifications.length === 0 ? (
        <EmptyView
          title="No notifications yet"
          description="Alerts for pickup schedules, request matches, and completed handovers will appear here."
          icon={<Bell size={24} color={colors.forest} />}
        />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          refreshing={notificationsQuery.isRefetching}
          onRefresh={() => void notificationsQuery.refetch()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const unread = !item.read_at;
            return (
              <Card
                variant={unread ? "mint" : "default"}
                onPress={() => handleTap(item)}
                style={styles.card}
              >
                <View style={styles.headerRow}>
                  <Text style={styles.title} numberOfLines={1}>
                    {item.title}
                  </Text>
                  {unread ? <Badge label="NEW" variant="forest" /> : null}
                </View>
                <Text style={styles.body}>{item.body}</Text>
                <Text style={styles.time}>
                  {new Date(item.created_at).toLocaleString()}
                </Text>
              </Card>
            );
          }}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  listContent: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  card: {
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  title: {
    ...typography.h3,
    color: colors.charcoal,
    flex: 1,
  },
  body: {
    ...typography.body,
    fontSize: 14,
    color: colors.charcoal,
  },
  time: {
    ...typography.micro,
    color: colors.subtleText,
  },
});
