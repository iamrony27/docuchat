import type { AIProviderRecord } from '../types';

export interface ChatMessageInput {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatRequestOptions {
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
  extraHeaders?: Record<string, string>;
}

export interface ChatResponse {
  text: string;
  model: string;
  usage?: { promptTokens: number; completionTokens: number };
}

function base(provider: AIProviderRecord): string {
  return provider.baseUrl.replace(/\/+$/, '');
}

function parseJson(raw: string): Record<string, unknown> {
  try {
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

function customHeaders(provider: AIProviderRecord): Record<string, string> {
  const parsed = parseJson(provider.headersJson ?? '{}');
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value === 'string') out[key] = value;
  }
  return out;
}

function customParams(provider: AIProviderRecord): Record<string, unknown> {
  return parseJson(provider.paramsJson ?? '{}');
}

/** OpenAI-compatible request shape (also used by NVIDIA NIM). */
export async function openAiCompatibleChat(
  provider: AIProviderRecord,
  messages: ChatMessageInput[],
  options: ChatRequestOptions = {}
): Promise<ChatResponse> {
  const url = `${base(provider)}/chat/completions`;
  const body: Record<string, unknown> = {
    model: provider.modelId,
    messages,
    temperature: options.temperature ?? 0.2,
    max_tokens: options.maxTokens ?? 1200,
    stream: false,
    ...customParams(provider),
  };
  // Nemotron reasoning checkpoints expose a supported switch to return the
  // final answer directly. Verified against the NVIDIA NIM endpoint.
  if (provider.protocol === 'nvidia' && /nemotron/i.test(provider.modelId)) {
    body.chat_template_kwargs = { thinking: false };
  }
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
      ...customHeaders(provider),
      ...(options.extraHeaders ?? {}),
    },
    body: JSON.stringify(body),
    signal: options.signal,
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 400);
    throw new Error(`${provider.name}: HTTP ${response.status} ${detail}`);
  }
  const json = (await response.json()) as {
    choices?: { message?: { content?: string | null; reasoning_content?: string } }[];
    model?: string;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const message = json.choices?.[0]?.message;
  let text = message?.content?.trim() ?? '';
  if (!text && message?.reasoning_content) {
    // Some Nemotron checkpoints stream reasoning first. Requesting more tokens
    // is handled by the RAG engine; never present reasoning as final evidence.
    text = '';
  }
  return {
    text,
    model: json.model ?? provider.modelId,
    usage: {
      promptTokens: json.usage?.prompt_tokens ?? 0,
      completionTokens: json.usage?.completion_tokens ?? 0,
    },
  };
}

/** Anthropic Messages API — deliberately separate, not an OpenAI clone. */
export async function anthropicChat(
  provider: AIProviderRecord,
  messages: ChatMessageInput[],
  options: ChatRequestOptions = {}
): Promise<ChatResponse> {
  const system = messages.find((m) => m.role === 'system')?.content ?? '';
  const conversational = messages.filter((m) => m.role !== 'system');
  const url = `${base(provider)}/messages`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': provider.apiKey,
      'anthropic-version': '2023-06-01',
      ...customHeaders(provider),
    },
    body: JSON.stringify({
      model: provider.modelId,
      system,
      messages: conversational,
      max_tokens: options.maxTokens ?? 1200,
      temperature: options.temperature ?? 0.2,
      ...customParams(provider),
    }),
    signal: options.signal,
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 400);
    throw new Error(`${provider.name}: HTTP ${response.status} ${detail}`);
  }
  const json = (await response.json()) as {
    content?: { type: string; text?: string }[];
    model?: string;
  };
  return {
    text: (json.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('\n').trim(),
    model: json.model ?? provider.modelId,
  };
}

export async function chatWithProvider(
  provider: AIProviderRecord,
  messages: ChatMessageInput[],
  options?: ChatRequestOptions
): Promise<ChatResponse> {
  if (provider.protocol === 'anthropic') return anthropicChat(provider, messages, options);
  return openAiCompatibleChat(provider, messages, options);
}

export async function testProviderConnection(provider: AIProviderRecord): Promise<{ ok: boolean; detail: string }> {
  try {
   const result = await chatWithProvider(
      provider,
      [{ role: 'user', content: 'Reply with the single word: OK' }],
      { maxTokens: 256, temperature: 0 }
    );
    if (!result.text) return { ok: false, detail: 'Provider replied with no text (reasoning-only response).' };
    return { ok: true, detail: `Connected · ${result.model}` };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : String(error) };
  }
}
