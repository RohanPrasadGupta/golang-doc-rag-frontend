import { API_BASE_URL } from "./config";
import { parseCoverLetterResponse } from "./lib/coverLetter";
import { pipelineHeader } from "./lib/pipelineSettings";
import { recordTokenUsage, type TokenUsage } from "./lib/tokenUsage";
import type {
  AlignPoint,
  CropRect,
  FitMode,
  OutputFormat,
  ProcessResult,
} from "./lib/image/types";
import { pollUntil } from "./lib/poll";
import { countAnalysisItems, extractAnalysisData } from "./lib/resume";
import type {
  ApiError,
  AskRequest,
  AskResponse,
  CoverLetterResult,
  CreateJobApplicationRequest,
  CreateJobApplicationResponse,
  DeleteDocumentRequest,
  DeleteResumeRequest,
  Document,
  DocumentsListResponse,
  GenerateCoverLetterRequest,
  GenerateResumeRequest,
  GenerateTextResponse,
  HealthResponse,
  LocalStorageStats,
  JobApplicationsListResponse,
  JobApplicationStatus,
  LlmConnectionPayload,
  LlmModelsResponse,
  LlmTestResponse,
  ResumeAnalysesListResponse,
  ResumeAnalysisResponse,
  ResumeUploadResponse,
  ScoreJdRequest,
  ScoreJdResponse,
  UploadResponse,
  WriterGenerateRequest,
  WriterGenerateResponse,
} from "./types";

export interface ProcessImageRequest {
  removeBackground?: boolean;
  bgTolerance?: number;
  crop: CropRect | null;
  align: AlignPoint;
  width: number | null;
  height: number | null;
  fit: FitMode;
  format: OutputFormat;
  quality: number;
  targetKb: number | null;
  fillColor: string;
  transparent?: boolean;
}

async function parseJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text.trim()) return {} as T;
  return JSON.parse(text) as T;
}

function extractErrorMessage(
  data: unknown,
  fallback: string,
  status: number,
): string {
  if (
    data &&
    typeof data === "object" &&
    "Message" in data &&
    typeof (data as ApiError).Message === "string" &&
    (data as ApiError).Message.trim()
  ) {
    return (data as ApiError).Message;
  }
  if (status === 429) {
    return "Too many uploads. Limit is 10 per minute — wait a moment and try again.";
  }
  if (status === 413) {
    return "File is too large. Maximum upload size is 10 MB.";
  }
  return fallback;
}

function pipelineHeaders(headers?: HeadersInit): Headers {
  const next = new Headers(headers);
  next.set("X-Pipeline-Settings", pipelineHeader());
  return next;
}

function captureUsage(data: unknown): void {
  if (data && typeof data === "object" && "Usage" in data) {
    recordTokenUsage((data as { Usage?: TokenUsage }).Usage);
  }
}

async function handleResponse<T>(
  response: Response,
  fallback: string,
): Promise<T> {
  const data = await parseJson<T | ApiError>(response);
  if (!response.ok) {
    throw new Error(extractErrorMessage(data, fallback, response.status));
  }
  captureUsage(data);
  return data as T;
}

function uploadId(response: { ID?: string; id?: string }): string {
  const id = response.ID ?? response.id;
  if (!id) {
    throw new Error(
      "Upload was accepted but no id was returned. Cannot track processing.",
    );
  }
  return id;
}

export async function checkHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE_URL}/health`);
  return handleResponse<HealthResponse>(response, "Health check failed");
}

export async function getLocalStorageStats(): Promise<LocalStorageStats> {
  const response = await fetch(`${API_BASE_URL}/storage/local`);
  return handleResponse<LocalStorageStats>(
    response,
    "Could not measure files kept on this computer",
  );
}

export async function clearLocalStorage(): Promise<LocalStorageStats> {
  const response = await fetch(`${API_BASE_URL}/storage/local`, {
    method: "DELETE",
  });
  return handleResponse<LocalStorageStats>(
    response,
    "Could not clear files kept on this computer",
  );
}

export async function uploadDocument(file: File): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/documents`, {
    method: "POST",
    headers: pipelineHeaders(),
    body: formData,
  });

  return handleResponse<UploadResponse>(response, "Upload failed");
}

