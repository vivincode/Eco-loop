import { EdgeFunctionError } from "@/services/errors";
import { requireSupabase } from "@/services/supabase";

type SupabaseClient = ReturnType<typeof requireSupabase>;
import {
  AccountType,
  Listing,
  ListingImage,
  ListingStatus,
  ListingType,
  PickupPreference,
  PickupTransaction,
  SearchRadiusMeters,
  TransactionStatus,
} from "@/types/domain";
import { snapToApproximateGrid } from "@/utils/privacy";
import {
  canTransitionListing,
  canTransitionTransaction,
} from "@/utils/stateMachines";
import { createListingSchema } from "@/utils/validators";

const LISTING_IMAGES_BUCKET = "listing-images";
const SIGNED_URL_TTL_SECONDS = 3600;
const MAX_LISTING_PHOTOS = 4;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

// Explicit column allowlist: never select approx_location or raw coordinates.
const SAFE_LISTING_COLUMNS =
  "id, owner_id, scan_id, title, description, category, material, quantity, condition, listing_type, public_area_label, pickup_preference, availability_notes, status, estimated_weight_kg, expires_at, created_at, updated_at";

const SAFE_TRANSACTION_COLUMNS =
  "id, listing_id, claim_id, owner_id, claimer_id, status, pickup_preference, handoff_point, scheduled_at, owner_confirmed_handover, owner_confirmed_at, claimer_confirmed_handover, claimer_confirmed_at, completed_at, cancellation_reason, created_at, updated_at";

export interface FetchNearbyListingsParams {
  latitude: number;
  longitude: number;
  radiusMeters: SearchRadiusMeters;
  category?: string;
  listingType?: ListingType;
  query?: string;
  sort?: "distance" | "newest";
}

export interface ListingPhotoInput {
  uri: string;
  mimeType?: string;
}

export interface CreateListingInput {
  scanId?: string | null;
  title: string;
  description: string;
  category: string;
  material: string;
  quantity: string;
  condition: string;
  listingType: ListingType;
  publicAreaLabel: string;
  pickupPreference: PickupPreference;
  availabilityNotes?: string;
  estimatedWeightKg?: number;
  expiresInDays: number;
  latitude: number;
  longitude: number;
  photos?: ListingPhotoInput[];
}

export interface UpdateListingPatch {
  title?: string;
  description?: string;
  category?: string;
  material?: string;
  quantity?: string;
  condition?: string;
  listingType?: ListingType;
  publicAreaLabel?: string;
  pickupPreference?: PickupPreference;
  availabilityNotes?: string | null;
  estimatedWeightKg?: number | null;
  status?: ListingStatus;
  latitude?: number;
  longitude?: number;
}

export interface PublicOwnerSummary {
  id: string;
  full_name: string;
  account_type: AccountType;
  role_verified: boolean;
}

export interface ListingDetail extends Listing {
  owner?: PublicOwnerSummary;
}

export interface TransactionDetail extends PickupTransaction {
  owner?: PublicOwnerSummary;
  claimer?: PublicOwnerSummary;
}

export interface DeleteOrCancelListingResult {
  action: "deleted" | "cancelled";
  listingId: string;
  listing?: Listing;
}

export interface CompleteTransactionResult {
  transaction: PickupTransaction;
  completed: boolean;
  eco_karma_awarded: number;
}

export class ListingPartialUploadError extends Error {
  public readonly code = "PARTIAL_IMAGE_UPLOAD";
  public readonly listingId: string;
  public readonly uploadedCount: number;
  public readonly failedCount: number;

  constructor(
    listingId: string,
    uploadedCount: number,
    failedCount: number,
    reason: string
  ) {
    super(
      `Listing was created, but ${failedCount} photo(s) failed to upload (${uploadedCount} succeeded): ${reason}`
    );
    this.name = "ListingPartialUploadError";
    this.listingId = listingId;
    this.uploadedCount = uploadedCount;
    this.failedCount = failedCount;
  }
}

async function requireAuthenticatedUser(supabase: SupabaseClient) {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    throw error ?? new Error("Authentication is required.");
  }
  return user;
}

