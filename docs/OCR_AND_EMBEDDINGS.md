# OCR & Embedding Model Evaluation

## OCRia-nano-1 — evaluated, not silently replaced

Source: https://huggingface.co/llamaindex/OCRia-nano-1
Evaluated 2026-11-28 against the official Hugging Face API/repository.

| Property | Finding |
| --- | --- |
| Weights | `det.onnx` (0.35 MB), `router.onnx` (0.16 MB), `rec_latin.onnx` (0.94 MB), `rec_world.onnx` (3.9 MB), `rec_cjk.onnx` (5.1 MB), `rec_rtl.onnx` (2.8 MB), `tablenet.onnx` (~17 MB). Total repository storage ~71 MB including assets. CPU-capable ONNX models. |
| Architecture | Multi-stage document parsing: layout routing → text detection → script-specific recognition → table structure (TabNet). Run by LiteParse, not a single generic ONNX model. |
| Runtime | LiteParse (Apache-2.0) + ONNX Runtime (MIT) or tract. Requires a native integration; no single ONNX file can be dropped into React Native. |
| Languages | Multilingual with script-specific recognition (latin, world, CJK, RTL). Bengali/Hindi support must still be validated on real documents during Stage B. |
| License | `ocria-nano-1-license`, based on OpenRAIL-M. Personal use and research permitted. Commercial use restricted if the organization exceeded USD 2M revenue or funding, or if used for a competing document parsing service. Attribution and license propagation required. LiteParse code is Apache-2.0, not part of the model license. |
| Android feasibility | Technically feasible in a Development Build with ONNX Runtime Android, but not in Expo Go. Memory: load one stage at a time; do not load all recognizers simultaneously. |

**Decision:** keep OCRia-nano-1 as the preferred primary OCR engine behind `src/core/ocr/ocria.ts`. `isOcriaAvailable()` feature-detects the native module. When it is absent, the app does **not** claim local OCR works. A working, explicit fallback uses the user's consented NVIDIA VLM to transcribe downscaled page images; this is labeled `nvidia-vlm` in the database and requires consent. Scanned PDF page rasterization also needs the native `PdfRenderModule` and is reported as unavailable in Expo Go rather than silently skipped.

Stage B integration steps:
1. `expo prebuild` + custom plugin to bundle ONNX weights in `android/app/src/main/assets/ocria/`.
2. Add `onnxruntime-android` and a Kotlin module implementing `OcriaModule.recognizeImage` via LiteParse-compatible stages.
3. Add `PdfRenderModule.renderPage` using Android `PdfRenderer` → Bitmap → JPEG in cache.
4. Optional OpenCV image cleanup (deskew, binarization) before recognition; keep behind native module.
5. Validate license with the owner before any commercial distribution; add attribution to About screen.

## Embedding model

| Candidate | Decision |
| --- | --- |
| Multilingual E5 / BGE-M3 | Server-sized variants are unsuitable for the target mobile memory envelope. Not bundled. |
| NVIDIA `nvidia/nemotron-3.5-embed-1b` | Supported as an **optional remote** embedder with `input_type` passage/query; verified live. Requires consent and internet. |
| Local feature hashing (256-dim) | Default offline embedder. Deterministic, Unicode-aware (word + character n-grams), zero download, tiny RAM. It is a lexical/semantic-ish approximation, not a neural multilingual embedding — cross-language semantic quality is limited. |

The embedding backend is pluggable (`src/core/embeddings/index.ts`) so a quantized mobile multilingual model can be added later without changing retrieval or chat code.

## RAG quality notes

- Keyword FTS is the strongest path for exact prices, invoice IDs and dates; semantic/vector scoring helps meaning-based and cross-language queries.
- "Last" questions get a recency term so an older invoice with a similar product name does not outrank the newest one.
- An evidence floor prevents answers when retrieval is weak; the assistant then returns the exact not-found sentence in the user's language.
