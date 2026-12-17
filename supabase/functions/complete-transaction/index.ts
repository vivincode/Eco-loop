import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_ACTIONS = new Set(["confirm_handover", "cancel", "dispute"]);

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function mapRpcError(err: { message?: string } | null): { status: number; code: string; message: string } {
  const msg = err?.message ?? "";
  if (msg.includes("NOT_FOUND")) {
    return { status: 404, code: "NOT_FOUND", message: "Pickup transaction not found." };
  }
  if (msg.includes("FORBIDDEN")) {
    return { status: 403, code: "FORBIDDEN", message: "You are not authorized to modify this transaction." };
  }
  if (msg.includes("UNAUTHORIZED")) {
    return { status: 401, code: "UNAUTHORIZED", message: "Authentication required." };
  }
  if (msg.includes("INVALID_TRANSITION")) {
    return { status: 409, code: "INVALID_TRANSITION", message: "This action is not valid for the transaction's current state." };
  }
  return { status: 500, code: "TRANSACTION_FAILED", message: "Unable to process transaction update." };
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

  let payload: { transaction_id?: unknown; action?: unknown; reason?: unknown };
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: "INVALID_INPUT", message: "Invalid JSON request body." }, 400);
  }

  const transactionId = typeof payload.transaction_id === "string" ? payload.transaction_id.trim() : "";
  const action = typeof payload.action === "string" ? payload.action.trim() : "";
  const reason = typeof payload.reason === "string" ? payload.reason.trim().slice(0, 500) : null;

  if (!UUID_REGEX.test(transactionId)) {
    return jsonResponse({ error: "INVALID_INPUT", message: "A valid transaction_id UUID is required." }, 400);
  }
  if (!VALID_ACTIONS.has(action)) {
    return jsonResponse(
      { error: "INVALID_INPUT", message: "action must be one of: confirm_handover, cancel, dispute." },
      400,
    );
  }

  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Verify transaction exists & caller is owner_id or claimer_id before routing
  const { data: existingTx, error: fetchError } = await supabaseAdmin
    .from("pickup_transactions")
    .select("*")
    .eq("id", transactionId)
    .maybeSingle();

  if (fetchError) {
    return jsonResponse({ error: "INTERNAL_ERROR", message: "Failed to load transaction." }, 500);
  }
  if (!existingTx) {
    return jsonResponse({ error: "NOT_FOUND", message: "Pickup transaction not found." }, 404);
  }
  if (existingTx.owner_id !== user.id && existingTx.claimer_id !== user.id) {
    return jsonResponse({ error: "FORBIDDEN", message: "Only transaction participants may perform this action." }, 403);
  }

  if (action === "confirm_handover") {
    const { data, error } = await supabaseAdmin.rpc("complete_handover_atomic", {
      p_transaction_id: transactionId,
      p_actor_id: user.id,
    });

    if (error) {
      const mapped = mapRpcError(error);
      return jsonResponse({ error: mapped.code, message: mapped.message }, mapped.status);
    }

    return jsonResponse({
      transaction: data?.transaction ?? null,
      completed: Boolean(data?.completed),
      eco_karma_awarded: Number(data?.eco_karma_awarded ?? 0),
    });
  }

  if (action === "cancel") {
    const { data, error } = await supabaseUser.rpc("cancel_claim_atomic", {
      p_transaction_id: transactionId,
      p_reason: reason,
    });

    if (error) {
      const mapped = mapRpcError(error);
      return jsonResponse({ error: mapped.code, message: mapped.message }, mapped.status);
    }

    return jsonResponse({
      transaction: data?.transaction ?? null,
      completed: false,
      eco_karma_awarded: 0,
    });
  }

  // action === "dispute"
  if (!["CLAIMED", "PICKUP_SCHEDULED", "HANDED_OVER"].includes(existingTx.status)) {
    return jsonResponse(
      { error: "INVALID_TRANSITION", message: "Cannot dispute a transaction from its current status." },
      409,
    );
  }

  const disputeReason = reason && reason.length >= 2 ? reason : "Dispute opened by transaction participant";

  const { data: disputedTx, error: disputeError } = await supabaseAdmin
    .from("pickup_transactions")
    .update({
      status: "DISPUTED",
      cancellation_reason: disputeReason,
    })
    .eq("id", transactionId)
    .in("status", ["CLAIMED", "PICKUP_SCHEDULED", "HANDED_OVER"])
    .select("*")
    .maybeSingle();

  if (disputeError || !disputedTx) {
    return jsonResponse(
      { error: "INVALID_TRANSITION", message: "Transaction could not be transitioned to DISPUTED." },
      409,
    );
  }

  const otherParty = existingTx.owner_id === user.id ? existingTx.claimer_id : existingTx.owner_id;

  await supabaseAdmin.from("reports").insert({
    reporter_id: user.id,
    target_type: "TRANSACTION",
    target_id: transactionId,
    transaction_id: transactionId,
    reason: disputeReason.slice(0, 240),
    details: `Dispute initiated on pickup transaction ${transactionId}`,
    status: "OPEN",
  });

  await supabaseAdmin.from("notifications").insert({
    user_id: otherParty,
    type: "TRANSACTION_DISPUTED",
    title: "Transaction flagged for review",
    body: "A participant opened a dispute on this pickup transaction.",
    data: { transaction_id: transactionId, listing_id: existingTx.listing_id },
  });

  return jsonResponse({
    transaction: disputedTx,
    completed: false,
    eco_karma_awarded: 0,
  });
});
