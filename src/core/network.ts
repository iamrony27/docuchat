/**
 * Lightweight network-failure detection for React Native fetch.
 * Keeps chat/OCR honest when offline without adding a native dependency.
 */
export function isNetworkError(error: unknown): boolean {
  if (!error) return false;
  const detail =
    `${(error as { name?: string }).name ?? ''} ${
      error instanceof Error ? error.message : String(error)
    }`.toLowerCase();
  return [
    'network request failed',
    'failed to fetch',
    'fetch failed',
    'load failed',
    'networkerror',
    'enotfound',
    'econnrefused',
    'econnreset',
    'etimedout',
    'timed out',
    'timeout',
  ].some((needle) => detail.includes(needle));
}