async function throwParsedEdgeError(
  error: unknown,
  fallbackCode: string
): Promise<never> {
  if (error && typeof error === "object" && "context" in error) {
    const context = (error as { context?: unknown }).context;
    if (context && typeof (context as Response).json === "function") {
      const response = context as Response;
      const body = (await response
        .clone()
        .json()
        .catch(() => null)) as { error?: string; message?: string } | null;
      if (body?.message || body?.error) {
        throw new EdgeFunctionError(
          body.error ?? fallbackCode,
          body.message ?? "Edge function request failed.",
          response.status || 500
        );
      }
      throw new EdgeFunctionError(
        fallbackCode,
        error instanceof Error ? error.message : "Edge function request failed.",
        response.status || 500
      );
    }
  }
  if (error instanceof EdgeFunctionError) {
    throw error;
  }
  if (error instanceof Error) {
    throw new EdgeFunctionError(fallbackCode, error.message, 500);
  }
  throw new EdgeFunctionError(fallbackCode, "Unexpected edge function error.", 500);
}

function normalizeMimeType(raw?: string): "image/jpeg" | "image/png" | "image/webp" {
  const normalized = (raw ?? "image/jpeg").toLowerCase().trim();
  const mapped = normalized === "image/jpg" ? "image/jpeg" : normalized;
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mapped)) {
    throw new Error(
      `Unsupported image format (${raw}). Use JPEG, PNG, or WebP.`
    );
  }
  return mapped as "image/jpeg" | "image/png" | "image/webp";
}

function extensionForMime(mime: "image/jpeg" | "image/png" | "image/webp"): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

async function fetchSignedImagesForListings(
  supabase: SupabaseClient,
  listingIds: string[]
): Promise<Map<string, ListingImage[]>> {
  const result = new Map<string, ListingImage[]>();
  if (listingIds.length === 0) return result;

  const { data: rows, error } = await supabase
    .from("listing_images")
    .select("id, listing_id, storage_path, sort_order")
    .in("listing_id", listingIds)
    .order("sort_order", { ascending: true });

  if (error) throw error;
  const typedRows = (rows ?? []) as Array<{
    id: string;
    listing_id: string;
    storage_path: string;
    sort_order: number;
  }>;

  const uniquePaths = Array.from(
    new Set(typedRows.map((row) => row.storage_path).filter(Boolean))
  );

  const signedUrlMap = new Map<string, string>();
  if (uniquePaths.length > 0) {
    const { data: signedData } = await supabase.storage
      .from(LISTING_IMAGES_BUCKET)
      .createSignedUrls(uniquePaths, SIGNED_URL_TTL_SECONDS);

    if (Array.isArray(signedData)) {
      for (const entry of signedData) {
        if (entry.path && entry.signedUrl) {
          signedUrlMap.set(entry.path, entry.signedUrl);
        }
      }
    }
  }

  for (const row of typedRows) {
    const list = result.get(row.listing_id) ?? [];
    list.push({
      id: row.id,
      listing_id: row.listing_id,
      storage_path: row.storage_path,
      signed_url: signedUrlMap.get(row.storage_path) ?? null,
      sort_order: row.sort_order,
    });
    result.set(row.listing_id, list);
  }

  return result;
}

function validateCoordinates(latitude: number, longitude: number) {
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new Error("Valid latitude (-90 to 90) is required.");
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error("Valid longitude (-180 to 180) is required.");
  }
}

export async function fetchNearbyListings(
  params: FetchNearbyListingsParams
): Promise<Listing[]> {
  const supabase = requireSupabase();
  validateCoordinates(params.latitude, params.longitude);

  const { data, error } = await supabase.functions.invoke<{
    listings: Listing[];
  }>("nearby-listings", {
    body: {
      latitude: params.latitude,
      longitude: params.longitude,
      radius_meters: params.radiusMeters,
      category: params.category?.trim() || undefined,
      listing_type: params.listingType,
      query: params.query?.trim() || undefined,
      sort: params.sort ?? "distance",
    },
  });

  if (error) {
    await throwParsedEdgeError(error, "NEARBY_LISTINGS_FAILED");
  }

  return data?.listings ?? [];
}

