import { z } from "zod";

export const LocalizedTextSchema = z.object({
  en: z.string().min(1),
  si: z.string().default(""),
  ta: z.string().default("")
});

export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

export type AppLanguage = "en" | "si" | "ta";

export type UserRole = "citizen" | "officer" | "admin";

export function parseUserRole(value: unknown): UserRole {
  if (value === "officer" || value === "admin") return value;
  return "citizen";
}

export function tField(
  field: Partial<LocalizedText> | string | undefined | null,
  lang: AppLanguage
): string {
  if (!field) return "";
  if (typeof field === "string") return field.trim();
  if (typeof field !== "object") return String(field);
  const localized = field[lang];
  if (typeof localized === "string" && localized.trim()) return localized.trim();
  const fallback = field.en;
  if (typeof fallback === "string" && fallback.trim()) return fallback.trim();
  return "";
}
