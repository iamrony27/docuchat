import { chatWithProvider, testProviderConnection } from '@/core/providers/adapters';
import type { AIProviderRecord } from '@/core/types';

const provider: AIProviderRecord = {
  id: 'p1', name: 'NVIDIA AI', protocol: 'nvidia', baseUrl: 'https://example.test/v1',
  modelId: 'nvidia/nemotron-3.5-super-vl-120b-a12b', apiKey: 'test-key',
  enabled: 1, isDefault: 1, createdAt: 1,
};

const anthropic: AIProviderRecord = { ...provider, protocol: 'anthropic', baseUrl: 'https://anthropic.test/v1', modelId: 'claude' };

describe('provider adapters', () => {
  afterEach(() => { jest.restoreAllMocks(); });

  it('sends NVIDIA requests with bearer auth and disables Nemotron thinking', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'answer [1]' } }], model: 'nemotron' }),
    });
    global.fetch = fetchMock as any;
    const result = await chatWithProvider(provider, [{ role: 'user', content: 'hi' }]);
    expect(result.text).toBe('answer [1]');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://example.test/v1/chat/completions');
    expect(init.headers.Authorization).toBe('Bearer test-key');
    expect(JSON.parse(init.body).chat_template_kwargs).toEqual({ thinking: false });
  });

  it('uses the Anthropic Messages API shape for Claude', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ content: [{ type: 'text', text: 'claude answer' }] }),
    });
    global.fetch = fetchMock as any;
    const result = await chatWithProvider(anthropic, [
      { role: 'system', content: 'be terse' }, { role: 'user', content: 'hi' },
    ]);
    expect(result.text).toBe('claude answer');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://anthropic.test/v1/messages');
    const body = JSON.parse(init.body);
    expect(body.system).toBe('be terse');
    expect(body.messages).toEqual([{ role: 'user', content: 'hi' }]);
  });

  it('reports connection errors instead of throwing', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false, status: 401, text: async () => 'invalid key',
    }) as any;
    const result = await testProviderConnection(provider);
    expect(result.ok).toBe(false);
    expect(result.detail).toContain('401');
  });
});
