import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireRole } from "../_lib/auth.js";
import { callGeminiWithRetry, getGemini, MODELS } from "../_lib/gemini.js";

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const caller = await requireRole(req, res, ["admin"]);
  if (!caller) return;

  const { url, text, imageBase64, mimeType } = (req.body ?? {}) as {
    url?: string;
    text?: string;
    imageBase64?: string;
    mimeType?: string;
  };

  let sourceText = text?.trim() ?? "";
  let sourceUrl = url?.trim() ?? "";

  if (sourceUrl && !sourceText && !imageBase64) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      const fetched = await fetch(sourceUrl, { signal: controller.signal });
      clearTimeout(timeout);
      if (!fetched.ok) {
        return res.status(400).json({
          error: `Could not fetch URL (HTTP ${fetched.status}). Try pasting the page text or uploading a screenshot instead.`
        });
      }
      sourceText = stripHtml(await fetched.text()).slice(0, 12000);
    } catch {
      return res.status(400).json({
        error:
          "Could not reach that URL (gov.lk sites sometimes block automated fetches or have SSL issues). Paste the page text or upload a screenshot instead."
      });
    }
  }

  if (!sourceText && !imageBase64) {
    return res.status(400).json({ error: "Provide a URL, pasted text, or an image/PDF" });
  }

  try {
    const ai = getGemini();
    const instruction = `Convert the provided Sri Lankan government service information into a valid JSON object matching this exact TypeScript shape:
{
  "id": "snake_case_service_id",
  "status": "draft",
  "category": "gn" | "identity" | "pension" | "travel" | "civil" | "police" | "vehicles" | "land" | "tax" | "business" | "welfare" | "elders" | "disability" | "education" | "labour" | "elections" | "legal" | "consumer" | "family" | "customs" | "council",
  "titles": { "en": "...", "si": "...", "ta": "..." },
  "summary": { "en": "...", "si": "...", "ta": "..." },
  "intakeQuestions": [],
  "routes": [
    {
      "id": "standard",
      "when": {},
      "titles": { "en": "...", "si": "...", "ta": "..." },
      "prerequisites": [],
      "requiredDocuments": [{ "docType": "nic", "mandatory": true }],
      "conditionalDocuments": [],
      "steps": [
        { "id": "s1", "order": 1, "type": "document" | "form" | "visit" | "manual", "title": { "en": "...", "si": "...", "ta": "..." }, "detail": { "en": "...", "si": "...", "ta": "..." } }
      ],
      "fees": { "amountLkr": null, "notes": { "en": "...", "si": "...", "ta": "..." } },
      "processingTime": { "en": "...", "si": "...", "ta": "..." }
    }
  ],
  "sources": [{ "title": "Official Source", "url": "${sourceUrl || "https://www.gov.lk"}" }],
  "needsLocalConfirmation": [],
  "verifiedBy": "Admin AI Draft",
  "verifiedAt": "${new Date().toISOString().slice(0, 10)}",
  "version": 1
}

Rules:
- Never invent fees; set amountLkr to null if uncertain.
- Provide accurate English, Sinhala, and Tamil translations.
- Return ONLY valid JSON.`;

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      { text: sourceText ? `${instruction}\n\nSource content:\n${sourceText}` : instruction }
    ];

    if (imageBase64) {
      parts.push({
        inlineData: { mimeType: mimeType || "image/jpeg", data: imageBase64 }
      });
    }

    const aiRes = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: MODELS.pro,
        contents: [{ role: "user", parts }],
        config: { responseMimeType: "application/json" }
      })
    );

    const rawText = (aiRes.text ?? "{}")
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "");
    const parsed = JSON.parse(rawText);
    const draft = Array.isArray(parsed) ? (parsed[0] ?? {}) : parsed;
    return res.status(200).json({ ok: true, draft });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to draft service"
    });
  }
}
