import { useMutation, useQuery } from "@tanstack/react-query";
import {
  SubmitReportInput,
  fetchImpactSummary,
  submitReport,
} from "@/services/communityService";
import {
  EdgeFunctionError,
  ServiceUnconfiguredError,
  getReadableErrorMessage,
} from "@/services/errors";
import { isSupabaseConfigured } from "@/services/supabase";

export const impactKeys = {
  all: ["impact"] as const,
  summary: ["impact", "summary"] as const,
};

function shouldRetryImpactQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ServiceUnconfiguredError) return false;
  if (error instanceof EdgeFunctionError && error.status >= 400 && error.status < 500) {
    return false;
  }
  return failureCount < 2;
}

export function useImpactSummary() {
  const query = useQuery({
    queryKey: impactKeys.summary,
    queryFn: fetchImpactSummary,
    retry: shouldRetryImpactQuery,
  });

  return {
    ...query,
    isConfigured: isSupabaseConfigured,
    isServiceUnconfigured:
      !isSupabaseConfigured || query.error instanceof ServiceUnconfiguredError,
    errorMessage: query.error ? getReadableErrorMessage(query.error) : null,
  };
}

export function useSubmitReport() {
  const mutation = useMutation({
    mutationFn: (input: SubmitReportInput) => submitReport(input),
  });

  return {
    ...mutation,
    isServiceUnconfigured: mutation.error instanceof ServiceUnconfiguredError,
    errorMessage: mutation.error
      ? getReadableErrorMessage(mutation.error)
      : null,
  };
}
