import { useEffect } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { AppNotification, ChatMessage } from "@/types/domain";
import {
  GetOrCreateConversationParams,
  fetchConversations,
  fetchMessages,
  fetchNotifications,
  getOrCreateConversation,
  markMessagesRead,
  markNotificationRead,
  registerAndroidPushToken,
  sendMessage,
  subscribeToConversation,
  subscribeToUserNotifications,
} from "@/services/communityService";
import {
  EdgeFunctionError,
  ServiceUnconfiguredError,
  getReadableErrorMessage,
} from "@/services/errors";
import { getSupabaseClient, isSupabaseConfigured } from "@/services/supabase";

export const messagingKeys = {
  all: ["messaging"] as const,
  conversations: ["messaging", "conversations"] as const,
  messages: (conversationId: string) =>
    ["messaging", "messages", conversationId] as const,
  notifications: ["notifications", "list"] as const,
};

function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ServiceUnconfiguredError) return false;
  if (error instanceof EdgeFunctionError && error.status >= 400 && error.status < 500) {
    return false;
  }
  return failureCount < 2;
}

export function useConversations() {
  const query = useQuery({
    queryKey: messagingKeys.conversations,
    queryFn: fetchConversations,
    retry: shouldRetryQuery,
  });

  return {
    ...query,
    isConfigured: isSupabaseConfigured,
    isServiceUnconfigured:
      !isSupabaseConfigured || query.error instanceof ServiceUnconfiguredError,
    errorMessage: query.error ? getReadableErrorMessage(query.error) : null,
  };
}

export function useConversationMessages(
  conversationId: string | null | undefined
) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: messagingKeys.messages(conversationId ?? ""),
    queryFn: () => fetchMessages(conversationId!),
    enabled: Boolean(conversationId),
    retry: shouldRetryQuery,
  });

  useEffect(() => {
    if (!conversationId || !isSupabaseConfigured) return;

    let unsubscribe: (() => void) | null = null;
    try {
      unsubscribe = subscribeToConversation(
        conversationId,
        (incoming, eventType) => {
          queryClient.setQueryData<ChatMessage[]>(
            messagingKeys.messages(conversationId),
            (prev: ChatMessage[] = []) => {
              const idx = prev.findIndex((m: ChatMessage) => m.id === incoming.id);
              if (idx >= 0) {
                const next = [...prev];
                next[idx] = incoming;
                return next;
              }
              if (eventType === "INSERT") {
                return [...prev, incoming];
              }
              return prev;
            }
          );
          void queryClient.invalidateQueries({
            queryKey: messagingKeys.conversations,
          });
        }
      );
    } catch (err) {
      if (!(err instanceof ServiceUnconfiguredError)) {
        console.warn(
          "Realtime conversation subscription error:",
          getReadableErrorMessage(err)
        );
      }
    }

    return () => {
      unsubscribe?.();
    };
  }, [conversationId, queryClient]);

  return {
    ...query,
    isConfigured: isSupabaseConfigured,
    isServiceUnconfigured:
      !isSupabaseConfigured || query.error instanceof ServiceUnconfiguredError,
    errorMessage: query.error ? getReadableErrorMessage(query.error) : null,
  };
}

export function useGetOrCreateConversation() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (params: GetOrCreateConversationParams) =>
      getOrCreateConversation(params),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: messagingKeys.conversations,
      });
    },
  });

  return {
    ...mutation,
    isServiceUnconfigured: mutation.error instanceof ServiceUnconfiguredError,
    errorMessage: mutation.error
      ? getReadableErrorMessage(mutation.error)
      : null,
  };
}

export function useSendMessage(conversationId: string) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (body: string) => sendMessage(conversationId, body),
    onSuccess: (created: ChatMessage) => {
      queryClient.setQueryData<ChatMessage[]>(
        messagingKeys.messages(conversationId),
        (prev: ChatMessage[] = []) => {
          if (prev.some((m: ChatMessage) => m.id === created.id)) return prev;
          return [...prev, created];
        }
      );
      void queryClient.invalidateQueries({
        queryKey: messagingKeys.conversations,
      });
    },
  });

  return {
    ...mutation,
    isServiceUnconfigured: mutation.error instanceof ServiceUnconfiguredError,
    errorMessage: mutation.error
      ? getReadableErrorMessage(mutation.error)
      : null,
  };
}

export function useMarkMessagesRead(conversationId: string) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => markMessagesRead(conversationId),
    onSuccess: (updatedCount: number) => {
      if (updatedCount > 0) {
        void queryClient.invalidateQueries({
          queryKey: messagingKeys.messages(conversationId),
        });
      }
    },
  });

  return {
    ...mutation,
    isServiceUnconfigured: mutation.error instanceof ServiceUnconfiguredError,
    errorMessage: mutation.error
      ? getReadableErrorMessage(mutation.error)
      : null,
  };
}

export function useNotifications() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: messagingKeys.notifications,
    queryFn: fetchNotifications,
    retry: shouldRetryQuery,
  });

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let active = true;
    let unsubscribe: (() => void) | null = null;

    void supabase.auth
      .getUser()
      .then((res: { data: { user: { id: string } | null } }) => {
        const userId = res.data.user?.id;
        if (!active || !userId) return;
        try {
          unsubscribe = subscribeToUserNotifications(userId, (incoming) => {
            queryClient.setQueryData<AppNotification[]>(
              messagingKeys.notifications,
              (prev: AppNotification[] = []) => {
                if (prev.some((n: AppNotification) => n.id === incoming.id)) {
                  return prev;
                }
                return [incoming, ...prev];
              }
            );
          });
        } catch (err) {
          if (!(err instanceof ServiceUnconfiguredError)) {
            console.warn(
              "Realtime notifications subscription error:",
              getReadableErrorMessage(err)
            );
          }
        }
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [queryClient]);

  const unreadCount = (query.data ?? []).filter(
    (n: AppNotification) => !n.read_at
  ).length;

  return {
    ...query,
    unreadCount,
    isConfigured: isSupabaseConfigured,
    isServiceUnconfigured:
      !isSupabaseConfigured || query.error instanceof ServiceUnconfiguredError,
    errorMessage: query.error ? getReadableErrorMessage(query.error) : null,
  };
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: (updated: AppNotification) => {
      queryClient.setQueryData<AppNotification[]>(
        messagingKeys.notifications,
        (prev: AppNotification[] = []) =>
          prev.map((n: AppNotification) => (n.id === updated.id ? updated : n))
      );
    },
  });

  return {
    ...mutation,
    isServiceUnconfigured: mutation.error instanceof ServiceUnconfiguredError,
    errorMessage: mutation.error
      ? getReadableErrorMessage(mutation.error)
      : null,
  };
}

export function useRegisterPushToken() {
  const mutation = useMutation({
    mutationFn: registerAndroidPushToken,
  });

  return {
    ...mutation,
    isServiceUnconfigured: mutation.error instanceof ServiceUnconfiguredError,
    errorMessage: mutation.error
      ? getReadableErrorMessage(mutation.error)
      : null,
  };
}
