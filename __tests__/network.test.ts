import { isNetworkError } from '@/core/network';

describe('network error detection', () => {
  it('recognises React Native fetch failures', () => {
    expect(isNetworkError(new TypeError('Network request failed'))).toBe(true);
    expect(isNetworkError(new Error('Failed to fetch'))).toBe(true);
    expect(isNetworkError(new Error('fetch failed'))).toBe(true);
  });

  it('does not treat provider or validation errors as offline', () => {
    expect(isNetworkError(new Error('NVIDIA: HTTP 401 Unauthorized'))).toBe(false);
    expect(isNetworkError(new Error('Cloud OCR returned no text'))).toBe(false);
    expect(isNetworkError(null)).toBe(false);
  });
});
