const DEVANAGARI_DIGITS = /[०-९]/g;
const BENGALI_DIGITS = /[০-৯]/g;

export function normalizeText(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .normalize('NFC')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function foldDigits(input: string): string {
  return input
    .replace(DEVANAGARI_DIGITS, (d) => String('०१२३४५६७८९'.indexOf(d)))
    .replace(BENGALI_DIGITS, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
}

export function searchableText(input: string): string {
  const normalized = normalizeText(input);
  return `${normalized}\n${foldDigits(normalized)}`.toLowerCase();
}

export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?।\n])\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function looksLikeHeading(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 100) return false;
  if (/^(chapter|section|invoice|bill|receipt|statement|summary|agreement|total|date|note)\b/i.test(trimmed)) return true;
  if (/^[IVXLC]+\.|^[0-9]{1,2}[.)]\s/.test(trimmed)) return true;
  if (trimmed === trimmed.toUpperCase() && trimmed.length > 3 && /[A-Z]{4}/.test(trimmed)) return true;
  return false;
}
