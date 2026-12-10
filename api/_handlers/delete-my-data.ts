import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifyBearerToken } from "../_lib/auth.js";
import { getAdminDb } from "../_lib/firebaseAdmin.js";

async function clearCollection(ref: FirebaseFirestore.CollectionReference) {
  const snap = await ref.get();
  if (snap.empty) return;
  const batch = ref.firestore.batch();
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await verifyBearerToken(req);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const db = getAdminDb();
    const userRef = db.collection("users").doc(user.uid);
    const profilesSnap = await userRef.collection("profiles").get();

    for (const p of profilesSnap.docs) {
      await clearCollection(p.ref.collection("documents"));
      await clearCollection(p.ref.collection("documentBlobs"));
      await clearCollection(p.ref.collection("journeys"));
      await p.ref.delete();
    }

    const sessionsSnap = await db
      .collection("qrSessions")
      .where("uid", "==", user.uid)
      .get();
    if (!sessionsSnap.empty) {
      const batch = db.batch();
      sessionsSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }

    await userRef.delete();
    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to delete user data"
    });
  }
}
