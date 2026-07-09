export interface ApiError {
  Status: number;
  Message: string;
}

export interface HealthResponse {
  Status: number;
  Message: string;
}

export interface Document {
  id: string;
  filename: string;
  s3_path: string;
  chunk_count: number;
  created_at: string;
}

export interface UploadResponse {
  Status: number;
  Message: string;
  ID: string;
  File: string;
  Size: number;
  Path: string;
}

export interface DocumentsListResponse {
  Status: number;
  Message: string;
  Documents: Document[] | null;
}

export interface DeleteDocumentRequest {
  id: string;
  s3_path: string;
}

export interface AskRequest {
  question: string;
  document_id?: string;
}

export interface AskResponse {
  Status: number;
  Question: string;
  Answer: string;
}

export interface ConversationEntry {
  id: string;
  question: string;
  answer: string;
  documentId?: string;
  documentFilename?: string;
}
