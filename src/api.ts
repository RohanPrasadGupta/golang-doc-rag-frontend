import { API_BASE_URL } from "./config";
import { parseCoverLetterResponse } from "./lib/coverLetter";
import type {
  ApiError,
  AskRequest,
  AskResponse,
  CoverLetterResult,
  DeleteDocumentRequest,
  DeleteResumeRequest,
  DocumentsListResponse,
  GenerateCoverLetterRequest,
  GenerateResumeRequest,
  GenerateTextResponse,
  HealthResponse,
  ResumeAnalysesListResponse,
  ResumeAnalysisResponse,
  ResumeUploadResponse,
  ScoreJdRequest,
  ScoreJdResponse,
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

export async function listResumeAnalyses(): Promise<ResumeAnalysesListResponse> {
  const response = await fetch(`${API_BASE_URL}/resumeAnalysis/getAll`);
  return handleResponse<ResumeAnalysesListResponse>(
    response,
    "Failed to load resume analyses",
  );
}

export async function getResumeAnalysis(
  id: string,
): Promise<ResumeAnalysisResponse> {
  const response = await fetch(`${API_BASE_URL}/resumeAnalysis/get/${id}`);
  return handleResponse<ResumeAnalysisResponse>(
    response,
    "Failed to load resume analysis",
  );
}

export async function uploadResume(file: File): Promise<ResumeUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/resumeAnalysis/upload`, {
    method: "POST",
    body: formData,
  });

  return handleResponse<ResumeUploadResponse>(response, "Resume upload failed");
}

export async function deleteResume(
  payload: DeleteResumeRequest,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/resumeAnalysis/delete`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  await handleResponse(response, "Failed to delete resume analysis");
}

export async function scoreResumeAgainstJd(
  payload: ScoreJdRequest,
): Promise<ScoreJdResponse> {
  const response = await fetch(`${API_BASE_URL}/resumeAnalysis/score_jd`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  return handleResponse<ScoreJdResponse>(
    response,
    "Failed to score resume against JD",
  );
}

function stripCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:latex|tex|json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced?.[1]) return fenced[1].trim();
  return trimmed;
}

function extractGeneratedText(data: GenerateTextResponse): string {
  const text =
    data.ResumeLatexCode ??
    data.resume_latex_code ??
    data.Content ??
    data.content ??
    (typeof data.CoverLetter === "string" ? data.CoverLetter : undefined) ??
    data.cover_letter ??
    data.Resume ??
    data.resume;

  if (typeof text === "string" && text.trim()) {
    return stripCodeFence(text);
  }

  throw new Error(data.Message || "Generated content was empty.");
}

export async function generateCoverLetter(
  payload: GenerateCoverLetterRequest,
): Promise<CoverLetterResult> {
  const response = await fetch(
    `${API_BASE_URL}/resumeAnalysis/cover_letter`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );

  const data = await parseJson<Record<string, unknown>>(response);
  const bodyStatus = typeof data.Status === "number" ? data.Status : null;
  const hasCoverLetterField =
    data.CoverLetter != null ||
    data.coverLetter != null ||
    (typeof data.cover_letter === "string" && data.cover_letter.trim() !== "");

  // Prefer body payload when present — some proxies/error paths still include it.
  if (!response.ok && !(bodyStatus === 200 && hasCoverLetterField)) {
    throw new Error(
      extractErrorMessage(data, "Failed to generate cover letter"),
    );
  }

  return parseCoverLetterResponse(data);
}

export async function generateUpdatedResume(
  payload: GenerateResumeRequest,
): Promise<string> {
  const response = await fetch(
    `${API_BASE_URL}/resumeAnalysis/new_resume`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );

  const data = await handleResponse<GenerateTextResponse>(
    response,
    "Failed to generate resume",
  );
  return extractGeneratedText(data);
}