export async function fetchListingById(listingId: string): Promise<ListingDetail> {
  const supabase = requireSupabase();
  if (!listingId.trim()) {
    throw new Error("Listing ID is required.");
  }

  let listingRow: Record<string, unknown> | null = null;

  const { data: publicRow } = await supabase
    .from("public_listings")
    .select(SAFE_LISTING_COLUMNS)
    .eq("id", listingId)
    .maybeSingle();

  if (publicRow) {
    listingRow = publicRow as unknown as Record<string, unknown>;
  } else {
    const { data: privateRow, error } = await supabase
      .from("listings")
      .select(SAFE_LISTING_COLUMNS)
      .eq("id", listingId)
      .single();
    if (error) throw error;
    listingRow = privateRow as unknown as Record<string, unknown>;
  }

  const listing = listingRow as unknown as Listing;

  const [{ data: ownerProfile }, imagesMap] = await Promise.all([
    supabase
      .from("public_profiles")
      .select("id, full_name, account_type, role_verified")
      .eq("id", listing.owner_id)
      .maybeSingle(),
    fetchSignedImagesForListings(supabase, [listing.id]),
  ]);

  const owner = ownerProfile
    ? ({
        id: ownerProfile.id,
        full_name: ownerProfile.full_name,
        account_type: ownerProfile.account_type,
        role_verified: Boolean(ownerProfile.role_verified),
      } satisfies PublicOwnerSummary)
    : undefined;

  return {
    ...listing,
    owner_name: owner?.full_name,
    owner_account_type: owner?.account_type,
    owner,
    images: imagesMap.get(listing.id) ?? [],
  };
}

export async function createListingWithImages(
  params: CreateListingInput
): Promise<Listing> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  validateCoordinates(params.latitude, params.longitude);

  const parsed = createListingSchema.safeParse({
    title: params.title,
    description: params.description,
    category: params.category,
    material: params.material,
    quantity: params.quantity,
    condition: params.condition,
    listingType: params.listingType,
    publicAreaLabel: params.publicAreaLabel,
    pickupPreference: params.pickupPreference,
    availabilityNotes: params.availabilityNotes,
    estimatedWeightKg: params.estimatedWeightKg,
    expiresInDays: params.expiresInDays,
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid listing inputs.");
  }

  const photos = params.photos ?? [];
  if (photos.length > MAX_LISTING_PHOTOS) {
    throw new Error(`You can upload up to ${MAX_LISTING_PHOTOS} photos per listing.`);
  }

  const snapped = snapToApproximateGrid(params.latitude, params.longitude);
  const expiresAt = new Date(
    Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data: insertedRow, error: insertError } = await supabase
    .from("listings")
    .insert({
      owner_id: user.id,
      scan_id: params.scanId ?? null,
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      material: parsed.data.material,
      quantity: parsed.data.quantity,
      condition: parsed.data.condition,
      listing_type: parsed.data.listingType,
      approx_location: `POINT(${snapped.longitude} ${snapped.latitude})`,
      public_area_label: parsed.data.publicAreaLabel,
      pickup_preference: parsed.data.pickupPreference,
      availability_notes: parsed.data.availabilityNotes || null,
      estimated_weight_kg: parsed.data.estimatedWeightKg ?? null,
      status: "AVAILABLE" satisfies ListingStatus,
      expires_at: expiresAt,
    })
    .select(SAFE_LISTING_COLUMNS)
    .single();

  if (insertError) throw insertError;
  const createdListing = insertedRow as unknown as Listing;

  if (photos.length === 0) {
    return { ...createdListing, images: [] };
  }

  const uploadedRecords: Array<{
    listing_id: string;
    storage_path: string;
    sort_order: number;
  }> = [];
  const failures: string[] = [];

  for (let index = 0; index < photos.length; index++) {
    const photo = photos[index];
    try {
      const mime = normalizeMimeType(photo.mimeType);
      const ext = extensionForMime(mime);
      const response = await fetch(photo.uri);
      if (!response.ok) {
        throw new Error(`Unable to read selected image #${index + 1}.`);
      }
      const blob = await response.blob();
      if (blob.size > MAX_PHOTO_BYTES) {
        throw new Error(`Photo #${index + 1} exceeds the 5 MB size limit.`);
      }

      const objectPath = `${user.id}/${createdListing.id}/${index}-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from(LISTING_IMAGES_BUCKET)
        .upload(objectPath, blob, {
          contentType: mime,
          upsert: false,
        });

      if (uploadError) {
        throw uploadError;
      }

      uploadedRecords.push({
        listing_id: createdListing.id,
        storage_path: objectPath,
        sort_order: index,
      });
    } catch (err) {
      failures.push(
        err instanceof Error ? err.message : `Photo #${index + 1} upload failed.`
      );
    }
  }

  let insertedImageRows: ListingImage[] = [];
  if (uploadedRecords.length > 0) {
    const { data: imgRows, error: imgDbError } = await supabase
      .from("listing_images")
      .insert(uploadedRecords)
      .select("id, listing_id, storage_path, sort_order");

    if (imgDbError) {
      throw new ListingPartialUploadError(
        createdListing.id,
        0,
        photos.length,
        imgDbError.message
      );
    }
    insertedImageRows = (imgRows ?? []) as ListingImage[];
  }

  if (failures.length > 0) {
    throw new ListingPartialUploadError(
      createdListing.id,
      uploadedRecords.length,
      failures.length,
      failures[0]
    );
  }

  const imagesMap = await fetchSignedImagesForListings(supabase, [
    createdListing.id,
  ]);

  return {
    ...createdListing,
    images: imagesMap.get(createdListing.id) ?? insertedImageRows,
  };
}

