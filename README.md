<div align="center">
  <img src="assets/images/docuchat-logo.png" alt="DocuChat logo" width="96" height="96" />
  <h1>DocuChat</h1>
  <p><strong>Your private, offline-first AI document assistant for Android.</strong></p>

  <p>
    <a href="https://github.com/iamrony27/docuchat/releases/latest"><img src="https://img.shields.io/github/v/release/iamrony27/docuchat?style=for-the-badge&logo=android&color=FF6B5B" alt="Latest release"></a>
    <img src="https://img.shields.io/badge/React_Native-0.88-61DAFB?style=for-the-badge&logo=react" alt="React Native">
    <img src="https://img.shields.io/badge/Expo-58-000020?style=for-the-badge&logo=expo" alt="Expo">
    <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript" alt="TypeScript">
    <img src="https://img.shields.io/badge/platform-Android-3DDC84?style=for-the-badge&logo=android" alt="Platform Android">
  </p>
  <p>
    <a href="https://github.com/iamrony27/docuchat/stargazers"><img src="https://img.shields.io/github/stars/iamrony27/docuchat?style=for-the-badge&logo=github" alt="Stars"></a>
    <a href="https://github.com/iamrony27/docuchat/blob/main/LICENSE"><img src="https://img.shields.io/github/license/iamrony27/docuchat?style=for-the-badge" alt="License"></a>
    <a href="docs/TESTING.md"><img src="https://img.shields.io/badge/tests-22%20passing-brightgreen?style=for-the-badge" alt="Tests passing"></a>
    <a href="https://github.com/iamrony27/docuchat/commits/main"><img src="https://img.shields.io/github/last-commit/iamrony27/docuchat?style=for-the-badge" alt="Last commit"></a>
    <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen?style=for-the-badge" alt="PRs welcome"></a>
  </p>

  <p>
    <a href="#install">Download APK</a> · <a href="#features">Features</a> · <a href="#architecture">Architecture</a> · <a href="#docs">Docs</a>
  </p>
</div>

---

DocuChat turns your PDFs, DOCX files, photos and camera scans into a searchable knowledge base you can actually talk to. Text extraction, chunking, indexing and storage happen on your device. Answers are grounded in retrieved excerpts with page citations, and off-topic questions are refused instead of invented.

<table>
  <tr>
    <td align="center"><img src="Screenshots/0.jpg" width="210" alt="DocuChat screenshot 0"></td>
    <td align="center"><img src="Screenshots/1.jpg" width="210" alt="DocuChat screenshot 1"></td>
    <td align="center"><img src="Screenshots/2.jpg" width="210" alt="DocuChat screenshot 2"></td>
    <td align="center"><img src="Screenshots/3.jpg" width="210" alt="DocuChat screenshot 3"></td>
  </tr>
  <tr>
    <td align="center"><sub>0</sub></td>
    <td align="center"><sub>1</sub></td>
    <td align="center"><sub>2</sub></td>
    <td align="center"><sub>3</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="Screenshots/4.jpg" width="210" alt="DocuChat screenshot 4"></td>
    <td align="center"><img src="Screenshots/5.jpg" width="210" alt="DocuChat screenshot 5"></td>
    <td align="center"><img src="Screenshots/6.jpg" width="210" alt="DocuChat screenshot 6"></td>
    <td align="center"></td>
  </tr>
  <tr>
    <td align="center"><sub>4</sub></td>
    <td align="center"><sub>5</sub></td>
    <td align="center"><sub>6</sub></td>
    <td align="center"></td>
  </tr>
</table>

## ✨ Features

