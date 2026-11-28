# AI Provider Setup

## Default: NVIDIA AI

- Base URL: `https://integrate.api.nvidia.com/v1`
- Model (verified available on 2026-11-28): `nvidia/nemotron-3.5-super-vl-120b-a12b`
- Embedding model (verified): `nvidia/nemotron-3.5-embed-1b` (requires `input_type`: `passage` for indexing, `query` for queries)
- Key: supplied locally in `.env.local` for development only.

Verified request behavior:
- `POST /v1/chat/completions` with `Authorization: Bearer …` works for text and image (`data:image/jpeg;base64,…`) messages.
- `chat_template_kwargs: { thinking: false }` makes Nemotron return the final answer directly in `message.content` instead of reasoning-only output.
- `POST /v1/embeddings` requires `input_type`; omission returns `invalid_request_error`.

The app works with NVIDIA unconfigured: chat falls back to an offline extractive keyword answer and clearly labels it.

## Adding your own provider

Settings → AI Providers → `+`:

| Field | Notes |
| --- | --- |
| Protocol | NVIDIA NIM / OpenAI / Anthropic Claude / OpenAI-compatible |
| Base URL | e.g. `https://api.openai.com/v1` |
| Model ID | any model supported by that endpoint |
| API key | masked in UI, app-private storage |
| Custom headers | JSON object, e.g. `{"x-tenant":"abc"}` |
| Extra parameters | JSON object merged into the request body |

Protocol adapters are separate: NVIDIA/OpenAI/custom use `/chat/completions` with bearer auth; Anthropic uses `/v1/messages` with `x-api-key`, `anthropic-version`, a top-level `system` field, and `content[].text` parsing. Never assume Anthropic accepts OpenAI's shape.

## Production key safety

A key compiled into an APK can be extracted. For public release choose one:

1. Require each user to enter their own key (supported today).
2. Deploy a backend proxy that holds the credential, authenticates users, rate-limits, enforces quotas and forwards only retrieved excerpts. Point the provider Base URL at the proxy.

Do not commit `.env.local`, `generated-secrets.ts`, keys in docs, or screenshots containing keys.

## Cloud consent

Settings → Privacy toggles cloud AI. `Always` allows it; `Allow once` consumes consent after a single request; `Off` keeps everything local. The app asks for confirmation before the first cloud request in chat and before cloud OCR during import.
