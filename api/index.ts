import type { VercelRequest, VercelResponse } from "@vercel/node";
import adminData from "./_handlers/admin-data.js";
import analyzeLetter from "./_handlers/analyze-letter.js";
import checkDocument from "./_handlers/check-document.js";
import createOfficerPacket from "./_handlers/create-officer-packet.js";
import crossCheck from "./_handlers/cross-check.js";
import deleteMyData from "./_handlers/delete-my-data.js";
import demoRoleSignin from "./_handlers/demo-role-signin.js";
import draftService from "./_handlers/draft-service.js";
import publishService from "./_handlers/publish-service.js";
import resolveOfficerPacket from "./_handlers/resolve-officer-packet.js";
import seedDemoUser from "./_handlers/seed-demo-user.js";
import serviceGuide from "./_handlers/service-guide.js";
import setUserRole from "./_handlers/set-user-role.js";
import speak from "./_handlers/speak.js";
import startJourney from "./_handlers/start-journey.js";
import submitOfficeNote from "./_handlers/submit-office-note.js";
import testGemini from "./_handlers/test-gemini.js";

type ApiHandler = (req: VercelRequest, res: VercelResponse) => unknown | Promise<unknown>;

const ROUTES: Record<string, ApiHandler> = {
  "admin-data": adminData,
  "analyze-letter": analyzeLetter,
  "check-document": checkDocument,
  "create-officer-packet": createOfficerPacket,
  "cross-check": crossCheck,
  "delete-my-data": deleteMyData,
  "demo-role-signin": demoRoleSignin,
  "draft-service": draftService,
  "publish-service": publishService,
  "resolve-officer-packet": resolveOfficerPacket,
  "seed-demo-user": seedDemoUser,
  "service-guide": serviceGuide,
  "set-user-role": setUserRole,
  speak,
  "start-journey": startJourney,
  "submit-office-note": submitOfficeNote,
  "test-gemini": testGemini
};

function resolveRouteName(req: VercelRequest): string {
  const fromQuery = req.query?.route;
  if (typeof fromQuery === "string" && fromQuery.trim()) {
    return fromQuery.trim();
  }
  if (Array.isArray(fromQuery) && fromQuery[0]?.trim()) {
    return fromQuery[0].trim();
  }
  const pathname = new URL(req.url ?? "", "http://localhost").pathname;
  return pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const routeName = resolveRouteName(req);
  const target = ROUTES[routeName];
  if (!target) {
    return res.status(404).json({ error: `Unknown API route: ${routeName || "(empty)"}` });
  }
  return target(req, res);
}
