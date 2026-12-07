import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  areNicsEqual,
  evaluateJourneyReadiness,
  extractBirthYearFromNic,
  getEffectiveDocumentsForRoute,
  normaliseNic,
  resolveServiceRoute
} from "../shared/lk/index.js";
import {
  DocumentTypeSchema,
  OfficeNoteSchema,
  ServiceSchema
} from "../shared/schemas/index.js";

// NIC normalisation checks
assert.equal(normaliseNic("621234567V"), "196212304567");
assert.equal(normaliseNic("621234567x"), "196212304567");
assert.equal(normaliseNic("1962 1230 4567"), "196212304567");
assert.equal(normaliseNic("invalid"), null);
assert.equal(areNicsEqual("621234567V", "196212304567"), true);
assert.equal(areNicsEqual("621234567V", "196212304568"), false);
assert.equal(extractBirthYearFromNic("621234567V"), 1962);

// Validate seed JSON files against Zod schemas
const seedDir = path.resolve(process.cwd(), "seed");

const docTypes = JSON.parse(
  fs.readFileSync(path.join(seedDir, "documentTypes.json"), "utf8")
) as unknown[];
for (const dt of docTypes) {
  DocumentTypeSchema.parse(dt);
}

const notes = JSON.parse(
  fs.readFileSync(path.join(seedDir, "officeNotes.json"), "utf8")
) as unknown[];
for (const note of notes) {
  OfficeNoteSchema.parse(note);
}

const servicesDir = path.join(seedDir, "services");
const serviceFiles = fs.readdirSync(servicesDir).filter((f) => f.endsWith(".json"));
assert.equal(serviceFiles.length, 6, "Expected 6 hero service seed files");

const services = new Map<string, ReturnType<typeof ServiceSchema.parse>>();
for (const file of serviceFiles) {
  const parsed = ServiceSchema.parse(
    JSON.parse(fs.readFileSync(path.join(servicesDir, file), "utf8"))
  );
  services.set(parsed.id, parsed);
}

// Pension routing check
const pension = services.get("pension_life_cert")!;
assert.equal(
  resolveServiceRoute(pension, { retired_after_2016: "yes", fingerprints_registered: "yes" }).id,
  "bank_fingerprint"
);
assert.equal(
  resolveServiceRoute(pension, { retired_after_2016: "no", fingerprints_registered: "no" }).id,
  "gn_paper_form"
);

// Police report routing + prerequisite check
const police = services.get("police_report")!;
const localPoliceRoute = resolveServiceRoute(police, { purpose: "local" });
assert.equal(localPoliceRoute.id, "local_station");
assert.deepEqual(localPoliceRoute.prerequisites, ["gn_residence_character"]);

const visaPoliceRoute = resolveServiceRoute(police, { purpose: "visa" });
assert.equal(visaPoliceRoute.id, "hq_visa_clearance");
assert.ok(visaPoliceRoute.appointmentUrl);

// GN DS-4 conditional marital status doc check
const gn = services.get("gn_residence_character")!;
const gnRoute = resolveServiceRoute(gn, { purpose: "normal", marital_status: "unmarried" });
const gnDocs = getEffectiveDocumentsForRoute(gnRoute, { marital_status: "unmarried" });
assert.ok(gnDocs.some((d) => d.docType === "unmarried_affidavit"));

// Readiness gate check
const ready = evaluateJourneyReadiness(
  [{ docType: "nic", mandatory: true }],
  [
    {
      id: "d1",
      docType: "nic",
      uploadedAt: "2026-12-07T00:00:00Z",
      autoDeleteAt: "2027-01-06T00:00:00Z",
      status: "valid",
      extractedFields: {},
      issues: []
    }
  ],
  []
);
assert.equal(ready.status, "pre_verified");

const blocked = evaluateJourneyReadiness(
  [{ docType: "nic", mandatory: true }],
  [
    {
      id: "d1",
      docType: "nic",
      uploadedAt: "2026-12-07T00:00:00Z",
      autoDeleteAt: "2027-01-06T00:00:00Z",
      status: "valid",
      extractedFields: {},
      issues: []
    }
  ],
  [
    {
      field: "address",
      docA: "nic",
      docB: "electoral_register",
      valueA: "No 12, Kandy Rd",
      valueB: "No 45, Colombo Rd",
      severity: "high",
      message: { en: "Address mismatch", si: "", ta: "" }
    }
  ]
);
assert.equal(blocked.status, "has_issues");

console.log("All Sri Lanka helper tests and 6 seed schemas passed.");
