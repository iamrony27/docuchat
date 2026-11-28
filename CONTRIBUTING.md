# Contributing to DocuChat

Thanks for helping build DocuChat. Please keep the project local-first, private and testable.

## Development setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and add **your own** API key, or leave it empty and configure a provider in the app.
3. `npm start` and open with Expo Go on Android.
4. `npm run typecheck` and `npm test` before opening a pull request.

## Rules

- Never commit secrets, `.env.local`, `src/config/generated-secrets.ts`, databases, documents or build artifacts.
- Never log API keys or document contents.
- Keep UI components borderless and shadowless (Material 3 tonal surfaces only).
- Every user-facing string goes through `src/localization` (en/bn/hi).
- New extraction/OCR/embedding backends go behind an adapter interface and must degrade gracefully.
- Answers must be grounded in retrieved excerpts. Never fabricate citations, prices or dates.

## Commit style

`feat:`, `fix:`, `docs:`, `test:`, `refactor:` with a short imperative subject.

## Testing

Add a unit test for any pure logic change and note which tests were actually executed in your PR description. Device-only native features require a Development Build and must be labeled as such.
