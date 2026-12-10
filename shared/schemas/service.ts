import { z } from "zod";
import { LocalizedTextSchema } from "./common.js";

export const ServiceCategorySchema = z.enum([
  "gn",
  "identity",
  "pension",
  "travel",
  "civil",
  "police",
  "vehicles",
  "land",
  "tax",
  "business",
  "welfare",
  "elders",
  "disability",
  "education",
  "labour",
  "elections",
  "legal",
  "consumer",
  "family",
  "customs",
  "council"
]);

export const IntakeOptionSchema = z.object({
  value: z.string().min(1),
  label: LocalizedTextSchema
});

export const IntakeQuestionSchema = z.object({
  id: z.string().min(1),
  text: LocalizedTextSchema,
  options: z.array(IntakeOptionSchema).min(2),
  when: z.record(z.string(), z.string()).optional()
});

export const RequiredDocumentSchema = z.object({
  docType: z.string().min(1),
  mandatory: z.boolean().default(true),
  maxAgeDays: z.number().int().positive().optional(),
  notes: LocalizedTextSchema.optional()
});

export const ConditionalDocumentSchema = z.object({
  when: z.record(z.string(), z.string()),
  docType: z.string().min(1),
  mandatory: z.boolean().default(true),
  notes: LocalizedTextSchema.optional()
});

export const ServiceStepSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().positive(),
  type: z.enum(["document", "form", "visit", "manual"]),
  docTypes: z.array(z.string().min(1)).optional(),
  title: LocalizedTextSchema,
  detail: LocalizedTextSchema,
  office: LocalizedTextSchema.optional()
});

export const ServiceRouteSchema = z.object({
  id: z.string().min(1),
  when: z.record(z.string(), z.string()),
  titles: LocalizedTextSchema,
  summary: LocalizedTextSchema.optional(),
  prerequisites: z.array(z.string().min(1)).default([]),
  requiredDocuments: z.array(RequiredDocumentSchema).default([]),
  conditionalDocuments: z.array(ConditionalDocumentSchema).default([]),
  steps: z.array(ServiceStepSchema).min(1),
  fees: z.object({
    amountLkr: z.number().nonnegative().nullable(),
    notes: LocalizedTextSchema
  }),
  processingTime: LocalizedTextSchema,
  appointmentUrl: z.string().url().optional(),
  formTemplateId: z.string().min(1).optional()
});

export const ServiceSourceSchema = z.object({
  title: z.string().min(1),
  url: z.string().url()
});

export const ServiceSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["draft", "published"]).default("published"),
  category: ServiceCategorySchema,
  titles: LocalizedTextSchema,
  summary: LocalizedTextSchema,
  intakeQuestions: z.array(IntakeQuestionSchema).default([]),
  routes: z.array(ServiceRouteSchema).min(1),
  yearlyFields: z
    .object({
      deadline: z.string().optional(),
      deadlineNote: LocalizedTextSchema.optional()
    })
    .optional(),
  sources: z.array(ServiceSourceSchema).default([]),
  needsLocalConfirmation: z.array(z.string()).default([]),
  verifiedBy: z.string().min(1),
  verifiedAt: z.string().min(1),
  version: z.number().int().positive().default(1)
});

export const OfficeNoteSchema = z.object({
  id: z.string().min(1),
  serviceId: z.string().min(1),
  district: z.string().min(1),
  officeName: z.string().min(1),
  note: LocalizedTextSchema,
  status: z.enum(["verified", "community_tip", "pending"]),
  createdAt: z.string().min(1)
});

export type ServiceCategory = z.infer<typeof ServiceCategorySchema>;
export type IntakeQuestion = z.infer<typeof IntakeQuestionSchema>;
export type RequiredDocument = z.infer<typeof RequiredDocumentSchema>;
export type ConditionalDocument = z.infer<typeof ConditionalDocumentSchema>;
export type ServiceStep = z.infer<typeof ServiceStepSchema>;
export type ServiceRoute = z.infer<typeof ServiceRouteSchema>;
export type ServiceRecord = z.infer<typeof ServiceSchema>;
export type OfficeNote = z.infer<typeof OfficeNoteSchema>;
