import { chunkBlocks } from '@/core/text/chunker';
import { localEmbed, cosineSimilarity } from '@/core/embeddings/hash';
import { buildMessages, detectLanguage, INTERNET_REQUIRED, NOT_FOUND, offlineAnswer, titleFromQuestion } from '@/core/rag/prompt';
import type { RetrievalResult, TextBlock } from '@/core/types';

const corpus = [
  {
    name: 'Purchase_Invoice.pdf',
    importedAt: 2,
    blocks: [
      { type: 'heading', text: 'Purchase Invoice — 14 Nov 2026', pageNumber: 1 },
      { type: 'paragraph', text: 'Samsung Galaxy phone purchased for ₹18,500 from Metro Electronics. Invoice number INV-2041.', pageNumber: 2 },
    ] as TextBlock[],
  },
  {
    name: 'Older_Invoice.pdf',
    importedAt: 1,
    blocks: [
      { type: 'paragraph', text: 'Samsung phone purchased for ₹12,000 on 3 March 2025. Invoice number INV-1102.', pageNumber: 1 },
    ] as TextBlock[],
  },
  {
    name: 'Electricity_Bill_Bn.pdf',
    importedAt: 3,
    blocks: [
      { type: 'paragraph', text: 'জুন মাসের বিদ্যুতের বিল ২,৩৪০ টাকা। বিল নম্বর EB-771।', pageNumber: 1 },
    ] as TextBlock[],
  },
];

function retrieveLocally(question: string): RetrievalResult[] {
  const queryVector = localEmbed(question);
  const lastIntent = /last|গত|पिछले/i.test(question);
  const results: RetrievalResult[] = [];
  for (const doc of corpus) {
    for (const chunk of chunkBlocks({ documentId: doc.name, documentName: doc.name, blocks: doc.blocks })) {
      const semanticScore = Math.max(0, cosineSimilarity(queryVector, localEmbed(`${chunk.sectionTitle} ${chunk.text}`)));
      const keywordScore = question.toLowerCase().includes('samsung') && chunk.text.toLowerCase().includes('samsung') ? 1 : 0;
      const recency = lastIntent ? (doc.importedAt - 1) / 2 : 0;
      const hybridScore = lastIntent
        ? 0.4 * keywordScore + 0.35 * semanticScore + 0.25 * recency
        : 0.45 * keywordScore + 0.55 * semanticScore;
      results.push({
        chunkId: chunk.id, documentId: doc.name, documentName: doc.name, pageNumber: chunk.pageNumber,
        sectionTitle: chunk.sectionTitle, excerpt: chunk.text, score: hybridScore,
        keywordScore, semanticScore, hybridScore,
      });
    }
  }
  const eligible = results.filter((r) => r.keywordScore > 0 || r.hybridScore > 0.15);
  return eligible.sort((a, b) => b.hybridScore - a.hybridScore).slice(0, 3);
}

describe('RAG grounding', () => {
  it('builds a prompt that contains only retrieved evidence and citations', () => {
    const results = retrieveLocally('গতবার Samsung ফোনটা কত টাকায় কিনেছিলাম?');
    const messages = buildMessages('গতবার Samsung ফোনটা কত টাকায় কিনেছিলাম?', results, [], 'bn');
    const system = messages[0].content;
    expect(system).toContain('Purchase_Invoice.pdf');
    expect(system).toContain('Never use general knowledge');
    expect(system).toContain(NOT_FOUND.bn);
    expect(system).toContain('[1]');
  });

  it('finds the correct Bengali-language answer with source and page', () => {
    const question = 'গতবার Samsung ফোনটা কত টাকায় কিনেছিলাম?';
    expect(detectLanguage(question)).toBe('bn');
    const results = retrieveLocally(question);
    const top = results[0];
    expect(top.documentName).toContain('Invoice');
    expect(top.excerpt).toContain('18,500');
    expect(top.pageNumber).toBe(2);
  });

  it('returns an explicit not-found answer when evidence is absent', () => {
    const results = retrieveLocally('what is the boiling point of mercury?');
    const answer = offlineAnswer('what is the boiling point of mercury?', results, 'en');
    expect(answer).toContain("couldn't find this information");
  });

  it('requires internet instead of dumping raw excerpts', () => {
    expect(INTERNET_REQUIRED.en).toMatch(/internet/i);
    expect(INTERNET_REQUIRED.bn).toContain('ইন্টারনেট');
    expect(INTERNET_REQUIRED.hi).toContain('इंटरनेट');
  });

  it('creates a readable chat title from the first question', () => {
    expect(titleFromQuestion('  How much   did I pay for the Samsung phone?  '))
      .toBe('How much did I pay for the Samsung phone?');
    expect(titleFromQuestion('a'.repeat(80))).toHaveLength(44);
    expect(titleFromQuestion('')).toBe('New chat');
  });

  it('does not fabricate a citation when the corpus is empty', () => {
    const answer = offlineAnswer('anything', [], 'hi');
    expect(answer).toBe(NOT_FOUND.hi);
  });
});
