# Stage B — Native Android Module Plan

Expo Go cannot execute arbitrary Kotlin. These modules are therefore **not active** in the Expo Go build. The JS layer feature-detects them (`NativeModules.PdfRenderModule`, `NativeModules.OcriaModule`) and falls back with explicit, user-visible errors.

## 1. PdfRenderModule (high priority, straightforward)

Kotlin module using Android `PdfRenderer`:

```
renderPage(documentUri: String, pageNumber: Int): String
```

- Opens the app-private PDF with `ParcelFileDescriptor`.
- Renders the requested page at 2x scale to a JPEG in `cacheDir`.
- Returns a `file://` URI consumed by the OCR adapter.
- Closes page/renderer in `finally` to avoid leaks.

This unlocks OCR for scanned PDFs in a Development Build.

## 2. OcriaModule (license + runtime work required)

```
recognizeImage(imageUri: String): {
  text: String,
  blocks: Array<{ type: String, text: String, bbox?: number[], confidence?: number }>,
  engine: String
}
```

- Bundle OCRia-nano-1 ONNX weights in `assets/ocria/`.
- Integrate LiteParse-compatible routing/detection/recognition/table stages with `onnxruntime-android`.
- Load one recognition model at a time; select script by detected language (Latin / CJK / RTL / world).
- Validate Bengali and Hindi accuracy on real scans before claiming support.
- Include the model license and attribution in the app and repository.

Optional OpenCV step: deskew, denoise, binarize before recognition; keep it configurable in Settings → Document Processing.

## 3. Registration

Add a `Package`/Expo `ModuleDefinition` and register it in the generated `MainApplication`. Prefer a local Expo config plugin (`plugins/withDocuChatNative.js`) so `expo prebuild --clean` reproduces the native project.

## Verification requirements

- Run `npm run prebuild`, then `./gradlew assembleDebug` in `android/`.
- Install the APK and verify scanned PDF OCR + local OCR on device.
- Only then update `docs/BUILD.md` and the completion report to "implemented and verified".
