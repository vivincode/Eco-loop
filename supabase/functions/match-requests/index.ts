import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "that",
  "this",
  "need",
  "looking",
  "want",
  "item",
  "items",
  "used",
  "good",
  "near",
  "please",
  "have",
  "any",
  "are",
  "into",
  "free",
]);

interface RequestRow {
  id: string;
  requester_id: string;
  title: string;
  description: string;
  category: string;
  required_quantity: number;
  fulfilled_quantity: number;
  neighborhood_label: string;
  search_radius_m: number;
  approx_location: unknown;
  expires_at: string;
  status: string;
}

interface ListingRow {
  id: string;
  owner_id: string;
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
  approx_location: unknown;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

interface RequestMatchDTO {
  id: string;
  request_id: string;
  listing_id: string;
  match_score: number;
  status: "PENDING" | "ACCEPTED" | "DISMISSED";
  created_at: string;
  approx_distance_meters: number | null;
  listing?: Omit<ListingRow, "approx_location">;
}

interface CandidateMatch {
  request: RequestRow;
  listing: ListingRow;
  distanceMeters: number;
  matchScore: number;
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

function tokenize(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !STOPWORDS.has(token));
}

function computeTextAndCategoryScore(
  req: RequestRow,
  listing: ListingRow
): number {
  const reqCategory = (req.category ?? "").trim().toLowerCase();
  const listCategory = (listing.category ?? "").trim().toLowerCase();
  const listMaterial = (listing.material ?? "").trim().toLowerCase();

  let categoryScore = 0;
  if (reqCategory && listCategory) {
    if (reqCategory === listCategory) {
      categoryScore = 0.45;
    } else if (
      reqCategory.includes(listCategory) ||
      listCategory.includes(reqCategory)
    ) {
      categoryScore = 0.35;
    }
  }

  const reqTokens = new Set([
    ...tokenize(req.title),
    ...tokenize(req.description),
    ...tokenize(req.category),
  ]);
  const materialTokens = new Set(tokenize(listMaterial));
  const listingTokens = new Set([
    ...tokenize(listing.title),
    ...tokenize(listing.description),
    ...tokenize(listing.category),
    ...materialTokens,
  ]);

  let materialOverlap = 0;
  for (const token of materialTokens) {
    if (reqTokens.has(token)) {
      materialOverlap += 1;
    }
  }
  const materialScore =
    materialTokens.size > 0
      ? Math.min(0.25, (materialOverlap / materialTokens.size) * 0.25)
      : 0;

  let keywordOverlap = 0;
  for (const token of reqTokens) {
    if (listingTokens.has(token)) {
      keywordOverlap += 1;
    }
  }
  const denom = Math.max(1, Math.min(reqTokens.size, 5));
  const keywordScore = Math.min(0.2, (keywordOverlap / denom) * 0.2);

  return categoryScore + materialScore + keywordScore;
}

function computeTotalMatchScore(
  req: RequestRow,
  listing: ListingRow,
  distanceMeters: number
): number | null {
  const textScore = computeTextAndCategoryScore(req, listing);
  // Require at least some category, material, or keyword overlap
  if (textScore <= 0.1) {
    return null;
  }

  const radius = Math.max(100, Number(req.search_radius_m) || 2000);
  const proximityRatio = Math.max(0, 1 - distanceMeters / radius);
  const proximityScore = proximityRatio * 0.1;

  const raw = Math.min(1, textScore + proximityScore);
  const rounded = Math.round(raw * 100) / 100;
  return rounded >= 0.25 ? rounded : null;
}

function roundDistanceTo100m(distanceMeters: number): number {
  return Math.round(distanceMeters / 100) * 100;
}

function parsePostgisPoint(
  value: unknown
): { latitude: number; longitude: number } | null {
  if (!value) return null;

  if (typeof value === "object" && value !== null) {
    const geo = value as { type?: string; coordinates?: unknown };
    if (
      geo.type === "Point" &&
      Array.isArray(geo.coordinates) &&
      geo.coordinates.length >= 2 &&
      typeof geo.coordinates[0] === "number" &&
      typeof geo.coordinates[1] === "number"
    ) {
      return { longitude: geo.coordinates[0], latitude: geo.coordinates[1] };
    }
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    const wktMatch = /^SRID=\d+;POINT\(\s*([+-]?\d+(?:\.\d+)?)\s+([+-]?\d+(?:\.\d+)?)\s*\)$/i.exec(
      trimmed
    ) ?? /^POINT\(\s*([+-]?\d+(?:\.\d+)?)\s+([+-]?\d+(?:\.\d+)?)\s*\)$/i.exec(trimmed);
    if (wktMatch) {
      return {
        longitude: Number(wktMatch[1]),
        latitude: Number(wktMatch[2]),
      };
    }

    // Parse PostGIS EWKB / WKB hex string
    if (/^[0-9a-fA-F]+$/.test(trimmed) && trimmed.length >= 42) {
      const bytes = new Uint8Array(trimmed.length / 2);
      for (let i = 0; i < trimmed.length; i += 2) {
        bytes[i / 2] = parseInt(trimmed.slice(i, i + 2), 16);
      }
      const view = new DataView(bytes.buffer);
      const littleEndian = bytes[0] === 1;
      const geomType = view.getUint32(1, littleEndian);
      const hasSrid = (geomType & 0x20000000) !== 0;
      const baseType = geomType & 0x0fffffff;
      if (baseType === 1) {
        const coordOffset = hasSrid ? 9 : 5;
        if (bytes.length >= coordOffset + 16) {
          const longitude = view.getFloat64(coordOffset, littleEndian);
          const latitude = view.getFloat64(coordOffset + 8, littleEndian);
          if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
            return { latitude, longitude };
          }
        }
      }
    }
  }

