import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Type } from "@google/genai";
import { verifyBearerToken } from "../_lib/auth.js";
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

  const user = await verifyBearerToken(req);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { imageBase64, mimeType = "image/jpeg", lang = "en" } = (req.body ?? {}) as {
    imageBase64?: string;
    mimeType?: string;
    lang?: string;
  };

  if (!imageBase64) {
    return res.status(400).json({ error: "imageBase64 is required" });
  }

  try {
    const db = getAdminDb();
    const svcSnap = await db
      .collection("services")
      .where("status", "==", "published")
      .get();

    const catalog = svcSnap.docs.map((d) => ({
      id: d.id,
      title: d.data().titles?.en ?? d.id
    }));

    const targetLang = LANG_NAME[lang] ?? "English";
    const ai = getGemini();

    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: MODELS.pro,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `You are explaining an official Sri Lankan government letter to a citizen in simple, clear ${targetLang}.
Known verified services in our app:
${JSON.stringify(catalog)}

Read the letter image carefully. Extract:
- plainSummary: 2-3 clear sentences in ${targetLang} explaining what the letter says and why it matters.
- senderAuthority: the government department/office that sent it.
- deadlineDate: YYYY-MM-DD or readable date if mentioned, otherwise empty string.
- urgency: "high", "medium", or "low".
- actionItems: 2-4 concrete next steps in ${targetLang}.
- matchedServiceId: exact id from the catalog above if this letter relates to one of them, otherwise empty string.

Never invent deadlines or fees that are not in the letter.`
              },
              { inlineData: { mimeType, data: imageBase64 } }
            ]
          }
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              plainSummary: { type: Type.STRING },
              senderAuthority: { type: Type.STRING },
              deadlineDate: { type: Type.STRING },
              urgency: { type: Type.STRING },
              actionItems: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              matchedServiceId: { type: Type.STRING }
            },
            required: [
              "plainSummary",
              "senderAuthority",
              "deadlineDate",
              "urgency",
              "actionItems",
              "matchedServiceId"
            ]
          }
        }
      })
    );

    const parsed = JSON.parse(response.text ?? "{}") as {
      plainSummary: string;
      senderAuthority: string;
      deadlineDate?: string;
      urgency: "high" | "medium" | "low";
      actionItems: string[];
      matchedServiceId?: string;
    };

    const validMatch = catalog.some((c) => c.id === parsed.matchedServiceId)
      ? parsed.matchedServiceId
      : "";

    return res.status(200).json({
      ok: true,
      result: {
        ...parsed,
        matchedServiceId: validMatch
      }
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to analyze letter"
    });
  }
}
