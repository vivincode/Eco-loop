import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  cancelClaim,
  claimListing,
  CompleteTransactionResult,
  CreateListingInput,
  createListingWithImages,
  deleteOrCancelListing,
  DeleteOrCancelListingResult,
  fetchListingById,
  fetchMyClaims,
  fetchMyListings,
  fetchNearbyListings,
  FetchNearbyListingsParams,
  fetchTransactionById,
  ListingDetail,
  ListingPartialUploadError,
  performTransactionAction,
  schedulePickup,
  TransactionDetail,
  updateListing,
  UpdateListingPatch,
} from "@/services/marketplaceService";
import { Listing, PickupPreference, PickupTransaction } from "@/types/domain";

export const marketplaceKeys = {
  all: ["marketplace"] as const,
  nearbyRoot: () => [...marketplaceKeys.all, "nearby"] as const,
  nearby: (params: FetchNearbyListingsParams) =>
    [...marketplaceKeys.nearbyRoot(), params] as const,
  details: () => [...marketplaceKeys.all, "detail"] as const,
  detail: (listingId: string) =>
    [...marketplaceKeys.details(), listingId] as const,
  myListings: () => [...marketplaceKeys.all, "my-listings"] as const,
  myClaims: () => [...marketplaceKeys.all, "my-claims"] as const,
  transactions: () => [...marketplaceKeys.all, "transactions"] as const,
  transaction: (transactionId: string) =>
    [...marketplaceKeys.transactions(), transactionId] as const,
};

export function useNearbyListings(
  params: FetchNearbyListingsParams | null,
  options?: { enabled?: boolean }
) {
  return useQuery<Listing[]>({
    queryKey: params
      ? marketplaceKeys.nearby(params)
      : [...marketplaceKeys.nearbyRoot(), "disabled"],
    queryFn: () => fetchNearbyListings(params!),
    enabled: Boolean(params) && (options?.enabled ?? true),
    staleTime: 30_000,
  });
}

export function useListingDetail(listingId: string | null | undefined) {
  return useQuery<ListingDetail>({
    queryKey: marketplaceKeys.detail(listingId ?? ""),
    queryFn: () => fetchListingById(listingId!),
    enabled: Boolean(listingId),
  });
}

export function useMyListings(options?: { enabled?: boolean }) {
  return useQuery<Listing[]>({
    queryKey: marketplaceKeys.myListings(),
    queryFn: fetchMyListings,
    enabled: options?.enabled ?? true,
  });
}

export function useMyClaims(options?: { enabled?: boolean }) {
  return useQuery<PickupTransaction[]>({
    queryKey: marketplaceKeys.myClaims(),
    queryFn: fetchMyClaims,
    enabled: options?.enabled ?? true,
  });
}

export function useTransactionDetail(transactionId: string | null | undefined) {
  return useQuery<TransactionDetail>({
    queryKey: marketplaceKeys.transaction(transactionId ?? ""),
    queryFn: () => fetchTransactionById(transactionId!),
    enabled: Boolean(transactionId),
  });
}

export function useCreateListingMutation() {
  const queryClient = useQueryClient();

  return useMutation<Listing, Error, CreateListingInput>({
    mutationFn: (input: CreateListingInput) => createListingWithImages(input),
    onSuccess: (created: Listing) => {
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.nearbyRoot() });
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.myListings() });
      queryClient.setQueryData(marketplaceKeys.detail(created.id), created);
    },
    onError: (err: Error) => {
      // If the listing row succeeded before an image upload failed, still refresh lists.
      if (err instanceof ListingPartialUploadError) {
        queryClient.invalidateQueries({ queryKey: marketplaceKeys.nearbyRoot() });
        queryClient.invalidateQueries({ queryKey: marketplaceKeys.myListings() });
      }
    },
  });
}

export function useUpdateListingMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    Listing,
    Error,
    { listingId: string; patch: UpdateListingPatch }
  >({
    mutationFn: ({
      listingId,
      patch,
    }: {
      listingId: string;
      patch: UpdateListingPatch;
    }) => updateListing(listingId, patch),
    onSuccess: (updated: Listing) => {
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.nearbyRoot() });
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.myListings() });
      queryClient.invalidateQueries({
        queryKey: marketplaceKeys.detail(updated.id),
      });
    },
  });
}

