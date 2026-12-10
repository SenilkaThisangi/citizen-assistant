import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireRole } from "../_lib/auth.js";
import { getAdminAuth, getAdminDb } from "../_lib/firebaseAdmin.js";

const DEMO_UIDS = new Set(["demo-officer", "demo-admin"]);

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const caller = await requireRole(req, res, ["admin"]);
  if (!caller) return;

  try {
    const db = getAdminDb();
    const adminAuth = getAdminAuth();

    const [servicesSnapshot, notesSnapshot, docTypesSnapshot, usersList] =
      await Promise.all([
        db.collection("services").get(),
        db.collection("officeNotes")
          .where("status", "==", "pending")
          .get(),
        db.collection("documentTypes").get(),
        adminAuth.listUsers(1000)
      ]);

    const services = servicesSnapshot.docs.map((doc) => ({
      ...doc.data(),
      id: doc.id
    }));

    const pendingNotes = notesSnapshot.docs.map((doc) => ({
      ...doc.data(),
      id: doc.id
    }));

    const documentTypes = docTypesSnapshot.docs.map((doc) => ({
      ...doc.data(),
      id: doc.id
    }));

    const staffUsers = usersList.users
      .filter((u) => {
        const r = u.customClaims?.role;
        return r === "officer" || r === "admin";
      })
      .map((u) => ({
        uid: u.uid,
        email: u.email ?? null,
        displayName: u.displayName ?? null,
        role: u.customClaims?.role as "officer" | "admin",
        isDemo: DEMO_UIDS.has(u.uid)
      }));

    return res.status(200).json({
      ok: true,
      services,
      pendingNotes,
      documentTypes,
      staffUsers
    });
  } catch (error) {
    console.error("Failed to load admin data:", error);
    return res.status(500).json({ error: "Failed to load admin data" });
  }
}
