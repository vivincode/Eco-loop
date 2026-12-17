import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { SupabaseClient } from "@supabase/supabase-js";
import {
  AccountType,
  Achievement,
  AppNotification,
  ChatMessage,
  CommunityRequest,
  Conversation,
  EcoTransaction,
  ImpactSummary,
  Listing,
  ListingImage,
  RequestMatch,
  RequestStatus,
  RewardCatalogItem,
  RewardRedemption,
  SearchRadiusMeters,
} from "@/types/domain";
import { requireSupabase } from "@/services/supabase";
import {
  EdgeFunctionError,
  ServiceUnconfiguredError,
  getReadableErrorMessage,
} from "@/services/errors";
import { snapToApproximateGrid } from "@/utils/privacy";
import {
  createRequestSchema,
  reportDisputeSchema,
} from "@/utils/validators";

const EPA_WARM_COMPOSITE_REUSE_FACTOR = 2.1;

export interface FetchOpenRequestsParams {
  category?: string;
  searchQuery?: string;
  includeMine?: boolean;
  statuses?: RequestStatus[];
  userLat?: number;
  userLng?: number;
  maxDistanceMeters?: SearchRadiusMeters;
}

export interface CreateCommunityRequestInput {
  title: string;
  description: string;
  category: string;
  requiredQuantity: number;
  neighborhoodLabel: string;
  searchRadiusM: SearchRadiusMeters;
  expiresInDays: number;
  latitude: number;
  longitude: number;
}

export interface CreateCommunityRequestResult {
  request: CommunityRequest;
  matchesCount: number;
  notificationsSent: number;
  matchTriggered: boolean;
}

export interface GetOrCreateConversationParams {
  ownerId: string;
  participantId?: string;
  listingId?: string | null;
  transactionId?: string | null;
  requestId?: string | null;
}

export interface PushRegistrationResult {
  registered: boolean;
  token: string | null;
  status:
    | "registered"
    | "unauthenticated"
    | "unconfigured"
    | "permission_denied"
    | "unavailable";
  reason?: string;
}

export interface SubmitReportInput {
  targetType: "listing" | "transaction" | "user" | "message" | "request";
  targetId: string;
  transactionId?: string | null;
  reason: string;
  details: string;
}

export interface ReportRecord {
  id: string;
  reporter_id: string;
  target_type: string;
  target_id: string;
  transaction_id: string | null;
  reason: string;
  details: string;
  status: string;
  created_at: string;
}

interface RawRequestRow {
  id: string;
  requester_id: string;
  title: string;
  description: string;
  category: string;
  required_quantity: number;
  fulfilled_quantity: number;
  neighborhood_label: string;
  search_radius_m: SearchRadiusMeters;
  approx_location?: unknown;
  expires_at: string;
  status: RequestStatus;
  created_at: string;
}

async function requireAuthenticatedUser(supabase: SupabaseClient) {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) {
    throw new Error("Authentication required. Please sign in to continue.");
  }
  return user;
}

async function invokeEdgeFunction<TResponse>(
  supabase: SupabaseClient,
  functionName: string,
  body: Record<string, unknown>
): Promise<TResponse> {
  const { data, error } = await supabase.functions.invoke<TResponse>(
    functionName,
    { body }
  );

  if (error) {
    let code = "EDGE_FUNCTION_ERROR";
    let message = error.message || `Failed to invoke ${functionName}`;
    let status = 500;

    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === "function") {
      status = context.status || status;
      try {
        const parsed = (await context.json()) as {
          error?: string;
          message?: string;
        };
        if (parsed?.error) code = parsed.error;
        if (parsed?.message) message = parsed.message;
      } catch {
        // Ignore non-JSON error body
      }
    }

    if (code === "SERVICE_UNCONFIGURED" || status === 503) {
      throw new ServiceUnconfiguredError(functionName, [
        "SUPABASE_SERVICE_ROLE_KEY",
      ]);
    }
    throw new EdgeFunctionError(code, message, status);
  }

  if (data === null || data === undefined) {
    throw new EdgeFunctionError(
      "EMPTY_RESPONSE",
      `Empty response returned by ${functionName}`,
      502
    );
  }

  return data;
}

