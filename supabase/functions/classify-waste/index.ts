import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const RATE_LIMIT_MAX_SCANS_PER_HOUR = 20;
const LOW_CONFIDENCE_THRESHOLD = 0.72;
const DEFAULT_MUNICIPALITY_CODE = "DEFAULT_URBAN";

const HAZARDOUS_SAFETY_WARNING =
  "Hazardous waste (RED stream): Handle with protective care, keep sealed, never place in regular bins or reuse swaps, and drop off only at an authorized hazardous waste collection center.";

type WasteCategoryCode = "GREEN" | "BLUE" | "RED";
type ReusePotential = "HIGH" | "MEDIUM" | "LOW";
type SupportedMimeType = "image/jpeg" | "image/png" | "image/webp";

interface ClassifyRequestBody {
  image_path?: unknown;
  barcode?: unknown;
  municipality_code?: unknown;
  product_hint?: {
    name?: unknown;
    packaging?: unknown;
  };
}

interface VisionClassificationOutput {
  item_name: string;
  material: string;
  waste_category: WasteCategoryCode;
  confidence: number;
  contamination_observations: string[];
  preparation_instructions: string[];
  reuse_potential: ReusePotential;
  reuse_suggestions: string[];
  safety_warnings: string[];
  requires_user_confirmation: boolean;
  estimated_weight_kg: number | null;
}

const VISION_SYSTEM_PROMPT = `You are EcoLoop's Waste Classification & Circular Reuse Vision Analyst.
Classify the provided household item image and/or product metadata strictly into JSON matching this schema:
{
  "item_name": string,
  "material": string,
  "waste_category": "GREEN" | "BLUE" | "RED",
  "confidence": number (0.0 to 1.0),
  "contamination_observations": string[],
  "preparation_instructions": string[],
  "reuse_potential": "HIGH" | "MEDIUM" | "LOW",
  "reuse_suggestions": string[],
  "safety_warnings": string[],
  "requires_user_confirmation": boolean,
  "estimated_weight_kg": number | null
}

Category rules:
- GREEN: Organic, compostable food scraps, yard trimmings, soiled compostable paper.
- BLUE: Clean dry recyclables (PET/HDPE plastics, aluminum, tin, clean cardboard/paper, unbroken glass jars/bottles) and reusable household goods.
- RED: Hazardous or rejected waste (batteries, e-waste, medicines, needles/sharps, chemicals, paint, fluorescent bulbs, sanitary/biomedical waste, broken glass).

Guidelines:
- Follow "REUSE FIRST -> RECYCLE SECOND -> DISPOSE RESPONSIBLY".
- If food residue, grease, or mixed materials are visible, record them in contamination_observations and give actionable preparation_instructions (e.g., "Rinse container and remove cap").
- Provide concrete reuse_suggestions only when safe and practical.
- If uncertain or image quality is poor, lower confidence (< 0.72) and set requires_user_confirmation = true.
- Return ONLY valid JSON with no markdown fences or extra commentary.`;

function jsonResponse(
  body: Record<string, unknown>,
  status = 200
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function detectImageMimeType(
  bytes: Uint8Array,
  declaredType?: string
): SupportedMimeType | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  // Reject unrecognized binary headers even if Content-Type was spoofed.
  void declaredType;
  return null;
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function parseJsonObjectFromText(rawText: string): unknown {
  const trimmed = rawText.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fencedMatch?.[1]) {
      return JSON.parse(fencedMatch[1].trim());
    }
    throw new Error("Vision provider returned non-JSON content.");
  }
}

