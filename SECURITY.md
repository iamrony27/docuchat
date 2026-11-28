# Security Policy

## Reporting a vulnerability

Do **not** open a public GitHub issue for security problems. Contact the project owner privately with reproduction steps and affected version.

## Secret handling

- The development NVIDIA key lives only in `.env.local` (git-ignored, chmod 600) and is injected into `src/config/generated-secrets.ts` (also git-ignored).
- Anything bundled into an APK can be extracted. Do not distribute a shared private key inside a released APK.
- API keys entered in the app are written to Android Keystore via `expo-secure-store`; SQLite contains only a reference marker. The app masks keys in the UI and never prints them to logs.
- For public distribution, use a backend proxy with authentication, per-user quotas, rate limiting and server-side credentials — or require each user to supply their own key.

## Data handling

- Documents, pages, chunks, embeddings and chat history are stored in app-private storage / SQLite.
- Cloud requests require explicit consent and send only retrieved excerpts (or a downscaled page image for OCR).
- Deleting a document cascades its pages, chunks, FTS entries, jobs and the stored original file.

## Scope

Security fixes are provided for the latest tagged release. Third-party model license compliance is the integrator's responsibility; see `docs/OCR_AND_EMBEDDINGS.md`.