export async function listDocuments(): Promise<DocumentsListResponse> {
  const response = await fetch(`${API_BASE_URL}/documents`, {
    headers: pipelineHeaders(),
  });
  return handleResponse<DocumentsListResponse>(
    response,
    "Failed to load documents",
  );
}

interface IngestStatusResponse {
  Status: number;
  ID?: string;
  State?: "processing" | "ready" | "failed";
  Error?: string;
  Usage?: TokenUsage;
}

const recordedIngestUsage = new Set<string>();

async function checkIngestFailure(id: string): Promise<void> {
  try {
    const response = await fetch(`${API_BASE_URL}/ingest/status/${id}`);
    if (!response.ok) return;
    const data = await parseJson<IngestStatusResponse>(response);
    if (data.State === "failed") {
      throw new Error(data.Error || "Background processing failed.");
    }
    if (data.State === "ready" && !recordedIngestUsage.has(id)) {
      recordedIngestUsage.add(id);
      captureUsage(data);
    }
  } catch (error) {
    if (error instanceof Error && error.message !== "Failed to fetch") {
      throw error;
    }
  }
}

/** Wait until async document ingest finishes (doc appears in GET /documents). */
export async function waitForDocument(
  id: string,
  signal?: AbortSignal,
): Promise<Document> {
  return pollUntil(
    async () => {
      await checkIngestFailure(id);
      try {
        const list = await listDocuments();
        return (list.Documents ?? []).find((doc) => doc.id === id) ?? null;
      } catch {
        // Transient error while ingest is in flight — keep polling until timeout.
        return null;
      }
    },
    {
      signal,
      timeoutMessage:
        "Still processing. The document will appear in the list once ingest finishes — refresh in a moment.",
    },
  );
}

/**
 * Upload a document and poll until it is searchable.
 * Returns the finished document once it appears in the library.
 */
export async function uploadDocumentAndWait(
  file: File,
  signal?: AbortSignal,
): Promise<{ upload: UploadResponse; document: Document }> {
  const upload = await uploadDocument(file);
  const id = uploadId(upload);
  const document = await waitForDocument(id, signal);
  return { upload, document };
}

export async function deleteDocument(
  payload: DeleteDocumentRequest,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/documents`, {
    method: "DELETE",
    headers: pipelineHeaders({ "Content-Type": "application/json" }),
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
    headers: pipelineHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });

  return handleResponse<AskResponse>(response, "Failed to get an answer");
}

export async function listResumeAnalyses(): Promise<ResumeAnalysesListResponse> {
  const response = await fetch(`${API_BASE_URL}/resumeAnalysis/getAll`, {
    headers: pipelineHeaders(),
  });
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

/**
 * Returns null while the resume is still processing, so the poll keeps waiting.
 *
 * The background pipeline means GET /resumeAnalysis/get/{id} can return an error
 * (404, 4xx/5xx with "Failed to get resume analysis!", or a 200 with an empty
 * analysis) until the record is persisted. All of those are "not ready yet" —
 * never a hard failure — otherwise a still-processing upload looks failed even
 * though it succeeds moments later.
 */
export async function getResumeAnalysisIfReady(
  id: string,
): Promise<ResumeAnalysisResponse | null> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/resumeAnalysis/get/${id}`);
  } catch {
    // Network blip mid-ingest — keep polling.
    return null;
  }

  if (!response.ok) return null;

  const data = await parseJson<ResumeAnalysisResponse>(response);
  // A 200 with no populated analysis means the record isn't fully written yet.
  if (!data?.Analysis || countAnalysisItems(extractAnalysisData(data.Analysis)) === 0) {
    return null;
  }
  return data;
}

