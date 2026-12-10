import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Type } from "@google/genai";
import { verifyBearerToken } from "../_lib/auth.js";
import { getAdminDb } from "../_lib/firebaseAdmin.js";
import { callGeminiWithRetry, getGemini, MODELS } from "../_lib/gemini.js";
import { areNicsEqual, normaliseNic } from "../../shared/lk/nic.js";
import type { CrossDocMismatch, WalletDocument } from "../../shared/schemas/index.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await verifyBearerToken(req);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { profileId } = (req.body ?? {}) as { profileId?: string };
  if (!profileId) {
    return res.status(400).json({ error: "profileId is required" });
  }

  try {
    const db = getAdminDb();
    const profileRef = db
      .collection("users")
      .doc(user.uid)
      .collection("profiles")
      .doc(profileId);

    const docsSnap = await profileRef.collection("documents").get();
    const docs = docsSnap.docs.map((d) => d.data() as WalletDocument);

    if (docs.length < 2) {
      await profileRef.update({ crossDocMismatches: [] });
      return res.status(200).json({ ok: true, mismatches: [] });
    }

    const mismatches: CrossDocMismatch[] = [];

    // Deterministic NIC comparison first (old 9+V/X and new 12-digit match cleanly)
    const docsWithNic = docs.filter((d) => Boolean(normaliseNic(d.extractedFields?.nicNumber)));
    for (let i = 0; i < docsWithNic.length; i++) {
      for (let j = i + 1; j < docsWithNic.length; j++) {
        const a = docsWithNic[i];
        const b = docsWithNic[j];
        const nicA = a.extractedFields.nicNumber ?? "";
        const nicB = b.extractedFields.nicNumber ?? "";
        if (!areNicsEqual(nicA, nicB)) {
          mismatches.push({
            field: "nicNumber",
            docA: a.docType,
            docB: b.docType,
            valueA: nicA,
            valueB: nicB,
            severity: "high",
            message: {
              en: `NIC numbers do not match between ${a.docType} (${nicA}) and ${b.docType} (${nicB}).`,
              si: `${a.docType} සහ ${b.docType} හි NIC අංක නොගැළපේ.`,
              ta: `${a.docType} மற்றும் ${b.docType} இல் NIC எண்கள் பொருந்தவில்லை.`
            }
          });
        }
      }
    }

    // Use Gemini to compare names and addresses across documents
    const summaryPayload = docs.map((d) => ({
      docType: d.docType,
      fullName: d.extractedFields?.fullName ?? null,
      address: d.extractedFields?.address ?? null,
      dob: d.extractedFields?.dob ?? null
    }));

    const ai = getGemini();
    const aiRes = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: MODELS.pro,
        contents: `Compare these Sri Lankan documents belonging to the same person for real discrepancies in fullName, address, or dob.
Rules:
- Do NOT flag NIC numbers (already checked in code).
- Tolerate minor Sinhala/English transliteration or initials (e.g., "W. A. Silva" vs "Wijesinghe Arachchige Silva") — only flag genuine name mismatches.
- DO flag different street names, house numbers, or towns in addresses (e.g. "No. 14, Lake Round" vs "No. 14/B, Negombo Road") as severity "high".
- Provide clear, short messages in English, Sinhala, and Tamil.

Documents:
${JSON.stringify(summaryPayload)}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              mismatches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    field: { type: Type.STRING },
                    docA: { type: Type.STRING },
                    docB: { type: Type.STRING },
                    valueA: { type: Type.STRING },
                    valueB: { type: Type.STRING },
                    samePersonConfidence: { type: Type.NUMBER },
                    severity: { type: Type.STRING },
                    messageEn: { type: Type.STRING },
                    messageSi: { type: Type.STRING },
                    messageTa: { type: Type.STRING }
                  },
                  required: [
                    "field",
                    "docA",
                    "docB",
                    "valueA",
                    "valueB",
                    "severity",
                    "messageEn"
                  ]
                }
              }
            },
            required: ["mismatches"]
          }
        }
      })
    );

    const parsed = JSON.parse(aiRes.text ?? "{}") as {
      mismatches?: {
        field: string;
        docA: string;
        docB: string;
        valueA: string;
        valueB: string;
        samePersonConfidence?: number;
        severity: string;
        messageEn: string;
        messageSi?: string;
        messageTa?: string;
      }[];
    };

    for (const m of parsed.mismatches ?? []) {
      if (m.field === "nicNumber") continue;
      mismatches.push({
        field: m.field,
        docA: m.docA,
        docB: m.docB,
        valueA: m.valueA,
        valueB: m.valueB,
        samePersonConfidence: m.samePersonConfidence,
        severity:
          m.severity === "high" || m.severity === "medium" ? m.severity : "low",
        message: {
          en: m.messageEn,
          si: m.messageSi || "",
          ta: m.messageTa || ""
        }
      });
    }

    await profileRef.update({ crossDocMismatches: mismatches });

    return res.status(200).json({ ok: true, mismatches });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Cross-document check failed"
    });
  }
}
