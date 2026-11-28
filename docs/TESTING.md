# Testing

## Executed in this environment

`npm test` — 5 suites, 20 tests passed:

| Suite | Covers |
| --- | --- |
| `text.test.ts` | Unicode normalization, Bengali/Devanagari digit folding, sentence splitting, page/section-aware chunking, atomic table chunks |
| `embeddings.test.ts` | Deterministic normalized vectors, relevance ordering for a Bengali bill query, empty-input safety |
| `extraction.test.ts` | PDF octal/UTF-8 string decoding, embedded-text extraction from a real FlateDecode PDF stream, real OOXML ZIP generation with Bengali/Hindi/₹ text |
| `providers.test.ts` | NVIDIA bearer auth + Nemotron thinking switch, distinct Anthropic Messages API shape, error reporting |
| `rag.test.ts` | Grounded prompt construction, Bengali "last Samsung phone" question resolving to the correct document/page/price, explicit not-found for absent evidence and empty corpus |

`npx tsc --noEmit` — passed with no errors.
`npx expo export --platform android` — passed; 2074 modules bundled into one Hermes bundle plus assets.

`./gradlew assembleDebug` (arm64-v8a) — `BUILD SUCCESSFUL in 7m 57s`; APK produced at `android/app/build/outputs/apk/debug/app-debug.apk` and copied to `docuchat-debug-arm64.apk`. APK metadata verified with `aapt2 dump badging`; `PdfRenderModule` verified present in a dex file. No device was attached, so installation/runtime smoke tests remain unexecuted.

## Simulated real-world RAG test

The corpus in `rag.test.ts` contains a recent and an older Samsung invoice plus a Bengali electricity bill. The question "গতবার Samsung ফোনটা কত টাকায় কিনেছিলাম?" is verified to retrieve `Purchase_Invoice.pdf`, page 2, ₹18,500, using the same keyword + semantic + recency scoring formula as the production retriever. A mercury-boiling-point question must produce the exact not-found sentence and no citation.

## Android emulator verification (executed)

Emulator: `opdownloader_x86_64` (API 35, x86_64), APK `docuchat-debug-x86_64.apk`, Metro dev server on port 8081 with `adb reverse tcp:8081 tcp:8081`.

| Step | Result |
| --- | --- |
| APK install via `adb install -r` | Success |
| App launch, JS bundle load (2260 modules) | Success, no JS fatal errors |
| Onboarding render + Skip | Passed |
| Home dashboard, tiles, stats, bottom navigation | Passed after fixing tile width and duplicate tab bar |
| Chat tab, Documents tab, Settings tab | Passed |
| Out-of-topic question with no documents | Returned exact not-found sentence, no fabricated citation |
| PDF import via Android document picker (test `Purchase_Invoice.pdf`) | Extracted 1 page, indexed successfully after fixing ASCII85+Flate decoding |
| Document detail "Recreated Document" | Parsed text available |
| Grounded RAG answer | "You paid 18500 taka for the Samsung Galaxy phone [1]." with source chip `Purchase_Invoice.pdf · Page 1` |

Two real bugs were found and fixed during emulator testing:
1. Tonal tiles rendered as a single narrow column (`flex:1` in a wrapping row) → fixed width 47%.
2. Bottom navigation rendered twice (also embedded in each tab screen) → removed duplicates; only the tab navigator renders it.
3. ReportLab-style PDFs using `/Filter [ /ASCII85Decode /FlateDecode ]` fell through to OCR → added ASCII85 decode before inflate; verified by unit test and on-device re-index.

A unit test was added for the ASCII85+Flate path (21 tests now pass).

## Physical device verification (executed)

Device: `A059` (arm64-v8a, Android 17), connected over wireless debugging. APK: `docuchat-debug-arm64.apk` installed with `adb install -r`, Metro on port 8081 via `adb reverse`.

| Step | Result |
| --- | --- |
| Install + launch | Success; onboarding rendered in system dark theme |
| Skip onboarding → Home | Passed |
| Dark-theme readability | Fixed light-on-light tiles, stat values and upload hero after finding the issue on device |
| AI Providers | NVIDIA default shown with masked key and active toggle |
| PDF import from device Downloads | `Purchase_Invoice.pdf` copied to app storage, extracted and indexed (1 page) |
| Cloud OCR of a device gallery image | Worked (2873 chars extracted); test image was deleted afterwards |
| Grounded RAG answer | "Samsung Galaxy phone purchased for 18500 taka..." with `Purchase_Invoice.pdf · Page 1` citation |
| Out-of-topic query | Exact not-found sentence, no citation |
| Document deletion | Cascaded DB/storage removal; library left with only the test PDF |

A test PDF (`Purchase_Invoice.pdf`) and its chat were intentionally left on the device as sample data; delete them from the Documents/Chat screens if not wanted.

## Downloaded-PDF multi-question + local learning test (PC emulator)

- Downloaded a real free PDF: arXiv 1706.03762 "Attention Is All You Need" (2.2 MB, 5–6 pages).
- Initially the parser hung on the large PDF: lazy `[\s\S]*?` object regex backtracking. Replaced with a linear `indexOf` object scanner; extraction now completes in ~3 s.
- Imported via Android document picker on the x86_64 emulator → 1 indexed, 0 failed (cloud embeddings enabled).
- Questions asked in one conversation, all with correct source chips:
  1. "What is the title?" → **Attention Is All You Need [1]**
  2. "Who wrote this paper?" → full author list [1]
  3. "Which model is presented?" → **The Transformer model [1]**
  4. "weather" → exact not-found sentence, no citation.
- Local learning: thumbs-down/school action on answer #2 → entered correction "The paper was written by Ashish Vaswani" → saved.
- Re-asking "Who wrote this paper?" after restart returned the **user-taught answer verbatim** with source chips — local self-improvement verified.
- Evidence: `docs/screenshots/emulator-rag/01-title.png` … `05-out-of-topic.png`.
- `npx tsc --noEmit` passed; `npm test` → 22/22 passed.

## Not yet executed

- Camera scanner on a real device.
- OCRia-nano-1 accuracy on real Bengali/Hindi scanned documents.
- Release-signed AAB.
