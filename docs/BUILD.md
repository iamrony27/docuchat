# Build & Release

DocuChat is an Expo Router app with a committed native Android project. Development runs through Expo; release artifacts are produced by Gradle.

## Prerequisites

- Node.js 20+ and npm
- JDK 17
- Android SDK (platform 36, build-tools 37.0.0) and `ANDROID_HOME` / `ANDROID_SDK_ROOT` configured

## Development

```bash
npm install
cp .env.example .env.local   # optional: add your own NVIDIA key
npm start                    # QR / dev-client server
```

`npm start` runs `scripts/inject-secrets.js`, which reads the git-ignored `.env.local` and writes the git-ignored `src/config/generated-secrets.ts`. Leave the key empty to configure a provider inside the app instead.

Expo Go can run the managed UI, but custom Kotlin modules (PDF rendering) require a development build:

```bash
npm run prebuild
npm run android
```

## Quality checks

```bash
npm run typecheck
npm test
```

Latest verified result: TypeScript clean, **25/25 Jest tests passing**.

## Universal release APK

```bash
cd android
./gradlew assembleRelease \
  -PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86,x86_64
```

Output: `android/app/build/outputs/apk/release/app-release.apk`

Verified ABIs: `armeabi-v7a`, `arm64-v8a`, `x86`, `x86_64`.
Verified manifest: `minSdkVersion=24`, `targetSdkVersion=36`, package `com.docuchat.app`, source version `0.1.6 (7)`.

## Signing a release

The Gradle release build uses the standard Android debug key unless a release keystore is supplied. To use your own key, set the following environment variables before the Gradle command, or the equivalent `docuchat.release.*` Gradle properties in `android/gradle.properties`:

```bash
export DOCUCHAT_RELEASE_STORE_FILE=/absolute/path/to/docuchat-release.jks
export DOCUCHAT_RELEASE_STORE_PASSWORD=...
export DOCUCHAT_RELEASE_KEY_ALIAS=docuchat
export DOCUCHAT_RELEASE_KEY_PASSWORD=...
```

Never commit the keystore, passwords, `.env.local` or `src/config/generated-secrets.ts`.

The published `releases/DocuChat-v0.1.6-universal.apk` was signed with an owner-controlled keystore stored outside the repository, then verified with `apksigner` (V2, CN=DocuChat) and checked with `zipalign -c -v 4`. Because the signing key differs from the debug build, uninstall any older debug installation before installing the release APK. Its SHA-256 is `95321f5f724f4304dafe0cc69a5d57e579b7138cbef05b326cdaeaeecd9f1438`.

## Release artifacts

- Source: <https://github.com/iamrony27/docuchat>
- APK: <https://github.com/iamrony27/docuchat/releases/download/v0.1.6/DocuChat-v0.1.6-universal.apk>

## Before a future production release

- [ ] Confirm the repository license with the owner
- [ ] Move the build-time key behind a backend proxy, or require a user-entered key
- [ ] Implement native OCR adapter + attribution if scanned-PDF OCR is required offline
- [ ] Run a device matrix pass on low / mid / high-end Android hardware
- [ ] Bump `versionCode` and `versionName` in `app.json` and `android/app/build.gradle`
