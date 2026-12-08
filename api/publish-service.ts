import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getAdminDb } from "./_lib/firebaseAdmin.js";
import { ServiceSchema } from "../shared/schemas/service.js";

const DEMO_ADMIN_PIN = process.env.ADMIN_DEMO_PIN || "1234";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { pin, action = "publish_service", service, noteId } = (req.body ?? {}) as {
    pin?: string;
    action?: "publish_service" | "approve_note" | "reject_note";
    service?: unknown;
    noteId?: string;
  };

  if (pin !== DEMO_ADMIN_PIN) {
    return res.status(403).json({ error: "Invalid admin PIN" });
  }

  try {
    const db = getAdminDb();

    if (action === "approve_note" && noteId) {
      await db.collection("officeNotes").doc(noteId).update({ status: "community_tip" });
      return res.status(200).json({ ok: true });
    }

    if (action === "reject_note" && noteId) {
      await db.collection("officeNotes").doc(noteId).delete();
      return res.status(200).json({ ok: true });
    }

    const parsed = ServiceSchema.parse({
      ...(service as Record<string, unknown>),
      status: "published",
      verifiedAt: new Date().toISOString().slice(0, 10)
    });

    await db.collection("services").doc(parsed.id).set(parsed);
    return res.status(200).json({ ok: true, serviceId: parsed.id });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : "Validation or publish failed"
    });
  }
}
