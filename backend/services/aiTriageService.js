/**
 * AI Triage Service
 * Primary: Fast dataset lookup (instant, no API call)
 * Secondary: NVIDIA/OpenAI-compatible model
 * Safety net: deterministic clinical rule-based triage fallback
 */
const OpenAI = require("openai");
const { getFastTriageRecommendation } = require("./fastTriageLookup");

let openaiClient = null;
function getOpenAIClient() {
  if (openaiClient) return openaiClient;

  const apiKey = process.env.NVIDIA_API_KEY || process.env.OPENAI_API_KEY;
  const baseURL =
    process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1";

  if (!apiKey) {
    throw new Error(
      "Missing NVIDIA_API_KEY (or OPENAI_API_KEY) for AI triage service",
    );
  }

  openaiClient = new OpenAI({ apiKey, baseURL });
  return openaiClient;
}

const DEFAULT_ZONE_BY_PRIORITY = {
  P1: { id: 2, name: "Déchocage" },
  P2: { id: 4, name: "Médecine" },
  P3: { id: 4, name: "Médecine" },
  P4: { id: 1, name: "Pré urgence" },
  P5: { id: 1, name: "Pré urgence" },
};

const TRAUMA_ZONE = { id: 5, name: "Chirurgie" };
const PEDIATRIC_ZONE = { id: 3, name: "Pédiatrie" };
const DECHOC_ZONE = { id: 2, name: "Déchocage" };

function buildClinicalText(symptoms, additionalInfo) {
  const symptomsText = (symptoms || [])
    .map((s) => `${s?.name || ""} ${s?.description || ""}`.trim())
    .join(" | ")
    .toLowerCase();

  return `${symptomsText} ${(additionalInfo || "").toLowerCase()}`.trim();
}

function extractMaxSeverity(symptoms) {
  if (!Array.isArray(symptoms) || symptoms.length === 0) return 5;
  return (
    symptoms.reduce((max, s) => {
      const v = Number(s?.severity);
      if (Number.isNaN(v)) return max;
      return Math.max(max, Math.min(10, Math.max(0, v)));
    }, 0) || 5
  );
}

function containsAny(text, patterns) {
  return patterns.some((p) => p.test(text));
}

function inferPriorityAndZoneByRules(symptoms, additionalInfo = "") {
  const text = buildClinicalText(symptoms, additionalInfo);
  const maxSeverity = extractMaxSeverity(symptoms);

  const criticalPatterns = [
    /arr[êe]t cardiaque|cardiac arrest|inconscient|coma|convulsion|seizure/i,
    /d[eé]tresse respiratoire|respiratory distress|cyanose|saturation/i,
    /h[eé]morragie massive|massive bleeding|choc h[eé]morragique/i,
    /douleur thoracique intense|syndrome coronarien|infarctus|stroke|avc/i,
  ];

  const urgentPatterns = [
    /accident de route|accident.*voie|trauma|polytrauma|polytraumatis/i,
    /fracture|luxation|entorse grave|open fracture|fracture ouverte/i,
    /douleur thoracique|dyspn[ée]e|abdominale aigu[ëe]|appendic/i,
    /fi[èe]vre.*(nourrisson|immunod[eé]prim|sepsis)|sepsis/i,
  ];

  const pediatricPatterns = [/enfant|p[eé]diat|nourrisson|béb[ée]/i];
  const traumaPatterns = [/fracture|trauma|accident|plaie|luxation|orthop/i];

  let priority = "P3";
  let zone = DEFAULT_ZONE_BY_PRIORITY.P3;
  const reasons = [];

  if (containsAny(text, criticalPatterns) || maxSeverity >= 9) {
    priority = "P1";
    zone = DECHOC_ZONE;
    reasons.push("signes potentiellement vitaux/instables détectés");
  } else if (containsAny(text, urgentPatterns) || maxSeverity >= 7) {
    priority = "P2";
    reasons.push("motifs urgents détectés (trauma/fracture/douleur aiguë)");

    if (containsAny(text, traumaPatterns)) {
      zone = TRAUMA_ZONE;
      reasons.push("orientation trauma/orthopédie vers Chirurgie");
    } else {
      zone = DEFAULT_ZONE_BY_PRIORITY.P2;
    }
  } else if (maxSeverity <= 3) {
    priority = "P4";
    zone = DEFAULT_ZONE_BY_PRIORITY.P4;
    reasons.push("symptômes légers sans signe de gravité immédiate");
  } else {
    priority = "P3";
    zone = DEFAULT_ZONE_BY_PRIORITY.P3;
    reasons.push("niveau intermédiaire sans critère critique immédiat");
  }

  if (containsAny(text, pediatricPatterns) && zone.id !== DECHOC_ZONE.id) {
    zone = PEDIATRIC_ZONE;
    reasons.push("contexte pédiatrique détecté");
  }

  return {
    priority,
    zone_id: zone.id,
    zone_name: zone.name,
    confidence: priority === "P1" ? 0.82 : priority === "P2" ? 0.76 : 0.68,
    justification: `Rule-based triage: ${reasons.join("; ")}.`,
    recommendations: [
      "Clinical reassessment by nurse/doctor is required.",
      "Monitor vitals and pain evolution continuously.",
      "Escalate immediately if red-flag symptoms appear.",
    ],
    model_version: "rule-based-v2",
  };
}

