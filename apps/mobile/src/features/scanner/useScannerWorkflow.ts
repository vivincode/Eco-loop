import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  EdgeFunctionError,
  ServiceUnconfiguredError,
  getReadableErrorMessage,
} from "@/services/errors";
import {
  BarcodeLookupResult,
  ClassifyWasteParams,
  ClassifyWasteResponse,
  classifyWasteImage,
  confirmOrCorrectScanCategory,
  fetchMunicipalRules,
  fetchScanHistory,
  lookupBarcodeProduct,
  uploadScanImage,
} from "@/services/scannerService";
import {
  DEFAULT_MUNICIPALITY,
  isSupabaseConfigured,
  requireSupabase,
} from "@/services/supabase";
import { useAppStore } from "@/stores/appStore";
import {
  MunicipalRule,
  ScanClassificationResult,
  WasteCategoryCode,
} from "@/types/domain";

export const scannerQueryKeys = {
  all: ["scanner"] as const,
  history: (limit = 30) => ["scanner", "history", limit] as const,
  municipalRules: (municipalityCode: string) =>
    ["scanner", "municipalRules", municipalityCode] as const,
};

export type ScannerErrorKind =
  | "SERVICE_UNCONFIGURED"
  | "RATE_LIMITED"
  | "AI_PROVIDER_ERROR"
  | "NETWORK_ERROR"
  | "AUTH_ERROR"
  | "VALIDATION_ERROR"
  | "UNKNOWN_ERROR";

export interface ScannerErrorDetails {
  kind: ScannerErrorKind;
  code: string;
  message: string;
  retryable: boolean;
}

export function isServiceUnconfiguredError(error: unknown): boolean {
  if (error instanceof ServiceUnconfiguredError) {
    return true;
  }
  if (error instanceof EdgeFunctionError) {
    return error.code === "SERVICE_UNCONFIGURED" || error.status === 503;
  }
  return false;
}

export function isNetworkError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { name?: string; message?: string };
  if (err.name === "FunctionsFetchError") return true;
  const msg = (err.message ?? "").toLowerCase();
  return (
    msg.includes("network request failed") ||
    msg.includes("failed to fetch") ||
    msg.includes("network error") ||
    msg.includes("internet connection") ||
    msg.includes("timed out") ||
    msg.includes("econnrefused")
  );
}

export function getScannerErrorDetails(
  error: unknown
): ScannerErrorDetails | null {
  if (!error) return null;

  if (isServiceUnconfiguredError(error)) {
    return {
      kind: "SERVICE_UNCONFIGURED",
      code: "SERVICE_UNCONFIGURED",
      message: getReadableErrorMessage(error),
      retryable: false,
    };
  }

  if (error instanceof EdgeFunctionError) {
    if (error.code === "RATE_LIMITED" || error.status === 429) {
      return {
        kind: "RATE_LIMITED",
        code: "RATE_LIMITED",
        message: error.message,
        retryable: true,
      };
    }
    if (error.code === "UNAUTHORIZED" || error.status === 401) {
      return {
        kind: "AUTH_ERROR",
        code: "UNAUTHORIZED",
        message: error.message,
        retryable: false,
      };
    }
    if (error.code === "AI_PROVIDER_ERROR" || error.status === 502) {
      return {
        kind: "AI_PROVIDER_ERROR",
        code: "AI_PROVIDER_ERROR",
        message: error.message,
        retryable: true,
      };
    }
    return {
      kind: "VALIDATION_ERROR",
      code: error.code,
      message: error.message,
      retryable: error.status >= 500,
    };
  }

  if (isNetworkError(error)) {
    return {
      kind: "NETWORK_ERROR",
      code: "NETWORK_ERROR",
      message:
        "Network connection unavailable. Check your internet connection and retry.",
      retryable: true,
    };
  }

  return {
    kind: "UNKNOWN_ERROR",
    code: "UNKNOWN_ERROR",
    message: getReadableErrorMessage(error),
    retryable: true,
  };
}

export function useScanHistory(limit = 30) {
  const isOnline = useAppStore((s) => s.isOnline);

  const query = useQuery<ScanClassificationResult[]>({
    queryKey: scannerQueryKeys.history(limit),
    queryFn: () => fetchScanHistory(limit),
    enabled: isSupabaseConfigured,
    staleTime: 60 * 1000,
    retry: (failureCount: number, error: Error) => {
      if (isServiceUnconfiguredError(error) || !isOnline) return false;
      return failureCount < 2;
    },
  });

  return {
    ...query,
    isConfigured: isSupabaseConfigured,
    errorDetails: getScannerErrorDetails(query.error),
  };
}

