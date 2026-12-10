import crypto from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifyBearerToken } from "../_lib/auth.js";
import { getAdminDb } from "../_lib/firebaseAdmin.js";
import {
  evaluateJourneyReadiness,
  getEffectiveDocumentsForRoute,
  resolveServiceRoute
} from "../../shared/lk/index.js";
import type {
  Journey,
  OfficerPacket,
  Profile,
  ServiceRecord,
  WalletDocument
} from "../../shared/schemas/index.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await verifyBearerToken(req);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { profileId, journeyId } = (req.body ?? {}) as {
    profileId?: string;
    journeyId?: string;
  };

  if (!profileId || !journeyId) {
    return res.status(400).json({ error: "profileId and journeyId are required" });
  }

  try {
    const db = getAdminDb();
    const profileRef = db
      .collection("users")
      .doc(user.uid)
      .collection("profiles")
      .doc(profileId);

    const [profileSnap, journeySnap, docsSnap, blobsSnap] = await Promise.all([
      profileRef.get(),
      profileRef.collection("journeys").doc(journeyId).get(),
      profileRef.collection("documents").get(),
      profileRef.collection("documentBlobs").get()
    ]);

    if (!profileSnap.exists || !journeySnap.exists) {
      return res.status(404).json({ error: "Profile or journey not found" });
    }

    const profile = profileSnap.data() as Profile;
    const journey = journeySnap.data() as Journey;
    const walletDocs = docsSnap.docs.map((d) => d.data() as WalletDocument);

    const blobMap = new Map<string, string>();
    blobsSnap.docs.forEach((d) => {
      const dataUrl = d.data().dataUrl as string | undefined;
      if (dataUrl) blobMap.set(d.id, dataUrl);
    });

    const svcSnap = await db.collection("services").doc(journey.serviceId).get();
    let requiredDocs: ReturnType<typeof getEffectiveDocumentsForRoute> = [];
    if (svcSnap.exists) {
      const service = svcSnap.data() as ServiceRecord;
      const route =
        service.routes.find((r) => r.id === journey.routeId) ??
        resolveServiceRoute(service, journey.intakeAnswers ?? {});
      requiredDocs = getEffectiveDocumentsForRoute(route, journey.intakeAnswers ?? {});
    }

    const readiness = evaluateJourneyReadiness(
      requiredDocs,
      walletDocs,
      profile.crossDocMismatches ?? []
    );

    const token = crypto.randomUUID();
    const code6 = String(crypto.randomInt(100000, 999999));
    const tokenNumber = `A-${String(crypto.randomInt(10, 99))}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

    const packet: OfficerPacket = {
      token,
      tokenNumber,
      readinessStatus: readiness.status,
      code6,
      uid: user.uid,
      profileId,
      journeyId,
      createdAt: now.toISOString(),
      expiresAt,
      snapshot: {
        profileName: profile.displayName,
        serviceTitle: journey.serviceTitle,
        routeTitle: journey.routeTitle,
        formData: journey.formData ?? {},
        documentStatuses: walletDocs.map((d) => ({
          docType: d.docType,
          status: d.status,
          ...(blobMap.get(d.id) ? { previewDataUrl: blobMap.get(d.id) } : {})
        })),
        mismatches: profile.crossDocMismatches ?? []
      }
    };

    await db.collection("qrSessions").doc(token).set(packet);

    return res.status(200).json({
      ok: true,
      token,
      code6,
      tokenNumber,
      readinessStatus: readiness.status,
      missingDocTypes: readiness.missingDocTypes,
      invalidDocTypes: readiness.invalidDocTypes,
      blockingMismatchesCount: readiness.blockingMismatches.length,
      expiresAt
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to create counter token"
    });
  }
}
