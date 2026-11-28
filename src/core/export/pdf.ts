import * as Print from 'expo-print';
import { File } from 'expo-file-system';
import type { PageRecord } from '../types';

export type PageSize = 'A4' | 'Letter';
export type Orientation = 'portrait' | 'landscape';

export interface PdfExportOptions {
  title: string;
  pages: PageRecord[];
  size?: PageSize;
  orientation?: Orientation;
  includePageNumbers?: boolean;
  fontFamily?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Offline PDF generation using Android's native PDF renderer (via expo-print). */
export async function exportPdfToUri(options: PdfExportOptions, destinationUri: string): Promise<string> {
  const isA4 = (options.size ?? 'A4') === 'A4';
  const width = isA4 ? 595 : 612;
  const height = isA4 ? 842 : 792;
  const portrait = (options.orientation ?? 'portrait') === 'portrait';
  const font = options.fontFamily ?? "'Noto Sans Bengali','Noto Sans Devanagari','Roboto',sans-serif";
  const body = options.pages
    .map(
      (page, i) => `<section class="page">
        <div class="content">${escapeHtml(page.text).replace(/\n/g, '<br/>')}</div>
        ${options.includePageNumbers === false ? '' : `<div class="page-number">${i + 1} / ${options.pages.length}</div>`}
      </section>`
    )
    .join('');

  const html = `<html><head><style>
    * { box-sizing: border-box; }
    body { font-family: ${font}; color: #152238; margin: 0; }
    .page {
      width: ${portrait ? width : height}px; height: ${portrait ? height : width}px;
      padding: 48px 44px; position: relative; page-break-after: always;
    }
    .page:last-child { page-break-after: auto; }
    .content { font-size: 12px; line-height: 1.65; white-space: normal; }
    .page-number { position: absolute; bottom: 22px; right: 44px; font-size: 10px; color: #6B7890; }
  </style></head><body>${body}</body></html>`;

  const result = await Print.printToFileAsync({ html, width: portrait ? width : height, height: portrait ? height : width });
  const source = new File(result.uri);
  const target = new File(destinationUri);
  await source.copy(target, { overwrite: true });
  return target.uri;
}
