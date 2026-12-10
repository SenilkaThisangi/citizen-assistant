import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getAdminAuth } from "../_lib/firebaseAdmin.js";

const DEMO_ACCOUNTS = {
  officer: { uid: "demo-officer", displayName: "Demo Officer" },
  admin: { uid: "demo-admin", displayName: "Demo Admin" }
} as const;

type DemoStaffRole = keyof typeof DEMO_ACCOUNTS;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (process.env.DISABLE_DEMO_ROLES === "true") {
    return res.status(403).json({ error: "Demo staff accounts are disabled." });
  }

  const { role } = (req.body ?? {}) as { role?: string };
  if (role !== "officer" && role !== "admin") {
    return res.status(400).json({ error: "Invalid demo role" });
  }

  const target = DEMO_ACCOUNTS[role as DemoStaffRole];

  try {
    const adminAuth = getAdminAuth();
    let currentRole: unknown;

    try {
      const existing = await adminAuth.getUser(target.uid);
      currentRole = existing.customClaims?.role;
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code !== "auth/user-not-found") throw err;
      await adminAuth.createUser({
        uid: target.uid,
        displayName: target.displayName
      });
    }

    if (currentRole !== role) {
      await adminAuth.setCustomUserClaims(target.uid, { role });
    }

    const customToken = await adminAuth.createCustomToken(target.uid);
    return res.status(200).json({ ok: true, customToken, role });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Could not sign in to demo account"
    });
  }
}