/** Wait until async resume ingest finishes (GET /resumeAnalysis/get/{id} succeeds). */
export async function waitForResumeAnalysis(
  id: string,
  signal?: AbortSignal,
): Promise<ResumeAnalysisResponse> {
  return pollUntil(
    async () => {
      await checkIngestFailure(id);
      return getResumeAnalysisIfReady(id);
    },
    {
      signal,
      timeoutMessage:
        "Still processing. The resume will appear in the list once analysis finishes — refresh in a moment.",
    },
  );
}

export async function uploadResume(file: File): Promise<ResumeUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/resumeAnalysis/upload`, {
    method: "POST",
    headers: pipelineHeaders(),
    body: formData,
  });

  return handleResponse<ResumeUploadResponse>(response, "Resume upload failed");
}

/**
 * Upload a resume and poll until analysis is available.
 */
export async function uploadResumeAndWait(
  file: File,
  signal?: AbortSignal,
): Promise<{
  upload: ResumeUploadResponse;
  analysis: ResumeAnalysisResponse;
  id: string;
}> {
  const upload = await uploadResume(file);
  const id = uploadId(upload);
  const analysis = await waitForResumeAnalysis(id, signal);
  return { upload, analysis, id };
}

export async function deleteResume(
  payload: DeleteResumeRequest,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/resumeAnalysis/delete`, {
    method: "DELETE",
    headers: pipelineHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });

  await handleResponse(response, "Failed to delete resume analysis");
}

export async function scoreResumeAgainstJd(
  payload: ScoreJdRequest,
): Promise<ScoreJdResponse> {
  const response = await fetch(`${API_BASE_URL}/resumeAnalysis/score_jd`, {
    method: "POST",
    headers: pipelineHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });

  return handleResponse<ScoreJdResponse>(
    response,
    "Could not check the job match",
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
      headers: pipelineHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    },
  );

  const data = await parseJson<Record<string, unknown>>(response);
  captureUsage(data);
  const bodyStatus = typeof data.Status === "number" ? data.Status : null;
  const hasCoverLetterField =
    data.CoverLetter != null ||
    data.coverLetter != null ||
    (typeof data.cover_letter === "string" && data.cover_letter.trim() !== "");

  // Prefer body payload when present — some proxies/error paths still include it.
  if (!response.ok && !(bodyStatus === 200 && hasCoverLetterField)) {
    throw new Error(
      extractErrorMessage(data, "Failed to generate cover letter", response.status),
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
      headers: pipelineHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    },
  );

  const data = await handleResponse<GenerateTextResponse>(
    response,
    "Failed to generate resume",
  );
  return extractGeneratedText(data);
}

export async function listJobApplications(): Promise<JobApplicationsListResponse> {
  const response = await fetch(`${API_BASE_URL}/applications`);
  return handleResponse<JobApplicationsListResponse>(
    response,
    "Failed to load job applications",
  );
}

