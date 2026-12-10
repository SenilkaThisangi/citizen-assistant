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
  field: Partial<LocalizedText> | undefined,
  lang: AppLanguage
): string {
  if (!field) return "";
  return field[lang]?.trim() || field.en?.trim() || "";
}
