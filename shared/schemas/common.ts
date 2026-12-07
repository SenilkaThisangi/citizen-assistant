import { z } from "zod";

export const LocalizedTextSchema = z.object({
  en: z.string().min(1),
  si: z.string().default(""),
  ta: z.string().default("")
});

export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

export type AppLanguage = "en" | "si" | "ta";

export function tField(
  field: Partial<LocalizedText> | undefined,
  lang: AppLanguage
): string {
  if (!field) return "";
  return field[lang]?.trim() || field.en?.trim() || "";
}