  return null;
}

function haversineMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(a.latitude)) *
      Math.cos(toRad(b.latitude)) *
      sinDLng *
      sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

async function findCandidatesWithPostgis(
  dbUrl: string,
  requestId?: string,
  listingId?: string
): Promise<CandidateMatch[] | null> {
  try {
    const { Client } = await import("https://deno.land/x/postgres@v0.19.3/mod.ts");
    const pg = new Client(dbUrl);
    await pg.connect();
    try {
      const sql = `
        SELECT
          r.id AS r_id,
          r.requester_id AS r_requester_id,
          r.title AS r_title,
          r.description AS r_description,
          r.category AS r_category,
          r.required_quantity AS r_required_quantity,
          r.fulfilled_quantity AS r_fulfilled_quantity,
          r.neighborhood_label AS r_neighborhood_label,
          r.search_radius_m AS r_search_radius_m,
          r.expires_at AS r_expires_at,
          r.status AS r_status,
          l.id AS l_id,
          l.owner_id AS l_owner_id,
          l.title AS l_title,
          l.description AS l_description,
          l.category AS l_category,
          l.material AS l_material,
          l.quantity AS l_quantity,
          l.condition AS l_condition,
          l.listing_type AS l_listing_type,
          l.public_area_label AS l_public_area_label,
          l.pickup_preference AS l_pickup_preference,
          l.availability_notes AS l_availability_notes,
          l.status AS l_status,
          l.estimated_weight_kg AS l_estimated_weight_kg,
          l.expires_at AS l_expires_at,
          l.created_at AS l_created_at,
          l.updated_at AS l_updated_at,
          ST_Distance(r.approx_location, l.approx_location) AS distance_meters
        FROM public.requests r
        INNER JOIN public.listings l
          ON r.requester_id <> l.owner_id
          AND r.approx_location IS NOT NULL
          AND l.approx_location IS NOT NULL
          AND ST_DWithin(r.approx_location, l.approx_location, r.search_radius_m)
        WHERE r.status IN ('OPEN', 'MATCHED')
          AND r.fulfilled_quantity < r.required_quantity
          AND (r.expires_at IS NULL OR r.expires_at > NOW())
          AND l.status = 'AVAILABLE'
          AND (l.expires_at IS NULL OR l.expires_at > NOW())
          AND ($1::uuid IS NULL OR r.id = $1::uuid)
          AND ($2::uuid IS NULL OR l.id = $2::uuid)
          AND (
            LOWER(r.category) = LOWER(l.category)
            OR LOWER(r.category) LIKE '%' || LOWER(l.category) || '%'
            OR LOWER(l.category) LIKE '%' || LOWER(r.category) || '%'
            OR LOWER(r.title || ' ' || r.description) LIKE '%' || LOWER(COALESCE(l.material, '')) || '%'
            OR LOWER(l.title || ' ' || l.description || ' ' || COALESCE(l.material, '')) LIKE '%' || LOWER(r.category) || '%'
          )
        ORDER BY distance_meters ASC
        LIMIT 100
      `;

      const result = await pg.queryObject<Record<string, unknown>>(sql, [
        requestId ?? null,
        listingId ?? null,
      ]);

      const candidates: CandidateMatch[] = [];
      for (const row of result.rows) {
        const reqRow: RequestRow = {
          id: String(row.r_id),
          requester_id: String(row.r_requester_id),
          title: String(row.r_title),
          description: String(row.r_description ?? ""),
          category: String(row.r_category ?? ""),
          required_quantity: Number(row.r_required_quantity ?? 1),
          fulfilled_quantity: Number(row.r_fulfilled_quantity ?? 0),
          neighborhood_label: String(row.r_neighborhood_label ?? ""),
          search_radius_m: Number(row.r_search_radius_m ?? 2000),
          approx_location: null,
          expires_at: String(row.r_expires_at ?? ""),
          status: String(row.r_status),
        };
        const listingRow: ListingRow = {
          id: String(row.l_id),
          owner_id: String(row.l_owner_id),
          title: String(row.l_title),
          description: String(row.l_description ?? ""),
          category: String(row.l_category ?? ""),
          material: String(row.l_material ?? ""),
          quantity: String(row.l_quantity ?? "1"),
          condition: String(row.l_condition ?? ""),
          listing_type: String(row.l_listing_type ?? "FREE_GIVEAWAY"),
          public_area_label: String(row.l_public_area_label ?? ""),
          pickup_preference: String(row.l_pickup_preference ?? "APARTMENT_GATE"),
          availability_notes: row.l_availability_notes
            ? String(row.l_availability_notes)
            : null,
          status: String(row.l_status),
          estimated_weight_kg:
            row.l_estimated_weight_kg !== null &&
            row.l_estimated_weight_kg !== undefined
              ? Number(row.l_estimated_weight_kg)
              : null,
          approx_location: null,
          expires_at: String(row.l_expires_at ?? ""),
          created_at: String(row.l_created_at ?? ""),
          updated_at: String(row.l_updated_at ?? ""),
        };
        const dist = Number(row.distance_meters ?? 0);
        const score = computeTotalMatchScore(reqRow, listingRow, dist);
        if (score !== null) {
          candidates.push({
            request: reqRow,
            listing: listingRow,
            distanceMeters: dist,
            matchScore: score,
          });
        }
      }
      return candidates;
    } finally {
      await pg.end();
    }
  } catch (err) {
    console.warn("Direct PostGIS query unavailable, using PostgREST spatial fallback:", err);
    return null;
  }
}

