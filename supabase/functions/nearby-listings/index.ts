import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ALLOWED_RADII = new Set([500, 1000, 2000, 5000]);
const ALLOWED_LISTING_TYPES = new Set([
  "FREE_GIVEAWAY",
  "LENDING",
  "EXCHANGE",
]);
const ALLOWED_SORTS = new Set(["distance", "newest"]);
const SIGNED_URL_TTL_SECONDS = 3600;

interface NearbyListingsRequest {
  latitude: number;
  longitude: number;
  radius_meters: 500 | 1000 | 2000 | 5000;
  category?: string;
  listing_type?: string;
  query?: string;
  sort?: "distance" | "newest";
}

interface RawNearbyRow {
  id: string;
  owner_id: string;
  owner_name?: string | null;
  owner_account_type?: string | null;
  scan_id: string | null;
  title: string;
  description: string;
  category: string;
  material: string;
  quantity: string;
  condition: string;
  listing_type: string;
  public_area_label: string;
  pickup_preference: string;
  availability_notes: string | null;
  status: string;
  estimated_weight_kg: number | null;
  approx_distance_meters: number | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

interface ListingImageRow {
  id: string;
  listing_id: string;
  storage_path: string;
  sort_order: number;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function roundDistanceMeters(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num / 100) * 100;
}

function validatePayload(raw: unknown): {
  ok: true;
  value: NearbyListingsRequest;
} | {
  ok: false;
  message: string;
} {
  if (!raw || typeof raw !== "object") {
    return { ok: false, message: "Request body must be a JSON object." };
  }

  const body = raw as Record<string, unknown>;
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const radiusMeters = Number(body.radius_meters);

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return { ok: false, message: "Invalid latitude. Must be between -90 and 90." };
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { ok: false, message: "Invalid longitude. Must be between -180 and 180." };
  }
  if (!ALLOWED_RADII.has(radiusMeters)) {
    return {
      ok: false,
      message: "Invalid radius_meters. Allowed values: 500, 1000, 2000, 5000.",
    };
  }

  let category: string | undefined;
  if (body.category !== undefined && body.category !== null) {
    if (typeof body.category !== "string") {
      return { ok: false, message: "category must be a string." };
    }
    const trimmed = body.category.trim();
    if (trimmed.length > 64) {
      return { ok: false, message: "category is too long." };
    }
    if (trimmed.length > 0 && trimmed.toUpperCase() !== "ALL") {
      category = trimmed;
    }
  }

  let listingType: string | undefined;
  if (body.listing_type !== undefined && body.listing_type !== null) {
    if (typeof body.listing_type !== "string") {
      return { ok: false, message: "listing_type must be a string." };
    }
    const trimmed = body.listing_type.trim();
    if (trimmed.length > 0) {
      if (!ALLOWED_LISTING_TYPES.has(trimmed)) {
        return {
          ok: false,
          message: "listing_type must be FREE_GIVEAWAY, LENDING, or EXCHANGE.",
        };
      }
      listingType = trimmed;
    }
  }

  let query: string | undefined;
  if (body.query !== undefined && body.query !== null) {
    if (typeof body.query !== "string") {
      return { ok: false, message: "query must be a string." };
    }
    const trimmed = body.query.trim();
    if (trimmed.length > 120) {
      return { ok: false, message: "query must be 120 characters or fewer." };
    }
    if (trimmed.length > 0) {
      query = trimmed;
    }
  }

  let sort: "distance" | "newest" = "distance";
  if (body.sort !== undefined && body.sort !== null) {
    if (typeof body.sort !== "string" || !ALLOWED_SORTS.has(body.sort)) {
      return { ok: false, message: "sort must be 'distance' or 'newest'." };
    }
    sort = body.sort as "distance" | "newest";
  }

