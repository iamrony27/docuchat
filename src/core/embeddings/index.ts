import type { AIProviderRecord } from '../types';
import { DEFAULT_NVIDIA_EMBEDDING_MODEL } from '@/config/generated-secrets';
import { localEmbed, LOCAL_EMBEDDING_MODEL } from './hash';

export interface EmbeddingOptions {
  provider?: AIProviderRecord | null;
  inputType: 'passage' | 'query';
  allowRemote: boolean;
}

export interface EmbeddingResult {
  vectors: Float32Array[];
  model: string;
  remote: boolean;
}

/** Remote embeddings are optional; indexing never hard-depends on the network. */
export async function embedTexts(
  texts: string[],
  options: EmbeddingOptions
): Promise<EmbeddingResult> {
  if (options.allowRemote && options.provider?.apiKey && options.provider.baseUrl) {
    try {
      const response = await fetch(`${trimSlash(options.provider.baseUrl)}/embeddings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${options.provider.apiKey}`,
        },
        body: JSON.stringify({
          model: DEFAULT_NVIDIA_EMBEDDING_MODEL,
          input: texts,
          input_type: options.inputType,
        }),
      });
      if (!response.ok) throw new Error(`Embedding API error ${response.status}`);
      const json = (await response.json()) as {
        data: { index: number; embedding: number[] }[];
      };
      const vectors = texts.map(() => new Float32Array(0));
      for (const item of json.data ?? []) {
        if (typeof item.index === 'number') vectors[item.index] = new Float32Array(item.embedding);
      }
      if (vectors.every((v) => v.length > 0)) {
        return { vectors, model: DEFAULT_NVIDIA_EMBEDDING_MODEL, remote: true };
      }
    } catch {
      // Fall through to deterministic local embeddings.
    }
  }
  return {
    vectors: texts.map((text) => localEmbed(text)),
    model: LOCAL_EMBEDDING_MODEL,
    remote: false,
  };
}

function trimSlash(url: string): string {
  return url.replace(/\/+$/, '');
}
