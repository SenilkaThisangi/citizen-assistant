import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifyBearerToken } from "../_lib/auth.js";
import { getAdminDb } from "../_lib/firebaseAdmin.js";
import { resolveServiceRoute } from "../../shared/lk/routes.js";
import type { Journey, JourneyStep, ServiceRecord, WalletDocument } from "../../shared/schemas/index.js";

function buildJourneySteps(
  routeSteps: ServiceRecord["routes"][number]["steps"],
  validDocTypes: Set<string>,
  now: string
): JourneyStep[] {
  return routeSteps.map((step) => {
    const autoDone =
      step.type === "document" &&
      Boolean(step.docTypes?.length) &&
      step.docTypes!.every((dt) => validDocTypes.has(dt));

    return {
      id: step.id,
      order: step.order,
      type: step.type,
      ...(step.docTypes ? { docTypes: step.docTypes } : {}),
      title: step.title,
      detail: step.detail,
      ...(step.office ? { office: step.office } : {}),
      done: autoDone,
      ...(autoDone ? { doneAt: now, completedBy: "auto" as const } : {})
    };
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await verifyBearerToken(req);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const {
    profileId,
    serviceId,
    routeId,
    intakeAnswers = {},
    sourceLetterId
  } = (req.body ?? {}) as {
    profileId?: string;
    serviceId?: string;
    routeId?: string;
    intakeAnswers?: Record<string, string>;
    sourceLetterId?: string;
  };

  if (!profileId || !serviceId) {
    return res.status(400).json({ error: "profileId and serviceId are required" });
  }

  try {
    const db = getAdminDb();
    const svcSnap = await db.collection("services").doc(serviceId).get();
    if (!svcSnap.exists) {
      return res.status(404).json({ error: "Service not found" });
    }

    const service = svcSnap.data() as ServiceRecord;
    const route =
      (routeId ? service.routes.find((r) => r.id === routeId) : undefined) ??
      resolveServiceRoute(service, intakeAnswers);

    const profileRef = db
      .collection("users")
      .doc(user.uid)
      .collection("profiles")
      .doc(profileId);
    const journeysRef = profileRef.collection("journeys");
    const docsSnap = await profileRef.collection("documents").get();

    const validDocTypes = new Set(
      docsSnap.docs
        .map((d) => d.data() as WalletDocument)
        .filter((d) => d.status === "valid")
        .map((d) => d.docType)
    );

    const existingJourneysSnap = await journeysRef.get();
    const existingJourneys = existingJourneysSnap.docs.map(
      (d) => d.data() as Journey
    );

    const now = new Date().toISOString();
    const linkedJourneyIds: string[] = [];

    // Auto-spawn linked prerequisite journeys if not already active/completed
    for (const prereqServiceId of route.prerequisites ?? []) {
      const existing = existingJourneys.find(
        (j) => j.serviceId === prereqServiceId && j.status !== "saved_for_later"
      );
      if (existing) {
        linkedJourneyIds.push(existing.id);
        continue;
      }

      const prereqSnap = await db.collection("services").doc(prereqServiceId).get();
      if (!prereqSnap.exists) continue;

      const prereqService = prereqSnap.data() as ServiceRecord;
      const prereqRoute = resolveServiceRoute(prereqService, {});
      const prereqDocRef = journeysRef.doc();

      const prereqJourney: Journey = {
        id: prereqDocRef.id,
        serviceId: prereqService.id,
        routeId: prereqRoute.id,
        serviceTitle: prereqService.titles,
        routeTitle: prereqRoute.titles,
        intakeAnswers: {},
        serviceVersion: prereqService.version ?? 1,
        status: "active",
        startedAt: now,
        steps: buildJourneySteps(prereqRoute.steps, validDocTypes, now),
        linkedJourneyIds: [],
        formData: {}
      };

      await prereqDocRef.set(prereqJourney);
      linkedJourneyIds.push(prereqDocRef.id);
    }

    const journeyRef = journeysRef.doc();
    const newJourney: Journey = {
      id: journeyRef.id,
      serviceId: service.id,
      routeId: route.id,
      serviceTitle: service.titles,
      routeTitle: route.titles,
      intakeAnswers,
      serviceVersion: service.version ?? 1,
      status: "active",
      startedAt: now,
      ...(service.yearlyFields?.deadline ? { deadline: service.yearlyFields.deadline } : {}),
      ...(sourceLetterId ? { sourceLetterId } : {}),
      steps: buildJourneySteps(route.steps, validDocTypes, now),
      linkedJourneyIds,
      formData: {}
    };

    await journeyRef.set(newJourney);

    return res.status(200).json({
      ok: true,
      journeyId: journeyRef.id,
      linkedJourneyIds
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to start journey"
    });
  }
}