  return {
    ok: true,
    value: {
      latitude,
      longitude,
      radius_meters: radiusMeters as 500 | 1000 | 2000 | 5000,
      category,
      listing_type: listingType,
      query,
      sort,
    },
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      { error: "METHOD_NOT_ALLOWED", message: "Only POST requests are supported." },
      405
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse(
      {
        error: "SERVICE_UNCONFIGURED",
        message: "Supabase environment variables are not configured.",
      },
      503
    );
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ") || authHeader.length <= 7) {
    return jsonResponse(
      { error: "UNAUTHORIZED", message: "Missing or invalid Bearer token." },
      401
    );
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });

  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();

  if (authError || !user) {
    return jsonResponse(
      { error: "UNAUTHORIZED", message: "Invalid or expired user session." },
      401
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = await req.json();
  } catch {
    return jsonResponse(
      { error: "INVALID_JSON", message: "Request body must be valid JSON." },
      400
    );
  }

  const validation = validatePayload(parsedBody);
  if (!validation.ok) {
    return jsonResponse(
      { error: "VALIDATION_ERROR", message: validation.message },
      400
    );
  }

  const payload = validation.value;

  const { data: rpcRows, error: rpcError } = await userClient.rpc(
    "nearby_listings_geo",
    {
      lat: payload.latitude,
      lng: payload.longitude,
      radius_m: payload.radius_meters,
      p_category: payload.category ?? null,
      p_listing_type: payload.listing_type ?? null,
      p_query: payload.query ?? null,
    }
  );

  if (rpcError) {
    return jsonResponse(
      {
        error: "QUERY_FAILED",
        message: "Failed to query nearby listings.",
      },
      500
    );
  }

  const rows = ((Array.isArray(rpcRows) ? rpcRows : []) as RawNearbyRow[]).slice();
  if (payload.sort === "newest") {
    rows.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }
  const listingIds = rows.map((row) => row.id).filter(Boolean);

  const storageClient = supabaseServiceKey
    ? createClient(supabaseUrl, supabaseServiceKey, {
        auth: { persistSession: false },
      })
    : userClient;

  const imagesByListingId = new Map<
    string,
    Array<{
      id: string;
      listing_id: string;
      storage_path: string;
      signed_url: string | null;
      sort_order: number;
    }>
  >();

  if (listingIds.length > 0) {
    const { data: imageRows } = await storageClient
      .from("listing_images")
      .select("id, listing_id, storage_path, sort_order")
      .in("listing_id", listingIds)
      .order("sort_order", { ascending: true });

    const typedImages = (imageRows ?? []) as ListingImageRow[];
    const uniquePaths = Array.from(
      new Set(typedImages.map((img) => img.storage_path).filter(Boolean))
    );

    const signedUrlMap = new Map<string, string>();
    if (uniquePaths.length > 0) {
      const { data: signedData } = await storageClient.storage
        .from("listing-images")
        .createSignedUrls(uniquePaths, SIGNED_URL_TTL_SECONDS);

      if (Array.isArray(signedData)) {
        for (const item of signedData) {
          if (item.path && item.signedUrl) {
            signedUrlMap.set(item.path, item.signedUrl);
          }
        }
      }
    }

    for (const img of typedImages) {
      const existing = imagesByListingId.get(img.listing_id) ?? [];
      existing.push({
        id: img.id,
        listing_id: img.listing_id,
        storage_path: img.storage_path,
        signed_url: signedUrlMap.get(img.storage_path) ?? null,
        sort_order: img.sort_order,
      });
      imagesByListingId.set(img.listing_id, existing);
    }
  }

  // Strict allowlist projection: never expose approx_location, lat, lng, or private owner fields.
  const listings = rows.map((row) => ({
    id: row.id,
    owner_id: row.owner_id,
    owner_name: row.owner_name ?? undefined,
    owner_account_type: row.owner_account_type ?? undefined,
    scan_id: row.scan_id ?? null,
    title: row.title,
    description: row.description,
    category: row.category,
    material: row.material,
    quantity: row.quantity,
    condition: row.condition,
    listing_type: row.listing_type,
    public_area_label: row.public_area_label,
    pickup_preference: row.pickup_preference,
    availability_notes: row.availability_notes ?? null,
    status: row.status,
    estimated_weight_kg:
      row.estimated_weight_kg !== null && row.estimated_weight_kg !== undefined
        ? Number(row.estimated_weight_kg)
        : null,
    approx_distance_meters: roundDistanceMeters(row.approx_distance_meters),
    images: imagesByListingId.get(row.id) ?? [],
    expires_at: row.expires_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }));

  return jsonResponse({ listings }, 200);
});
