import React, { useEffect, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Send } from "lucide-react-native";
import {
  EmptyView,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import {
  useConversationMessages,
  useMarkMessagesRead,
  useSendMessage,
} from "@/features/messaging/useMessaging";
import { getSupabaseClient, isSupabaseConfigured } from "@/services/supabase";
import { colors, radius, spacing, typography } from "@/theme/tokens";

export default function ChatThreadScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const conversationId = typeof params.id === "string" ? params.id : "";

  const messagesQuery = useConversationMessages(conversationId);
  const sendMutation = useSendMessage(conversationId);
  const markReadMutation = useMarkMessagesRead(conversationId);

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    void supabase.auth.getUser().then((res) => {
      setCurrentUserId(res.data.user?.id ?? null);
    });
  }, []);

  useEffect(() => {
    const messages = messagesQuery.data ?? [];
    if (!currentUserId || messages.length === 0) return;
    const hasUnreadIncoming = messages.some(
      (m) => m.sender_id !== currentUserId && !m.read_at
    );
    if (hasUnreadIncoming && !markReadMutation.isPending) {
      markReadMutation.mutate();
    }
  }, [messagesQuery.data, currentUserId, markReadMutation]);

  const handleSend = async () => {
    const body = draft.trim();
    if (!body || sendMutation.isPending) return;
    setDraft("");
    try {
      await sendMutation.mutateAsync(body);
    } catch {
      setDraft(body);
    }
  };

  if (!isSupabaseConfigured || messagesQuery.isServiceUnconfigured) {
    return (
      <ScreenContainer title="Chat" showBack>
        <ServiceUnavailableCard
          serviceName="Real-time Chat"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const messages = messagesQuery.data ?? [];

  return (
    <ScreenContainer
      title="Pickup Chat"
      showBack
      scrollable={false}
      keyboardAvoiding
      contentContainerStyle={styles.container}
    >
      {messagesQuery.isLoading ? (
        <LoadingView message="Loading messages..." />
      ) : messagesQuery.error ? (
        <ErrorView
          message={messagesQuery.errorMessage ?? "Unable to load chat."}
          onRetry={() => void messagesQuery.refetch()}
        />
      ) : (
        <>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            onContentSizeChange={() =>
              listRef.current?.scrollToEnd({ animated: true })
            }
            ListEmptyComponent={
              <EmptyView
                title="Start the conversation"
                description="Coordinate a safe public pickup point and time slot."
              />
            }
            renderItem={({ item }) => {
              const isMine = Boolean(currentUserId && item.sender_id === currentUserId);
              return (
                <View
                  style={[
                    styles.bubble,
                    isMine ? styles.bubbleMine : styles.bubbleTheirs,
                  ]}
                >
                  <Text
                    style={[
                      styles.bubbleText,
                      isMine ? styles.bubbleTextMine : styles.bubbleTextTheirs,
                    ]}
                  >
                    {item.body}
                  </Text>
                  <Text
                    style={[
                      styles.bubbleTime,
                      isMine ? styles.bubbleTimeMine : styles.bubbleTimeTheirs,
                    ]}
                  >
                    {new Date(item.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                </View>
              );
            }}
          />

          {sendMutation.errorMessage ? (
            <Text style={styles.errText}>{sendMutation.errorMessage}</Text>
          ) : null}

          <View style={styles.composerRow}>
            <TextInput
              style={styles.input}
              placeholder="Write a message..."
              placeholderTextColor={colors.subtleText}
              value={draft}
              onChangeText={setDraft}
              multiline
              maxLength={2000}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send message"
              onPress={() => void handleSend()}
              disabled={!draft.trim() || sendMutation.isPending}
              style={[
                styles.sendBtn,
                (!draft.trim() || sendMutation.isPending) && styles.sendBtnDisabled,
              ]}
            >
              <Send size={18} color={colors.surface} />
            </Pressable>
          </View>
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingBottom: spacing.sm,
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  bubble: {
    maxWidth: "80%",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
  },
  bubbleMine: {
    alignSelf: "flex-end",
    backgroundColor: colors.forest,
    borderBottomRightRadius: 4,
  },
  bubbleTheirs: {
    alignSelf: "flex-start",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    ...typography.body,
  },
  bubbleTextMine: {
    color: colors.surface,
  },
  bubbleTextTheirs: {
    color: colors.charcoal,
  },
  bubbleTime: {
    ...typography.micro,
    marginTop: 4,
  },
  bubbleTimeMine: {
    color: "rgba(255,255,255,0.75)",
    textAlign: "right",
  },
  bubbleTimeTheirs: {
    color: colors.subtleText,
  },
  errText: {
    ...typography.caption,
    color: colors.danger,
    marginBottom: spacing.xs,
  },
  composerRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    ...typography.body,
    color: colors.charcoal,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    maxHeight: 110,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
});
