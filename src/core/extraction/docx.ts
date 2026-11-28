import { File } from 'expo-file-system';
import JSZip from 'jszip';
import type { TextBlock } from '../types';
import { normalizeText } from '../text/normalize';

export interface DocxExtraction {
  pageCount: number;
  blocks: TextBlock[];
  text: string;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

/** Extracts paragraphs, headings and table rows from DOCX without native code. */
export async function extractDocx(uri: string): Promise<DocxExtraction> {
  const bytes = await new File(uri).bytes();
  const zip = await JSZip.loadAsync(bytes);
  const documentXml = await zip.file('word/document.xml')?.async('string');
  if (!documentXml) throw new Error('Invalid DOCX: word/document.xml is missing.');
  const blocks: TextBlock[] = [];
  let page = 1;
  for (const paragraph of documentXml.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)) {
    const xml = paragraph[0];
    const style = /<w:pStyle\s+w:val="([^"]+)"/.exec(xml)?.[1] ?? '';
    const inTable = /<w:tbl>/.test(xml);
    const texts = [...xml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => decodeEntities(m[1]));
    const text = normalizeText(texts.join(''));
    if (!text) {
      if (/<w:br\s+w:type="page"/.test(xml)) page += 1;
      continue;
    }
    blocks.push({
      type: inTable ? 'table' : /heading|title/i.test(style) ? 'heading' : 'paragraph',
      text,
      pageNumber: page,
    });
  }
  return {
    pageCount: Math.max(page, 1),
    blocks,
    text: blocks.map((b) => b.text).join('\n'),
  };
}
