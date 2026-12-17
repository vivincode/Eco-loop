import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function mapRedeemError(err: { message?: string } | null): { status: number; code: string; message: string } {
  const msg = err?.message ?? "";
  if (msg.includes("INSUFFICIENT_BALANCE")) {
    return { status: 400, code: "INSUFFICIENT_BALANCE", message: "Insufficient Eco-Karma balance for this reward." };
  }
  if (msg.includes("OUT_OF_STOCK")) {
    return { status: 409, code: "OUT_OF_STOCK", message: "This reward is currently out of stock." };
  }
  if (msg.includes("REWARD_INACTIVE")) {
    return { status: 409, code: "REWARD_INACTIVE", message: "This reward is no longer active." };
  }
  if (msg.includes("NOT_FOUND")) {
    return { status: 404, code: "NOT_FOUND", message: "Reward or user profile not found." };
  }
  if (msg.includes("UNAUTHORIZED")) {
    return { status: 401, code: "UNAUTHORIZED", message: "Authentication required." };
  }
  return { status: 500, code: "REDEMPTION_FAILED", message: "Unable to complete reward redemption." };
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

  let payload: { reward_id?: unknown };
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: "INVALID_INPUT", message: "Invalid JSON request body." }, 400);
  }

  const rewardId = typeof payload.reward_id === "string" ? payload.reward_id.trim() : "";
  if (!UUID_REGEX.test(rewardId)) {
    return jsonResponse({ error: "INVALID_INPUT", message: "A valid reward_id UUID is required." }, 400);
  }

  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Enforce sliding-window rate limit (max 10 redemption attempts per 60s per user)
  const { data: allowed, error: rateError } = await supabaseAdmin.rpc("check_rate_limit", {
    p_user_id: user.id,
    p_endpoint: "redeem-reward",
    p_window_seconds: 60,
    p_max_requests: 10,
  });

  if (rateError) {
    return jsonResponse({ error: "INTERNAL_ERROR", message: "Unable to verify request rate limit." }, 500);
  }
  if (!allowed) {
    return jsonResponse(
      { error: "RATE_LIMITED", message: "Too many redemption requests. Please wait a moment and try again." },
      429,
    );
  }

  const { data, error } = await supabaseAdmin.rpc("redeem_reward_atomic", {
    p_user_id: user.id,
    p_reward_id: rewardId,
  });

  if (error) {
    const mapped = mapRedeemError(error);
    return jsonResponse({ error: mapped.code, message: mapped.message }, mapped.status);
  }

  return jsonResponse({
    redemption: data?.redemption ?? null,
    new_balance: Number(data?.new_balance ?? 0),
  });
});
