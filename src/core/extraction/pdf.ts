import { File } from 'expo-file-system';
import { inflate } from 'pako';
import type { TextBlock } from '../types';
import { looksLikeHeading, normalizeText } from '../text/normalize';

export interface ExtractedPage {
  pageNumber: number;
  text: string;
  source: 'embedded' | 'none';
  blocks: TextBlock[];
}

export interface PdfExtraction {
  pageCount: number;
  pages: ExtractedPage[];
  needsOcr: boolean;
}

/** Minimal, dependency-light PDF content-stream reader for digital PDFs.
 * Handles FlateDecode, literal/octal/hex strings and page Contents references.
 * Scanned pages return empty text so the OCR pipeline can take over. */
export async function extractDigitalPdf(uri: string): Promise<PdfExtraction> {
  return extractPdfFromBytes(await new File(uri).bytes());
}

/** Pure byte-level extraction; unit-tested without a native filesystem. */
export function extractPdfFromBytes(bytes: Uint8Array): PdfExtraction {
  const raw = latin1(bytes);
  const pageCount = countPages(raw);
  const streams = collectStreams(bytes);
  const contentsByPage = mapPageContents(raw);
  const pages: ExtractedPage[] = [];
  const fallbackTexts = [...streams.values()].map(decodeStreamText);

  for (let p = 1; p <= Math.max(pageCount, 1); p += 1) {
    const refs = contentsByPage.get(p) ?? [];
    let text = refs
      .map((ref) => streams.get(ref))
      .filter((s): s is Uint8Array => Boolean(s))
      .map(decodeStreamText)
      .join('\n');
    if (!text.trim() && fallbackTexts.length) {
      // Some PDFs use/XRef streams or nested Form XObjects; use ordered text
      // streams as a best-effort fallback rather than dropping the document.
      text = fallbackTexts[Math.min(p - 1, fallbackTexts.length - 1)] ?? '';
    }
    const normalized = normalizeText(text);
    pages.push({
      pageNumber: p,
      text: normalized,
      source: normalized ? 'embedded' : 'none',
      blocks: blocksFromText(normalized, p),
    });
  }
  const totalChars = pages.reduce((sum, page) => sum + page.text.length, 0);
  return {
    pageCount: pages.length,
    pages,
    needsOcr: totalChars < Math.max(20, pages.length * 15),
  };
}

function latin1(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let out = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return out;
}

function countPages(raw: string): number {
  const match = raw.match(/\/Type\s*\/Pages\b[\s\S]{0,2000}?\/Count\s+(\d+)/);
  if (match) return Math.min(Number(match[1]), 2000);
  return (raw.match(/\/Type\s*\/Page\b/g) ?? []).length;
}

/** Linear object scanner — regex with lazy [\s\S]*? backtracks catastrophically
 * on multi-megabyte PDFs, so walk objects with indexOf instead. */
function* pdfObjects(raw: string): Generator<{ number: number; body: string; bodyStart: number }> {
  const re = /(\d+)\s+0\s+obj\b/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(raw))) {
    const bodyStart = re.lastIndex;
    const end = raw.indexOf('endobj', bodyStart);
    if (end < 0) return;
    const body = raw.slice(bodyStart, end);
    re.lastIndex = end + 6;
    yield { number: Number(match[1]), body, bodyStart };
  }
}

function collectStreams(bytes: Uint8Array): Map<number, Uint8Array> {
  const result = new Map<number, Uint8Array>();
  const raw = latin1(bytes);
  for (const object of pdfObjects(raw)) {
    const streamIdx = object.body.indexOf('stream');
    if (streamIdx < 0) continue;
    const newline = object.body.indexOf('\n', streamIdx);
    if (newline < 0) continue;
    const contentStart = newline + 1;
    const end = object.body.indexOf('endstream', contentStart);
    if (end < 0) continue;
    const textLength = end - contentStart;
    let stream = bytes.slice(
      object.bodyStart + contentStart,
      object.bodyStart + contentStart + textLength
    );
    const directLength = /\/Length\s+(\d+)\s*(?:\/|\r|\n|>|$)/.exec(object.body);
    if (directLength && Number(directLength[1]) <= stream.length) {
      stream = stream.slice(0, Number(directLength[1]));
    }
    if (/\/ASCII85Decode/.test(object.body)) {
      try { stream = decodeAscii85(stream); } catch { /* keep original */ }
    }
    result.set(object.number, stream);
  }
  return result;
}