function sanitizePostgrestFilterTerm(value: string): string {
  return value.replace(/[,()%*]/g, " ").trim();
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
    const wktMatch =
      /^SRID=\d+;POINT\(\s*([+-]?\d+(?:\.\d+)?)\s+([+-]?\d+(?:\.\d+)?)\s*\)$/i.exec(
        trimmed
      ) ??
      /^POINT\(\s*([+-]?\d+(?:\.\d+)?)\s+([+-]?\d+(?:\.\d+)?)\s*\)$/i.exec(
        trimmed
      );
    if (wktMatch) {
      return {
        longitude: Number(wktMatch[1]),
        latitude: Number(wktMatch[2]),
      };
    }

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
        const offset = hasSrid ? 9 : 5;
        if (bytes.length >= offset + 16) {
          const longitude = view.getFloat64(offset, littleEndian);
          const latitude = view.getFloat64(offset + 8, littleEndian);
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
  const earthRadiusM = 6371000;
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
  return 2 * earthRadiusM * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function mapRequestRowToDto(
  row: RawRequestRow,
  profileMap: Map<string, { full_name: string; account_type: AccountType }>,
  userCoords?: { latitude: number; longitude: number } | null
): CommunityRequest {
  let approxDistanceMeters: number | null = null;
  if (userCoords) {
    const point = parsePostgisPoint(row.approx_location);
    if (point) {
      const rawMeters = haversineMeters(userCoords, point);
      approxDistanceMeters = Math.round(rawMeters / 100) * 100;
    }
  }

  const profile = profileMap.get(row.requester_id);
  return {
    id: row.id,
    requester_id: row.requester_id,
    requester_name: profile?.full_name,
    requester_account_type: profile?.account_type,
    title: row.title,
    description: row.description,
    category: row.category,
    required_quantity: row.required_quantity,
    fulfilled_quantity: row.fulfilled_quantity,
    neighborhood_label: row.neighborhood_label,
    search_radius_m: row.search_radius_m,
    approx_distance_meters: approxDistanceMeters,
    expires_at: row.expires_at,
    status: row.status,
    created_at: row.created_at,
  };
}

// ============================================================================
// 1. IN-NEED COMMUNITY REQUESTS
// ============================================================================

export async function fetchOpenRequests(
  params: FetchOpenRequestsParams = {}
): Promise<CommunityRequest[]> {
  const supabase = requireSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const userCoords =
    typeof params.userLat === "number" && typeof params.userLng === "number"
      ? { latitude: params.userLat, longitude: params.userLng }
      : null;

  if (userCoords && params.maxDistanceMeters && !params.includeMine) {
    const { data: geoRows, error: geoError } = await supabase.rpc(
      "nearby_requests_geo",
      {
        lat: userCoords.latitude,
        lng: userCoords.longitude,
        radius_m: params.maxDistanceMeters,
        p_category:
          params.category && params.category !== "ALL" ? params.category : null,
      }
    );
    if (geoError) throw geoError;
    let items = (geoRows ?? []) as CommunityRequest[];
    if (params.searchQuery?.trim()) {
      const q = params.searchQuery.trim().toLowerCase();
      items = items.filter((item) =>
        `${item.title} ${item.description} ${item.category} ${item.neighborhood_label}`
          .toLowerCase()
          .includes(q)
      );
    }
    return items;
  }

  const statuses = params.statuses ?? ["OPEN", "MATCHED"];
  const nowIso = new Date().toISOString();
  const useOwnTable = Boolean(params.includeMine && user);
  const sourceTable: string = useOwnTable ? "requests" : "public_requests";
  const selectColumns: string = useOwnTable
    ? "id, requester_id, title, description, category, required_quantity, fulfilled_quantity, neighborhood_label, search_radius_m, expires_at, status, created_at"
    : "id, requester_id, requester_name, requester_account_type, title, description, category, required_quantity, fulfilled_quantity, neighborhood_label, search_radius_m, expires_at, status, created_at";

  let query = supabase
    .from(sourceTable)
    .select(selectColumns)
    .in("status", statuses)
    .gt("expires_at", nowIso)
    .order("created_at", { ascending: false })
    .limit(60);

  if (useOwnTable && user) {
    query = query.eq("requester_id", user.id);
  }

  if (params.category && params.category !== "ALL") {
    query = query.eq("category", params.category);
  }

  if (params.searchQuery?.trim()) {
    const safeTerm = sanitizePostgrestFilterTerm(params.searchQuery);
    if (safeTerm) {
      query = query.or(
        `title.ilike.%${safeTerm}%,description.ilike.%${safeTerm}%,category.ilike.%${safeTerm}%,neighborhood_label.ilike.%${safeTerm}%`
      );
    }
  }

  const { data, error } = await query;
  if (error) throw error;

  const rows = (data ?? []) as unknown as Array<
    RawRequestRow & { requester_name?: string; requester_account_type?: AccountType }
  >;
  if (rows.length === 0) return [];

  const profileMap = new Map<
    string,
    { full_name: string; account_type: AccountType }
  >();
  if (useOwnTable) {
    const requesterIds = Array.from(new Set(rows.map((r) => r.requester_id)));
    const { data: profilesData } = await supabase
      .from("public_profiles")
      .select("id, full_name, account_type")
      .in("id", requesterIds);
    for (const profile of profilesData ?? []) {
      profileMap.set(profile.id, {
        full_name: profile.full_name,
        account_type: profile.account_type as AccountType,
      });
    }
  } else {
    for (const row of rows) {
      if (row.requester_name && row.requester_account_type) {
        profileMap.set(row.requester_id, {
          full_name: row.requester_name,
          account_type: row.requester_account_type,
        });
      }
    }
  }

  return rows.map((row) => mapRequestRowToDto(row, profileMap, null));
}

export async function createCommunityRequest(
  input: CreateCommunityRequestInput
): Promise<CreateCommunityRequestResult> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const validated = createRequestSchema.parse({
    title: input.title,
    description: input.description,
    category: input.category,
    requiredQuantity: input.requiredQuantity,
    neighborhoodLabel: input.neighborhoodLabel,
    searchRadiusM: input.searchRadiusM,
    expiresInDays: input.expiresInDays,
  });

  const snapped = snapToApproximateGrid(input.latitude, input.longitude);
  const expiresAt = new Date(
    Date.now() + validated.expiresInDays * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data, error } = await supabase
    .from("requests")
    .insert({
      requester_id: user.id,
      title: validated.title,
      description: validated.description,
      category: validated.category,
      required_quantity: validated.requiredQuantity,
      fulfilled_quantity: 0,
      neighborhood_label: validated.neighborhoodLabel,
      search_radius_m: validated.searchRadiusM,
      approx_location: `POINT(${snapped.longitude} ${snapped.latitude})`,
      expires_at: expiresAt,
      status: "OPEN",
    })
    .select(
      "id, requester_id, title, description, category, required_quantity, fulfilled_quantity, neighborhood_label, search_radius_m, expires_at, status, created_at"
    )
    .single();

  if (error) throw error;

  const createdRow = data as RawRequestRow;
  let matchesCount = 0;
  let notificationsSent = 0;
  let matchTriggered = false;

  try {
    const matchRes = await invokeEdgeFunction<{
      matches: RequestMatch[];
      notifications_sent: number;
    }>(supabase, "match-requests", { request_id: createdRow.id });
    matchesCount = matchRes.matches?.length ?? 0;
    notificationsSent = matchRes.notifications_sent ?? 0;
    matchTriggered = true;
  } catch (err) {
    // Request creation remains persisted even if Edge Function matching is temporarily unavailable
    console.warn("match-requests trigger failed:", getReadableErrorMessage(err));
  }

  return {
    request: mapRequestRowToDto(createdRow, new Map(), null),
    matchesCount,
    notificationsSent,
    matchTriggered,
  };
}

export async function fetchRequestMatches(
  requestId: string
): Promise<RequestMatch[]> {
  const supabase = requireSupabase();
  await requireAuthenticatedUser(supabase);

  const { data: matchRows, error } = await supabase
    .from("request_matches")
    .select("id, request_id, listing_id, match_score, status, created_at")
    .eq("request_id", requestId)
    .order("match_score", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  const matches = (matchRows ?? []) as RequestMatch[];
  if (matches.length === 0) return [];

  const listingIds = Array.from(new Set(matches.map((m) => m.listing_id)));
  const { data: listingsData, error: listingsErr } = await supabase
    .from("listings")
    .select(
      "id, owner_id, scan_id, title, description, category, material, quantity, condition, listing_type, public_area_label, pickup_preference, availability_notes, status, estimated_weight_kg, expires_at, created_at, updated_at"
    )
    .in("id", listingIds);

  if (listingsErr) throw listingsErr;

  const ownerIds = Array.from(
    new Set((listingsData ?? []).map((l: { owner_id: string }) => l.owner_id))
  );
  const [{ data: ownerProfiles }, { data: listingImages }] = await Promise.all([
    ownerIds.length > 0
      ? supabase
          .from("public_profiles")
          .select("id, full_name, account_type")
          .in("id", ownerIds)
      : Promise.resolve({ data: [] }),
    supabase
      .from("listing_images")
      .select("id, listing_id, storage_path, sort_order")
      .in("listing_id", listingIds)
      .order("sort_order", { ascending: true }),
  ]);

  const ownerMap = new Map<
    string,
    { full_name: string; account_type: AccountType }
  >();
  for (const owner of ownerProfiles ?? []) {
    ownerMap.set(owner.id, {
      full_name: owner.full_name,
      account_type: owner.account_type as AccountType,
    });
  }

  const imagesByListing = new Map<string, ListingImage[]>();
  for (const img of listingImages ?? []) {
    let signedUrl: string | null = null;
    if (img.storage_path) {
      const { data: signed } = await supabase.storage
        .from("listing-images")
        .createSignedUrl(img.storage_path, 3600);
      signedUrl = signed?.signedUrl ?? null;
    }
    const existing = imagesByListing.get(img.listing_id) ?? [];
    existing.push({
      id: img.id,
      listing_id: img.listing_id,
      storage_path: img.storage_path,
      signed_url: signedUrl,
      sort_order: img.sort_order,
    });
    imagesByListing.set(img.listing_id, existing);
  }

  const listingMap = new Map<string, Listing>();
  for (const row of listingsData ?? []) {
    const owner = ownerMap.get(row.owner_id);
    listingMap.set(row.id, {
      ...(row as Omit<Listing, "owner_name" | "owner_account_type" | "images">),
      owner_name: owner?.full_name,
      owner_account_type: owner?.account_type,
      images: imagesByListing.get(row.id) ?? [],
    });
  }

  return matches.map((m) => ({
    ...m,
    listing: listingMap.get(m.listing_id),
  }));
}

export async function updateRequestMatchStatus(
  matchId: string,
  status: "ACCEPTED" | "DISMISSED"
): Promise<RequestMatch> {
  const supabase = requireSupabase();
  await requireAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("request_matches")
    .update({ status })
    .eq("id", matchId)
    .select("id, request_id, listing_id, match_score, status, created_at")
    .single();

  if (error) throw error;
  return data as RequestMatch;
}

export async function cancelCommunityRequest(
  requestId: string
): Promise<CommunityRequest> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("requests")
    .update({ status: "CANCELLED" })
    .eq("id", requestId)
    .eq("requester_id", user.id)
    .in("status", ["OPEN", "MATCHED"])
    .select(
      "id, requester_id, title, description, category, required_quantity, fulfilled_quantity, neighborhood_label, search_radius_m, expires_at, status, created_at"
    )
    .single();

  if (error) throw error;
  return mapRequestRowToDto(data as RawRequestRow, new Map(), null);
}

// ============================================================================
// 2. REAL-TIME MESSAGING
// ============================================================================

async function enrichConversations(
  supabase: SupabaseClient,
  userId: string,
  rows: Conversation[]
): Promise<Conversation[]> {
  if (rows.length === 0) return [];

  const otherPartyIds = Array.from(
    new Set(
      rows.map((c) => (c.owner_id === userId ? c.participant_id : c.owner_id))
    )
  );
  const listingIds = Array.from(
    new Set(rows.map((c) => c.listing_id).filter((id): id is string => Boolean(id)))
  );
  const requestIds = Array.from(
    new Set(rows.map((c) => c.request_id).filter((id): id is string => Boolean(id)))
  );
  const conversationIds = rows.map((c) => c.id);

  const [profilesRes, listingsRes, requestsRes, messagesRes] = await Promise.all([
    otherPartyIds.length > 0
      ? supabase.from("public_profiles").select("id, full_name").in("id", otherPartyIds)
      : Promise.resolve({ data: [] }),
    listingIds.length > 0
      ? supabase.from("listings").select("id, title").in("id", listingIds)
      : Promise.resolve({ data: [] }),
    requestIds.length > 0
      ? supabase.from("public_requests").select("id, title").in("id", requestIds)
      : Promise.resolve({ data: [] }),
    supabase
      .from("messages")
      .select("id, conversation_id, body, created_at")
      .in("conversation_id", conversationIds)
      .order("created_at", { ascending: false })
      .limit(Math.max(50, conversationIds.length * 3)),
  ]);

  const nameMap = new Map<string, string>();
  for (const p of profilesRes.data ?? []) {
    nameMap.set(p.id, p.full_name);
  }

  const listingTitleMap = new Map<string, string>();
  for (const l of listingsRes.data ?? []) {
    listingTitleMap.set(l.id, l.title);
  }

  const requestTitleMap = new Map<string, string>();
  for (const r of requestsRes.data ?? []) {
    requestTitleMap.set(r.id, r.title);
  }

  const lastMessageMap = new Map<string, string>();
  for (const msg of messagesRes.data ?? []) {
    if (!lastMessageMap.has(msg.conversation_id)) {
      lastMessageMap.set(msg.conversation_id, msg.body);
    }
  }

  return rows.map((conv) => {
    const otherId = conv.owner_id === userId ? conv.participant_id : conv.owner_id;
    const contextTitle = conv.listing_id
      ? listingTitleMap.get(conv.listing_id)
      : conv.request_id
      ? requestTitleMap.get(conv.request_id)
      : undefined;

    return {
      ...conv,
      other_party_name: nameMap.get(otherId) ?? "EcoLoop Neighbor",
      listing_title: contextTitle,
      last_message: lastMessageMap.get(conv.id) ?? null,
    };
  });
}

export async function fetchConversations(): Promise<Conversation[]> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("conversations")
    .select(
      "id, listing_id, transaction_id, request_id, owner_id, participant_id, created_at, updated_at"
    )
    .or(`owner_id.eq.${user.id},participant_id.eq.${user.id}`)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return enrichConversations(supabase, user.id, (data ?? []) as Conversation[]);
}

