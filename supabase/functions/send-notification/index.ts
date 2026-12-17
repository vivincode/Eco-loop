import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EXPO_TOKEN_REGEX = /^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function canNotifyTarget(
  supabaseAdmin: ReturnType<typeof createClient>,
  callerId: string,
  targetUserId: string,
): Promise<boolean> {
  if (callerId === targetUserId) {
    return true;
  }

  const { data: sharedTx } = await supabaseAdmin
    .from("pickup_transactions")
    .select("id")
    .or(`and(owner_id.eq.${callerId},claimer_id.eq.${targetUserId}),and(owner_id.eq.${targetUserId},claimer_id.eq.${callerId})`)
    .limit(1);

  if (sharedTx && sharedTx.length > 0) {
    return true;
  }

  const { data: sharedConv } = await supabaseAdmin
    .from("conversations")
    .select("id")
    .or(`and(owner_id.eq.${callerId},participant_id.eq.${targetUserId}),and(owner_id.eq.${targetUserId},participant_id.eq.${callerId})`)
    .limit(1);

  return Boolean(sharedConv && sharedConv.length > 0);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "METHOD_NOT_ALLOWED", message: "Only POST is supported." }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
    return jsonResponse(
      { error: "SERVICE_UNCONFIGURED", message: "Supabase environment variables are not configured." },
      503,
    );
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return jsonResponse({ error: "UNAUTHORIZED", message: "Missing bearer authorization token." }, 401);
  }

  const supabaseUser = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: authError,
  } = await supabaseUser.auth.getUser();

  if (authError || !user) {
    return jsonResponse({ error: "UNAUTHORIZED", message: "Invalid or expired user session." }, 401);
  }

  let payload: {
    user_id?: unknown;
    type?: unknown;
    title?: unknown;
    body?: unknown;
    data?: unknown;
  };
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: "INVALID_INPUT", message: "Invalid JSON request body." }, 400);
  }

  const targetUserId = typeof payload.user_id === "string" ? payload.user_id.trim() : "";
  const type = typeof payload.type === "string" ? payload.type.trim().slice(0, 80) : "";
  const title = typeof payload.title === "string" ? payload.title.trim().slice(0, 140) : "";
  const bodyText = typeof payload.body === "string" ? payload.body.trim().slice(0, 500) : "";
  const extraData =
    payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)
      ? (payload.data as Record<string, unknown>)
      : {};

  if (!UUID_REGEX.test(targetUserId) || !type || !title || !bodyText) {
    return jsonResponse(
      { error: "INVALID_INPUT", message: "user_id (UUID), type, title, and body are required." },
      400,
    );
  }

  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: allowed, error: rateError } = await supabaseAdmin.rpc("check_rate_limit", {
    p_user_id: user.id,
    p_endpoint: "send-notification",
    p_window_seconds: 60,
    p_max_requests: 30,
  });

  if (rateError) {
    return jsonResponse({ error: "INTERNAL_ERROR", message: "Unable to verify request rate limit." }, 500);
  }
  if (!allowed) {
    return jsonResponse(
      { error: "RATE_LIMITED", message: "Notification rate limit exceeded. Please try again shortly." },
      429,
    );
  }

  const authorized = await canNotifyTarget(supabaseAdmin, user.id, targetUserId);
  if (!authorized) {
    return jsonResponse(
      { error: "FORBIDDEN", message: "You are not authorized to notify this user." },
      403,
    );
  }

  const { data: targetProfile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("id, expo_push_token, is_deleted")
    .eq("id", targetUserId)
    .maybeSingle();

  if (profileError) {
    return jsonResponse({ error: "INTERNAL_ERROR", message: "Failed to verify recipient profile." }, 500);
  }
  if (!targetProfile || targetProfile.is_deleted) {
    return jsonResponse({ error: "NOT_FOUND", message: "Recipient profile not found." }, 404);
  }

  const { error: insertError } = await supabaseAdmin.from("notifications").insert({
    user_id: targetUserId,
    type,
    title,
    body: bodyText,
    data: extraData,
  });

  if (insertError) {
    return jsonResponse({ error: "INTERNAL_ERROR", message: "Failed to store notification." }, 500);
  }

  const pushToken = typeof targetProfile.expo_push_token === "string" ? targetProfile.expo_push_token.trim() : "";
  if (!pushToken || !EXPO_TOKEN_REGEX.test(pushToken)) {
    return jsonResponse({
      stored: true,
      push_dispatched: false,
      reason: "NO_VALID_EXPO_PUSH_TOKEN",
    });
  }

  const expoHeaders: Record<string, string> = {
    Accept: "application/json",
    "Accept-Encoding": "gzip, deflate",
    "Content-Type": "application/json",
  };
  const expoAccessToken = Deno.env.get("EXPO_ACCESS_TOKEN");
  if (expoAccessToken) {
    expoHeaders["Authorization"] = `Bearer ${expoAccessToken}`;
  }

  try {
    const pushRes = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: expoHeaders,
      body: JSON.stringify({
        to: pushToken,
        sound: "default",
        title,
        body: bodyText,
        data: extraData,
      }),
    });

    if (!pushRes.ok) {
      return jsonResponse({
        stored: true,
        push_dispatched: false,
        reason: `EXPO_HTTP_${pushRes.status}`,
      });
    }

    const pushJson = await pushRes.json().catch(() => null);
    const ticketStatus = pushJson?.data?.status;
    if (ticketStatus === "error") {
      return jsonResponse({
        stored: true,
        push_dispatched: false,
        reason: "EXPO_TICKET_ERROR",
      });
    }

    return jsonResponse({
      stored: true,
      push_dispatched: true,
    });
  } catch {
    return jsonResponse({
      stored: true,
      push_dispatched: false,
      reason: "EXPO_NETWORK_ERROR",
    });
  }
});
