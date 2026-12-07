const OLD_NIC_REGEX = /^(\d{2})(\d{3})(\d{3})(\d)[VX]$/;
const NEW_NIC_REGEX = /^(\d{4})(\d{3})(\d{4})(\d)$/;

// Converts old 9-digit + V/X NICs to the 12-digit format so both compare identically.
export function normaliseNic(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[\s-]/g, "").toUpperCase();

  const oldMatch = cleaned.match(OLD_NIC_REGEX);
  if (oldMatch) {
    const [, yy, ddd, sss, check] = oldMatch;
    return `19${yy}${ddd}0${sss}${check}`;
  }

  if (NEW_NIC_REGEX.test(cleaned)) {
    return cleaned;
  }

  return null;
}

export function areNicsEqual(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  const normA = normaliseNic(a);
  const normB = normaliseNic(b);
  if (!normA || !normB) return false;
  return normA === normB;
}

export function extractBirthYearFromNic(raw: string | null | undefined): number | null {
  const norm = normaliseNic(raw);
  if (!norm) return null;
  return Number.parseInt(norm.slice(0, 4), 10);
}
