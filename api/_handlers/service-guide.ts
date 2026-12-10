import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Type } from "@google/genai";
import { getAdminDb } from "../_lib/firebaseAdmin.js";
import { callGeminiWithRetry, getGemini, MODELS } from "../_lib/gemini.js";

const LANG_NAME: Record<string, string> = {
  en: "English",
  si: "Sinhala",
  ta: "Tamil"
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { query, lang = "en" } = (req.body ?? {}) as {
    query?: string;
    lang?: string;
  };

  const trimmed = query?.trim();
  if (!trimmed) {
    return res.status(400).json({ error: "Query is required" });
  }

  try {
    const db = getAdminDb();
    const servicesSnap = await db
      .collection("services")
      .where("status", "==", "published")
      .get();

    const catalog = servicesSnap.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        category: data.category,
        titleEn: data.titles?.en ?? doc.id,
        titleSi: data.titles?.si ?? "",
        titleTa: data.titles?.ta ?? "",
        summaryEn: data.summary?.en ?? ""
      };
    });

    const ai = getGemini();

    const matchRes = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: MODELS.flash,
        contents: `You match a Sri Lankan citizen's request to a verified government service catalog.
Catalog:
${JSON.stringify(catalog)}

User query (may be English, Sinhala, Tamil, or Singlish): "${trimmed}"

Return JSON with serviceId (exact id from catalog if confident >= 0.65, otherwise empty string) and confidence (0 to 1).`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              serviceId: { type: Type.STRING },
              confidence: { type: Type.NUMBER }
            },
            required: ["serviceId", "confidence"]
          }
        }
      })
    );

    const parsedMatch = JSON.parse(matchRes.text ?? "{}") as {
      serviceId?: string;
      confidence?: number;
    };

    const matched = catalog.find(
      (s) => s.id === parsedMatch.serviceId && (parsedMatch.confidence ?? 0) >= 0.65
    );

    if (matched) {
      return res.status(200).json({
        verificationStatus: "verified_kb",
        serviceId: matched.id,
        confidence: parsedMatch.confidence ?? 1
      });
    }

    // Log unknown service query as backlog demand
    await db.collection("unverifiedQueries").add({
      query: trimmed,
      lang,
      createdAt: new Date().toISOString()
    });

    const targetLang = LANG_NAME[lang] ?? "English";
    let sources: { title: string; url: string }[] = [];
    let groundedText = "";

    // Attempt Google Search grounding first; gracefully fall back if free tier returns 429
    try {
      const grounded = await ai.models.generateContent({
        model: MODELS.flash,
        contents: `Briefly explain how to obtain this Sri Lankan government service: "${trimmed}". Prefer official gov.lk sources. Include required documents, main steps, and office to visit.`,
        config: {
          tools: [{ googleSearch: {} }]
        }
      });
      groundedText = grounded.text ?? "";
      const chunks =
        grounded.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      sources = chunks
        .map((c) => ({
          title: c.web?.title || "Official Source",
          url: c.web?.uri || ""
        }))
        .filter((s) => Boolean(s.url))
        .slice(0, 4);
    } catch {
      groundedText = "";
    }

    const fallbackPrompt = groundedText
      ? `Format the following Sri Lankan government service info into clear JSON in ${targetLang}. Do not invent fees or offices not mentioned.\n\nInfo:\n${groundedText}`
      : `Provide general, cautious guidance in ${targetLang} for this Sri Lankan government service: "${trimmed}". Never invent exact fees — advise confirming locally at the relevant office.`;

    const structuredRes = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: MODELS.flash,
        contents: fallbackPrompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              requiredDocs: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              steps: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              office: { type: Type.STRING },
              feesNote: { type: Type.STRING }
            },
            required: ["title", "summary", "requiredDocs", "steps", "office", "feesNote"]
          }
        }
      })
    );

    const groundedAnswer = JSON.parse(structuredRes.text ?? "{}");

    return res.status(200).json({
      verificationStatus: "unverified",
      groundedAnswer,
      sources
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to look up service"
    });
  }
}