function mapPageContents(raw: string): Map<number, number[]> {
  const map = new Map<number, number[]>();
  let pageIndex = 0;
  for (const object of pdfObjects(raw)) {
    if (!/\/Type\s*\/Page\b/.test(object.body)) continue;
    pageIndex += 1;
    const refs: number[] = [];
    const single = /\/Contents\s+(\d+)\s+0\s+R/.exec(object.body);
    const contentsIdx = object.body.indexOf('/Contents');
    let arrayBody = '';
    if (contentsIdx >= 0) {
      const bracket = object.body.indexOf('[', contentsIdx);
      const close = object.body.indexOf(']', bracket + 1);
      if (bracket >= 0 && close > bracket) arrayBody = object.body.slice(bracket + 1, close);
    }
    if (single) refs.push(Number(single[1]));
    else if (arrayBody) {
      for (const r of arrayBody.matchAll(/(\d+)\s+0\s+R/g)) refs.push(Number(r[1]));
    }
    map.set(pageIndex, refs);
  }
  return map;
}

function decodeStreamText(stream: Uint8Array): string {
  let content = stream;
  if (stream.length > 2 && stream[0] === 0x78) {
    try {
      content = inflate(stream);
    } catch {
      content = stream;
    }
  }
  const text = latin1(content);
  const parts: string[] = [];
  // Literal strings inside text objects. Octal escapes preserve UTF-8 bytes.
  for (const block of text.matchAll(/\bBT\b([\s\S]*?)\bET\b/g)) {
    for (const str of block[1].matchAll(/\(((?:\\.|[^\\)])*)\)/g)) {
      parts.push(decodePdfLiteral(str[1]));
    }
    for (const hex of block[1].matchAll(/<([0-9A-Fa-f\s]+)>/g)) {
      parts.push(decodePdfHex(hex[1]));
    }
  }
  if (!parts.length) return '';
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export function decodePdfLiteral(raw: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch === '\\') {
      const next = raw[++i];
      if (next === 'n') bytes.push(10);
      else if (next === 'r') bytes.push(13);
      else if (next === 't') bytes.push(9);
      else if (next === 'b') bytes.push(8);
      else if (next === 'f') bytes.push(12);
      else if (/[0-7]/.test(next ?? '')) {
        let octal = next;
        for (let j = 0; j < 2 && /[0-7]/.test(raw[i + 1] ?? ''); j += 1) octal += raw[++i];
        bytes.push(parseInt(octal, 8));
      } else if (next !== undefined) bytes.push(next.charCodeAt(0));
    } else {
      bytes.push(ch.charCodeAt(0) & 0xff);
    }
  }
  return decodeUtf8(bytes);
}

function decodePdfHex(raw: string): string {
  const hex = raw.replace(/\s/g, '');
  const bytes: number[] = [];
  for (let i = 0; i + 1 < hex.length; i += 2) bytes.push(parseInt(hex.slice(i, i + 2), 16));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    return out;
  }
  return decodeUtf8(bytes);
}

/** PDF ASCII85Decode filter (ReportLab and many generators use it with Flate). */
export function decodeAscii85(stream: Uint8Array): Uint8Array<ArrayBuffer> {
  let text = latin1(stream).replace(/\s+/g, '');
  if (text.startsWith('<~')) text = text.slice(2);
  const end = text.indexOf('~>');
  if (end >= 0) text = text.slice(0, end);
  const out: number[] = [];
  let group: number[] = [];
  for (const char of text) {
    if (char === 'z' && group.length === 0) { out.push(0, 0, 0, 0); continue; }
    if (char < '!' || char > 'u') throw new Error('Invalid ASCII85 character');
    group.push(char.charCodeAt(0) - 33);
    if (group.length === 5) {
      let value = 0;
      for (const digit of group) value = value * 85 + digit;
      out.push((value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff);
      group = [];
    }
  }
  if (group.length > 1) {
    const count = group.length;
    while (group.length < 5) group.push(84);
    let value = 0;
    for (const digit of group) value = value * 85 + digit;
    const bytes = [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
    out.push(...bytes.slice(0, count - 1));
  }
  return new Uint8Array(out);
}

export function decodeUtf8(bytes: number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i];
    if (b < 0x80) { out += String.fromCharCode(b); i += 1; }
    else if (b >= 0xc0 && b < 0xe0 && i + 1 < bytes.length) {
      out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f)); i += 2;
    } else if (b >= 0xe0 && b < 0xf0 && i + 2 < bytes.length) {
      out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)); i += 3;
    } else if (b >= 0xf0 && i + 3 < bytes.length) {
      const cp = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
      const u = cp - 0x10000;
      out += String.fromCharCode(0xd800 + (u >> 10), 0xdc00 + (u & 0x3ff)); i += 4;
    } else { out += '\uFFFD'; i += 1; }
  }
  return out;
}

export function blocksFromText(text: string, pageNumber: number): TextBlock[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({
      type: looksLikeHeading(line) ? ('heading' as const) : ('paragraph' as const),
      text: line,
      pageNumber,
    }));
}
