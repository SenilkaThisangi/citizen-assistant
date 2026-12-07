import { z } from "zod";
import { LocalizedTextSchema } from "./common.js";
import { CrossDocMismatchSchema } from "./document.js";

export const WalletFactsSchema = z.object({
  fullNameEn: z.string().optional(),
  fullNameLocal: z.string().optional(),
  nicNumber: z.string().optional(),
  nicNumberNormalised: z.string().optional(),
  dob: z.string().optional(),
  address: z.string().optional(),
  gnDivision: z.string().optional(),
  district: z.string().optional(),
  maritalStatus: z.enum(["unmarried", "married", "widowed", "divorced"]).optional(),
  pensionId: z.string().optional(),
  phone: z.string().optional()
});

export const ProfileSchema = z.object({
  id: z.string().min(1),
  displayName: z.string().min(1),
  relation: z.string().min(1),
  walletFacts: WalletFactsSchema.default({}),
  crossDocMismatches: z.array(CrossDocMismatchSchema).default([])
});

export const JourneyStepSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().positive(),
  type: z.enum(["document", "form", "visit", "manual"]),
  docTypes: z.array(z.string().min(1)).optional(),
  title: LocalizedTextSchema,
  detail: LocalizedTextSchema,
  office: LocalizedTextSchema.optional(),
  done: z.boolean().default(false),
  doneAt: z.string().optional(),
  completedBy: z.enum(["user", "auto"]).optional()
});

export const JourneySchema = z.object({
  id: z.string().min(1),
  serviceId: z.string().min(1),
  routeId: z.string().min(1),
  serviceTitle: LocalizedTextSchema,
  routeTitle: LocalizedTextSchema,
  intakeAnswers: z.record(z.string(), z.string()).default({}),
  serviceVersion: z.number().int().positive().default(1),
  status: z.enum(["active", "saved_for_later", "completed"]).default("active"),
  startedAt: z.string().min(1),
  deadline: z.string().optional(),
  sourceLetterId: z.string().optional(),
  steps: z.array(JourneyStepSchema).min(1),
  linkedJourneyIds: z.array(z.string()).default([]),
  formData: z.record(z.string(), z.string()).default({})
});

export const OfficerPacketSchema = z.object({
  token: z.string().min(1),
  tokenNumber: z.string().min(1),
  readinessStatus: z.enum(["pre_verified", "has_issues"]),
  code6: z.string().length(6),
  uid: z.string().min(1),
  profileId: z.string().min(1),
  journeyId: z.string().min(1),
  createdAt: z.string().min(1),
  expiresAt: z.string().min(1),
  snapshot: z.object({
    profileName: z.string(),
    serviceTitle: LocalizedTextSchema,
    routeTitle: LocalizedTextSchema,
    formData: z.record(z.string(), z.string()),
    documentStatuses: z.array(
      z.object({
        docType: z.string(),
        status: z.string(),
        previewDataUrl: z.string().optional()
      })
    ),
    mismatches: z.array(CrossDocMismatchSchema)
  })
});

export type WalletFacts = z.infer<typeof WalletFactsSchema>;
export type Profile = z.infer<typeof ProfileSchema>;
export type JourneyStep = z.infer<typeof JourneyStepSchema>;
export type Journey = z.infer<typeof JourneySchema>;
export type OfficerPacket = z.infer<typeof OfficerPacketSchema>;
