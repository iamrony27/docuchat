import { NativeModules } from 'react-native';
import { activeProvider } from '@/config/providers';
import {
  deleteChunksForDocument,
  getDocument,
  getPages,
  insertChunks,
  insertPage,
  updateDocumentStatus,
} from '@/db/documents';
import { upsertJob } from '@/db/jobs';
import { setSetting } from '@/db/database';
import { embedTexts } from '../embeddings';
import { extractDigitalPdf } from '../extraction/pdf';
import { extractDocx } from '../extraction/docx';
import { recognizeImage } from '../ocr';
import { chunkBlocks } from '../text/chunker';
import { normalizeText } from '../text/normalize';
import type { TextBlock } from '../types';
import { getCloudConsent } from '../security/consent';

export interface ProcessOptions {
  allowCloudOcr?: boolean;
  allowRemoteEmbeddings?: boolean;
  signal?: AbortSignal;
}

const nativePdf = (NativeModules as Record<string, any>).PdfRenderModule;

/** Single-document pipeline. Each stage is awaitable, observable and retryable. */
export async function processDocument(documentId: string, options: ProcessOptions = {}): Promise<void> {
  const doc = await getDocument(documentId);
  if (!doc) throw new Error('Document not found.');
  const provider = await activeProvider();
  const cloud = await getCloudConsent();
  const allowCloud = options.allowCloudOcr ?? cloud !== 'off';
  const allowRemoteEmbeddings = options.allowRemoteEmbeddings ?? false;

  const stage = async (name: Parameters<typeof upsertJob>[1], progress: number) => {
    await upsertJob(documentId, name, progress);
    await updateDocumentStatus(documentId, name);
  };

  try {
    await stage('validating', 0.05);
    let pages: { pageNumber: number; text: string; source: 'embedded' | 'ocr' | 'cloud-ocr' | 'none'; blocks: TextBlock[] }[] = [];

    if (doc.kind === 'pdf') {
      await stage('extracting', 0.2);
      const extracted = await extractDigitalPdf(doc.uri);
      pages = extracted.pages.map((p) => ({ ...p, blocks: p.blocks }));
      if (extracted.needsOcr) {
        await stage('ocr', 0.35);
        if (!nativePdf?.renderPage) {
          throw new Error('This PDF appears scanned. Page rendering + OCR requires the native Development Build.');
        }
        for (let i = 0; i < pages.length; i += 1) {
          const imageUri = await nativePdf.renderPage(doc.uri, i + 1);
          const ocr = await recognizeImage(imageUri, { provider, allowCloud, pageNumber: i + 1, signal: options.signal });
          pages[i] = {
            pageNumber: i + 1,
            text: ocr.text,
            source: ocr.cloud ? 'cloud-ocr' : 'ocr',
            blocks: ocr.blocks,
          };
          await upsertJob(documentId, 'ocr', 0.35 + (0.25 * (i + 1)) / pages.length);
        }
      }
    } else if (doc.kind === 'image') {
      await stage('ocr', 0.3);
      const ocr = await recognizeImage(doc.uri, { provider, allowCloud, pageNumber: 1, signal: options.signal });
      pages = [{
        pageNumber: 1,
        text: ocr.text,
        source: ocr.cloud ? 'cloud-ocr' : 'ocr',
        blocks: ocr.blocks,
      }];
    } else if (doc.kind === 'docx') {
      await stage('extracting', 0.25);
      const extracted = await extractDocx(doc.uri);
      pages = extracted.blocks.reduce<typeof pages>((acc, block) => {
        const page = acc.find((p) => p.pageNumber === block.pageNumber);
        if (page) page.blocks.push(block);
        else acc.push({
          pageNumber: block.pageNumber,
          text: block.text,
          source: 'embedded',
          blocks: [block],
        });
        return acc;
      }, []);
    } else {
      throw new Error('Unsupported file format. No reliable text extractor is available.');
    }

    for (const page of pages) {
      await insertPage({
        id: `${documentId}:p${page.pageNumber}`,
        documentId,
        pageNumber: page.pageNumber,
        text: normalizeText(page.text),
        source: page.source,
      });
    }

    await stage('chunking', 0.62);
    const blocks = pages.flatMap((p) => p.blocks.length ? p.blocks : [{
      type: 'paragraph' as const,
      text: p.text,
      pageNumber: p.pageNumber,
    }]);
    const drafts = chunkBlocks({
      documentId: doc.id,
      documentName: doc.name,
      blocks,
    });
    await deleteChunksForDocument(documentId);

    await stage('embedding', 0.78);
    const embedded = await embedTexts(
      drafts.map((d) => `${d.sectionTitle ? `${d.sectionTitle}\n` : ''}${d.text}`),
      { provider, inputType: 'passage', allowRemote: allowRemoteEmbeddings }
    );
    await insertChunks(drafts.map((d, i) => ({
      ...d,
      embedding: embedded.vectors[i] ?? null,
      embeddingModel: embedded.model,
    })));

    const textLength = pages.reduce((sum, p) => sum + p.text.length, 0);
    await updateDocumentStatus(documentId, 'indexed', undefined, pages.length, textLength);
    await upsertJob(documentId, 'indexed', 1);
    await setSetting(`lastIndexedAt`, String(Date.now()));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await updateDocumentStatus(documentId, 'failed', message);
    await upsertJob(documentId, 'failed', 1, message);
    throw error;
  }
}