export function useMunicipalRules(municipalityCode?: string) {
  const storeMunicipality = useAppStore((s) => s.municipalityCode);
  const isOnline = useAppStore((s) => s.isOnline);
  const effectiveCode =
    municipalityCode?.trim() || storeMunicipality || DEFAULT_MUNICIPALITY;

  const query = useQuery<MunicipalRule[]>({
    queryKey: scannerQueryKeys.municipalRules(effectiveCode),
    queryFn: () => fetchMunicipalRules(effectiveCode),
    enabled: isSupabaseConfigured,
    staleTime: 10 * 60 * 1000,
    retry: (failureCount: number, error: Error) => {
      if (isServiceUnconfiguredError(error) || !isOnline) return false;
      return failureCount < 2;
    },
  });

  return {
    ...query,
    municipalityCode: effectiveCode,
    isConfigured: isSupabaseConfigured,
    errorDetails: getScannerErrorDetails(query.error),
  };
}

export interface ClassifyWorkflowInput {
  imagePath?: string;
  localUri?: string;
  mimeType?: string;
  userId?: string;
  barcode?: string;
  municipalityCode?: string;
  productHint?: {
    name?: string;
    packaging?: string;
  };
  signal?: AbortSignal;
}

export function useClassifyMutation() {
  const queryClient = useQueryClient();
  const storeMunicipality = useAppStore((s) => s.municipalityCode);
  const isOnline = useAppStore((s) => s.isOnline);

  const mutation = useMutation<
    ClassifyWasteResponse,
    Error,
    ClassifyWorkflowInput
  >({
    retry: false,
    mutationFn: async (input: ClassifyWorkflowInput) => {
      if (!isOnline) {
        throw new Error(
          "Network request failed: device appears to be offline."
        );
      }

      const municipalityCode =
        input.municipalityCode?.trim() ||
        storeMunicipality ||
        DEFAULT_MUNICIPALITY;

      let resolvedImagePath = input.imagePath;
      if (!resolvedImagePath && input.localUri) {
        let resolvedUserId = input.userId?.trim();
        if (!resolvedUserId) {
          const supabase = requireSupabase();
          const {
            data: { user },
            error: authError,
          } = await supabase.auth.getUser();
          if (authError || !user || typeof user.id !== "string") {
            throw new EdgeFunctionError(
              "UNAUTHORIZED",
              "Sign in before uploading a waste scan image.",
              401
            );
          }
          resolvedUserId = user.id;
        }
        if (!resolvedUserId) {
          throw new EdgeFunctionError(
            "UNAUTHORIZED",
            "Sign in before uploading a waste scan image.",
            401
          );
        }
        resolvedImagePath = await uploadScanImage(
          resolvedUserId,
          input.localUri,
          input.mimeType,
          input.signal
        );
      }

      const payload: ClassifyWasteParams = {
        imagePath: resolvedImagePath,
        barcode: input.barcode,
        municipalityCode,
        productHint: input.productHint,
      };

      return classifyWasteImage(payload);
    },
    onSuccess: (result: ClassifyWasteResponse) => {
      queryClient.setQueryData<ScanClassificationResult[]>(
        scannerQueryKeys.history(30),
        (prev: ScanClassificationResult[] | undefined) => {
          const nextItem: ScanClassificationResult = {
            ...result.scan,
            municipal_rule: result.municipal_rule,
          };
          if (!prev) return [nextItem];
          return [
            nextItem,
            ...prev.filter((item: ScanClassificationResult) => item.id !== nextItem.id),
          ];
        }
      );
      void queryClient.invalidateQueries({
        queryKey: ["scanner", "history"],
      });
    },
  });

  return {
    ...mutation,
    errorDetails: getScannerErrorDetails(mutation.error),
    isServiceUnconfigured: isServiceUnconfiguredError(mutation.error),
    isNetworkError: isNetworkError(mutation.error),
  };
}

export interface ConfirmCategoryInput {
  scanId: string;
  confirmedCategory: WasteCategoryCode;
}

export function useConfirmCategoryMutation() {
  const queryClient = useQueryClient();

  const mutation = useMutation<
    ScanClassificationResult,
    Error,
    ConfirmCategoryInput
  >({
    retry: false,
    mutationFn: ({ scanId, confirmedCategory }: ConfirmCategoryInput) =>
      confirmOrCorrectScanCategory(scanId, confirmedCategory),
    onSuccess: (updatedScan: ScanClassificationResult) => {
      queryClient.setQueriesData<ScanClassificationResult[]>(
        { queryKey: ["scanner", "history"] },
        (prev: ScanClassificationResult[] | undefined) =>
          prev?.map((item: ScanClassificationResult) =>
            item.id === updatedScan.id ? updatedScan : item
          )
      );
      void queryClient.invalidateQueries({
        queryKey: ["scanner", "history"],
      });
    },
  });

  return {
    ...mutation,
    errorDetails: getScannerErrorDetails(mutation.error),
  };
}

export function useBarcodeLookupMutation() {
  const mutation = useMutation<
    BarcodeLookupResult,
    Error,
    { barcode: string; signal?: AbortSignal }
  >({
    retry: false,
    mutationFn: ({
      barcode,
      signal,
    }: {
      barcode: string;
      signal?: AbortSignal;
    }) => lookupBarcodeProduct(barcode, signal),
  });

  return {
    ...mutation,
    errorDetails: getScannerErrorDetails(mutation.error),
  };
}
