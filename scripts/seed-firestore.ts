import fs from "node:fs";
import path from "node:path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import {
  DocumentTypeSchema,
  OfficeNoteSchema,
  ServiceSchema
} from "../shared/schemas/index.js";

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

async function main() {
  loadEnvLocal();

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Missing FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, or FIREBASE_PRIVATE_KEY in .env.local");
  }

  if (getApps().length === 0) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
  const db = getFirestore();
  const seedDir = path.resolve(process.cwd(), "seed");

  const docTypes = JSON.parse(
    fs.readFileSync(path.join(seedDir, "documentTypes.json"), "utf8")
  ) as unknown[];
  const batch = db.batch();

  for (const raw of docTypes) {
    const parsed = DocumentTypeSchema.parse(raw);
    batch.set(db.collection("documentTypes").doc(parsed.id), parsed);
  }

  const notes = JSON.parse(
    fs.readFileSync(path.join(seedDir, "officeNotes.json"), "utf8")
  ) as unknown[];
  for (const raw of notes) {
    const parsed = OfficeNoteSchema.parse(raw);
    batch.set(db.collection("officeNotes").doc(parsed.id), parsed);
  }

  const servicesDir = path.join(seedDir, "services");
  const serviceFiles = fs
    .readdirSync(servicesDir)
    .filter((f) => f.endsWith(".json"));

  for (const file of serviceFiles) {
    const raw = JSON.parse(
      fs.readFileSync(path.join(servicesDir, file), "utf8")
    ) as unknown;
    const parsed = ServiceSchema.parse(raw);
    batch.set(db.collection("services").doc(parsed.id), parsed);
  }

  await batch.commit();
  console.log(
    `Seeded ${docTypes.length} documentTypes, ${notes.length} officeNotes, and ${serviceFiles.length} services to Firestore.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