async function findCandidatesViaPostgrest(
  serviceClient: SupabaseClient,
  requestId?: string,
  listingId?: string
): Promise<CandidateMatch[]> {
  const nowIso = new Date().toISOString();

  let reqQuery = serviceClient
    .from("requests")
    .select(
      "id, requester_id, title, description, category, required_quantity, fulfilled_quantity, neighborhood_label, search_radius_m, approx_location, expires_at, status"
    )
    .in("status", ["OPEN", "MATCHED"])
    .gt("expires_at", nowIso);

  if (requestId) {
    reqQuery = reqQuery.eq("id", requestId);
  }

  let listingQuery = serviceClient
    .from("listings")
    .select(
      "id, owner_id, title, description, category, material, quantity, condition, listing_type, public_area_label, pickup_preference, availability_notes, status, estimated_weight_kg, approx_location, expires_at, created_at, updated_at"
    )
    .eq("status", "AVAILABLE")
    .gt("expires_at", nowIso);

  if (listingId) {
    listingQuery = listingQuery.eq("id", listingId);
  }

  const [{ data: requestsData, error: reqErr }, { data: listingsData, error: listErr }] =
    await Promise.all([reqQuery.limit(100), listingQuery.limit(250)]);

  if (reqErr) throw reqErr;
  if (listErr) throw listErr;

  const requests = (requestsData ?? []) as RequestRow[];
  const listings = (listingsData ?? []) as ListingRow[];
  const candidates: CandidateMatch[] = [];

  for (const req of requests) {
    if (req.fulfilled_quantity >= req.required_quantity) continue;
    const reqPoint = parsePostgisPoint(req.approx_location);
    if (!reqPoint) continue;

    for (const listing of listings) {
      if (req.requester_id === listing.owner_id) continue;
      const listingPoint = parsePostgisPoint(listing.approx_location);
      if (!listingPoint) continue;

      const distanceMeters = haversineMeters(reqPoint, listingPoint);
      if (distanceMeters > req.search_radius_m) continue;

      const score = computeTotalMatchScore(req, listing, distanceMeters);
      if (score !== null) {
        candidates.push({
          request: req,
          listing,
          distanceMeters,
          matchScore: score,
        });
      }
    }
  }

  candidates.sort((a, b) => b.matchScore - a.matchScore || a.distanceMeters - b.distanceMeters);
  return candidates.slice(0, 100);
}

