export type ProcessingStatus =
  | 'queued'
  | 'validating'
  | 'extracting'
  | 'ocr'
  | 'chunking'
  | 'embedding'
  | 'indexed'
  | 'failed';

export type DocumentKind = 'pdf' | 'image' | 'docx' | 'unknown';

export interface DocumentRecord {
  id: string;
  name: string;
  originalName: string;
  uri: string;
  kind: DocumentKind;
  mimeType: string;
  size: number;
  sha256: string;
  pageCount: number;
  importedAt: number;
  processedAt?: number;
  status: ProcessingStatus;
  error?: string;
  favorite: number;
  collectionId?: string | null;
  textLength: number;
}

export interface PageRecord {
  id: string;
  documentId: string;
  pageNumber: number;
  text: string;
  source: 'embedded' | 'ocr' | 'cloud-ocr' | 'none';
  width?: number;
  height?: number;
}

export interface TextBlock {
  type: 'heading' | 'paragraph' | 'list' | 'table' | 'header' | 'footer';
  text: string;
  pageNumber: number;
  sectionTitle?: string;
  bbox?: number[];
  confidence?: number;
}

export interface ChunkRecord {
  id: string;
  documentId: string;
  documentName: string;
  pageNumber: number;
  sectionTitle: string;
  chunkIndex: number;
  text: string;
  embedding: Float32Array | null;
  embeddingModel: string;
}

export interface Citation {
  documentId: string;
  documentName: string;
  pageNumber: number;
  excerpt: string;
  score: number;
}

export interface ChatRecord {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  collectionId?: string | null;
  lastMessage?: string;
  messageCount?: number;
}

export interface ChatMessageRecord {
  id: string;
  chatId: string;
  role: 'user' | 'assistant';
  content: string;
  citations: Citation[];
  createdAt: number;
  providerId?: string;
  grounded: boolean;
}

export type ProviderProtocol = 'nvidia' | 'openai' | 'anthropic' | 'openrouter' | 'custom-openai';

export interface AIProviderRecord {
  id: string;
  name: string;
  protocol: ProviderProtocol;
  baseUrl: string;
  modelId: string;
  apiKey: string;
  enabled: number;
  isDefault: number;
  headersJson?: string;
  paramsJson?: string;
  createdAt: number;
}

export interface CollectionRecord {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface JobRecord {
  id: string;
  documentId: string;
  kind: string;
  stage: ProcessingStatus;
  progress: number;
  createdAt: number;
  updatedAt: number;
  error?: string;
}

export interface SettingsRecord {
  key: string;
  value: string;
}

export interface RetrievalResult extends Citation {
  chunkId: string;
  sectionTitle: string;
  keywordScore: number;
  semanticScore: number;
  hybridScore: number;
}
