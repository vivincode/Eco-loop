import React from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { MessageSquare } from "lucide-react-native";
import {
  Card,
  EmptyView,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { useConversations } from "@/features/messaging/useMessaging";
import { isSupabaseConfigured } from "@/services/supabase";
import { colors, spacing, typography } from "@/theme/tokens";

export default function ConversationsListScreen() {
  const router = useRouter();
  const conversationsQuery = useConversations();

  if (!isSupabaseConfigured || conversationsQuery.isServiceUnconfigured) {
    return (
      <ScreenContainer title="Messages" showBack>
        <ServiceUnavailableCard
          serviceName="Messaging"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const conversations = conversationsQuery.data ?? [];

  return (
    <ScreenContainer title="Messages" showBack scrollable={false}>
      {conversationsQuery.isLoading ? (
        <LoadingView message="Loading conversations..." />
      ) : conversationsQuery.error ? (
        <ErrorView
          message={
            conversationsQuery.errorMessage ?? "Unable to load messages."
          }
          onRetry={() => void conversationsQuery.refetch()}
        />
      ) : conversations.length === 0 ? (
        <EmptyView
          title="No conversations yet"
          description="Message a listing owner or pickup partner to coordinate a safe neighborhood handoff."
          icon={<MessageSquare size={24} color={colors.forest} />}
          actionLabel="Explore Nearby"
          onAction={() => router.replace("/(tabs)/explore")}
        />
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          refreshing={conversationsQuery.isRefetching}
          onRefresh={() => void conversationsQuery.refetch()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Card
              onPress={() => router.push(`/messaging/${item.id}`)}
              style={styles.card}
            >
              <View style={styles.headerRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.other_party_name ?? "EcoLoop Neighbor"}
                </Text>
                <Text style={styles.time}>
                  {new Date(item.updated_at).toLocaleDateString()}
                </Text>
              </View>
              {item.listing_title ? (
                <Text style={styles.context} numberOfLines={1}>
                  Re: {item.listing_title}
                </Text>
              ) : null}
              <Text style={styles.preview} numberOfLines={1}>
                {item.last_message ?? "Tap to start chatting"}
              </Text>
            </Card>
          )}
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
    gap: 4,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  name: {
    ...typography.h3,
    color: colors.charcoal,
    flex: 1,
  },
  time: {
    ...typography.micro,
    color: colors.subtleText,
  },
  context: {
    ...typography.caption,
    color: colors.forest,
    fontWeight: "600",
  },
  preview: {
    ...typography.body,
    fontSize: 14,
    color: colors.mutedText,
  },
});
