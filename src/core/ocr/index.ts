import { File } from 'expo-file-system';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import type { AIProviderRecord, TextBlock } from '../types';
import { normalizeText } from '../text/normalize';
import { isOcriaAvailable, recognizeWithOcria } from './ocria';
import { isNetworkError } from '../network';

export interface OcrResult {
  text: string;
  blocks: TextBlock[];
  engine: 'ocria-nano-1' | 'nvidia-vlm' | 'none';
  cloud: boolean;
}

export interface OcrOptions {
  provider?: AIProviderRecord | null;
  allowCloud: boolean;
  pageNumber?: number;
  signal?: AbortSignal;
}

/** OCR is pluggable: native OCRia first, consented cloud VLM as a real working fallback. */
export async function recognizeImage(imageUri: string, options: OcrOptions): Promise<OcrResult> {
  const pageNumber = options.pageNumber ?? 1;
  if (isOcriaAvailable()) {
    const result = await recognizeWithOcria(imageUri);
    return {
      text: normalizeText(result.text),
      blocks: result.blocks.map((b) => ({
        type: (['heading', 'paragraph', 'list', 'table', 'header', 'footer'].includes(b.type)
          ? b.type
          : 'paragraph') as TextBlock['type'],
        text: normalizeText(b.text),
        pageNumber,
        bbox: b.bbox,
        confidence: b.confidence,
      })),
      engine: 'ocria-nano-1',
      cloud: false,
    };
  }
  if (options.allowCloud && options.provider?.apiKey) {
    try {
      return await recognizeWithVision(imageUri, options.provider, pageNumber, options.signal);
    } catch (error) {
      if (isNetworkError(error)) {
        throw new Error('Cloud OCR needs an internet connection. Text PDFs and DOCX files still work offline.');
      }
      throw error;
    }
  }
  throw new Error(
    'OCR is unavailable. OCRia-nano-1 requires a native Development Build, or enable cloud OCR with consent in Settings.'
  );
}

async function recognizeWithVision(
  imageUri: string,
  provider: AIProviderRecord,
  pageNumber: number,
  signal?: AbortSignal
): Promise<OcrResult> {
  // Downscale before any transmission: OCR never needs a full-resolution copy.
  const manipulated = await manipulateAsync(
    imageUri,
    [{ resize: { width: 1600 } }],
    { compress: 0.75, format: SaveFormat.JPEG, base64: true }
  );
  if (!manipulated.base64) throw new Error('Could not prepare image for OCR.');

  const response = await fetch(`${provider.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: JSON.stringify({
      model: provider.modelId,
      messages: [
        {
          role: 'system',
          content:
            'You are a document OCR engine. Transcribe ALL visible text faithfully in reading order. ' +
            'Mark headings as "HEADING:", tables as "TABLE:" with pipe-separated cells. ' +
            'Never invent, translate, summarize or correct text. Preserve English, Bengali and Hindi exactly. ' +
            'Return plain transcript text only.',
        },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Transcribe this document page exactly.' },
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${manipulated.base64}` } },
          ],
        },
      ],
      temperature: 0,
      max_tokens: 2500,
      chat_template_kwargs: { thinking: false },
    }),
    signal,
  });
  if (!response.ok) throw new Error(`Cloud OCR failed: HTTP ${response.status}`);
  const json = (await response.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };
  const text = normalizeText(json.choices?.[0]?.message?.content ?? '');
  if (!text) throw new Error('Cloud OCR returned no text. The page may be blank or unreadable.');
  const blocks: TextBlock[] = text.split('\n').filter(Boolean).map((line) => ({
    type: line.startsWith('HEADING:') ? 'heading' : line.startsWith('TABLE:') ? 'table' : 'paragraph',
    text: line.replace(/^(HEADING|TABLE):\s*/, ''),
    pageNumber,
  }));
  return { text, blocks, engine: 'nvidia-vlm', cloud: true };
}

export async function imageExists(uri: string): Promise<boolean> {
  return new File(uri).exists;
}
