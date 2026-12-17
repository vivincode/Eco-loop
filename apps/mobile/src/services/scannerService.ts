import {
  MunicipalRule,
  ScanClassificationResult,
  WasteCategoryCode,
} from "@/types/domain";
import { EdgeFunctionError } from "@/services/errors";
import { DEFAULT_MUNICIPALITY, requireSupabase } from "@/services/supabase";

const MAX_SCAN_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export interface BarcodeLookupResult {
  found: boolean;
  barcode: string;
  productName?: string | null;
  brands?: string | null;
  packaging?: string | null;
  packagingTags?: string[];
  categories?: string | null;
  imageUrl?: string | null;
  ecoScoreGrade?: string | null;
}

export interface ClassifyWasteParams {
  imagePath?: string;
  barcode?: string;
  municipalityCode: string;
  productHint?: {
    name?: string;
    packaging?: string;
  };
}

export interface ClassifyWasteResponse {
  scan: ScanClassificationResult;
  municipal_rule: MunicipalRule | null;
}

type SignalOrOptions = AbortSignal | { signal?: AbortSignal };

function extractAbortSignal(
  signalOrOptions?: SignalOrOptions
): AbortSignal | undefined {
  if (!signalOrOptions) return undefined;
  if ("aborted" in signalOrOptions) {
    return signalOrOptions;
  }
  return signalOrOptions.signal;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    const abortErr = new Error("Operation was aborted.");
    abortErr.name = "AbortError";
    throw abortErr;
  }
}

function resolveNormalizedMimeType(
  localUri: string,
  mimeType?: string
): { mimeType: string; extension: "jpg" | "png" | "webp" } {
  const rawMime = mimeType?.trim().toLowerCase();
  const normalized =
    rawMime === "image/jpg" ? "image/jpeg" : rawMime;

  if (normalized) {
    if (!SUPPORTED_IMAGE_MIME_TYPES.has(normalized)) {
      throw new Error(
        `Unsupported image format "${mimeType}". Please use JPEG, PNG, or WebP.`
      );
    }
    const extension =
      normalized === "image/png"
        ? "png"
        : normalized === "image/webp"
          ? "webp"
          : "jpg";
    return { mimeType: normalized, extension };
  }

  const lowerUri = localUri.split("?")[0].toLowerCase();
  if (lowerUri.endsWith(".png")) {
    return { mimeType: "image/png", extension: "png" };
  }
  if (lowerUri.endsWith(".webp")) {
    return { mimeType: "image/webp", extension: "webp" };
  }
  return { mimeType: "image/jpeg", extension: "jpg" };
}

async function parseEdgeInvokeError(error: unknown): Promise<EdgeFunctionError> {
  if (error instanceof EdgeFunctionError) {
    return error;
  }

  const errObj = error as {
    message?: string;
    context?: {
      status?: number;
      json?: () => Promise<unknown>;
      clone?: () => { json: () => Promise<unknown> };
    };
  } | null;

  const fallbackMessage =
    errObj?.message || "Failed to invoke waste classification service.";

  const context = errObj?.context;
  if (context && typeof context.status === "number") {
    const status = context.status;
    let parsedBody: { error?: unknown; message?: unknown } | null = null;
    try {
      const target = typeof context.clone === "function" ? context.clone() : context;
      if (typeof target.json === "function") {
        parsedBody = (await target.json()) as {
          error?: unknown;
          message?: unknown;
        };
      }
    } catch {
      parsedBody = null;
    }

    const code =
      typeof parsedBody?.error === "string" && parsedBody.error.trim()
        ? parsedBody.error.trim()
        : status === 503
          ? "SERVICE_UNCONFIGURED"
          : status === 429
            ? "RATE_LIMITED"
            : status === 401
              ? "UNAUTHORIZED"
              : "EDGE_FUNCTION_ERROR";

    const message =
      typeof parsedBody?.message === "string" && parsedBody.message.trim()
        ? parsedBody.message.trim()
        : fallbackMessage;

    return new EdgeFunctionError(code, message, status);
  }

  return new EdgeFunctionError("EDGE_FUNCTION_ERROR", fallbackMessage, 500);
}