export async function getOrCreateConversation(
  params: GetOrCreateConversationParams
): Promise<Conversation> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const ownerId = params.ownerId;
  const participantId = params.participantId ?? user.id;

  if (ownerId === participantId) {
    throw new Error("You cannot start a conversation with yourself.");
  }
  if (user.id !== ownerId && user.id !== participantId) {
    throw new Error("You must be a participant in this conversation.");
  }

  let existingQuery = supabase
    .from("conversations")
    .select(
      "id, listing_id, transaction_id, request_id, owner_id, participant_id, created_at, updated_at"
    )
    .or(
      `and(owner_id.eq.${ownerId},participant_id.eq.${participantId}),and(owner_id.eq.${participantId},participant_id.eq.${ownerId})`
    );

  if (params.transactionId) {
    existingQuery = existingQuery.eq("transaction_id", params.transactionId);
  } else if (params.listingId) {
    existingQuery = existingQuery.eq("listing_id", params.listingId);
  } else if (params.requestId) {
    existingQuery = existingQuery.eq("request_id", params.requestId);
  }

  const { data: existingList, error: existingErr } = await existingQuery.limit(1);
  if (existingErr) throw existingErr;

  if (existingList && existingList.length > 0) {
    const enriched = await enrichConversations(
      supabase,
      user.id,
      [existingList[0] as Conversation]
    );
    return enriched[0];
  }

  const { data: created, error: insertErr } = await supabase
    .from("conversations")
    .insert({
      owner_id: ownerId,
      participant_id: participantId,
      listing_id: params.listingId ?? null,
      transaction_id: params.transactionId ?? null,
      request_id: params.requestId ?? null,
    })
    .select(
      "id, listing_id, transaction_id, request_id, owner_id, participant_id, created_at, updated_at"
    )
    .single();

  if (insertErr) throw insertErr;
  const enriched = await enrichConversations(
    supabase,
    user.id,
    [created as Conversation]
  );
  return enriched[0];
}

