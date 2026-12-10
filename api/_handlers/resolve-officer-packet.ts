import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireRole } from "../_lib/auth.js";
import { getAdminDb } from "../_lib/firebaseAdmin.js";
import type { OfficerPacket } from "../../shared/schemas/index.js";

function buildDemoPacket(): OfficerPacket {
  const now = new Date();
  return {
    token: "demo-packet",
    tokenNumber: "A-04",
    readinessStatus: "has_issues",
    code6: "482910",
    uid: "demo",
    profileId: "kasun",
    journeyId: "demo_kasun_ds4",
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    snapshot: {
      profileName: "Kasun (Brother)",
      serviceTitle: {
        en: "GN Residence & Character Certificate (Form DS-4)",
        si: "ග්‍රාම නිලධාරී පදිංචි හා චරිත සහතිකය (DS-4)",
        ta: "கிராம அலுவலர் வதிவிட மற்றும் நன்னடத்தைச் சான்றிதழ் (DS-4)"
      },
      routeTitle: {
        en: "Standard Form DS-4 (GN Office Only)",
        si: "සාමාන්‍ය DS-4 පෝරමය (ග්‍රාම නිලධාරී කාර්යාලය පමණි)",
        ta: "சாதாரண DS-4 படிவம்"
      },
      formData: {
        fullNameEn: "KASUN CHATHURANGA PERERA",
        nicNumber: "199714502831",
        dob: "1997-05-24",
        address: "No. 14, Lake Round, Kurunegala",
        gnDivision: "Kurunegala Town North",
        district: "Kurunegala",
        maritalStatus: "unmarried",
        purpose: "Local Police Report for Employment",
        phone: "0760005566"
      },
      documentStatuses: [
        { docType: "nic", status: "valid" },
        { docType: "electoral_register", status: "warning" }
      ],
      mismatches: [
        {
          field: "address",
          docA: "nic",
          docB: "electoral_register",
          valueA: "No. 14, Lake Round, Kurunegala",
          valueB: "No. 14/B, Negombo Road, Kurunegala",
          severity: "high",
          message: {
            en: "NIC address differs from the electoral register extract. Verify current residence before issuing DS-4.",
            si: "NIC ලිපිනය ඡන්ද හිමි නාමලේඛනයේ ලිපිනයට වඩා වෙනස්ය.",
            ta: "NIC முகவரி வாக்காளர் இடாப்பு முகவரியிலிருந்து வேறுபடுகிறது."
          }
        }
      ]
    }
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const caller = await requireRole(req, res, ["officer", "admin"]);
  if (!caller) return;

  const { token, code6, demo } = (req.body ?? {}) as {
    token?: string;
    code6?: string;
    demo?: boolean;
  };

  if (demo) {
    return res.status(200).json({ ok: true, packet: buildDemoPacket() });
  }

  if (!token?.trim() && !code6?.trim()) {
    return res.status(400).json({ error: "Provide a QR token or 6-digit code" });
  }

  try {
    const db = getAdminDb();
    let packet: OfficerPacket | null = null;

    if (token?.trim()) {
      const snap = await db.collection("qrSessions").doc(token.trim()).get();
      if (snap.exists) {
        packet = snap.data() as OfficerPacket;
      }
    } else if (code6?.trim()) {
      const cleaned = code6.replace(/\D/g, "");
      const q = await db
        .collection("qrSessions")
        .where("code6", "==", cleaned)
        .limit(1)
        .get();
      if (!q.empty) {
        packet = q.docs[0].data() as OfficerPacket;
      }
    }

    if (!packet) {
      return res.status(404).json({ error: "Counter token not found or expired." });
    }

    if (new Date(packet.expiresAt).getTime() < Date.now()) {
      return res.status(410).json({ error: "This counter token has expired." });
    }

    return res.status(200).json({ ok: true, packet });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to load counter packet"
    });
  }
}
