import * as LegacyFileSystem from 'expo-file-system/legacy';
import { Directory, File, Paths } from 'expo-file-system';
import { getDocumentAsync } from 'expo-document-picker';
import { Platform } from 'react-native';

const { StorageAccessFramework } = LegacyFileSystem;

export interface DevicePdf {
  /** Storage Access Framework URI – only readable while the folder grant is valid. */
  uri: string;
  name: string;
  size: number;
}

export interface DevicePdfScanResult {
  pdfs: DevicePdf[];
  scanned: number;
  truncated: boolean;
}

const MAX_DIRECTORIES = 500;
const MAX_ENTRIES = 5000;
const MAX_DEPTH = 10;

function nameFromUri(uri: string): string {
  try {
    return decodeURIComponent(uri).split('/').pop() || uri;
  } catch {
    return uri.split('/').pop() || uri;
  }
}

/** Let the user grant access to a folder (for example Internal storage or Download). */
export async function pickPdfFolder(): Promise<string | null> {
  let initial: string | null = null;
  try {
    initial = StorageAccessFramework.getUriForDirectoryInRoot('Download');
  } catch {
    initial = null;
  }
  const result = await StorageAccessFramework.requestDirectoryPermissionsAsync(initial);
  return result.granted && result.directoryUri ? result.directoryUri : null;
}

/**
 * Android: grant a folder and scan it. Other platforms: multi-select PDFs directly,
 * since the Storage Access Framework is Android-only.
 */
export async function pickPdfs(): Promise<{ rootUri: string | null; files: DevicePdf[] }> {
  if (Platform.OS !== 'android') {
    const result = await getDocumentAsync({
      type: 'application/pdf',
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.length) return { rootUri: null, files: [] };
    return {
      rootUri: null,
      files: result.assets.map((asset) => ({
        uri: asset.uri,
        name: asset.name ?? 'document.pdf',
        size: asset.size ?? 0,
      })),
    };
  }
  return { rootUri: await pickPdfFolder(), files: [] };
}

/** Recursively find PDFs inside the granted folder tree. */
export async function scanPdfsInFolder(
  rootUri: string,
  onProgress?: (found: number, scanned: number) => void
): Promise<DevicePdfScanResult> {
  const queue: { uri: string; depth: number }[] = [{ uri: rootUri, depth: 0 }];
  const visitedDirs = new Set<string>();
  const pdfs = new Map<string, DevicePdf>();
  let scanned = 0;
  let truncated = false;

  while (queue.length) {
    const current = queue.shift()!;
    let children: string[];
    try {
      children = await StorageAccessFramework.readDirectoryAsync(current.uri);
    } catch {
      // A regular file, or a directory the grant no longer covers.
      continue;
    }
    if (visitedDirs.has(current.uri) || visitedDirs.size >= MAX_DIRECTORIES) {
      truncated = true;
      continue;
    }
    visitedDirs.add(current.uri);

    for (const child of children) {
      if (scanned >= MAX_ENTRIES) {
        truncated = true;
        break;
      }
      scanned += 1;
      const name = nameFromUri(child);
      if (name.toLowerCase().endsWith('.pdf')) {
        if (pdfs.has(child)) continue;
        let size = 0;
        try {
          const info = await LegacyFileSystem.getInfoAsync(child);
          if (info.exists && !info.isDirectory) size = info.size ?? 0;
        } catch {
          // Size is informational; the file can still be imported.
        }
        pdfs.set(child, { uri: child, name, size });
      } else if (current.depth < MAX_DEPTH) {
        // SAF has no isDirectory helper: attempting to read is the reliable check.
        queue.push({ uri: child, depth: current.depth + 1 });
      }
    }
    onProgress?.(pdfs.size, scanned);
  }

  return {
    pdfs: [...pdfs.values()].sort((a, b) => a.name.localeCompare(b.name)),
    scanned,
    truncated,
  };
}

/** Stage a SAF document in app cache so persistFile() can copy it into the library. */
export async function stagePdf(pdf: DevicePdf): Promise<string> {
  const dir = new Directory(Paths.cache, 'DocuChatDevicePdfs');
  if (!dir.exists) dir.create();
  const target = new File(dir, `pdf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.pdf`);
  await LegacyFileSystem.copyAsync({ from: pdf.uri, to: target.uri });
  return target.uri;
}