export async function fetchMessages(
  conversationId: string
): Promise<ChatMessage[]> {
  const supabase = requireSupabase();
  await requireAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("messages")
    .select("id, conversation_id, sender_id, body, read_at, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as ChatMessage[];
}

export async function sendMessage(
  conversationId: string,
  body: string
): Promise<ChatMessage> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const trimmed = body.trim();
  if (!trimmed) {
    throw new Error("Message cannot be empty.");
  }
  if (trimmed.length > 2000) {
    throw new Error("Message must be 2000 characters or fewer.");
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      body: trimmed,
    })
    .select("id, conversation_id, sender_id, body, read_at, created_at")
    .single();

  if (error) throw error;

  await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);

  return data as ChatMessage;
}

export async function markMessagesRead(
  conversationId: string
): Promise<number> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .neq("sender_id", user.id)
    .is("read_at", null)
    .select("id");

  if (error) throw error;
  return data?.length ?? 0;
}

export function subscribeToConversation(
  conversationId: string,
  onMessage: (message: ChatMessage, eventType: "INSERT" | "UPDATE") => void
): () => void {
  const supabase = requireSupabase();
  const channelName = `conversation:${conversationId}:${Date.now()}`;

  const channel = supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload: { eventType: string; new: unknown }) => {
        if (payload.eventType === "INSERT" || payload.eventType === "UPDATE") {
          const row = payload.new as ChatMessage | undefined;
          if (row && row.id) {
            onMessage(row, payload.eventType);
          }
        }
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

// ============================================================================
// 3. NOTIFICATIONS & ANDROID PUSH TOKEN REGISTRATION
// ============================================================================

export async function fetchNotifications(): Promise<AppNotification[]> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("notifications")
    .select("id, user_id, type, title, body, data, read_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw error;
  return (data ?? []) as AppNotification[];
}

export async function markNotificationRead(
  id: string
): Promise<AppNotification> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, user_id, type, title, body, data, read_at, created_at")
    .single();

  if (error) throw error;
  return data as AppNotification;
}

