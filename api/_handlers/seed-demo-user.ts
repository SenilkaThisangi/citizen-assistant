import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifyBearerToken } from "../_lib/auth.js";
import { getAdminDb } from "../_lib/firebaseAdmin.js";
import { normaliseNic } from "../../shared/lk/nic.js";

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

  // Seed a starter journey for Thaththa so the family home screen is immediately populated
  const thaththaJourneys = profilesRef.doc("thaththa").collection("journeys");
  batch.set(thaththaJourneys.doc("demo_thaththa_pension"), {
    id: "demo_thaththa_pension",
    serviceId: "pension_life_cert",
    routeId: "bank_fingerprint",
    serviceTitle: {
      en: "Annual Pensioner Life Certificate",
      si: "වාර්ෂික විශ්‍රාමික ජීවිත සහතිකය",
      ta: "வருடாந்த ஓய்வூதியர் உயிர்வாழ் சான்றிதழ்"
    },
    routeTitle: {
      en: "Bank Fingerprint Route (No Paper Form Needed)",
      si: "බැංකු ඇඟිලි සලකුණු ක්‍රමය (පෝරම අවශ්‍ය නැත)",
      ta: "வங்கி கைரேகை முறை (படிவம் தேவையில்லை)"
    },
    intakeAnswers: {
      retired_after_2016: "yes",
      fingerprints_registered: "yes"
    },
    serviceVersion: 1,
    status: "active",
    startedAt: now,
    deadline: "2027-03-31",
    steps: [
      {
        id: "p_bank_1",
        order: 1,
        type: "document",
        docTypes: ["nic"],
        title: {
          en: "Prepare NIC and Pension Number",
          si: "NIC සහ විශ්‍රාම අංකය සූදානම් කරන්න",
          ta: "NIC மற்றும் ஓய்வூதிய எண்ணைத் தயார் செய்யவும்"
        },
        detail: {
          en: "Bring your original NIC and pension ID number.",
          si: "ඔබේ මුල් NIC සහ විශ්‍රාම වැටුප් අංකය රැගෙන යන්න.",
          ta: "உங்கள் அசல் NIC மற்றும் ஓய்வூதிய எண்ணைக் கொண்டு வரவும்."
        },
        done: true,
        doneAt: now,
        completedBy: "auto"
      },
      {
        id: "p_bank_2",
        order: 2,
        type: "visit",
        title: {
          en: "Verify fingerprint at a participating bank (e.g. DFCC)",
          si: "සහභාගී වන බැංකුවකදී ඇඟිලි සලකුණ තහවුරු කරන්න",
          ta: "பங்கேற்கும் வங்கியில் கைரேகையை உறுதிப்படுத்தவும்"
        },
        detail: {
          en: "Complete digital life certificate verification at the counter. No GN or DS form is needed.",
          si: "කවුළුවේදී ඩිජිටල් ජීවිත සහතිකය තහවුරු කරන්න. ග්‍රාම නිලධාරී පෝරමය අවශ්‍ය නැත.",
          ta: "கவுண்டரில் டிஜிட்டல் உயிர்வாழ் சான்றிதழை உறுதிப்படுத்தவும்."
        },
        office: {
          en: "Participating Bank Branch",
          si: "සහභාගී වන බැංකු ශාඛාව",
          ta: "பங்கேற்கும் வங்கிக் கிளை"
        },
        done: false
      },
      {
        id: "p_bank_3",
        order: 3,
        type: "manual",
        title: {
          en: "Confirm status online on pensions.gov.lk",
          si: "pensions.gov.lk හි තත්ත්වය පරීක්ෂා කරන්න",
          ta: "pensions.gov.lk இல் நிலையைச் சரிபார்க்கவும்"
        },
        detail: {
          en: "Look up your life certificate status by NIC to confirm it is recorded.",
          si: "ඔබේ NIC අංකයෙන් ජීවිත සහතික තත්ත්වය සටහන් වී ඇති බව තහවුරු කරගන්න.",
          ta: "உங்கள் NIC எண் மூலம் சான்றிதழ் பதிவானதை உறுதிப்படுத்தவும்."
        },
        done: false
      }
    ],
    linkedJourneyIds: [],
    formData: {}
  });

  await batch.commit();

  return res.status(200).json({ ok: true, seeded: true });
}