export async function updateListing(
  listingId: string,
  patch: UpdateListingPatch
): Promise<Listing> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const { data: existing, error: fetchError } = await supabase
    .from("listings")
    .select("id, owner_id, status")
    .eq("id", listingId)
    .single();

  if (fetchError) throw fetchError;
  if (existing.owner_id !== user.id) {
    throw new Error("Only the listing owner can update this listing.");
  }

  if (patch.status !== undefined && patch.status !== existing.status) {
    if (!canTransitionListing(existing.status as ListingStatus, patch.status)) {
      throw new EdgeFunctionError(
        "INVALID_TRANSITION",
        `Cannot transition listing from ${existing.status} to ${patch.status}.`,
        400
      );
    }
  }

  const dbPatch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.title !== undefined) dbPatch.title = patch.title.trim();
  if (patch.description !== undefined) dbPatch.description = patch.description.trim();
  if (patch.category !== undefined) dbPatch.category = patch.category.trim();
  if (patch.material !== undefined) dbPatch.material = patch.material.trim();
  if (patch.quantity !== undefined) dbPatch.quantity = patch.quantity.trim();
  if (patch.condition !== undefined) dbPatch.condition = patch.condition.trim();
  if (patch.listingType !== undefined) dbPatch.listing_type = patch.listingType;
  if (patch.publicAreaLabel !== undefined) {
    dbPatch.public_area_label = patch.publicAreaLabel.trim();
  }
  if (patch.pickupPreference !== undefined) {
    dbPatch.pickup_preference = patch.pickupPreference;
  }
  if (patch.availabilityNotes !== undefined) {
    dbPatch.availability_notes = patch.availabilityNotes?.trim() || null;
  }
  if (patch.estimatedWeightKg !== undefined) {
    dbPatch.estimated_weight_kg = patch.estimatedWeightKg;
  }
  if (patch.status !== undefined) {
    dbPatch.status = patch.status;
  }
  if (patch.latitude !== undefined && patch.longitude !== undefined) {
    validateCoordinates(patch.latitude, patch.longitude);
    const snapped = snapToApproximateGrid(patch.latitude, patch.longitude);
    dbPatch.approx_location = `POINT(${snapped.longitude} ${snapped.latitude})`;
  }

  const { data: updated, error: updateError } = await supabase
    .from("listings")
    .update(dbPatch)
    .eq("id", listingId)
    .eq("owner_id", user.id)
    .select(SAFE_LISTING_COLUMNS)
    .single();

  if (updateError) throw updateError;
  return updated as unknown as Listing;
}

