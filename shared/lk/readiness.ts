import type { CrossDocMismatch, WalletDocument } from "../schemas/document.js";
import type { RequiredDocument } from "../schemas/service.js";

export interface ReadinessResult {
  status: "pre_verified" | "has_issues";
  missingDocTypes: string[];
  invalidDocTypes: string[];
  blockingMismatches: CrossDocMismatch[];
}

export function evaluateJourneyReadiness(
  requiredDocs: RequiredDocument[],
  walletDocs: WalletDocument[],
  mismatches: CrossDocMismatch[]
): ReadinessResult {
  const mandatoryTypes = requiredDocs
    .filter((d) => d.mandatory)
    .map((d) => d.docType);

  const missingDocTypes: string[] = [];
  const invalidDocTypes: string[] = [];

  for (const docType of mandatoryTypes) {
    const matches = walletDocs.filter((d) => d.docType === docType);
    if (matches.length === 0) {
      missingDocTypes.push(docType);
    } else if (!matches.some((d) => d.status === "valid")) {
      invalidDocTypes.push(docType);
    }
  }

  const blockingMismatches = mismatches.filter((m) => m.severity === "high");

  const isReady =
    missingDocTypes.length === 0 &&
    invalidDocTypes.length === 0 &&
    blockingMismatches.length === 0;

  return {
    status: isReady ? "pre_verified" : "has_issues",
    missingDocTypes,
    invalidDocTypes,
    blockingMismatches
  };
}
