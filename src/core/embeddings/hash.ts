export const LOCAL_EMBEDDING_MODEL = 'local-hash-v1';
export const LOCAL_EMBEDDING_DIM = 256;

/** Deterministic feature-hashing embedder. Works fully offline on any device. */
export function localEmbed(text: string, dim = LOCAL_EMBEDDING_DIM): Float32Array {
  const vector = new Float32Array(dim);
  const normalized = text.toLowerCase().normalize('NFC');
  const tokens = normalized.split(/[\s\p{P}\p{S}]+/u).filter((t) => t.length > 1);
  const features: string[] = [];
  for (const token of tokens) {
    features.push(`w:${token}`);
    if (token.length >= 4) {
      for (let i = 0; i < token.length - 2; i += 1) features.push(`n:${token.slice(i, i + 3)}`);
    }
  }
  // Character trigrams let Bengali/Hindi queries match inflected document text.
  const compact = normalized.replace(/\s+/g, '');
  for (let i = 0; i < compact.length - 1; i += 1) features.push(`c:${compact.slice(i, i + 2)}`);

  for (const feature of features) {
    const h = fnv1a(feature);
    const idx = h % dim;
    const sign = ((h >>> 8) & 1) === 0 ? 1 : -1;
    vector[idx] += sign;
  }
  return l2normalize(vector);
}

export function fnv1a(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function l2normalize(vector: Float32Array): Float32Array {
  let sum = 0;
  for (let i = 0; i < vector.length; i += 1) sum += vector[i] * vector[i];
  const norm = Math.sqrt(sum);
  if (norm > 0) for (let i = 0; i < vector.length; i += 1) vector[i] /= norm;
  return vector;
}

export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i += 1) dot += a[i] * b[i];
  return dot;
}