export async function deleteOrCancelListing(
  listingId: string
): Promise<DeleteOrCancelListingResult> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const { data: existing, error: fetchError } = await supabase
    .from("listings")
    .select("id, owner_id, status")
    .eq("id", listingId)
    .single();

  if (fetchError) throw fetchError;
  if (existing.owner_id !== user.id) {
    throw new Error("Only the listing owner can delete or cancel this listing.");
  }

  const [{ data: claimRows }, { data: txRows }] = await Promise.all([
    supabase
      .from("claims")
      .select("id")
      .eq("listing_id", listingId)
      .limit(1),
    supabase
      .from("pickup_transactions")
      .select("id")
      .eq("listing_id", listingId)
      .limit(1),
  ]);

  const hasBeenClaimed =
    (claimRows?.length ?? 0) > 0 || (txRows?.length ?? 0) > 0;

  if (
    !hasBeenClaimed &&
    (existing.status === "AVAILABLE" || existing.status === "EXPIRED")
  ) {
    const { data: imageRows } = await supabase
      .from("listing_images")
      .select("storage_path")
      .eq("listing_id", listingId);

    const paths = ((imageRows ?? []) as Array<{ storage_path: string }>)
      .map((row) => row.storage_path)
      .filter(Boolean);
    if (paths.length > 0) {
      await supabase.storage
        .from(LISTING_IMAGES_BUCKET)
        .remove(paths)
        .catch(() => {});
    }

    const { error: deleteError } = await supabase
      .from("listings")
      .delete()
      .eq("id", listingId)
      .eq("owner_id", user.id);

    if (deleteError) throw deleteError;
    return { action: "deleted", listingId };
  }

  if (!canTransitionListing(existing.status as ListingStatus, "CANCELLED")) {
    throw new EdgeFunctionError(
      "INVALID_TRANSITION",
      `Listing in status ${existing.status} cannot be cancelled.`,
      400
    );
  }

  const { data: cancelled, error: cancelError } = await supabase
    .from("listings")
    .update({
      status: "CANCELLED" satisfies ListingStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", listingId)
    .eq("owner_id", user.id)
    .select(SAFE_LISTING_COLUMNS)
    .single();

  if (cancelError) throw cancelError;

  return {
    action: "cancelled",
    listingId,
    listing: cancelled as unknown as Listing,
  };
}

export async function fetchMyListings(): Promise<Listing[]> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("listings")
    .select(SAFE_LISTING_COLUMNS)
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;

  const listings = (data ?? []) as unknown as Listing[];
  const imagesMap = await fetchSignedImagesForListings(
    supabase,
    listings.map((item) => item.id)
  );

  return listings.map((item) => ({
    ...item,
    images: imagesMap.get(item.id) ?? [],
  }));
}

export async function fetchMyClaims(): Promise<PickupTransaction[]> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("pickup_transactions")
    .select(
      `${SAFE_TRANSACTION_COLUMNS}, listing:listings(id, title, category, public_area_label, listing_type, estimated_weight_kg)`
    )
    .eq("claimer_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as unknown as PickupTransaction[];
}

export async function claimListing(
  listingId: string,
  pickupPreference: PickupPreference,
  scheduledWindow?: string
): Promise<PickupTransaction> {
  const supabase = requireSupabase();
  await requireAuthenticatedUser(supabase);

  const { data, error } = await supabase.rpc("claim_listing_atomic", {
    p_listing_id: listingId,
    p_pickup_preference: pickupPreference,
    p_scheduled_window: scheduledWindow?.trim() || null,
  });

  if (error) throw error;
  const wrapped = data as { transaction?: PickupTransaction } | PickupTransaction | null;
  const tx =
    wrapped && typeof wrapped === "object" && "transaction" in wrapped && wrapped.transaction
      ? wrapped.transaction
      : (wrapped as PickupTransaction | null);

  if (!tx?.id) {
    throw new Error("Claim succeeded but transaction record was missing.");
  }
  return tx;
}

export async function cancelClaim(
  transactionId: string,
  reason: string
): Promise<PickupTransaction> {
  const supabase = requireSupabase();
  await requireAuthenticatedUser(supabase);

  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    throw new Error("Cancellation reason is required.");
  }

  const { data, error } = await supabase.rpc("cancel_claim_atomic", {
    p_transaction_id: transactionId,
    p_reason: trimmedReason,
  });

  if (error) throw error;
  const wrapped = data as { transaction?: PickupTransaction } | PickupTransaction | null;
  const tx =
    wrapped && typeof wrapped === "object" && "transaction" in wrapped && wrapped.transaction
      ? wrapped.transaction
      : (wrapped as PickupTransaction | null);

  if (!tx?.id) {
    throw new Error("Cancellation completed but transaction record was missing.");
  }
  return tx;
}

