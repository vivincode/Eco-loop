import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  CreateCommunityRequestInput,
  FetchOpenRequestsParams,
  cancelCommunityRequest,
  createCommunityRequest,
  fetchOpenRequests,
  fetchRequestMatches,
  updateRequestMatchStatus,
} from "@/services/communityService";
import {
  EdgeFunctionError,
  ServiceUnconfiguredError,
  getReadableErrorMessage,
} from "@/services/errors";
import { isSupabaseConfigured } from "@/services/supabase";

export const requestsKeys = {
  all: ["requests"] as const,
  list: (params: FetchOpenRequestsParams) =>
    ["requests", "list", params] as const,
  matches: (requestId: string) => ["requests", "matches", requestId] as const,
};

function shouldRetryRequest(failureCount: number, error: unknown): boolean {
  if (error instanceof ServiceUnconfiguredError) return false;
  if (error instanceof EdgeFunctionError && error.status >= 400 && error.status < 500) {
    return false;
  }
  return failureCount < 2;
}

export function useOpenRequests(params: FetchOpenRequestsParams = {}) {
  const query = useQuery({
    queryKey: requestsKeys.list(params),
    queryFn: () => fetchOpenRequests(params),
    retry: shouldRetryRequest,
  });

  return {
    ...query,
    isConfigured: isSupabaseConfigured,
    isServiceUnconfigured:
      !isSupabaseConfigured || query.error instanceof ServiceUnconfiguredError,
    errorMessage: query.error ? getReadableErrorMessage(query.error) : null,
  };
}

export function useRequestMatches(requestId: string | null | undefined) {
  const query = useQuery({
    queryKey: requestsKeys.matches(requestId ?? ""),
    queryFn: () => fetchRequestMatches(requestId!),
    enabled: Boolean(requestId),
    retry: shouldRetryRequest,
  });

  return {
    ...query,
    isConfigured: isSupabaseConfigured,
    isServiceUnconfigured:
      !isSupabaseConfigured || query.error instanceof ServiceUnconfiguredError,
    errorMessage: query.error ? getReadableErrorMessage(query.error) : null,
  };
}

export function useCreateCommunityRequest() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (input: CreateCommunityRequestInput) =>
      createCommunityRequest(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: requestsKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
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

export function useCancelCommunityRequest() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (requestId: string) => cancelCommunityRequest(requestId),
    onSuccess: (updated: { id: string }) => {
      void queryClient.invalidateQueries({ queryKey: requestsKeys.all });
      void queryClient.invalidateQueries({
        queryKey: requestsKeys.matches(updated.id),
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

export function useUpdateRequestMatchStatus(requestId: string) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (params: {
      matchId: string;
      status: "ACCEPTED" | "DISMISSED";
    }) => updateRequestMatchStatus(params.matchId, params.status),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: requestsKeys.matches(requestId),
      });
      void queryClient.invalidateQueries({ queryKey: requestsKeys.all });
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
