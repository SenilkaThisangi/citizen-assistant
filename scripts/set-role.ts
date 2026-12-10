import fs from "node:fs";
import path from "node:path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import type { UserRole } from "../shared/schemas/common.js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 ? process.argv[idx + 1] : undefined;
}

async function main() {
  loadEnvLocal();

  const uidArg = getArg("--uid");
  const emailArg = getArg("--email");
  const roleArg = getArg("--role") as UserRole | undefined;

  if ((!uidArg && !emailArg) || !roleArg || !["citizen", "officer", "admin"].includes(roleArg)) {
    console.error(
      "Usage: npm run set-role -- --uid <UID>|--email <EMAIL> --role <citizen|officer|admin>"
    );
    process.exit(1);
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Missing FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, or FIREBASE_PRIVATE_KEY in .env.local");
  }

  if (getApps().length === 0) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }

  const adminAuth = getAuth();
  const userRecord = uidArg
    ? await adminAuth.getUser(uidArg)
    : await adminAuth.getUserByEmail(emailArg!);

  const existing = userRecord.customClaims ?? {};
  const nextClaims =
    roleArg === "citizen"
      ? { ...existing, role: null }
      : { ...existing, role: roleArg };

  await adminAuth.setCustomUserClaims(userRecord.uid, nextClaims);
  console.log(
    `Updated custom claim for ${userRecord.uid} (${userRecord.email ?? "no email"}) -> role: ${roleArg}`
  );
  console.log("Note: the user must sign out and sign in again (or refresh their ID token) to pick up the new role.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