export async function schedulePickup(
  transactionId: string,
  scheduledAt: string,
  handoffPoint: string
): Promise<PickupTransaction> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const trimmedHandoff = handoffPoint.trim();
  if (!trimmedHandoff) {
    throw new Error("Handoff point is required.");
  }
  const parsedDate = Date.parse(scheduledAt);
  if (Number.isNaN(parsedDate)) {
    throw new Error("Valid scheduled pickup date/time is required.");
  }

  const { data: existing, error: fetchError } = await supabase
    .from("pickup_transactions")
    .select("id, listing_id, owner_id, claimer_id, status")
    .eq("id", transactionId)
    .single();

  if (fetchError) throw fetchError;
  if (existing.owner_id !== user.id && existing.claimer_id !== user.id) {
    throw new Error("You are not a participant in this pickup transaction.");
  }

  if (
    !canTransitionTransaction(
      existing.status as TransactionStatus,
      "PICKUP_SCHEDULED"
    )
  ) {
    throw new EdgeFunctionError(
      "INVALID_TRANSITION",
      `Cannot schedule pickup when transaction is ${existing.status}.`,
      400
    );
  }

  const { data: updated, error: updateError } = await supabase
    .from("pickup_transactions")
    .update({
      status: "PICKUP_SCHEDULED" satisfies TransactionStatus,
      scheduled_at: new Date(parsedDate).toISOString(),
      handoff_point: trimmedHandoff,
      updated_at: new Date().toISOString(),
    })
    .eq("id", transactionId)
    .select(
      `${SAFE_TRANSACTION_COLUMNS}, listing:listings(id, title, category, public_area_label, listing_type, estimated_weight_kg)`
    )
    .single();

  if (updateError) throw updateError;

  const recipientUserId =
    user.id === existing.owner_id ? existing.claimer_id : existing.owner_id;

  // Best-effort notification after persisted pickup schedule update.
  await supabase.functions
    .invoke("send-notification", {
      body: {
        user_id: recipientUserId,
        type: "PICKUP_SCHEDULED",
        title: "Pickup Scheduled",
        body: `Pickup set for ${trimmedHandoff}.`,
        data: {
          transaction_id: transactionId,
          listing_id: existing.listing_id,
          scheduled_at: new Date(parsedDate).toISOString(),
          handoff_point: trimmedHandoff,
        },
      },
    })
    .catch(() => {});

  return updated as unknown as PickupTransaction;
}

export async function performTransactionAction(
  transactionId: string,
  action: "confirm_handover" | "cancel" | "dispute",
  reason?: string
): Promise<CompleteTransactionResult> {
  const supabase = requireSupabase();
  await requireAuthenticatedUser(supabase);

  if ((action === "cancel" || action === "dispute") && !reason?.trim()) {
    throw new Error(`A reason is required to ${action} this transaction.`);
  }

  const { data, error } =
    await supabase.functions.invoke<CompleteTransactionResult>(
      "complete-transaction",
      {
        body: {
          transaction_id: transactionId,
          action,
          reason: reason?.trim() || undefined,
        },
      }
    );

  if (error) {
    await throwParsedEdgeError(error, "TRANSACTION_ACTION_FAILED");
  }

  if (!data) {
    throw new EdgeFunctionError(
      "TRANSACTION_ACTION_FAILED",
      "Empty response from complete-transaction.",
      500
    );
  }

  return data;
}

export async function fetchTransactionById(
  transactionId: string
): Promise<TransactionDetail> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("pickup_transactions")
    .select(
      `${SAFE_TRANSACTION_COLUMNS}, listing:listings(id, title, category, public_area_label, listing_type, estimated_weight_kg)`
    )
    .eq("id", transactionId)
    .single();

  if (error) throw error;
  const tx = data as unknown as PickupTransaction;

  if (tx.owner_id !== user.id && tx.claimer_id !== user.id) {
    throw new Error("You do not have access to this transaction.");
  }

  const { data: profiles } = await supabase
    .from("public_profiles")
    .select("id, full_name, account_type, role_verified")
    .in("id", [tx.owner_id, tx.claimer_id]);

  const profileMap = new Map<string, PublicOwnerSummary>();
  for (const profile of profiles ?? []) {
    profileMap.set(profile.id, {
      id: profile.id,
      full_name: profile.full_name,
      account_type: profile.account_type,
      role_verified: Boolean(profile.role_verified),
    });
  }

  return {
    ...tx,
    owner: profileMap.get(tx.owner_id),
    claimer: profileMap.get(tx.claimer_id),
  };
}
