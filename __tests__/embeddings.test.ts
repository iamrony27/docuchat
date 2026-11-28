import { cosineSimilarity, localEmbed } from '@/core/embeddings/hash';

describe('local embeddings', () => {
  it('produces deterministic, normalized vectors', () => {
    const a = localEmbed('Samsung phone 18500 invoice');
    const b = localEmbed('Samsung phone 18500 invoice');
    expect(Array.from(a)).toEqual(Array.from(b));
    const norm = Math.sqrt(Array.from(a).reduce((s, v) => s + v * v, 0));
    expect(norm).toBeCloseTo(1, 5);
  });

  it('scores a matching document above an unrelated one', () => {
    const query = localEmbed('বিদ্যুতের বিল কত টাকা');
    const relevant = localEmbed('electricity bill vidyutabil 3500 taka জুন মাসের বিদ্যুতের বিল');
    const unrelated = localEmbed('rental agreement apartment deposit landlord signature');
    expect(cosineSimilarity(query, relevant)).toBeGreaterThan(cosineSimilarity(query, unrelated));
  });

  it('handles empty input without NaN', () => {
    const vector = localEmbed('');
    expect(Array.from(vector).every((v) => Number.isFinite(v))).toBe(true);
  });
});
