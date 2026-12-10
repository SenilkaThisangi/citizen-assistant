import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Type } from "@google/genai";
import { verifyBearerToken } from "../_lib/auth.js";
import { getAdminDb } from "../_lib/firebaseAdmin.js";
import { callGeminiWithRetry, getGemini, MODELS } from "../_lib/gemini.js";
import { normaliseNic } from "../../shared/lk/nic.js";
import type { Journey, WalletDocument } from "../../shared/schemas/index.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await verifyBearerToken(req);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { profileId, imageBase64, mimeType = "image/jpeg", expectedDocType } = (req.body ?? {}) as {
    profileId?: string;
    imageBase64?: string;
    mimeType?: string;
    expectedDocType?: string;
  };

  if (!profileId || !imageBase64) {
    return res.status(400).json({ error: "profileId and imageBase64 are required" });
  }

  try {
    const db = getAdminDb();
    const docTypesSnap = await db.collection("documentTypes").get();
    const knownDocTypeIds = docTypesSnap.docs.map((d) => d.id);

    const ai = getGemini();
    const prompt = `Inspect this Sri Lankan official or supporting document image.
Known document type IDs: ${knownDocTypeIds.join(", ")}.
${expectedDocType ? `The user indicated this might be: ${expectedDocType}.` : ""}

Extract visible details accurately. Never invent values that are not readable.
If blurry, cut off, or unreadable, set isReadable = false and explain briefly.
Return JSON matching the schema.`;

    const visionRes = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: MODELS.flash,
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              { inlineData: { mimeType, data: imageBase64 } }
            ]
          }
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              docType: { type: Type.STRING },
              isReadable: { type: Type.BOOLEAN },
              readabilityReason: { type: Type.STRING },
              expiryDate: { type: Type.STRING },
              isExpired: { type: Type.BOOLEAN },
              extractedFields: {
                type: Type.OBJECT,
                properties: {
                  fullName: { type: Type.STRING },
                  nicNumber: { type: Type.STRING },
                  address: { type: Type.STRING },
                  dob: { type: Type.STRING },
                  issueDate: { type: Type.STRING },
                  passportNumber: { type: Type.STRING },
                  pensionId: { type: Type.STRING },
                  registrationNumber: { type: Type.STRING }
                }
              },
              issues: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    code: { type: Type.STRING },
                    severity: { type: Type.STRING },
                    messageEn: { type: Type.STRING },
                    messageSi: { type: Type.STRING },
                    messageTa: { type: Type.STRING }
                  },
                  required: ["code", "severity", "messageEn"]
                }
              }
            },
            required: ["docType", "isReadable", "isExpired", "extractedFields", "issues"]
          }
        }
      })
    );

    const parsed = JSON.parse(visionRes.text ?? "{}") as {
      docType?: string;
      isReadable?: boolean;
      readabilityReason?: string;
      expiryDate?: string;
      isExpired?: boolean;
      extractedFields?: Record<string, string>;
      issues?: {
        code: string;
        severity: string;
        messageEn: string;
        messageSi?: string;
        messageTa?: string;
      }[];
    };

    const docType =
      parsed.docType && knownDocTypeIds.includes(parsed.docType)
        ? parsed.docType
        : expectedDocType || parsed.docType || "other";

    const extractedFields: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed.extractedFields ?? {})) {
      if (typeof v === "string" && v.trim()) {
        extractedFields[k] = v.trim();
      }
    }

    const normalisedNic = normaliseNic(extractedFields.nicNumber);
    if (normalisedNic) {
      extractedFields.nicNumberNormalised = normalisedNic;
    }

    const issues = (parsed.issues ?? []).map((issue) => ({
      code: issue.code || "issue",
      severity: (issue.severity === "high" || issue.severity === "medium"
        ? issue.severity
        : "low") as "high" | "medium" | "low",
      message: {
        en: issue.messageEn,
        si: issue.messageSi || "",
        ta: issue.messageTa || ""
      }
    }));

    if (parsed.isReadable === false) {
      issues.unshift({
        code: "unreadable",
        severity: "high",
        message: {
          en: parsed.readabilityReason || "Image is too blurry or cropped to verify.",
          si: "ඡායාරූපය පැහැදිලි මදි. කරුණාකර නැවත ඡායාරූපයක් ගන්න.",
          ta: "புகைப்படம் தெளிவாக இல்லை. மீண்டும் எடுக்கவும்."
        }
      });
    }

    let status: WalletDocument["status"] = "valid";
    if (parsed.isReadable === false) {
      status = "unreadable";
    } else if (parsed.isExpired) {
      status = "expired";
    } else if (issues.some((i) => i.severity === "high" || i.severity === "medium")) {
      status = "warning";
    }

    const now = new Date().toISOString();
    const autoDeleteAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    const profileRef = db
      .collection("users")
      .doc(user.uid)
      .collection("profiles")
      .doc(profileId);
    const docRef = profileRef.collection("documents").doc();

    const walletDoc: WalletDocument = {
      id: docRef.id,
      docType,
      uploadedAt: now,
      autoDeleteAt,
      status,
      extractedFields,
      issues
    };

    const batch = db.batch();
    batch.set(docRef, walletDoc);
    batch.set(profileRef.collection("documentBlobs").doc(docRef.id), {
      dataUrl: `data:${mimeType};base64,${imageBase64}`,
      autoDeleteAt,
      uploadedAt: now
    });

    // Merge newly extracted facts into profile.walletFacts
    const factsUpdate: Record<string, string> = {};
    if (extractedFields.fullName) factsUpdate["walletFacts.fullNameEn"] = extractedFields.fullName;
    if (extractedFields.nicNumber) factsUpdate["walletFacts.nicNumber"] = extractedFields.nicNumber;
    if (normalisedNic) factsUpdate["walletFacts.nicNumberNormalised"] = normalisedNic;
    if (extractedFields.address) factsUpdate["walletFacts.address"] = extractedFields.address;
    if (extractedFields.dob) factsUpdate["walletFacts.dob"] = extractedFields.dob;
    if (extractedFields.pensionId) factsUpdate["walletFacts.pensionId"] = extractedFields.pensionId;

    if (Object.keys(factsUpdate).length > 0) {
      batch.update(profileRef, factsUpdate);
    }

    await batch.commit();

    // Auto-complete matching document steps on active journeys for this profile
    let autoCompletedSteps = 0;
    if (status === "valid") {
      const allDocsSnap = await profileRef.collection("documents").get();
      const validTypes = new Set(
        allDocsSnap.docs
          .map((d) => d.data() as WalletDocument)
          .filter((d) => d.status === "valid")
          .map((d) => d.docType)
      );

      const journeysSnap = await profileRef
        .collection("journeys")
        .where("status", "==", "active")
        .get();

      for (const jDoc of journeysSnap.docs) {
        const journey = jDoc.data() as Journey;
        let changed = false;
        const updatedSteps = journey.steps.map((step) => {
          if (
            !step.done &&
            step.type === "document" &&
            step.docTypes?.length &&
            step.docTypes.every((dt) => validTypes.has(dt))
          ) {
            changed = true;
            autoCompletedSteps += 1;
            return { ...step, done: true, doneAt: now, completedBy: "auto" as const };
          }
          return step;
        });

        if (changed) {
          const allDone = updatedSteps.every((s) => s.done);
          await jDoc.ref.update({
            steps: updatedSteps,
            ...(allDone ? { status: "completed" } : {})
          });
        }
      }
    }

    return res.status(200).json({
      ok: true,
      document: walletDoc,
      autoCompletedSteps
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to analyze document"
    });
  }
}