function validateAndNormalizeVisionOutput(
  raw: unknown
): VisionClassificationOutput {
  if (!raw || typeof raw !== "object") {
    throw new Error("Vision response must be a JSON object.");
  }
  const obj = raw as Record<string, unknown>;

  if (typeof obj.item_name !== "string" || obj.item_name.trim().length === 0) {
    throw new Error("Vision response missing valid item_name.");
  }
  if (typeof obj.material !== "string" || obj.material.trim().length === 0) {
    throw new Error("Vision response missing valid material.");
  }
  if (
    obj.waste_category !== "GREEN" &&
    obj.waste_category !== "BLUE" &&
    obj.waste_category !== "RED"
  ) {
    throw new Error("Vision response has invalid waste_category.");
  }
  if (
    typeof obj.confidence !== "number" ||
    !Number.isFinite(obj.confidence) ||
    obj.confidence < 0 ||
    obj.confidence > 1
  ) {
    throw new Error("Vision response has invalid confidence score.");
  }
  if (
    obj.reuse_potential !== "HIGH" &&
    obj.reuse_potential !== "MEDIUM" &&
    obj.reuse_potential !== "LOW"
  ) {
    throw new Error("Vision response has invalid reuse_potential.");
  }

  let estimatedWeightKg: number | null = null;
  if (
    typeof obj.estimated_weight_kg === "number" &&
    Number.isFinite(obj.estimated_weight_kg) &&
    obj.estimated_weight_kg >= 0
  ) {
    estimatedWeightKg = Math.round(obj.estimated_weight_kg * 1000) / 1000;
  }

  const wasteCategory: WasteCategoryCode = obj.waste_category;
  const confidence = Math.round(obj.confidence * 1000) / 1000;
  let reusePotential: ReusePotential = obj.reuse_potential;
  let requiresUserConfirmation =
    typeof obj.requires_user_confirmation === "boolean"
      ? obj.requires_user_confirmation
      : false;
  const safetyWarnings = normalizeStringArray(obj.safety_warnings);

  // Enforce deterministic safety & confidence overrides independent of AI output.
  if (confidence < LOW_CONFIDENCE_THRESHOLD || wasteCategory === "RED") {
    requiresUserConfirmation = true;
  }
  if (wasteCategory === "RED") {
    reusePotential = "LOW";
    const alreadyHasMandatoryWarning = safetyWarnings.some((warning) =>
      warning.toLowerCase().includes("hazardous waste (red stream)")
    );
    if (!alreadyHasMandatoryWarning) {
      safetyWarnings.unshift(HAZARDOUS_SAFETY_WARNING);
    }
  }

  return {
    item_name: obj.item_name.trim(),
    material: obj.material.trim(),
    waste_category: wasteCategory,
    confidence,
    contamination_observations: normalizeStringArray(
      obj.contamination_observations
    ),
    preparation_instructions: normalizeStringArray(
      obj.preparation_instructions
    ),
    reuse_potential: reusePotential,
    reuse_suggestions: normalizeStringArray(obj.reuse_suggestions),
    safety_warnings: safetyWarnings,
    requires_user_confirmation: requiresUserConfirmation,
    estimated_weight_kg: estimatedWeightKg,
  };
}

function buildUserContextPrompt(params: {
  barcode: string | null;
  municipalityCode: string;
  productHintName: string | null;
  productHintPackaging: string | null;
  hasImage: boolean;
}): string {
  const lines = [
    `Classify this waste item for municipality "${params.municipalityCode}".`,
  ];
  if (params.hasImage) {
    lines.push("Inspect the attached image carefully for material, condition, and contamination.");
  }
  if (params.barcode) {
    lines.push(`Scanned barcode: ${params.barcode}`);
  }
  if (params.productHintName) {
    lines.push(`Product name from Open Food Facts: ${params.productHintName}`);
  }
  if (params.productHintPackaging) {
    lines.push(`Product packaging metadata from Open Food Facts: ${params.productHintPackaging}`);
  }
  return lines.join("\n");
}

async function callGeminiVision(params: {
  apiKey: string;
  model: string;
  prompt: string;
  imageBase64: string | null;
  mimeType: SupportedMimeType | null;
}): Promise<unknown> {
  const parts: Array<Record<string, unknown>> = [
    { text: `${VISION_SYSTEM_PROMPT}\n\n${params.prompt}` },
  ];
  if (params.imageBase64 && params.mimeType) {
    parts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.imageBase64,
      },
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model
  )}:generateContent`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": params.apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Gemini API failed with status ${response.status}: ${detail.slice(0, 300)}`
    );
  }

  const payload = await response.json();
  const textContent = payload?.candidates?.[0]?.content?.parts
    ?.map((p: { text?: string }) => p.text ?? "")
    .join("")
    .trim();

  if (!textContent) {
    throw new Error("Gemini API returned an empty classification response.");
  }
  return parseJsonObjectFromText(textContent);
}

