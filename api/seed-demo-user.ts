import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifyBearerToken } from "./_lib/auth.js";
import { getAdminDb } from "./_lib/firebaseAdmin.js";
import { normaliseNic } from "../shared/lk/nic.js";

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

  const { reset = false } = (req.body ?? {}) as { reset?: boolean };
  const db = getAdminDb();
  const userRef = db.collection("users").doc(user.uid);
  const profilesRef = userRef.collection("profiles");

  const existingProfiles = await profilesRef.get();
  if (!existingProfiles.empty && !reset) {
    return res.status(200).json({ ok: true, seeded: false });
  }

  if (reset && !existingProfiles.empty) {
    for (const p of existingProfiles.docs) {
      await clearCollection(p.ref.collection("documents"));
      await clearCollection(p.ref.collection("documentBlobs"));
      await clearCollection(p.ref.collection("journeys"));
      await p.ref.delete();
    }
  }

  const now = new Date().toISOString();
  const autoDeleteAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  await userRef.set(
    {
      preferredLang: "en",
      role: "citizen",
      isDemo: true,
      updatedAt: now
    },
    { merge: true }
  );

  // Synthetic demo profiles (zero real PII)
  const demoProfiles = [
    {
      id: "me",
      displayName: "Nimali (Me)",
      relation: "Self",
      walletFacts: {
        fullNameEn: "NIMALI PERERA",
        fullNameLocal: "නිමාලි පෙරේරා",
        nicNumber: "199461203114",
        nicNumberNormalised: normaliseNic("199461203114") ?? "",
        address: "No. 24, Nawala Road, Nugegoda",
        gnDivision: "Nawala West",
        district: "Colombo",
        maritalStatus: "unmarried",
        phone: "0770001122"
      },
      crossDocMismatches: []
    },
    {
      id: "thaththa",
      displayName: "Thaththa",
      relation: "Father",
      walletFacts: {
        fullNameEn: "SUNIL BANDARA PERERA",
        fullNameLocal: "සුනිල් බණ්ඩාර පෙරේරා",
        nicNumber: "581234567V",
        nicNumberNormalised: normaliseNic("581234567V") ?? "",
        dob: "1958-05-03",
        address: "No. 14, Lake Round, Kurunegala",
        gnDivision: "Kurunegala Town North",
        district: "Kurunegala",
        maritalStatus: "married",
        pensionId: "PEN-2018-44102",
        phone: "0710003344"
      },
      crossDocMismatches: []
    },
    {
      id: "kasun",
      displayName: "Kasun",
      relation: "Brother",
      walletFacts: {
        fullNameEn: "KASUN CHATHURANGA PERERA",
        fullNameLocal: "කසුන් චතුරංග පෙරේරා",
        nicNumber: "199714502831",
        nicNumberNormalised: normaliseNic("199714502831") ?? "",
        dob: "1997-05-24",
        address: "No. 14, Lake Round, Kurunegala",
        gnDivision: "Kurunegala Town North",
        district: "Kurunegala",
        maritalStatus: "unmarried",
        phone: "0760005566"
      },
      crossDocMismatches: [
        {
          field: "address",
          docA: "nic",
          docB: "electoral_register",
          valueA: "No. 14, Lake Round, Kurunegala",
          valueB: "No. 14/B, Negombo Road, Kurunegala",
          severity: "high",
          message: {
            en: "Your NIC address differs from the electoral register extract. Bring a utility bill or confirm with your GN before applying.",
            si: "ඔබේ NIC ලිපිනය ඡන්ද හිමි නාමලේඛනයේ ලිපිනයට වඩා වෙනස්ය. යාමට පෙර ග්‍රාම නිලධාරී සමඟ තහවුරු කරගන්න.",
            ta: "உங்கள் NIC முகவரி வாக்காளர் இடாப்பு முகவரியிலிருந்து வேறுபடுகிறது. செல்வதற்கு முன் கிராம அலுவலரிடம் உறுதிப்படுத்தவும்."
          }
        }
      ]
    }
  ];

  const batch = db.batch();
  for (const profile of demoProfiles) {
    batch.set(profilesRef.doc(profile.id), profile);
  }

  // Seed two synthetic wallet docs for Kasun so mismatch demo works immediately
  const kasunDocs = profilesRef.doc("kasun").collection("documents");
  batch.set(kasunDocs.doc("demo_kasun_nic"), {
    id: "demo_kasun_nic",
    docType: "nic",
    uploadedAt: now,
    autoDeleteAt,
    status: "valid",
    extractedFields: {
      fullName: "KASUN CHATHURANGA PERERA",
      nicNumber: "199714502831",
      address: "No. 14, Lake Round, Kurunegala",
      dob: "1997-05-24"
    },
    issues: []
  });

  batch.set(kasunDocs.doc("demo_kasun_electoral"), {
    id: "demo_kasun_electoral",
    docType: "electoral_register",
    uploadedAt: now,
    autoDeleteAt,
    status: "warning",
    extractedFields: {
      fullName: "KASUN CHATHURANGA PERERA",
      address: "No. 14/B, Negombo Road, Kurunegala",
      issueDate: "2026-11-10"
    },
    issues: [
      {
        code: "address_mismatch",
        severity: "high",
        message: {
          en: "Address does not match NIC address.",
          si: "ලිපිනය NIC ලිපිනයට නොගැළපේ.",
          ta: "முகவரி NIC முகவரியுடன் பொருந்தவில்லை."
        }
      }
    ]
  });

  await batch.commit();

  return res.status(200).json({ ok: true, seeded: true });
}