function stripApproxLocation(listing: ListingRow): Omit<ListingRow, "approx_location"> {
  const { approx_location: _omitted, ...safeListing } = listing;
  return safeListing;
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

  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim() ?? "";
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")?.trim() ?? "";
  const supabaseServiceRoleKey =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim() ?? "";

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
    return jsonResponse(
      {
        error: "SERVICE_UNCONFIGURED",
        message: "Supabase Edge Function credentials are not configured.",
      },
      503
    );
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return jsonResponse(
      { error: "UNAUTHORIZED", message: "Missing Bearer authorization token." },
      401
    );
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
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

  let body: { request_id?: string; listing_id?: string } = {};
  try {
    const raw = await req.text();
    if (raw.trim()) {
      body = JSON.parse(raw);
    }
  } catch {
    return jsonResponse(
      { error: "BAD_REQUEST", message: "Invalid JSON request body." },
      400
    );
  }

  const requestId =
    typeof body.request_id === "string" && body.request_id.trim()
      ? body.request_id.trim()
      : undefined;
  const listingId =
    typeof body.listing_id === "string" && body.listing_id.trim()
      ? body.listing_id.trim()
      : undefined;

  const serviceClient = createClient(supabaseUrl, supabaseServiceRoleKey);

  // Verify caller owns the referenced request or listing when scoped to an ID
  if (requestId) {
    const { data: reqOwnerRow, error: reqOwnerErr } = await serviceClient
      .from("requests")
      .select("id, requester_id")
      .eq("id", requestId)
      .maybeSingle();

    if (reqOwnerErr) {
      return jsonResponse(
        { error: "DATABASE_ERROR", message: "Failed to verify request." },
        500
      );
    }
    if (!reqOwnerRow) {
      return jsonResponse(
        { error: "NOT_FOUND", message: "Community request not found." },
        404
      );
    }
    if (reqOwnerRow.requester_id !== user.id) {
      return jsonResponse(
        { error: "FORBIDDEN", message: "You can only trigger matching for your own request." },
        403
      );
    }
  }

  if (listingId) {
    const { data: listingOwnerRow, error: listingOwnerErr } = await serviceClient
      .from("listings")
      .select("id, owner_id")
      .eq("id", listingId)
      .maybeSingle();

    if (listingOwnerErr) {
      return jsonResponse(
        { error: "DATABASE_ERROR", message: "Failed to verify listing." },
        500
      );
    }
    if (!listingOwnerRow) {
      return jsonResponse(
        { error: "NOT_FOUND", message: "Listing not found." },
        404
      );
    }
    if (listingOwnerRow.owner_id !== user.id) {
      return jsonResponse(
        { error: "FORBIDDEN", message: "You can only trigger matching for your own listing." },
        403
      );
    }
  }

  try {
    const dbUrl = Deno.env.get("SUPABASE_DB_URL")?.trim();
    let candidates: CandidateMatch[] | null = null;

    if (dbUrl) {
      candidates = await findCandidatesWithPostgis(dbUrl, requestId, listingId);
    }

    if (!candidates) {
      candidates = await findCandidatesViaPostgrest(
        serviceClient,
        requestId,
        listingId
      );
    }

    // If caller didn't scope by request_id or listing_id, filter to matches involving caller
    const scopedCandidates =
      !requestId && !listingId
        ? candidates.filter(
            (c) =>
              c.request.requester_id === user.id || c.listing.owner_id === user.id
          )
        : candidates;

    if (scopedCandidates.length === 0) {
      return jsonResponse({ matches: [], notifications_sent: 0 });
    }

    const matchedRequestIds = Array.from(
      new Set(scopedCandidates.map((c) => c.request.id))
    );

    const { data: existingMatches, error: existingErr } = await serviceClient
      .from("request_matches")
      .select("id, request_id, listing_id, match_score, status, created_at")
      .in("request_id", matchedRequestIds);

    if (existingErr) {
      throw existingErr;
    }

    const existingMap = new Map<
      string,
      { id: string; status: string; created_at: string }
    >();
    for (const row of existingMatches ?? []) {
      existingMap.set(`${row.request_id}:${row.listing_id}`, {
        id: row.id,
        status: row.status,
        created_at: row.created_at,
      });
    }

    const upsertRows = scopedCandidates
      .filter((c) => {
        const existing = existingMap.get(`${c.request.id}:${c.listing.id}`);
        return !existing || existing.status === "PENDING";
      })
      .map((c) => ({
        request_id: c.request.id,
        listing_id: c.listing.id,
        match_score: c.matchScore,
        status: "PENDING",
      }));

    const upsertedMap = new Map<
      string,
      { id: string; request_id: string; listing_id: string; match_score: number; status: string; created_at: string }
    >();

    if (upsertRows.length > 0) {
      const { data: upsertedData, error: upsertErr } = await serviceClient
        .from("request_matches")
        .upsert(upsertRows, { onConflict: "request_id,listing_id" })
        .select("id, request_id, listing_id, match_score, status, created_at");

      if (upsertErr) {
        throw upsertErr;
      }

      for (const row of upsertedData ?? []) {
        upsertedMap.set(`${row.request_id}:${row.listing_id}`, row);
      }
    }

    const newlyDiscovered = scopedCandidates.filter(
      (c) => !existingMap.has(`${c.request.id}:${c.listing.id}`)
    );

    const notificationsToInsert: Array<{
      user_id: string;
      type: string;
      title: string;
      body: string;
      data: Record<string, unknown>;
    }> = [];

    for (const match of newlyDiscovered) {
      const key = `${match.request.id}:${match.listing.id}`;
      const matchRow = upsertedMap.get(key);
      const approxMeters = roundDistanceTo100m(match.distanceMeters);

      notificationsToInsert.push({
        user_id: match.request.requester_id,
        type: "REQUEST_MATCH",
        title: "Nearby item matches your request",
        body: `"${match.listing.title}" near ${match.listing.public_area_label} matches "${match.request.title}".`,
        data: {
          request_id: match.request.id,
          listing_id: match.listing.id,
          match_id: matchRow?.id ?? null,
          match_score: match.matchScore,
          approx_distance_meters: approxMeters,
        },
      });

      notificationsToInsert.push({
        user_id: match.listing.owner_id,
        type: "LISTING_MATCHED_REQUEST",
        title: "A neighbor needs an item you listed",
        body: `Your listing "${match.listing.title}" matches "${match.request.title}" in ${match.request.neighborhood_label}.`,
        data: {
          request_id: match.request.id,
          listing_id: match.listing.id,
          match_id: matchRow?.id ?? null,
          match_score: match.matchScore,
          approx_distance_meters: approxMeters,
        },
      });
    }

    let notificationsSent = 0;
    if (notificationsToInsert.length > 0) {
      const { error: notifErr } = await serviceClient
        .from("notifications")
        .insert(notificationsToInsert);

      if (notifErr) {
        throw notifErr;
      }
      notificationsSent = notificationsToInsert.length;
    }

    // Mark OPEN requests that received matches as MATCHED
    const openRequestsMatched = Array.from(
      new Set(
        scopedCandidates
          .filter((c) => c.request.status === "OPEN")
          .map((c) => c.request.id)
      )
    );
    if (openRequestsMatched.length > 0) {
      await serviceClient
        .from("requests")
        .update({ status: "MATCHED" })
        .in("id", openRequestsMatched)
        .eq("status", "OPEN");
    }

    const matchDtos: RequestMatchDTO[] = scopedCandidates.map((c) => {
      const key = `${c.request.id}:${c.listing.id}`;
      const upserted = upsertedMap.get(key);
      const existing = existingMap.get(key);
      return {
        id: upserted?.id ?? existing?.id ?? "",
        request_id: c.request.id,
        listing_id: c.listing.id,
        match_score: upserted?.match_score ?? c.matchScore,
        status: (upserted?.status ?? existing?.status ?? "PENDING") as
          | "PENDING"
          | "ACCEPTED"
          | "DISMISSED",
        created_at: upserted?.created_at ?? existing?.created_at ?? new Date().toISOString(),
        approx_distance_meters: roundDistanceTo100m(c.distanceMeters),
        listing: stripApproxLocation(c.listing),
      };
    });

    return jsonResponse({
      matches: matchDtos,
      notifications_sent: notificationsSent,
    });
  } catch (err) {
    console.error("match-requests error:", err);
    return jsonResponse(
      {
        error: "MATCH_REQUESTS_FAILED",
        message: "Unable to match community requests at this time.",
      },
      500
    );
  }
});
