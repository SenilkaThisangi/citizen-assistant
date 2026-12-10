import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireRole } from "../_lib/auth.js";
import { getAdminAuth } from "../_lib/firebaseAdmin.js";
import type { UserRole } from "../../shared/schemas/common.js";

const PROTECTED_DEMO_UIDS = new Set(["demo-officer", "demo-admin"]);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const caller = await requireRole(req, res, ["admin"]);
  if (!caller) return;

  const { email, uid, role } = (req.body ?? {}) as {
    email?: string;
    uid?: string;
    role?: UserRole;
  };

  if (!role || !["citizen", "officer", "admin"].includes(role)) {
    return res.status(400).json({ error: "Role must be citizen, officer, or admin." });
  }

  const cleanEmail = email?.trim().toLowerCase();
  const cleanUid = uid?.trim();
  if (!cleanEmail && !cleanUid) {
    return res.status(400).json({ error: "Provide a user email or UID." });
  }

  try {
    const adminAuth = getAdminAuth();
    const target = cleanUid
      ? await adminAuth.getUser(cleanUid)
      : await adminAuth.getUserByEmail(cleanEmail!);

    if (PROTECTED_DEMO_UIDS.has(target.uid)) {
      return res.status(400).json({ error: "Fixed demo accounts cannot be modified." });
    }

    if (target.uid === caller.uid && role !== "admin") {
      return res.status(400).json({ error: "You cannot remove your own admin role." });
    }

    const existing = target.customClaims ?? {};
    const nextClaims =
      role === "citizen"
        ? { ...existing, role: null }
        : { ...existing, role };

    await adminAuth.setCustomUserClaims(target.uid, nextClaims);

    return res.status(200).json({
      ok: true,
      uid: target.uid,
      email: target.email ?? null,
      role
    });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "auth/user-not-found") {
      return res.status(404).json({
        error: "No account found for that email. Ask them to sign in with Google once first."
      });
    }
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to update user role"
    });
  }
}
