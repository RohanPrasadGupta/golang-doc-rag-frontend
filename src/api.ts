import { API_BASE_URL } from "./config";
import type {
  ApiError,
  AskRequest,
  AskResponse,
  DeleteDocumentRequest,
  DocumentsListResponse,
  HealthResponse,
  UploadResponse,
} from "./types";

async function parseJson<T>(response: Response): Promise<T> {
  const data = (await response.json()) as T;
  return data;
}

function extractErrorMessage(data: unknown, fallback: string): string {
  if (
    data &&
    typeof data === "object" &&
    "Message" in data &&
    typeof (data as ApiError).Message === "string"
  ) {
    return (data as ApiError).Message;
  }
  return fallback;
}

async function handleResponse<T>(response: Response, fallback: string): Promise<T> {
  const data = await parseJson<T | ApiError>(response);
  if (!response.ok) {
    throw new Error(extractErrorMessage(data, fallback));
  }
  return data as T;
}

export async function checkHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE_URL}/health`);
  return handleResponse<HealthResponse>(response, "Health check failed");
}

export async function uploadDocument(file: File): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/documents`, {
    method: "POST",
    body: formData,
  });

  return handleResponse<UploadResponse>(response, "Upload failed");
}

export async function listDocuments(): Promise<DocumentsListResponse> {

  console.log(`${API_BASE_URL}/documents`);
  const response = await fetch(`${API_BASE_URL}/documents`);
  return handleResponse<DocumentsListResponse>(
    response,
    "Failed to load documents",
  );
}

export async function deleteDocument(
  payload: DeleteDocumentRequest,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/documents`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  await handleResponse(response, "Failed to delete document");
}

export async function askQuestion(payload: AskRequest): Promise<AskResponse> {
  const body: AskRequest = { question: payload.question };
  if (payload.document_id) {
    body.document_id = payload.document_id;
  }

  const response = await fetch(`${API_BASE_URL}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return handleResponse<AskResponse>(response, "Failed to get an answer");
}
