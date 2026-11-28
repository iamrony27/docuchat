import { NativeModules } from 'react-native';

/**
 * OCRia-nano-1 integration contract.
 *
 * Verified from the official model repository (2026-11-28):
 * - ONNX weights (~33 MB): det.onnx, router.onnx, 4 recognition models,
 *   tablenet.onnx; run through LiteParse (Apache-2.0) + ONNX Runtime (MIT).
 * - License: ocria-nano-1-license (OpenRAIL-M derivative). Personal use and
 *   research are allowed; revenue/funding > $2M or a competing document
 *   parsing service are restricted. Attribution is mandatory.
 * - The pipeline is multi-stage (layout routing + detection + recognition +
 *   table structure), so it needs a native runtime, not a single ONNX file.
 * - Expo Go cannot load custom native modules. The native adapter below is
 *   only available in a Development Build that installs LiteParse/ONNX.
 */
export const OCRIA_MODEL_URL = 'https://huggingface.co/llamaindex/OCRia-nano-1';
export const OCRIA_LICENSE = 'ocria-nano-1-license (OpenRAIL-M derivative)';

const native = (NativeModules as Record<string, any>).OcriaModule;

export function isOcriaAvailable(): boolean {
  return Boolean(native?.recognizeImage);
}

export interface OcriaPageResult {
  text: string;
  blocks: { type: string; text: string; bbox?: number[]; confidence?: number }[];
  engine: string;
}

export async function recognizeWithOcria(imageUri: string): Promise<OcriaPageResult> {
  if (!isOcriaAvailable()) {
    throw new Error('OCRia-nano-1 native runtime is not available in this build. Use a Development Build with the native OCR module.');
  }
  return native.recognizeImage(imageUri);
}