/**
 * Validates image MIME type and size (<= 5 MB) and uploads to the private
 * `scan-images` bucket under `${userId}/${timestamp}.${ext}`.
 */
export async function uploadScanImage(
  userId: string,
  localUri: string,
  mimeType?: string,
  signalOrOptions?: SignalOrOptions
): Promise<string> {
  const supabase = requireSupabase();
  const signal = extractAbortSignal(signalOrOptions);
  throwIfAborted(signal);

  if (!userId.trim()) {
    throw new Error("Authenticated user ID is required to upload a scan image.");
  }
  if (!localUri.trim()) {
    throw new Error("A valid local image URI is required.");
  }

  const { mimeType: resolvedMime, extension } = resolveNormalizedMimeType(
    localUri,
    mimeType
  );

  const response = await fetch(localUri, { signal });
  if (!response.ok) {
    throw new Error("Unable to read the selected image from device storage.");
  }

  const blob = await response.blob();
  throwIfAborted(signal);

  if (blob.size <= 0) {
    throw new Error("Selected image file is empty.");
  }
  if (blob.size > MAX_SCAN_IMAGE_BYTES) {
    throw new Error("Scan image must be 5 MB or smaller.");
  }

  const storagePath = `${userId}/${Date.now()}.${extension}`;
  const { error } = await supabase.storage
    .from("scan-images")
    .upload(storagePath, blob, {
      contentType: resolvedMime,
      upsert: false,
    });

  throwIfAborted(signal);
  if (error) {
    throw new Error(error.message || "Failed to upload scan image.");
  }

  return storagePath;
}

/**
 * Queries the real Open Food Facts v2 API for product & packaging metadata.
 * Returns `{ found: false, barcode }` honestly when no record exists.
 */