/**
 * Rebuilds chunks and embeddings from the text already stored in the pages
 * table. Used after manual text edits and by "Rebuild knowledge base" so user
 * corrections are never overwritten by re-extracting the original file.
 */
export async function reindexFromPages(documentId: string, options: ProcessOptions = {}): Promise<void> {
  const doc = await getDocument(documentId);
  if (!doc) throw new Error('Document not found.');
  const pages = await getPages(documentId);
  if (!pages.length) {
    await processDocument(documentId, options);
    return;
  }
  const provider = await activeProvider();
  const allowRemoteEmbeddings = options.allowRemoteEmbeddings ?? false;

  try {
    await upsertJob(documentId, 'chunking', 0.62);
    await updateDocumentStatus(documentId, 'chunking');
    const blocks: TextBlock[] = pages.map((page) => ({
      type: 'paragraph',
      text: page.text,
      pageNumber: page.pageNumber,
    }));
    const drafts = chunkBlocks({
      documentId: doc.id,
      documentName: doc.name,
      blocks,
    });
    await deleteChunksForDocument(documentId);

    await upsertJob(documentId, 'embedding', 0.78);
    await updateDocumentStatus(documentId, 'embedding');
    const embedded = await embedTexts(
      drafts.map((d) => `${d.sectionTitle ? `${d.sectionTitle}\n` : ''}${d.text}`),
      { provider, inputType: 'passage', allowRemote: allowRemoteEmbeddings }
    );
    await insertChunks(drafts.map((d, i) => ({
      ...d,
      embedding: embedded.vectors[i] ?? null,
      embeddingModel: embedded.model,
    })));

    const textLength = pages.reduce((sum, page) => sum + page.text.length, 0);
    await updateDocumentStatus(documentId, 'indexed', undefined, pages.length, textLength);
    await upsertJob(documentId, 'indexed', 1);
    await setSetting('lastIndexedAt', String(Date.now()));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await updateDocumentStatus(documentId, 'failed', message);
    await upsertJob(documentId, 'failed', 1, message);
    throw error;
  }
}

/** Reuses stored page text when available, otherwise runs the full pipeline. */
export async function reprocessDocument(documentId: string, options: ProcessOptions = {}): Promise<void> {
  const pages = await getPages(documentId);
  if (pages.length) return reindexFromPages(documentId, options);
  return processDocument(documentId, options);
}

/** Controlled sequential queue: never loads many files into memory at once. */
export async function processQueue(
  ids: string[],
  options: ProcessOptions & { onProgress?: (done: number, total: number, id: string) => void } = {}
): Promise<{ succeeded: string[]; failed: { id: string; error: string }[] }> {
  const succeeded: string[] = [];
  const failed: { id: string; error: string }[] = [];
  for (let i = 0; i < ids.length; i += 1) {
    try {
      await processDocument(ids[i], options);
      succeeded.push(ids[i]);
    } catch (error) {
      failed.push({ id: ids[i], error: error instanceof Error ? error.message : String(error) });
    }
    options.onProgress?.(i + 1, ids.length, ids[i]);
    // Yield to the JS thread so UI animations stay smooth.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  return { succeeded, failed };
}
