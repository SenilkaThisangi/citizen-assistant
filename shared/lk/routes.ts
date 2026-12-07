import type {
  RequiredDocument,
  ServiceRecord,
  ServiceRoute
} from "../schemas/service.js";

function matchesCondition(
  when: Record<string, string>,
  answers: Record<string, string>
): boolean {
  return Object.entries(when).every(([key, expected]) => answers[key] === expected);
}

export function resolveServiceRoute(
  service: ServiceRecord,
  intakeAnswers: Record<string, string>
): ServiceRoute {
  // Prefer the most specific matching route (most conditions matched)
  const matching = service.routes
    .filter((route) => matchesCondition(route.when, intakeAnswers))
    .sort((a, b) => Object.keys(b.when).length - Object.keys(a.when).length);

  return matching[0] ?? service.routes[0];
}

export function getEffectiveDocumentsForRoute(
  route: ServiceRoute,
  intakeAnswers: Record<string, string>
): RequiredDocument[] {
  const docs: RequiredDocument[] = [...route.requiredDocuments];

  for (const cond of route.conditionalDocuments) {
    if (matchesCondition(cond.when, intakeAnswers)) {
      docs.push({
        docType: cond.docType,
        mandatory: cond.mandatory,
        notes: cond.notes
      });
    }
  }

  return docs;
}
