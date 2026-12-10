import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifyBearerToken } from "../_lib/auth.js";
import { getAdminDb } from "../_lib/firebaseAdmin.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await verifyBearerToken(req);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { serviceId, district, officeName, noteText, lang = "en" } = (req.body ?? {}) as {
    serviceId?: string;
    district?: string;
    officeName?: string;
    noteText?: string;
    lang?: "en" | "si" | "ta";
  };

  if (!serviceId?.trim() || !district?.trim() || !officeName?.trim() || !noteText?.trim()) {
    return res.status(400).json({ error: "All fields are required" });
  }

  const db = getAdminDb();
  const docRef = db.collection("officeNotes").doc();

  const noteObj = {
    en: lang === "en" ? noteText.trim() : noteText.trim(),
    si: lang === "si" ? noteText.trim() : "",
    ta: lang === "ta" ? noteText.trim() : ""
  };

  await docRef.set({
    id: docRef.id,
    serviceId: serviceId.trim(),
    district: district.trim(),
    officeName: officeName.trim(),
    note: noteObj,
    status: "pending",
    submittedBy: user.uid,
    createdAt: new Date().toISOString()
  });

  return res.status(200).json({ ok: true, id: docRef.id });
}
