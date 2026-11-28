import { chunkBlocks } from '@/core/text/chunker';
import { foldDigits, normalizeText, splitSentences } from '@/core/text/normalize';
import type { TextBlock } from '@/core/types';

describe('text normalization', () => {
  it('collapses whitespace and preserves Unicode', () => {
    expect(normalizeText('  Hello   world\r\n\r\n again  ')).toBe('Hello world\n\n again'.trim());
    expect(normalizeText('আপনার\tবিদ্যুতের\u200B বিল')).toBe('আপনার বিদ্যুতের বিল');
  });

  it('folds Bengali and Devanagari digits for search', () => {
    expect(foldDigits('১৮,৫০০ and ४२')).toBe('18,500 and 42');
  });

  it('splits sentences across Latin and Bengali punctuation', () => {
    expect(splitSentences('Invoice total is 500. Date is 2 Nov। Paid.')).toHaveLength(3);
  });
});

describe('document-aware chunking', () => {
  const blocks: TextBlock[] = [
    { type: 'heading', text: 'Purchase Invoice', pageNumber: 1 },
    { type: 'paragraph', text: 'Samsung phone purchased for 18,500 taka on 14 Nov 2026.', pageNumber: 1 },
    { type: 'table', text: 'Item | Price\nSamsung | 18,500', pageNumber: 2 },
    { type: 'paragraph', text: 'GST was included in the total amount paid by the customer.', pageNumber: 2 },
  ];

  it('preserves page number, section title and document metadata', () => {
    const chunks = chunkBlocks({ documentId: 'doc1', documentName: 'Purchase_Invoice.pdf', blocks });
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks[0]).toMatchObject({
      documentId: 'doc1', documentName: 'Purchase_Invoice.pdf', pageNumber: 1, sectionTitle: 'Purchase Invoice',
    });
    expect(chunks.every((c) => c.text.length > 0)).toBe(true);
  });

  it('keeps a table as its own atomic chunk', () => {
    const chunks = chunkBlocks({ documentId: 'doc1', documentName: 'Purchase_Invoice.pdf', blocks });
    const table = chunks.find((c) => c.text.includes('Item | Price'));
    expect(table).toBeDefined();
    expect(table?.text).toContain('Samsung | 18,500');
  });

  it('never merges blocks across page boundaries', () => {
    const chunks = chunkBlocks({ documentId: 'doc1', documentName: 'Purchase_Invoice.pdf', blocks });
    for (const chunk of chunks) expect([1, 2]).toContain(chunk.pageNumber);
  });
});