export async function lookupBarcodeProduct(
  barcode: string,
  signalOrOptions?: SignalOrOptions
): Promise<BarcodeLookupResult> {
  const trimmedBarcode = barcode.trim();
  if (!trimmedBarcode) {
    throw new Error("Barcode value is required.");
  }

  const signal = extractAbortSignal(signalOrOptions);
  throwIfAborted(signal);

  const endpoint = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
    trimmedBarcode
  )}.json`;

  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "User-Agent": "EcoLoop-Mobile/1.0",
    },
    signal,
  });

  if (response.status === 404) {
    return { found: false, barcode: trimmedBarcode };
  }
  if (!response.ok) {
    throw new Error(
      `Open Food Facts lookup failed with status ${response.status}.`
    );
  }

  const payload = (await response.json()) as {
    status?: number;
    product?: {
      product_name?: string;
      product_name_en?: string;
      generic_name?: string;
      brands?: string;
      packaging?: string;
      packaging_tags?: string[];
      categories?: string;
      image_front_small_url?: string;
      image_url?: string;
      ecoscore_grade?: string;
    };
  };

  if (payload?.status !== 1 || !payload.product) {
    return { found: false, barcode: trimmedBarcode };
  }

  const product = payload.product;
  const packagingTags = Array.isArray(product.packaging_tags)
    ? product.packaging_tags.filter(
        (tag): tag is string => typeof tag === "string" && tag.trim().length > 0
      )
    : [];

  const packagingText =
    typeof product.packaging === "string" && product.packaging.trim()
      ? product.packaging.trim()
      : packagingTags.length > 0
        ? packagingTags.join(", ")
        : null;

  const productName =
    product.product_name?.trim() ||
    product.product_name_en?.trim() ||
    product.generic_name?.trim() ||
    null;

  return {
    found: true,
    barcode: trimmedBarcode,
    productName,
    brands: product.brands?.trim() || null,
    packaging: packagingText,
    packagingTags,
    categories: product.categories?.trim() || null,
    imageUrl:
      product.image_front_small_url?.trim() ||
      product.image_url?.trim() ||
      null,
    ecoScoreGrade: product.ecoscore_grade?.trim() || null,
  };
}

/**
 * Invokes the server-side `classify-waste` Edge Function.
 * Preserves `SERVICE_UNCONFIGURED` (503) and `RATE_LIMITED` (429) codes via EdgeFunctionError.
 */
export async function classifyWasteImage(
  params: ClassifyWasteParams
): Promise<ClassifyWasteResponse> {
  const supabase = requireSupabase();

  if (!params.imagePath && !params.barcode) {
    throw new Error(
      "Provide an uploaded image path or barcode to classify waste."
    );
  }

  const { data, error } = await supabase.functions.invoke<
    ClassifyWasteResponse & { error?: string; message?: string }
  >("classify-waste", {
    body: {
      image_path: params.imagePath,
      barcode: params.barcode,
      municipality_code: params.municipalityCode || DEFAULT_MUNICIPALITY,
      product_hint: params.productHint,
    },
  });

  if (error) {
    throw await parseEdgeInvokeError(error);
  }

  if (!data || data.error) {
    throw new EdgeFunctionError(
      data?.error || "CLASSIFICATION_FAILED",
      data?.message || "Waste classification failed.",
      data?.error === "SERVICE_UNCONFIGURED" ? 503 : 500
    );
  }

  if (!data.scan) {
    throw new EdgeFunctionError(
      "INVALID_RESPONSE",
      "Classification service returned an unexpected payload.",
      502
    );
  }

  return {
    scan: data.scan,
    municipal_rule: data.municipal_rule ?? data.scan.municipal_rule ?? null,
  };
}

/**
 * Records the user's confirmation or manual correction of a scan's waste category.
 */
export async function confirmOrCorrectScanCategory(
  scanId: string,
  confirmedCategory: WasteCategoryCode
): Promise<ScanClassificationResult> {
  const supabase = requireSupabase();

  const { data, error } = await supabase
    .from("scan_history")
    .update({
      user_confirmed_category: confirmedCategory,
      requires_user_confirmation: false,
    })
    .eq("id", scanId)
    .select("*, municipal_rule:municipal_rules(*)")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to confirm scan category.");
  }

  return data as ScanClassificationResult;
}

/**
 * Fetches the authenticated user's scan history joined with municipal disposal rules.
 */
export async function fetchScanHistory(
  limit = 30
): Promise<ScanClassificationResult[]> {
  const supabase = requireSupabase();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) return [];

  const { data, error } = await supabase
    .from("scan_history")
    .select("*, municipal_rule:municipal_rules(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message || "Failed to load scan history.");
  }

  return (data ?? []) as ScanClassificationResult[];
}

/**
 * Fetches disposal rules for the requested municipality, falling back to
 * `DEFAULT_URBAN` if no municipality-specific rules exist.
 */
export async function fetchMunicipalRules(
  municipalityCode: string
): Promise<MunicipalRule[]> {
  const supabase = requireSupabase();
  const targetCode = municipalityCode.trim() || "DEFAULT_URBAN";

  const { data, error } = await supabase
    .from("municipal_rules")
    .select("*")
    .eq("municipality_code", targetCode)
    .order("waste_category", { ascending: true });

  if (error) {
    throw new Error(error.message || "Failed to load municipal disposal rules.");
  }

  if (data && data.length > 0) {
    return data as MunicipalRule[];
  }

  if (targetCode !== "DEFAULT_URBAN") {
    const { data: fallbackData, error: fallbackError } = await supabase
      .from("municipal_rules")
      .select("*")
      .eq("municipality_code", "DEFAULT_URBAN")
      .order("waste_category", { ascending: true });

    if (fallbackError) {
      throw new Error(
        fallbackError.message || "Failed to load fallback municipal rules."
      );
    }

    return (fallbackData ?? []) as MunicipalRule[];
  }

  return [];
}
