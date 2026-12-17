import { runSimulatedClassification } from "@/lib/mockClassifier";
import {
  ListingCategory,
  ReusePotential,
  ScanResult,
  WasteBinCategory,
} from "@/types/ecoloop";

interface ClassifyInput {
  sampleId?: string;
  fileName?: string;
  customImageUrl?: string;
}

const VALID_BINS: WasteBinCategory[] = [
  "Dry Waste",
  "Wet Waste",
  "Hazardous",
  "E-Waste",
  "Reusable",
];

const VALID_REUSE: ReusePotential[] = ["High", "Medium", "Low"];

const VALID_CATEGORIES: ListingCategory[] = [
  "Packaging & Boxes",
  "Glass & Jars",
  "Plastics & Containers",
  "Electronics & Cables",
  "Books & Stationery",
  "Garden & Compost",
  "Home & Craft",
];

/**
 * Server-side Waste Classification Pipeline.
 * If GEMINI_API_KEY (or VISION_AI_API_KEY) is configured and an uploaded image data URL
 * is provided, queries Gemini Vision for real multimodal classification and falls back
 * gracefully to the deterministic EcoLoop classifier if no key is configured or offline.
 */
export async function classifyWasteOnServer(
  input: ClassifyInput
): Promise<{ scan: ScanResult; engine: "gemini-vision" | "server-demo-classifier" }> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.VISION_AI_API_KEY;
  const dataUrl = input.customImageUrl;

  if (apiKey && dataUrl && dataUrl.startsWith("data:image/")) {
    try {
      const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1];
        const base64Data = match[2];
        const prompt = `You are EcoLoop's household waste segregation and reuse AI. Inspect this item photo and return STRICT JSON with keys:
{
  "itemName": string,
  "material": string,
  "category": "Dry Waste" | "Wet Waste" | "Hazardous" | "E-Waste" | "Reusable",
  "binLabel": string,
  "confidence": number (60-99),
  "reusePotential": "High" | "Medium" | "Low",
  "weightKg": number,
  "co2SavedKg": number,
  "prepSteps": string[] (3 concise steps),
  "reuseIdeas": string[] (2-3 practical ideas),
  "disposalTip": string,
  "suggestedTitle": string,
  "suggestedCategory": "Packaging & Boxes" | "Glass & Jars" | "Plastics & Containers" | "Electronics & Cables" | "Books & Stationery" | "Garden & Compost" | "Home & Craft",
  "suggestedCondition": string,
  "suggestedKarma": number (15-75)
}`;

        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: prompt },
                    { inline_data: { mime_type: mimeType, data: base64Data } },
                  ],
                },
              ],
              generationConfig: {
                responseMimeType: "application/json",
                temperature: 0.2,
              },
            }),
          }
        );

        if (resp.ok) {
          const payload = (await resp.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
            }>;
          };
          const rawText =
            payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
          const parsed = JSON.parse(rawText) as Partial<ScanResult>;
          if (parsed.itemName && parsed.material) {
            const category = VALID_BINS.includes(
              parsed.category as WasteBinCategory
            )
              ? (parsed.category as WasteBinCategory)
              : "Dry Waste";
            const reusePotential = VALID_REUSE.includes(
              parsed.reusePotential as ReusePotential
            )
              ? (parsed.reusePotential as ReusePotential)
              : "Medium";
            const suggestedCategory = VALID_CATEGORIES.includes(
              parsed.suggestedCategory as ListingCategory
            )
              ? (parsed.suggestedCategory as ListingCategory)
              : "Home & Craft";

            const scan: ScanResult = {
              id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              sampleId: input.sampleId,
              itemName: parsed.itemName,
              imageUrl: dataUrl,
              material: parsed.material,
              category,
              binLabel: parsed.binLabel || `${category} Bin`,
              confidence: Math.min(99, Math.max(60, Number(parsed.confidence) || 90)),
              reusePotential,
              weightKg: Number(parsed.weightKg) || 0.35,
              co2SavedKg: Number(parsed.co2SavedKg) || 0.85,
              prepSteps:
                Array.isArray(parsed.prepSteps) && parsed.prepSteps.length > 0
                  ? parsed.prepSteps.slice(0, 4)
                  : ["Ensure item is clean and dry before sorting or sharing."],
              reuseIdeas:
                Array.isArray(parsed.reuseIdeas) && parsed.reuseIdeas.length > 0
                  ? parsed.reuseIdeas.slice(0, 4)
                  : ["Share with nearby neighbors or campus makers."],
              disposalTip:
                parsed.disposalTip ||
                "Clean segregation prevents contamination and improves recovery.",
              suggestedTitle: parsed.suggestedTitle || parsed.itemName,
              suggestedCategory,
              suggestedCondition: parsed.suggestedCondition || "Clean & Usable",
              suggestedKarma: Math.min(
                80,
                Math.max(15, Number(parsed.suggestedKarma) || 35)
              ),
              timestamp: new Date().toISOString(),
              isSimulated: true,
              sortLogged: false,
              listedForReuse: false,
            };
            return { scan, engine: "gemini-vision" };
          }
        }
      }
    } catch {
      // Fall back cleanly to server demo classifier on network/key/parse error.
    }
  }

  const scan = runSimulatedClassification(input);
  return { scan, engine: "server-demo-classifier" };
}
