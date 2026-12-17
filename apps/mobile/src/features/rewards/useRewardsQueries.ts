import { useMemo } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  computeEcoKarmaBalance,
  fetchAchievements,
  fetchEcoTransactions,
  fetchRewardCatalog,
  fetchRewardRedemptions,
  redeemReward,
} from "@/services/communityService";
import {
  EdgeFunctionError,
  ServiceUnconfiguredError,
  getReadableErrorMessage,
} from "@/services/errors";
import { isSupabaseConfigured } from "@/services/supabase";

export const rewardsKeys = {
  all: ["rewards"] as const,
  ecoTransactions: ["rewards", "eco-transactions"] as const,
  achievements: ["rewards", "achievements"] as const,
  catalog: ["rewards", "catalog"] as const,
  redemptions: ["rewards", "redemptions"] as const,
};

function shouldRetryRewardsQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ServiceUnconfiguredError) return false;
  if (error instanceof EdgeFunctionError && error.status >= 400 && error.status < 500) {
    return false;
  }
  return failureCount < 2;
}

export function useEcoTransactions() {
  const query = useQuery({
    queryKey: rewardsKeys.ecoTransactions,
    queryFn: fetchEcoTransactions,
    retry: shouldRetryRewardsQuery,
  });

  const balance = useMemo(
    () => computeEcoKarmaBalance(query.data ?? []),
    [query.data]
  );

  return {
    ...query,
    balance,
    isConfigured: isSupabaseConfigured,
    isServiceUnconfigured:
      !isSupabaseConfigured || query.error instanceof ServiceUnconfiguredError,
    errorMessage: query.error ? getReadableErrorMessage(query.error) : null,
  };
}

export function useAchievements() {
  const query = useQuery({
    queryKey: rewardsKeys.achievements,
    queryFn: fetchAchievements,
    retry: shouldRetryRewardsQuery,
  });

  const unlockedCount = useMemo(
    () =>
      (query.data ?? []).filter((a: { unlocked_at?: string | null }) =>
        Boolean(a.unlocked_at)
      ).length,
    [query.data]
  );

  return {
    ...query,
    unlockedCount,
    isConfigured: isSupabaseConfigured,
    isServiceUnconfigured:
      !isSupabaseConfigured || query.error instanceof ServiceUnconfiguredError,
    errorMessage: query.error ? getReadableErrorMessage(query.error) : null,
  };
}

export function useRewardCatalog() {
  const query = useQuery({
    queryKey: rewardsKeys.catalog,
    queryFn: fetchRewardCatalog,
    retry: shouldRetryRewardsQuery,
  });

  return {
    ...query,
    isConfigured: isSupabaseConfigured,
    isServiceUnconfigured:
      !isSupabaseConfigured || query.error instanceof ServiceUnconfiguredError,
    errorMessage: query.error ? getReadableErrorMessage(query.error) : null,
  };
}

export function useRewardRedemptions() {
  const query = useQuery({
    queryKey: rewardsKeys.redemptions,
    queryFn: fetchRewardRedemptions,
    retry: shouldRetryRewardsQuery,
  });

  return {
    ...query,
    isConfigured: isSupabaseConfigured,
    isServiceUnconfigured:
      !isSupabaseConfigured || query.error instanceof ServiceUnconfiguredError,
    errorMessage: query.error ? getReadableErrorMessage(query.error) : null,
  };
}

export function useRedeemReward() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (rewardId: string) => redeemReward(rewardId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: rewardsKeys.ecoTransactions,
      });
      void queryClient.invalidateQueries({ queryKey: rewardsKeys.catalog });
      void queryClient.invalidateQueries({ queryKey: rewardsKeys.redemptions });
      void queryClient.invalidateQueries({
        queryKey: rewardsKeys.achievements,
      });
      void queryClient.invalidateQueries({ queryKey: ["impact"] });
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