| | |
|---|---|
| 🔐 **Local-first by default** | Documents, extracted text, chunks, FTS index and SQLite data stay in app-private storage. |
| 📄 **Every format in one place** | Multi-file PDF/DOCX/image import, device-folder PDF scanning, camera document capture, duplicates by SHA-256. |
| 🧠 **Grounded answers** | Hybrid SQLite FTS5 + vector retrieval, page/section metadata, recency-aware ranking, strict citations. |
| 🌙 **Polished in light & dark** | Material 3 navy/coral theme, animated navigation, system/light/dark modes, English · Bengali · Hindi. |
| ⚙️ **Bring your own model** | NVIDIA NIM default, OpenAI, Anthropic, OpenRouter, custom OpenAI-compatible endpoints, connection test. |
| ⚡ **Background indexing** | Imports keep processing after you leave the screen, with a global live progress banner and completion ribbon. |
| 🗣️ **Made for conversation** | Saved greeting name, chat history, typing indicator, copy/share answers, newest message pinned above the keyboard. |
| 📤 **Portable results** | Offline PDF export and tested DOCX export of your answer. |

## 📲 Install

**Latest universal release APK (arm64-v8a, armeabi-v7a, x86, x86_64):**

[⬇️ Download DocuChat v0.1.0](https://github.com/iamrony27/docuchat/releases/download/v0.1.0/DocuChat-v0.1.0-universal.apk)

- Android 7.0+ (API 24+)
- If you installed an older debug build, uninstall it first: the release APK uses a different signing key.
- The default AI provider is ready to use in the published APK. You can add or switch providers any time in **Settings → AI Providers**.

## 🚀 Build from source

Requirements: Node.js 20+, npm, JDK 17 and Android SDK for native builds.

```bash
git clone https://github.com/iamrony27/docuchat.git
cd docuchat
npm install
cp .env.example .env.local   # optional: add your own NVIDIA key
npm start                    # Expo dev client / Go on Android
```

Quality checks:

```bash
npm run typecheck
npm test
```

Universal release APK:

```bash
cd android
./gradlew assembleRelease \
  -PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86,x86_64
# android/app/build/outputs/apk/release/app-release.apk
```

To sign with your own release key, set these before the Gradle command (never commit the keystore):

```bash
export DOCUCHAT_RELEASE_STORE_FILE=/absolute/path/to/docuchat-release.jks
export DOCUCHAT_RELEASE_STORE_PASSWORD=...
export DOCUCHAT_RELEASE_KEY_ALIAS=docuchat
export DOCUCHAT_RELEASE_KEY_PASSWORD=...
```

## 🔐 Secrets & default AI

The key used by the published demo APK is injected at **build time** from a git-ignored `.env.local` into a git-ignored `src/config/generated-secrets.ts`. It is never committed to this repository.

For your own builds, copy `.env.example` to `.env.local` and add your key, or leave it empty and configure a provider in the app. For public/production distribution we still recommend a backend proxy with server-side credentials or a user-entered key, because anything bundled inside an APK can be extracted.

See [AI provider setup](docs/AI_PROVIDERS.md) and [Privacy](docs/PRIVACY.md).

## 🧭 Architecture

```mermaid
flowchart LR
  A[Import / scan / camera] --> B[Local extraction + optional consented OCR]
  B --> C[Chunking with page metadata]
  C --> D[(SQLite FTS5 + vectors)]
  D --> E[Hybrid retrieval]
  E --> F[LLM provider adapter]
  F --> G[Grounded answer + citations]
```

## 📁 Project map

```text
app/                 Expo Router screens
src/components/      Reusable borderless Material 3 UI
src/config/          Brand, themes, provider presets, build-time secrets
src/core/            Extraction, OCR, retrieval, RAG, providers, jobs, export
src/db/              SQLite schema, migrations, repositories
src/localization/    English / Bengali / Hindi catalogs
src/state/           Theme, language, consent and user-name state
docs/                Architecture, build, privacy, provider and testing guides
__tests__/           Unit + simulated RAG tests
```

## 📚 Docs

- [Architecture](docs/ARCHITECTURE.md)
- [Build & release](docs/BUILD.md)
- [AI providers](docs/AI_PROVIDERS.md)
- [Native modules](docs/NATIVE_MODULES.md)
- [Privacy](docs/PRIVACY.md)
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## 💛 Support

If DocuChat saves you time, please [star the repo](https://github.com/iamrony27/docuchat) ⭐. Coffee: `7074018142@ptsbi`.

## 📄 License

MIT — see [LICENSE](LICENSE). Third-party models and libraries keep their own licenses. Brand assets belong to the project owner.
