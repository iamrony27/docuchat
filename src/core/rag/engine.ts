import { activeProvider } from '@/config/providers';
import { insertMessage, listMessages } from '@/db/chats';
import { listDocuments } from '@/db/documents';
import { getCloudConsent, consumeOneTimeConsent } from '../security/consent';
import { chatWithProvider, type ChatMessageInput } from '../providers/adapters';
import { retrieve } from '../retrieval/hybrid';
import type { ChatMessageRecord, Citation } from '../types';
import {
  buildMessages,
  CLOUD_DISABLED,
  detectLanguage,
  INTERNET_REQUIRED,
  NO_PROVIDER,
  NOT_FOUND,
} from './prompt';
import { isNetworkError } from '../network';

export interface AnswerOptions {
  question: string;
  chatId: string;
  collectionId?: string | null;
  documentIds?: string[];
  userName?: string;
  signal?: AbortSignal;
}

export interface AnswerResult {
  message: ChatMessageRecord;
  citations: Citation[];
  grounded: boolean;
  usedCloud: boolean;
}

export async function answerQuestion(options: AnswerOptions): Promise<AnswerResult> {
  const { question, chatId } = options;
  const language = detectLanguage(question);
  let documentIds = options.documentIds;
  if (!documentIds && options.collectionId) {
    documentIds = (await listDocuments({ collectionId: options.collectionId })).map((d) => d.id);
  }
  const results = await retrieve(question, { documentIds, topK: 8 });
  const history = (await listMessages(chatId)).slice(-8).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const provider = await activeProvider();
  const consent = await getCloudConsent();
  const canUseCloud = Boolean(provider?.enabled && provider.apiKey && consent !== 'off');
  let answer = NOT_FOUND[language];
  let usedCloud = false;
  let grounded = results.length > 0;

  const learned = results.find((r) => r.chunkId.startsWith('learned:'));
  if (learned) {
    // The user explicitly corrected this answer locally. Treat it as the
    // highest-confidence evidence and return it verbatim — no model can dilute it.
    answer = learned.excerpt.replace(/^USER-CONFIRMED FACT[^:]*: /, '').trim();
    usedCloud = false;
  } else if (!results.length) {
    answer = NOT_FOUND[language];
  } else if (canUseCloud && provider) {
    const controller = new AbortController();
    const timedOut = { value: false };
    const timeout = setTimeout(() => {
      timedOut.value = true;
      controller.abort();
    }, 15000);
    const forwardAbort = () => controller.abort();
    options.signal?.addEventListener('abort', forwardAbort, { once: true });
    try {
      const messages: ChatMessageInput[] = buildMessages(question, results, history, language, options.userName);
      const response = await chatWithProvider(provider, messages, {
        maxTokens: 1400,
        temperature: 0.1,
        signal: controller.signal,
      });
      answer = response.text.trim() || NOT_FOUND[language];
      usedCloud = true;
      if (consent === 'once') await consumeOneTimeConsent();
    } catch (error) {
      if (options.signal?.aborted) throw error;
      usedCloud = false;
      grounded = false;
      answer = timedOut.value || isNetworkError(error)
        ? INTERNET_REQUIRED[language]
        : `${provider.name}: ${error instanceof Error ? error.message : 'AI provider unavailable'}`;
    } finally {
      clearTimeout(timeout);
      options.signal?.removeEventListener('abort', forwardAbort);
    }
  } else {
    grounded = false;
    const configured = Boolean(provider?.enabled && provider.apiKey);
    answer = !configured
      ? NO_PROVIDER[language]
      : consent === 'off'
        ? CLOUD_DISABLED[language]
        : INTERNET_REQUIRED[language];
  }

  const citations: Citation[] = grounded
    ? results.slice(0, 4).map((r) => ({
        documentId: r.documentId,
        documentName: r.documentName,
        pageNumber: r.pageNumber,
        excerpt: r.excerpt.slice(0, 400),
        score: r.hybridScore,
      }))
    : [];

  const message: ChatMessageRecord = {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    chatId,
    role: 'assistant',
    content: answer,
    citations: usedCloud ? citations : citations.slice(0, 2),
    grounded,
    createdAt: Date.now(),
    providerId: usedCloud ? provider?.id : undefined,
  };
  await insertMessage(message);
  return { message, citations: message.citations, grounded, usedCloud };
}