export function useDeleteOrCancelListingMutation() {
  const queryClient = useQueryClient();

  return useMutation<DeleteOrCancelListingResult, Error, string>({
    mutationFn: (listingId: string) => deleteOrCancelListing(listingId),
    onSuccess: (result: DeleteOrCancelListingResult) => {
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.nearbyRoot() });
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.myListings() });
      if (result.action === "deleted") {
        queryClient.removeQueries({
          queryKey: marketplaceKeys.detail(result.listingId),
        });
      } else {
        queryClient.invalidateQueries({
          queryKey: marketplaceKeys.detail(result.listingId),
        });
      }
    },
  });
}

export interface ClaimListingVariables {
  listingId: string;
  pickupPreference: PickupPreference;
  scheduledWindow?: string;
}

export function useClaimMutation() {
  const queryClient = useQueryClient();

  return useMutation<PickupTransaction, Error, ClaimListingVariables>({
    mutationFn: ({
      listingId,
      pickupPreference,
      scheduledWindow,
    }: ClaimListingVariables) =>
      claimListing(listingId, pickupPreference, scheduledWindow),
    onSuccess: (
      transaction: PickupTransaction,
      variables: ClaimListingVariables
    ) => {
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.nearbyRoot() });
      queryClient.invalidateQueries({
        queryKey: marketplaceKeys.detail(variables.listingId),
      });
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.myClaims() });
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.myListings() });
      if (transaction?.id) {
        queryClient.invalidateQueries({
          queryKey: marketplaceKeys.transaction(transaction.id),
        });
      }
    },
  });
}

export function useCancelClaimMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    PickupTransaction,
    Error,
    { transactionId: string; reason: string }
  >({
    mutationFn: ({
      transactionId,
      reason,
    }: {
      transactionId: string;
      reason: string;
    }) => cancelClaim(transactionId, reason),
    onSuccess: (
      transaction: PickupTransaction,
      variables: { transactionId: string; reason: string }
    ) => {
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.nearbyRoot() });
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.myClaims() });
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.myListings() });
      queryClient.invalidateQueries({
        queryKey: marketplaceKeys.transaction(variables.transactionId),
      });
      if (transaction?.listing_id) {
        queryClient.invalidateQueries({
          queryKey: marketplaceKeys.detail(transaction.listing_id),
        });
      }
    },
  });
}

export function useSchedulePickupMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    PickupTransaction,
    Error,
    { transactionId: string; scheduledAt: string; handoffPoint: string }
  >({
    mutationFn: ({
      transactionId,
      scheduledAt,
      handoffPoint,
    }: {
      transactionId: string;
      scheduledAt: string;
      handoffPoint: string;
    }) => schedulePickup(transactionId, scheduledAt, handoffPoint),
    onSuccess: (
      transaction: PickupTransaction,
      variables: {
        transactionId: string;
        scheduledAt: string;
        handoffPoint: string;
      }
    ) => {
      queryClient.invalidateQueries({
        queryKey: marketplaceKeys.transaction(variables.transactionId),
      });
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.myClaims() });
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.myListings() });
      if (transaction?.listing_id) {
        queryClient.invalidateQueries({
          queryKey: marketplaceKeys.detail(transaction.listing_id),
        });
      }
    },
  });
}

export interface TransactionActionVariables {
  transactionId: string;
  action: "confirm_handover" | "cancel" | "dispute";
  reason?: string;
}

export function useTransactionActionMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    CompleteTransactionResult,
    Error,
    TransactionActionVariables
  >({
    mutationFn: ({
      transactionId,
      action,
      reason,
    }: TransactionActionVariables) =>
      performTransactionAction(transactionId, action, reason),
    onSuccess: (
      result: CompleteTransactionResult,
      variables: TransactionActionVariables
    ) => {
      queryClient.invalidateQueries({
        queryKey: marketplaceKeys.transaction(variables.transactionId),
      });
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.myClaims() });
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.myListings() });
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.nearbyRoot() });

      if (result.transaction?.listing_id) {
        queryClient.invalidateQueries({
          queryKey: marketplaceKeys.detail(result.transaction.listing_id),
        });
      }

      if (result.completed) {
        queryClient.invalidateQueries({ queryKey: ["eco-karma"] });
        queryClient.invalidateQueries({ queryKey: ["impact"] });
        queryClient.invalidateQueries({ queryKey: ["achievements"] });
        queryClient.invalidateQueries({ queryKey: ["rewards"] });
      }
    },
  });
}