async function callOpenAIVision(params: {
  apiKey: string;
  model: string;
  prompt: string;
  imageBase64: string | null;
  mimeType: SupportedMimeType | null;
}): Promise<unknown> {
  const userContent: Array<Record<string, unknown>> = [
    { type: "text", text: params.prompt },
  ];
  if (params.imageBase64 && params.mimeType) {
    userContent.push({
      type: "image_url",
      image_url: {
        url: `data:${params.mimeType};base64,${params.imageBase64}`,
        detail: "high",
      },
    });
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      response_format: { type: "json_object" },
      temperature: 0.1,
      messages: [
        { role: "system", content: VISION_SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `OpenAI API failed with status ${response.status}: ${detail.slice(0, 300)}`
    );
  }

  const payload = await response.json();
  const textContent = payload?.choices?.[0]?.message?.content;
  if (typeof textContent !== "string" || !textContent.trim()) {
    throw new Error("OpenAI API returned an empty classification response.");
  }
  return parseJsonObjectFromText(textContent);
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      { error: "METHOD_NOT_ALLOWED", message: "Only POST is supported." },
      405
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim();
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")?.trim();
  const supabaseServiceRoleKey =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse(
      {
        error: "SERVER_CONFIGURATION_ERROR",
        message: "Supabase environment variables are missing.",
      },
      500
    );
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return jsonResponse(
      {
        error: "UNAUTHORIZED",
        message: "Authorization Bearer token is required.",
      },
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
      {
        error: "UNAUTHORIZED",
        message: "Invalid or expired authentication token.",
      },
      401
    );
  }

  const dbClient = supabaseServiceRoleKey
    ? createClient(supabaseUrl, supabaseServiceRoleKey)
    : userClient;

  // Enforce sliding-window rate limit: max 20 scans per rolling 60-minute window.
  const windowStartIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count: recentScanCount, error: rateLimitError } = await dbClient
    .from("scan_history")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", windowStartIso);

  if (rateLimitError) {
    return jsonResponse(
      {
        error: "RATE_LIMIT_CHECK_FAILED",
        message: "Unable to verify scan rate limit.",
      },
      500
    );
  }

  if ((recentScanCount ?? 0) >= RATE_LIMIT_MAX_SCANS_PER_HOUR) {
    return jsonResponse(
      {
        error: "RATE_LIMITED",
        message: `Rate limit exceeded: maximum ${RATE_LIMIT_MAX_SCANS_PER_HOUR} scans per hour.`,
      },
      429
    );
  }

  // Verify Cloud Vision AI configuration — NEVER fabricate predictions when unset.
  const aiProviderRaw =
    Deno.env.get("AI_PROVIDER")?.trim().toLowerCase() || "gemini";
  const aiApiKey = Deno.env.get("AI_API_KEY")?.trim() ?? "";

  if (!aiApiKey || (aiProviderRaw !== "gemini" && aiProviderRaw !== "openai")) {
    return jsonResponse(
      {
        error: "SERVICE_UNCONFIGURED",
        message:
          "Cloud Vision AI provider is not configured. Set AI_PROVIDER and AI_API_KEY in Supabase Edge Function secrets.",
      },
      503
    );
  }

  const aiProvider: "gemini" | "openai" = aiProviderRaw;
  const aiModel =
    Deno.env.get("AI_MODEL")?.trim() ||
    (aiProvider === "gemini" ? "gemini-3.5-flash-lite" : "gpt-4o-mini");

  let body: ClassifyRequestBody;
  try {
    body = (await req.json()) as ClassifyRequestBody;
  } catch {
    return jsonResponse(
      { error: "INVALID_REQUEST", message: "Request body must be valid JSON." },
      400
    );
  }

  const imagePath =
    typeof body.image_path === "string" && body.image_path.trim().length > 0
      ? body.image_path.trim()
      : null;
  const barcode =
    typeof body.barcode === "string" && body.barcode.trim().length > 0
      ? body.barcode.trim()
      : null;
  const municipalityCode =
    typeof body.municipality_code === "string" &&
    body.municipality_code.trim().length > 0
      ? body.municipality_code.trim()
      : DEFAULT_MUNICIPALITY_CODE;

  const productHintName =
    typeof body.product_hint?.name === "string" &&
    body.product_hint.name.trim().length > 0
      ? body.product_hint.name.trim()
      : null;
  const productHintPackaging =
    typeof body.product_hint?.packaging === "string" &&
    body.product_hint.packaging.trim().length > 0
      ? body.product_hint.packaging.trim()
      : null;

  if (!imagePath && !barcode) {
    return jsonResponse(
      {
        error: "INVALID_REQUEST",
        message: "Either image_path or barcode must be provided.",
      },
      400
    );
  }

  let imageBase64: string | null = null;
  let mimeType: SupportedMimeType | null = null;

  if (imagePath) {
    if (
      imagePath.includes("..") ||
      imagePath.startsWith("/") ||
      !imagePath.startsWith(`${user.id}/`)
    ) {
      return jsonResponse(
        {
          error: "FORBIDDEN",
          message: "Image path must belong to the authenticated user.",
        },
        403
      );
    }

    const { data: blob, error: downloadError } = await userClient.storage
      .from("scan-images")
      .download(imagePath);

    if (downloadError || !blob) {
      return jsonResponse(
        {
          error: "IMAGE_NOT_FOUND",
          message: "Could not download scan image from private storage.",
        },
        404
      );
    }

    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
      return jsonResponse(
        {
          error: "INVALID_IMAGE",
          message: "Image size must be greater than 0 bytes and at most 5 MB.",
        },
        400
      );
    }

    mimeType = detectImageMimeType(bytes, blob.type);
    if (!mimeType) {
      return jsonResponse(
        {
          error: "INVALID_IMAGE",
          message: "Unsupported image format. Upload JPEG, PNG, or WebP.",
        },
        400
      );
    }

    imageBase64 = uint8ArrayToBase64(bytes);
  }

  const prompt = buildUserContextPrompt({
    barcode,
    municipalityCode,
    productHintName,
    productHintPackaging,
    hasImage: Boolean(imageBase64),
  });

  let classification: VisionClassificationOutput;
  try {
    const rawPrediction =
      aiProvider === "gemini"
        ? await callGeminiVision({
            apiKey: aiApiKey,
            model: aiModel,
            prompt,
            imageBase64,
            mimeType,
          })
        : await callOpenAIVision({
            apiKey: aiApiKey,
            model: aiModel,
            prompt,
            imageBase64,
            mimeType,
          });

    classification = validateAndNormalizeVisionOutput(rawPrediction);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Cloud Vision provider error.";
    return jsonResponse(
      {
        error: "AI_PROVIDER_ERROR",
        message,
      },
      502
    );
  }

  // Query municipal_rules independently of AI prose, with DEFAULT_URBAN fallback.
  let municipalRule: Record<string, unknown> | null = null;
  const { data: exactRule, error: exactRuleError } = await dbClient
    .from("municipal_rules")
    .select("*")
    .eq("municipality_code", municipalityCode)
    .eq("waste_category", classification.waste_category)
    .maybeSingle();

  if (exactRuleError) {
    return jsonResponse(
      {
        error: "DATABASE_ERROR",
        message: "Failed to load municipal disposal rules.",
      },
      500
    );
  }

  if (exactRule) {
    municipalRule = exactRule as Record<string, unknown>;
  } else if (municipalityCode !== DEFAULT_MUNICIPALITY_CODE) {
    const { data: fallbackRule, error: fallbackError } = await dbClient
      .from("municipal_rules")
      .select("*")
      .eq("municipality_code", DEFAULT_MUNICIPALITY_CODE)
      .eq("waste_category", classification.waste_category)
      .maybeSingle();

    if (fallbackError) {
      return jsonResponse(
        {
          error: "DATABASE_ERROR",
          message: "Failed to load fallback municipal disposal rules.",
        },
        500
      );
    }
    municipalRule = (fallbackRule as Record<string, unknown> | null) ?? null;
  }

  const municipalRuleId =
    municipalRule && typeof municipalRule.id === "string"
      ? municipalRule.id
      : null;

  const { data: insertedScan, error: insertError } = await dbClient
    .from("scan_history")
    .insert({
      user_id: user.id,
      image_path: imagePath,
      barcode,
      ai_provider: aiProvider,
      ai_model: aiModel,
      item_name: classification.item_name,
      material: classification.material,
      waste_category: classification.waste_category,
      confidence: classification.confidence,
      contamination_observations: classification.contamination_observations,
      preparation_instructions: classification.preparation_instructions,
      reuse_potential: classification.reuse_potential,
      reuse_suggestions: classification.reuse_suggestions,
      safety_warnings: classification.safety_warnings,
      requires_user_confirmation: classification.requires_user_confirmation,
      user_confirmed_category: null,
      estimated_weight_kg: classification.estimated_weight_kg,
      municipal_rule_id: municipalRuleId,
    })
    .select("*")
    .single();

  if (insertError || !insertedScan) {
    return jsonResponse(
      {
        error: "DATABASE_ERROR",
        message: "Failed to persist scan classification result.",
      },
      500
    );
  }

  return jsonResponse(
    {
      scan: {
        ...(insertedScan as Record<string, unknown>),
        municipal_rule: municipalRule,
      },
      municipal_rule: municipalRule,
    },
    200
  );
});
