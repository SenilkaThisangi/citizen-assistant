import { z } from "zod";
import { LocalizedTextSchema } from "./common.js";

export const DocumentTypeSchema = z.object({
  id: z.string().min(1),
  names: LocalizedTextSchema,
  icon: z.string().min(1),
  extractFields: z.array(z.string().min(1)).default([]),
  rules: z
    .object({
      maxAgeDays: z.number().int().positive().optional(),
      mustMatch: z.array(z.string().min(1)).default([])
    })
    .default({ mustMatch: [] })
});

export const DocumentIssueSchema = z.object({
  code: z.string().min(1),
  severity: z.enum(["high", "medium", "low"]),
  message: LocalizedTextSchema
});

export const WalletDocumentSchema = z.object({
  id: z.string().min(1),
  docType: z.string().min(1),
  customTitle: z.string().optional(),
  uploadedAt: z.string().min(1),
  autoDeleteAt: z.string().min(1),
  status: z.enum(["valid", "warning", "expired", "unreadable"]),
  extractedFields: z.record(z.string(), z.string().nullable().optional()).default({}),
  issues: z.array(DocumentIssueSchema).default([])
});

export const CrossDocMismatchSchema = z.object({
  field: z.string().min(1),
  docA: z.string().min(1),
  docB: z.string().min(1),
  valueA: z.string(),
  valueB: z.string(),
  samePersonConfidence: z.number().min(0).max(1).optional(),
  severity: z.enum(["high", "medium", "low"]),
  message: LocalizedTextSchema
});

export type DocumentType = z.infer<typeof DocumentTypeSchema>;
export type DocumentIssue = z.infer<typeof DocumentIssueSchema>;
export type WalletDocument = z.infer<typeof WalletDocumentSchema>;
export type CrossDocMismatch = z.infer<typeof CrossDocMismatchSchema>;
