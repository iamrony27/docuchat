# Privacy & Local-First Behavior

## On-device by default

- Original files are copied into app-private storage (`DocuChatDocuments`) with new names; Android SAF source files are never modified or deleted.
- Extracted pages, chunks, embeddings, chat history and settings live in `docuchat.db` (SQLite, app-private).
- No telemetry, analytics or background uploads are implemented.

## When the internet is used

| Feature | Network | Data sent |
| --- | --- | --- |
| AI answers | Only with consent | System prompt + last 6 messages + up to 8 short excerpts (max 1200 chars each), never full documents |
| Cloud OCR | Only with consent | One downscaled (≤1600 px, JPEG q0.75) page image at a time |
| Remote embeddings | Only if explicitly enabled | Chunk text, batched |
| Provider connection test | On user action | The single word "OK" |

Consent states: `off` (default), `once` (consumed after one request), `always`. Settings → Privacy can revoke at any time. The app displays the provider name before the first cloud request.

## Deletion

Deleting a document deletes its chunks (FTS triggers remove index rows), pages, jobs, DB record and stored original file. `Delete all documents` does the same for every document. `Clear chat history` removes all conversations; source chips stop resolving once the underlying document is gone.

## Credentials

Keys entered in the app or injected from `.env.local` are stored with `expo-secure-store` (Android Keystore-backed); SQLite keeps only a `secure:<id>` marker. UI masks them. They are never logged. For public distribution use a backend proxy instead of shipping a shared key.

## Known limitations (honest disclosure)

- Expo Go has no custom native modules: OCRia-nano-1 local OCR and scanned-PDF rasterization are unavailable there.
- Cloud OCR and cloud answers require a working provider key and consent.
- Local hash embeddings are not neural multilingual embeddings; exact keyword retrieval is more reliable than cross-language semantic retrieval.
