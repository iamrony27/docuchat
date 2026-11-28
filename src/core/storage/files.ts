import { Directory, File, Paths } from 'expo-file-system';
import type { DocumentKind } from '../types';

let documentsDir: Directory | null = null;

export function getDocumentsDir(): Directory {
  if (!documentsDir) {
    documentsDir = new Directory(Paths.document, 'DocuChatDocuments');
    if (!documentsDir.exists) documentsDir.create();
  }
  return documentsDir;
}

export function getScansDir(): Directory {
  const dir = new Directory(Paths.cache, 'DocuChatScans');
  if (!dir.exists) dir.create();
  return dir;
}

export function extensionOf(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

export function kindFromName(name: string, mimeType?: string): DocumentKind {
  const ext = extensionOf(name);
  if (ext === 'pdf' || mimeType === 'application/pdf') return 'pdf';
  if (['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(ext) || mimeType?.startsWith('image/')) return 'image';
  if (['docx', 'doc'].includes(ext) || mimeType?.includes('wordprocessingml')) return 'docx';
  return 'unknown';
}

export function isSupported(name: string, mimeType?: string): boolean {
  return kindFromName(name, mimeType) !== 'unknown';
}

export function safeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-120) || 'document';
}

/** Copies a picked/captured file into app-owned storage. Originals are never modified. */
export async function persistFile(
  sourceUri: string,
  suggestedName: string
): Promise<{ uri: string; name: string; size: number; sha256: string }> {
  const dir = getDocumentsDir();
  const base = safeFileName(suggestedName);
  let target = new File(dir, base);
  let counter = 1;
  while (target.exists) {
    const dot = base.lastIndexOf('.');
    const stem = dot > 0 ? base.slice(0, dot) : base;
    const ext = dot > 0 ? base.slice(dot) : '';
    target = new File(dir, `${stem}_${counter++}${ext}`);
  }
  const source = new File(sourceUri);
  if (!source.exists) throw new Error('Source file is no longer available.');
  await source.copy(target);
  const info = target.info();
  const sha256 = await target.digest('SHA-256');
  return { uri: target.uri, name: target.name, size: info.size ?? 0, sha256 };
}

export async function deleteStoredFile(uri: string): Promise<void> {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // A missing file is already in the desired state.
  }
}

export async function storageUsage(): Promise<{ documentsBytes: number; documentCount: number }> {
  const dir = getDocumentsDir();
  let documentsBytes = 0;
  let documentCount = 0;
  for (const entry of dir.list()) {
    if (entry instanceof File) {
      documentsBytes += entry.info().size ?? 0;
      documentCount += 1;
    }
  }
  return { documentsBytes, documentCount };
}

export async function clearCache(): Promise<void> {
  const dir = getScansDir();
  if (dir.exists) dir.delete();
  dir.create();
}
