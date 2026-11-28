import type { TextBlock } from '../types';
import { normalizeText, splitSentences } from './normalize';

export interface ChunkInput {
  documentId: string;
  documentName: string;
  blocks: TextBlock[];
}

export interface ChunkDraft {
  id: string;
  documentId: string;
  documentName: string;
  pageNumber: number;
  sectionTitle: string;
  chunkIndex: number;
  text: string;
}

export const CHUNK_TARGET_CHARS = 900;
export const CHUNK_MAX_CHARS = 1300;
export const CHUNK_OVERLAP_CHARS = 160;

/**
 * Document-aware chunker: never merges blocks across page boundaries, keeps
 * tables intact, tracks the most recent heading as section title, and carries
 * a sentence of overlap so context is not lost at boundaries.
 */
export function chunkBlocks(input: ChunkInput): ChunkDraft[] {
  const drafts: ChunkDraft[] = [];
  let current = '';
  let currentPage = 1;
  let sectionTitle = '';
  let index = 0;

  const flush = (page: number) => {
    const text = normalizeText(current);
    if (!text) return;
    drafts.push({
      id: `${input.documentId}:${page}:${index}`,
      documentId: input.documentId,
      documentName: input.documentName,
      pageNumber: page,
      sectionTitle,
      chunkIndex: index++,
      text,
    });
    current = '';
  };

  for (const block of input.blocks) {
    const text = normalizeText(block.text);
    if (!text) continue;
    if (block.pageNumber !== currentPage) {
      flush(currentPage);
      currentPage = block.pageNumber;
    }
    if (block.type === 'heading') {
      flush(currentPage);
      sectionTitle = text;
      current = text + '\n';
      continue;
    }
    // Tables are atomic: flush before and after so a row is never split.
    if (block.type === 'table') {
      if (current.length > 0) flush(currentPage);
      drafts.push({
        id: `${input.documentId}:${currentPage}:${index}`,
        documentId: input.documentId,
        documentName: input.documentName,
        pageNumber: currentPage,
        sectionTitle,
        chunkIndex: index++,
        text,
      });
      continue;
    }
    if (current.length + text.length + 1 <= CHUNK_TARGET_CHARS) {
      current += `${current.endsWith('\n') ? '' : '\n'}${text}`;
    } else {
      flush(currentPage);
      const sentences = splitSentences(text);
      let buf = '';
      for (const sentence of sentences) {
        if (buf.length + sentence.length > CHUNK_MAX_CHARS && buf) {
          current = buf;
          flush(currentPage);
          const tail = buf.slice(-CHUNK_OVERLAP_CHARS);
          buf = tail.includes(' ') ? tail.slice(tail.indexOf(' ') + 1) : '';
        }
        buf += `${buf ? ' ' : ''}${sentence}`;
      }
      current = buf;
    }
  }
  flush(currentPage);
  return drafts;
}