function extractJsonObject(raw) {
  if (!raw || typeof raw !== "string") return null;

  const cleaned = raw.replace(/```json\n?|```/gi, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch (_e) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      const candidate = cleaned.slice(start, end + 1);
      try {
        return JSON.parse(candidate);
      } catch (_ignored) {
        return null;
      }
    }
    return null;
  }
}

/**
 * Determine triage priority based on symptoms.
 * @param {Array} symptoms - Array of { name, severity, description }
 * @param {string} additionalInfo - Free text additional information
 * @returns {Object} Triage recommendation
 */
async function getTriageRecommendation(symptoms, additionalInfo = "") {
  // STEP 1: Try fast dataset lookup (instant, no API call)
  const fastResult = getFastTriageRecommendation(symptoms, additionalInfo);
  if (fastResult) {
    console.log(`[FastTriage] ✅ Instant match found (${Math.round(fastResult.similarity_score * 100)}% similarity) - skipping API call`);
    return fastResult;
  }

  // STEP 2: Fall back to AI API if no good dataset match
  console.log(`[FastTriage] ⚠️ No good match found, using AI API`);
  const rules = inferPriorityAndZoneByRules(symptoms, additionalInfo);

  const prompt = `You are an Emergency Department triage assistant.
Return ONLY valid JSON with this exact schema:
{
  "priority": "P1|P2|P3|P4|P5",
  "confidence": <number 0..1>,
  "justification": "short clinical reasoning",
  "recommendations": ["string", "string", "string"]
}

Clinical context:
- Symptoms: ${(symptoms || []).map((s) => `${s.name} (severity ${s.severity}/10): ${s.description || "none"}`).join("; ")}
- Additional info: ${additionalInfo || "none"}

Safety rules:
- Trauma + fracture + road accident should generally not be P3 unless clearly minor.
- If life-threatening signs exist, choose P1.
- If unstable trauma is suspected, choose P2/P1.
`;

  try {
    const openai = getOpenAIClient();

    const completion = await openai.chat.completions.create({
      model: process.env.TRIAGE_MODEL || "z-ai/glm-5.2",
      messages: [
        { role: "system", content: "You output strict JSON only." },
        { role: "user", content: prompt },
      ],
      temperature: 0.05,
      top_p: 1,
      max_tokens: 700,
      seed: 42,
      stream: false,
    });

    const responseContent = completion.choices?.[0]?.message?.content || "";
    const parsed = extractJsonObject(responseContent);

    if (!parsed || !["P1", "P2", "P3", "P4", "P5"].includes(parsed.priority)) {
      throw new Error("Invalid JSON or priority from AI model");
    }

    const aiPriority = parsed.priority;

    // Zone resolution: keep trauma/pediatric overrides from deterministic rules.
    let zone =
      DEFAULT_ZONE_BY_PRIORITY[aiPriority] || DEFAULT_ZONE_BY_PRIORITY.P3;
    if (
      rules.zone_name === "Chirurgie" &&
      (aiPriority === "P1" || aiPriority === "P2" || aiPriority === "P3")
    ) {
      zone = TRAUMA_ZONE;
    }
    if (rules.zone_name === "Pédiatrie" && aiPriority !== "P1") {
      zone = PEDIATRIC_ZONE;
    }
    if (aiPriority === "P1") {
      zone = DECHOC_ZONE;
    }

    return {
      priority: aiPriority,
      zone_id: zone.id,
      zone_name: zone.name,
      confidence: Number(parsed.confidence ?? 0.75),
      justification:
        parsed.justification || "AI triage recommendation generated.",
      recommendations: Array.isArray(parsed.recommendations)
        ? parsed.recommendations
        : rules.recommendations,
      model_version: process.env.TRIAGE_MODEL || "glm-5.2",
    };
  } catch (error) {
    console.error("AI Triage Error:", error.message || error);

    return {
      ...rules,
      confidence: Math.max(0.65, rules.confidence),
      justification: `${rules.justification} AI unavailable -> deterministic fallback applied.`,
      model_version: "glm-5.2+fallback-rules-v2",
    };
  }
}

module.exports = { getTriageRecommendation, inferPriorityAndZoneByRules };
