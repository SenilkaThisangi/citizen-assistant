
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getAdminDb } from "./_lib/firebaseAdmin.js";

const DEMO_ADMIN_PIN = process.env.ADMIN_DEMO_PIN || "1234";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const { pin } = (req.body ?? {}) as {
    pin?: string;
  };

  if (pin !== DEMO_ADMIN_PIN) {
    return res.status(403).json({
      error: "Invalid admin PIN"
    });
  }

  try {
    const db = getAdminDb();

    const [servicesSnapshot, notesSnapshot] = await Promise.all([
      db.collection("services").get(),
      db.collection("officeNotes")
        .where("status", "==", "pending")
        .get()
    ]);

    const services = servicesSnapshot.docs.map((doc) => ({
      ...doc.data(),
      id: doc.id
    }));

    const pendingNotes = notesSnapshot.docs.map((doc) => ({
      ...doc.data(),
      id: doc.id
    }));

    return res.status(200).json({
      ok: true,
      services,
      pendingNotes
    });
  } catch (error) {
    console.error("Failed to load admin data:", error);

    return res.status(500).json({
      error: "Failed to load admin data"
    });
  }
}
