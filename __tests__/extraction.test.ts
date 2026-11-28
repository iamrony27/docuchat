import JSZip from 'jszip';
import { deflate } from 'pako';
import { buildDocx } from '@/core/export/docx';
import { decodePdfLiteral, decodeUtf8, extractPdfFromBytes } from '@/core/extraction/pdf';
import type { PageRecord } from '@/core/types';

describe('PDF string decoding', () => {
  it('decodes octal-escaped UTF-8 text (Bengali)', () => {
    const bytes = Array.from(Buffer.from('বিল', 'utf8'));
    const escaped = bytes.map((b) => `\\${b.toString(8).padStart(3, '0')}`).join('');
    expect(decodePdfLiteral(escaped)).toBe('বিল');
  });

  it('decodes multibyte UTF-8 bytes directly', () => {
    expect(decodeUtf8(Array.from(Buffer.from('₹18,500 | राशि', 'utf8')))).toBe('₹18,500 | राशि');
  });
});

describe('digital PDF extraction', () => {
  it('extracts embedded text from a FlateDecode content stream with page metadata', () => {
    const content = Buffer.from('BT (Samsung phone 18500 invoice) Tj ET', 'utf8');
    const compressed = deflate(content);
    const compressedLatin = Array.from(compressed).map((b) => String.fromCharCode(b)).join('');
    const pdf = [
      '%PDF-1.4',
      '1 0 obj << /Type /Pages /Count 1 /Kids [2 0 R] >> endobj',
      '2 0 obj << /Type /Page /Parent 1 0 R /Contents 3 0 R >> endobj',
      `3 0 obj << /Length ${compressed.length} /Filter /FlateDecode >>`,
      'stream',
      compressedLatin,
      'endstream',
      'endobj',
      'trailer << /Root 1 0 R >>',
      '%%EOF',
    ].join('\n');
    const result = extractPdfFromBytes(new Uint8Array(Buffer.from(pdf, 'latin1')));
    expect(result.pageCount).toBe(1);
    expect(result.pages[0].text).toContain('Samsung phone 18500 invoice');
    expect(result.pages[0].source).toBe('embedded');
    expect(result.needsOcr).toBe(false);
  });
});

describe('ASCII85 PDF streams', () => {
  it('extracts text from an ASCII85 + FlateDecode content stream', () => {
    const ascii85 = "Garg^;:#S?/M8b71=fD1a\\m'e!<=`c\"P!";
    const pdf = [
      '%PDF-1.3',
      '1 0 obj << /Type /Pages /Count 1 >> endobj',
      '2 0 obj << /Type /Page /Contents 3 0 R >> endobj',
      `3 0 obj << /Filter [ /ASCII85Decode /FlateDecode ] /Length ${ascii85.length} >>`,
      'stream',
      `${ascii85}endstream`,
      'endobj',
      '%%EOF',
    ].join('\n');
    const result = extractPdfFromBytes(new Uint8Array(Buffer.from(pdf, 'latin1')));
    expect(result.pages[0].text).toContain('Test123');
  });
});

describe('DOCX export', () => {
  it('generates a valid OOXML zip with unicode text', async () => {
    const pages: PageRecord[] = [{
      id: 'p1', documentId: 'd1', pageNumber: 1, source: 'embedded',
      text: 'Samsung ₹18,500\nবিদ্যুতের বিল',
    }];
    const bytes = await buildDocx('Invoice', pages);
    const zip = await JSZip.loadAsync(bytes);
    expect(zip.file('word/document.xml')).toBeTruthy();
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toContain('Samsung ₹18,500');
    expect(xml).toContain('বিদ্যুতের বিল');
    expect(zip.file('[Content_Types].xml')).toBeTruthy();
  });
});