export function subscribeToUserNotifications(
  userId: string,
  onNotification: (notification: AppNotification) => void
): () => void {
  const supabase = requireSupabase();
  const channel = supabase
    .channel(`notifications:${userId}:${Date.now()}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      (payload: { new: unknown }) => {
        const row = payload.new as AppNotification | undefined;
        if (row && row.id) {
          onNotification(row);
        }
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function registerAndroidPushToken(): Promise<PushRegistrationResult> {
  const supabase = requireSupabase();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      registered: false,
      token: null,
      status: "unauthenticated",
      reason: "Sign in before registering push notifications.",
    };
  }

  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ??
    Constants?.easConfig?.projectId;

  if (!projectId || typeof projectId !== "string" || !projectId.trim()) {
    return {
      registered: false,
      token: null,
      status: "unconfigured",
      reason:
        "Expo EAS projectId is not configured in app.json. In-app notifications remain active.",
    };
  }

  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("ecoloop-default", {
        name: "EcoLoop Alerts",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    const existingPerms = await Notifications.getPermissionsAsync();
    let finalStatus = existingPerms.status;
    if (finalStatus !== "granted") {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }

    if (finalStatus !== "granted") {
      return {
        registered: false,
        token: null,
        status: "permission_denied",
        reason: "Notification permission was denied on this device.",
      };
    }

    const tokenResult = await Notifications.getExpoPushTokenAsync({
      projectId: projectId.trim(),
    });
    const token = tokenResult?.data?.trim();

    if (!token) {
      return {
        registered: false,
        token: null,
        status: "unavailable",
        reason: "Push provider did not return a valid device token.",
      };
    }

    const { error: updateErr } = await supabase
      .from("profiles")
      .update({
        expo_push_token: token,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (updateErr) throw updateErr;

    return {
      registered: true,
      token,
      status: "registered",
    };
  } catch (err) {
    // Gracefully handle missing FCM google-services.json or simulator limitations without faking tokens
    return {
      registered: false,
      token: null,
      status: "unavailable",
      reason: getReadableErrorMessage(err),
    };
  }
}

// ============================================================================
// 4. ECO-KARMA & REWARDS
// ============================================================================

export function computeEcoKarmaBalance(transactions: EcoTransaction[]): number {
  return transactions.reduce((sum, tx) => sum + Number(tx.points_delta || 0), 0);
}

export async function fetchEcoTransactions(): Promise<EcoTransaction[]> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("eco_transactions")
    .select(
      "id, user_id, transaction_id, tx_type, points_delta, estimated_weight_kg, idempotency_key, metadata, created_at"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as EcoTransaction[];
}

export async function fetchAchievements(): Promise<Achievement[]> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const [{ data: catalog, error: catErr }, { data: unlocked, error: unlErr }] =
    await Promise.all([
      supabase
        .from("achievements")
        .select(
          "id, code, title, description, metric_key, threshold, badge_icon"
        )
        .order("threshold", { ascending: true }),
      supabase
        .from("user_achievements")
        .select("achievement_id, unlocked_at")
        .eq("user_id", user.id),
    ]);

  if (catErr) throw catErr;
  if (unlErr) throw unlErr;

  const unlockedMap = new Map<string, string>();
  for (const row of unlocked ?? []) {
    unlockedMap.set(row.achievement_id, row.unlocked_at);
  }

  return ((catalog ?? []) as Achievement[]).map((item) => ({
    ...item,
    unlocked_at: unlockedMap.get(item.id) ?? null,
  }));
}

export async function fetchRewardCatalog(): Promise<RewardCatalogItem[]> {
  const supabase = requireSupabase();

  const { data, error } = await supabase
    .from("reward_catalog")
    .select(
      "id, title, partner_name, description, points_cost, stock_remaining, active"
    )
    .eq("active", true)
    .order("points_cost", { ascending: true });

  if (error) throw error;
  return (data ?? []) as RewardCatalogItem[];
}

export async function fetchRewardRedemptions(): Promise<RewardRedemption[]> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("reward_redemptions")
    .select(
      "id, user_id, reward_id, eco_transaction_id, voucher_code, status, created_at"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  const redemptions = (data ?? []) as RewardRedemption[];
  if (redemptions.length === 0) return [];

  const rewardIds = Array.from(new Set(redemptions.map((r) => r.reward_id)));
  const { data: rewardsData } = await supabase
    .from("reward_catalog")
    .select(
      "id, title, partner_name, description, points_cost, stock_remaining, active"
    )
    .in("id", rewardIds);

  const rewardMap = new Map<string, RewardCatalogItem>();
  for (const reward of rewardsData ?? []) {
    rewardMap.set(reward.id, reward as RewardCatalogItem);
  }

  return redemptions.map((item) => ({
    ...item,
    reward: rewardMap.get(item.reward_id),
  }));
}

export async function redeemReward(rewardId: string): Promise<{
  redemption: RewardRedemption;
  new_balance: number;
}> {
  const supabase = requireSupabase();
  await requireAuthenticatedUser(supabase);

  return invokeEdgeFunction<{
    redemption: RewardRedemption;
    new_balance: number;
  }>(supabase, "redeem-reward", { reward_id: rewardId });
}

// ============================================================================
// 5. REAL ENVIRONMENTAL IMPACT (MEASURED VS. ESTIMATED)
// ============================================================================

export async function fetchImpactSummary(): Promise<ImpactSummary> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const [
    completedTxRes,
    ecoTxRes,
    activeListingsAggRes,
    completedListingsAggRes,
    completedTxAggRes,
  ] = await Promise.all([
    supabase
      .from("pickup_transactions")
      .select("id, listing_id, owner_id, claimer_id, status, completed_at")
      .eq("status", "COMPLETED")
      .or(`owner_id.eq.${user.id},claimer_id.eq.${user.id}`),
    supabase
      .from("eco_transactions")
      .select("id, transaction_id, tx_type, points_delta, estimated_weight_kg")
      .eq("user_id", user.id),
    supabase
      .from("listings")
      .select("id", { count: "exact", head: true })
      .eq("status", "AVAILABLE"),
    supabase
      .from("listings")
      .select("id", { count: "exact", head: true })
      .eq("status", "COMPLETED"),
    supabase
      .from("pickup_transactions")
      .select("id", { count: "exact", head: true })
      .eq("status", "COMPLETED"),
  ]);

  if (completedTxRes.error) throw completedTxRes.error;
  if (ecoTxRes.error) throw ecoTxRes.error;

  const completedTransactions = (completedTxRes.data ?? []) as Array<{
    id: string;
    listing_id: string;
    owner_id: string;
    claimer_id: string;
    status: string;
    completed_at: string | null;
  }>;
  const ecoTransactions = (ecoTxRes.data ?? []) as Array<{
    id: string;
    transaction_id: string | null;
    tx_type: EcoTransaction["tx_type"];
    points_delta: number;
    estimated_weight_kg: number | null;
  }>;

  const completedListingIds = Array.from(
    new Set(completedTransactions.map((t) => t.listing_id))
  );
  const listingWeightMap = new Map<string, number>();

  if (completedListingIds.length > 0) {
    const { data: completedListingsData, error: listingsErr } = await supabase
      .from("listings")
      .select("id, estimated_weight_kg")
      .in("id", completedListingIds);

    if (listingsErr) throw listingsErr;
    for (const row of completedListingsData ?? []) {
      const weight = Number(row.estimated_weight_kg);
      if (Number.isFinite(weight) && weight > 0) {
        listingWeightMap.set(row.id, weight);
      }
    }
  }

  const verifiedWeightByTxId = new Map<string, number>();
  let standaloneDiversionWeightKg = 0;

  for (const ecoTx of ecoTransactions) {
    if (
      ecoTx.tx_type === "REWARD_REDEMPTION" ||
      ecoTx.tx_type === "REVERSAL"
    ) {
      continue;
    }
    const weight = Number(ecoTx.estimated_weight_kg);
    if (!Number.isFinite(weight) || weight <= 0) continue;

    if (ecoTx.transaction_id) {
      verifiedWeightByTxId.set(ecoTx.transaction_id, weight);
    } else if (ecoTx.tx_type === "VERIFIED_DIVERSION") {
      standaloneDiversionWeightKg += weight;
    }
  }

  let measuredWasteDivertedKg = standaloneDiversionWeightKg;
  for (const tx of completedTransactions) {
    const verifiedTxWeight = verifiedWeightByTxId.get(tx.id);
    if (verifiedTxWeight !== undefined) {
      measuredWasteDivertedKg += verifiedTxWeight;
      continue;
    }
    const listingWeight = listingWeightMap.get(tx.listing_id);
    if (listingWeight !== undefined) {
      measuredWasteDivertedKg += listingWeight;
    }
  }

  const roundedWasteDivertedKg = Math.round(measuredWasteDivertedKg * 100) / 100;
  const estimatedCo2AvoidedKg =
    Math.round(
      roundedWasteDivertedKg * EPA_WARM_COMPOSITE_REUSE_FACTOR * 100
    ) / 100;

  const neighborhoodActiveListings = activeListingsAggRes.count ?? 0;
  const neighborhoodCompletedExchanges = Math.max(
    completedTxAggRes.count ?? 0,
    completedListingsAggRes.count ?? 0
  );

  return {
    measured_items_reused: completedTransactions.length,
    measured_completed_exchanges: completedTransactions.length,
    measured_waste_diverted_kg: roundedWasteDivertedKg,
    estimated_co2_avoided_kg: estimatedCo2AvoidedKg,
    neighborhood_active_listings: neighborhoodActiveListings,
    neighborhood_completed_exchanges: neighborhoodCompletedExchanges,
    methodology_note:
      "Measured metrics (items reused, completed exchanges, and waste diverted kg) are summed strictly from your completed pickup_transactions (status = 'COMPLETED') and verified eco_transactions records. Estimated CO2e avoided is an estimate calculated as measured_waste_diverted_kg * 2.1 kg CO2e/kg using the EPA WARM composite material reuse factor; actual avoided emissions vary by material and displacement.",
  };
}

// ============================================================================
// 6. REPORTS / DISPUTES
// ============================================================================

export async function submitReport(
  input: SubmitReportInput
): Promise<ReportRecord> {
  const supabase = requireSupabase();
  const user = await requireAuthenticatedUser(supabase);

  const validated = reportDisputeSchema.parse({
    reason: input.reason,
    details: input.details,
  });

  const { data, error } = await supabase
    .from("reports")
    .insert({
      reporter_id: user.id,
      target_type: input.targetType.toUpperCase(),
      target_id: input.targetId,
      transaction_id: input.transactionId ?? null,
      reason: validated.reason,
      details: validated.details,
      status: "OPEN",
    })
    .select(
      "id, reporter_id, target_type, target_id, transaction_id, reason, details, status, created_at"
    )
    .single();

  if (error) throw error;
  return data as ReportRecord;
}
