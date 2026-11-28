# DocuChat Architecture

## Stages

- **Stage A (Expo Go):** all TypeScript/JS functionality — UI, SQLite, extraction, chunking, keyword/vector retrieval, RAG, provider adapters, PDF/DOCX export. Verified by `npx expo export --platform android` (2074 modules, 1 Android Hermes bundle).
- **Stage B (Development Build):** native Kotlin modules for OCRia-nano-1 ONNX inference, OpenCV page cleanup and PDF page rasterization. Interfaces are already defined in `src/core/ocr/ocria.ts` and `src/core/jobs/pipeline.ts` (`NativeModules.PdfRenderModule`); they are unreachable in Expo Go and fail with explicit messages rather than pretending to work.

## Data flow

```
Picker / Camera / Scanner
  → persistFile() (app-private copy, SHA-256, no original modification)
  → documents table (queued)
  → processQueue() (sequential, yields to JS thread)
      validating → extracting (PDF streams / DOCX XML) → ocr (native OCRia or consented VLM)
      → pages table → chunkBlocks (page/section aware) → embedTexts
      → chunks table + chunks_fts (FTS5 triggers) → indexed
  → retrieve(query): FTS5 bm25 + cosine similarity + recency for "last" questions
  → answerQuestion(): strict grounded prompt + provider adapter → citations
  → messages table
```

## SQLite schema (v1)

`documents`, `pages`, `chunks`, `chunks_fts` (FTS5 external content with insert/update/delete triggers), `chats`, `messages`, `collections`, `providers`, `jobs`, `settings`, `schema_meta`. Foreign keys and WAL are enabled. Deletion cascades are enforced both by SQL and by repository methods that remove stored files.

## Retrieval details

- Keyword: FTS5 `unicode61` tokenizer with diacritics preserved; query split into quoted OR terms; `bm25()` ranking.
- Semantic: 256-dim deterministic feature-hashing embeddings (word + char n-gram features, Unicode aware) as the offline default; NVIDIA `nvidia/nemotron-3.5-embed-1b` when consented and configured.
- Hybrid: `0.45 * keyword + 0.55 * semantic`; for "last/latest/গত/पिछले" intents, `0.4 * keyword + 0.35 * semantic + 0.25 * recency`.
- Evidence floor: semantic-only results below 0.15 are discarded, so an unrelated question yields the explicit not-found answer instead of a fabricated citation.
- Deduplication by document + page + excerpt prefix.

## Grounding contract

The system prompt forbids outside knowledge, requires inline `[n]` citations, requires an exact not-found sentence when evidence is missing, and refuses out-of-topic questions. The Nemotron `chat_template_kwargs: { thinking: false }` switch is verified against the NVIDIA endpoint so reasoning text is never mistaken for an answer.

## Native module contracts (Stage B)

- `NativeModules.OcriaModule.recognizeImage(uri)` → `{ text, blocks: [{ type, text, bbox?, confidence? }], engine }`.
- `NativeModules.PdfRenderModule.renderPage(uri, pageNumber)` → image file URI for OCR of scanned PDFs.

Both are feature-detected. In Expo Go, image OCR falls back to consented cloud VLM (`nvidia/nemotron-3.5-super-vl-120b-a12b`, image input verified), while scanned PDF OCR reports that a Development Build is required.

## Performance choices

- Sequential document processing with `setTimeout(0)` yields keeps animations smooth.
- Only one document's bytes are decoded at a time; images are downscaled to 1600 px before OCR transmission.
- Embeddings are cached in SQLite BLOBs; remote embeddings are opt-in.
- FTS candidate limit 40 + semantic pool 250 bounds memory on large libraries.
