import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireRole } from "../_lib/auth.js";
import { getAdminDb } from "../_lib/firebaseAdmin.js";
import { ServiceSchema } from "../../shared/schemas/service.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const caller = await requireRole(req, res, ["admin"]);
  if (!caller) return;

  const { action = "publish_service", service, noteId } = (req.body ?? {}) as {
    action?: "publish_service" | "save_draft" | "approve_note" | "reject_note";
    service?: unknown;
    noteId?: string;
  };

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

    const status = action === "save_draft" ? "draft" : "published";
    const parsed = ServiceSchema.parse({
      ...(service as Record<string, unknown>),
      status,
      verifiedAt: new Date().toISOString().slice(0, 10)
    });

    await db.collection("services").doc(parsed.id).set(parsed);
    return res.status(200).json({ ok: true, serviceId: parsed.id, status });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : "Validation or publish failed"
    });
  }
}