export async function createJobApplication(
  payload: CreateJobApplicationRequest,
): Promise<CreateJobApplicationResponse> {
  const response = await fetch(`${API_BASE_URL}/applications`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<CreateJobApplicationResponse>(
    response,
    "Failed to save job application",
  );
}

export async function updateJobApplicationStatus(
  id: string,
  status: JobApplicationStatus,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/applications/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  await handleResponse(response, "Failed to update application status");
}

export async function deleteJobApplication(id: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/applications/${id}`, {
    method: "DELETE",
  });
  await handleResponse(response, "Failed to delete job application");
}

export async function processImage(
  file: Blob,
  options: ProcessImageRequest,
  signal?: AbortSignal,
): Promise<ProcessResult> {
  const formData = new FormData();
  formData.append("file", file, "image");
  formData.append(
    "options",
    JSON.stringify({
      removeBackground: Boolean(options.removeBackground),
      bgTolerance: options.bgTolerance ?? 46,
      crop: options.crop,
      align: options.align,
      width: options.width,
      height: options.height,
      fit: options.fit,
      format: options.format,
      quality: options.quality,
      targetKb: options.targetKb,
      fillColor: options.fillColor,
      transparent: Boolean(options.transparent),
    }),
  );

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/images/process`, {
      method: "POST",
      body: formData,
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new Error(
      `Cannot reach the image API at ${API_BASE_URL}. Start the Go backend and try again.`,
    );
  }

  if (!response.ok) {
    let message = "Failed to process image";
    if (response.status === 429) {
      message = "Too many image requests. Wait a moment and try again.";
    } else if (response.status === 413) {
      message = "File is too large. Maximum upload size is 10 MB.";
    } else {
      try {
        const data = await parseJson<ApiError>(response);
        message = extractErrorMessage(data, message, response.status);
      } catch {
        // Keep the fallback when the error body is not JSON.
      }
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const width = Number(response.headers.get("X-Image-Width"));
  const height = Number(response.headers.get("X-Image-Height"));
  const quality = Number(response.headers.get("X-Image-Quality"));
  const warning = response.headers.get("X-Image-Warning");

  return {
    blob,
    width: Number.isFinite(width) && width > 0 ? width : options.width ?? 0,
    height: Number.isFinite(height) && height > 0 ? height : options.height ?? 0,
    quality: Number.isFinite(quality) && quality > 0 ? quality : options.quality,
    sizeWarning: warning && warning.trim() ? warning : null,
  };
}

async function readApiError(response: Response, fallback: string): Promise<string> {
  try {
    const data = await parseJson<ApiError>(response);
    return extractErrorMessage(data, fallback, response.status);
  } catch {
    return fallback;
  }
}

export async function testLlmConnection(
  connection: LlmConnectionPayload,
): Promise<LlmTestResponse> {
  const response = await fetch(`${API_BASE_URL}/llm/test`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(connection),
  });
  const data = await parseJson<LlmTestResponse>(response);
  if (!response.ok) {
    throw new Error(data.Message || "Could not connect to that model.");
  }
  captureUsage(data);
  return data;
}

export async function listLlmModels(
  connection: LlmConnectionPayload,
): Promise<string[]> {
  const response = await fetch(`${API_BASE_URL}/llm/models`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(connection),
  });
  const data = await parseJson<LlmModelsResponse>(response);
  if (!response.ok) {
    throw new Error(data.Message || "Could not load models from that server.");
  }
  return data.Models ?? [];
}

export async function generateWriterDocument(
  payload: WriterGenerateRequest,
  files?: {
    source?: File | null;
    attachments?: Array<File | null>;
  },
): Promise<WriterGenerateResponse> {
  const source = files?.source ?? null;
  const attachments = (files?.attachments ?? []).filter(
    (file): file is File => Boolean(file),
  );
  let response: Response;
  if (source || attachments.length > 0) {
    const formData = new FormData();
    if (source) formData.append("file", source);
    attachments.slice(0, 4).forEach((file, index) => {
      formData.append(`attachment${index + 1}`, file);
    });
    formData.append("options", JSON.stringify(payload));
    response = await fetch(`${API_BASE_URL}/writer/generate`, {
      method: "POST",
      headers: pipelineHeaders(),
      body: formData,
    });
  } else {
    response = await fetch(`${API_BASE_URL}/writer/generate`, {
      method: "POST",
      headers: pipelineHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
  }

  if (!response.ok) {
    throw new Error(await readApiError(response, "Failed to generate the document."));
  }
  const data = await parseJson<WriterGenerateResponse>(response);
  if (!data.Text?.trim()) {
    throw new Error(data.Message || "The model returned an empty document.");
  }
  captureUsage(data);
  return data;
}
