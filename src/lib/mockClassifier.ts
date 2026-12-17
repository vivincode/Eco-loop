import { SCAN_SAMPLES } from "@/data/mockData";
import { ScanResult, ScanSample } from "@/types/ecoloop";

/**
 * Simulated Vision AI Waste Classification Engine.
 * Clearly marks every classification as `isSimulated: true` for the Expo prototype.
 * Uses explicit sample matches or deterministic filename/keyword heuristics for uploaded images.
 */
export function runSimulatedClassification(options: {
  sampleId?: string;
  fileName?: string;
  customImageUrl?: string;
}): ScanResult {
  const { sampleId, fileName, customImageUrl } = options;

  let matchedSample: ScanSample | undefined;

  if (sampleId) {
    matchedSample = SCAN_SAMPLES.find((s) => s.id === sampleId);
  }

  if (!matchedSample && fileName) {
    const lower = fileName.toLowerCase();
    matchedSample = SCAN_SAMPLES.find((sample) =>
      sample.keywords.some((kw) => lower.includes(kw))
    );
  }

  // Fallback for arbitrary camera snapshots or generic filenames:
  // default to Cardboard Delivery Box or rotate cleanly by filename hash so different uploads vary.
  if (!matchedSample) {
    if (fileName && fileName.length > 0) {
      const hash = fileName
        .split("")
        .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const safePool = SCAN_SAMPLES.slice(0, 3); // Cardboard, Glass Jar, PET Bottle
      matchedSample = safePool[hash % safePool.length];
    } else {
      matchedSample = SCAN_SAMPLES[0];
    }
  }

  const isCustomUpload = Boolean(customImageUrl) && !sampleId;
  const cleanedName =
    isCustomUpload && fileName
      ? `${matchedSample.name} (from ${fileName.replace(/\.[^.]+$/, "").slice(0, 22)})`
      : matchedSample.name;

  return {
    id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sampleId: matchedSample.id,
    itemName: cleanedName,
    imageUrl: customImageUrl || matchedSample.imageUrl,
    material: matchedSample.material,
    category: matchedSample.category,
    binLabel: matchedSample.binLabel,
    confidence: matchedSample.confidence,
    reusePotential: matchedSample.reusePotential,
    weightKg: matchedSample.weightKg,
    co2SavedKg: matchedSample.co2SavedKg,
    prepSteps: matchedSample.prepSteps,
    reuseIdeas: matchedSample.reuseIdeas,
    disposalTip: matchedSample.disposalTip,
    suggestedTitle: matchedSample.suggestedTitle,
    suggestedCategory: matchedSample.suggestedCategory,
    suggestedCondition: matchedSample.suggestedCondition,
    suggestedKarma: matchedSample.suggestedKarma,
    timestamp: new Date().toISOString(),
    isSimulated: true,
    sortLogged: false,
    listedForReuse: false,
  };
}
