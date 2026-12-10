import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Type } from "@google/genai";
import { getFirebaseAdmin } from "../_lib/firebaseAdmin.js";
import { getGemini, MODELS } from "../_lib/gemini.js";

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  const firebaseAdmin = Boolean(getFirebaseAdmin());

  let geminiFlash: { ok: boolean; sample?: string; error?: string } = {
    ok: false
  };
  let groundingWithJson: {
    ok: boolean;
    supportsCombined: boolean;
    sourcesCount?: number;
    error?: string;
  } = {
    ok: false,
    supportsCombined: false
  };

  try {
    const ai = getGemini();

    // 1. Basic Gemini Flash structured JSON test
    const flashRes = await ai.models.generateContent({
      model: MODELS.flash,
      contents: "Reply with a short greeting in English and Sinhala.",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            en: { type: Type.STRING },
            si: { type: Type.STRING }
          },
          required: ["en", "si"]
        }
      }
    });

    geminiFlash = {
      ok: true,
      sample: flashRes.text ?? ""
    };

    // 2. Spike test: Google Search Grounding + JSON Schema in one call
    try {
      const groundedRes = await ai.models.generateContent({
        model: MODELS.flash,
        contents:
          "What is the official website of the Department of Pensions Sri Lanka? Return JSON with siteName and url.",
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              siteName: { type: Type.STRING },
              url: { type: Type.STRING }
            },
            required: ["siteName", "url"]
          }
        }
      });

      const chunks =
        groundedRes.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];

      groundingWithJson = {
        ok: true,
        supportsCombined: true,
        sourcesCount: chunks.length
      };
    } catch (groundErr) {
      groundingWithJson = {
        ok: false,
        supportsCombined: false,
        error:
          groundErr instanceof Error
            ? groundErr.message
            : "Combined grounding + JSON failed (use 2-step fallback)."
      };
    }

    return res.status(200).json({
      ok: geminiFlash.ok,
      firebaseAdmin,
      geminiFlash,
      groundingWithJson
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      firebaseAdmin,
      geminiFlash,
      groundingWithJson,
      error: err instanceof Error ? err.message : "Unknown error"
    });
  }
}
