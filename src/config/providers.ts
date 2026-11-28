import type { AIProviderRecord, ProviderProtocol } from '@/core/types';
import { getDefaultProvider, listProviders, saveProvider } from '@/db/providers';
import {
  DEFAULT_NVIDIA_API_KEY,
  DEFAULT_NVIDIA_BASE_URL,
  DEFAULT_NVIDIA_EMBEDDING_MODEL,
  DEFAULT_NVIDIA_MODEL,
} from './generated-secrets';

export const RECOMMENDED_MODEL = DEFAULT_NVIDIA_MODEL;
export const RECOMMENDED_EMBEDDING_MODEL = DEFAULT_NVIDIA_EMBEDDING_MODEL;

export const PROTOCOL_LABELS: Record<ProviderProtocol, string> = {
  nvidia: 'NVIDIA NIM',
  openai: 'OpenAI',
  anthropic: 'Anthropic Claude',
  openrouter: 'OpenRouter',
  'custom-openai': 'OpenAI-compatible',
};

/** Default endpoint/model filled in when a protocol is selected in the form. */
export const PROTOCOL_DEFAULTS: Record<ProviderProtocol, { baseUrl: string; modelId: string }> = {
  nvidia: { baseUrl: 'https://integrate.api.nvidia.com/v1', modelId: DEFAULT_NVIDIA_MODEL },
  openai: { baseUrl: 'https://api.openai.com/v1', modelId: 'gpt-4o-mini' },
  anthropic: { baseUrl: 'https://api.anthropic.com/v1', modelId: 'claude-3-5-sonnet-latest' },
  openrouter: { baseUrl: 'https://openrouter.ai/api/v1', modelId: 'openai/gpt-4o-mini' },
  'custom-openai': { baseUrl: '', modelId: '' },
};

/** Creates the NVIDIA default once, only if the owner supplied a local key. */
export async function ensureDefaultProvider(): Promise<void> {
  const existing = await listProviders();
  if (existing.length > 0) return;
  if (!DEFAULT_NVIDIA_API_KEY) return;
  await saveProvider({
    id: 'nvidia-default',
    name: 'NVIDIA AI',
    protocol: 'nvidia',
    baseUrl: DEFAULT_NVIDIA_BASE_URL,
    modelId: DEFAULT_NVIDIA_MODEL,
    apiKey: DEFAULT_NVIDIA_API_KEY,
    enabled: 1,
    isDefault: 1,
    createdAt: Date.now(),
  });
}

export async function activeProvider(): Promise<AIProviderRecord | null> {
  await ensureDefaultProvider();
  return getDefaultProvider();
}

export function maskKey(key: string): string {
  if (!key) return 'Not configured';
  if (key.length <= 10) return '••••••••';
  return `${key.slice(0, 7)}••••••••${key.slice(-4)}`;
}
