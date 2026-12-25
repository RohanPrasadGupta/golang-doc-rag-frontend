export interface ApiError {
  Status: number;
  Message: string;
}

export interface TokenUsage {
  Sent?: number;
  Received?: number;
}

export interface HealthResponse {
  Status: number;
  Message: string;
  Database?: string;
  DatabaseReady?: boolean;
  LocalStorage?: boolean;
  ApiStorage?: boolean;
  ApiVectors?: boolean;
}

export interface LocalStorageStats {
  Status: number;
  Message: string;
  Available?: boolean;
  FileBytes?: number;
  FileCount?: number;
  VectorBytes?: number;
  VectorCount?: number;
  Documents?: number;
  Resumes?: number;
  TotalBytes?: number;
}

export interface Document {
  id: string;
  filename: string;
  s3_path: string;
  chunk_count: number;
  created_at: string;
}

/** Async upload accepted (HTTP 202). Pipeline finishes in the background. */
export interface UploadResponse {
  Status: number;
  Message: string;
  ID: string;
  id?: string;
  File?: string;
  filename?: string;
  Size?: number;
  /** May be absent until ingest completes — poll GET /documents for readiness. */
  Path?: string;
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
  Usage?: TokenUsage;
}

export interface ConversationEntry {
  id: string;
  question: string;
  answer: string;
  documentId?: string;
  documentFilename?: string;
}

export interface ResumeAnalysisData {
  skills: string[];
  experience_keywords: string[];
  job_titles: string[];
  project_keywords: string[];
  education_keywords: string[];
  certifications: string[];
  domain_keywords: string[];
  soft_skills: string[];
  action_verbs: string[];
  quantified_achievements: string[];
  explicit_years_of_experience: string[];
}

/** List item includes metadata (id/filename/s3_path) plus analysis fields. */
export interface ResumeAnalysisRecord extends ResumeAnalysisData {
  id?: string;
  ID?: string;
  filename?: string;
  File?: string;
  s3_path?: string;
  Path?: string;
  chunk_count?: number;
  created_at?: string;
}

export interface DeleteResumeRequest {
  id: string;
  s3_path: string;
}

export interface ResumeAnalysesListResponse {
  Status: number;
  Message: string;
  Analyses: ResumeAnalysisRecord[] | null;
}

export interface ResumeAnalysisResponse {
  Status: number;
  Message: string;
  Analysis: ResumeAnalysisData;
}

/** Async upload accepted (HTTP 202). Analysis is ready when GET /resumeAnalysis/get/{id} succeeds. */
export interface ResumeUploadResponse {
  Status: number;
  Message: string;
  ID?: string;
  id?: string;
  File?: string;
  filename?: string;
  Path?: string;
  s3_path?: string;
  /** Rarely present on 202 — prefer polling get/{id}. */
  Analysis?: ResumeAnalysisData;
}

/** Max upload size enforced by the backend (and mirrored client-side). */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export interface ScoreJdRequest {
  id: string;
  content: string;
}

export interface JdScoringResult {
  overall_score: number;
  matched_skills: string[];
  missing_skills: string[];
  matched_requirements: string[];
  gaps: string[];
  summary: string;
}

export interface JdReport {
  job_title: string;
  company_name: string;
  location: string;
  work_mode: string;
  employment_type: string;
  required_skills: string[];
  preferred_skills: string[];
  technical_skills: string[];
  soft_skills: string[];
  tools_and_technologies: string[];
  programming_languages: string[];
  frameworks_and_libraries: string[];
  databases: string[];
  cloud_and_devops: string[];
  ai_ml_data_skills: string[];
  cybersecurity_skills: string[];
  business_domain_skills: string[];
  required_experience: string[];
  preferred_experience: string[];
  required_years_of_experience: string[];
  responsibilities: string[];
  education_requirements: string[];
  certification_requirements: string[];
  domain_keywords: string[];
  industry_keywords: string[];
  role_keywords: string[];
  ats_keywords: string[];
  must_have_requirements: string[];
  nice_to_have_requirements: string[];
  required_qualifications: string[];
  preferred_qualifications: string[];
  action_verbs: string[];
  important_phrases: string[];
  screening_criteria: string[];
  deal_breakers: string[];
  summary: string;
}

export interface ScoreJdBundle {
  scoring: JdScoringResult;
  report: JdReport | null;
}

export interface ResumeUserUpdates {
  selected_missing_skills: string[];
  additional_skills: string[];
  additional_information: string;
}

export interface GenerateCoverLetterRequest {
  id: string;
  job_description: string;
}

export type EligibilityRisk = "low" | "medium" | "high";

export interface CoverLetterWarning {
  has_warning: boolean;
  eligibility_risk: EligibilityRisk;
  missing_or_weak_requirements: string[];
  reason: string;
  recommendation: string;
}

export interface CoverLetterResult {
  cover_letter: string;
  warning: CoverLetterWarning | null;
}

export interface GenerateResumeRequest {
  id: string;
  job_description: string;
  userUpdates: ResumeUserUpdates;
}

export interface GenerateTextResponse {
  Status: number;
  Message: string;
  Content?: string;
  content?: string;
  /** JSON string or object: `{ cover_letter, warning }`. */
  CoverLetter?: string | CoverLetterResult | Record<string, unknown>;
  cover_letter?: string;
  ResumeLatexCode?: string;
  resume_latex_code?: string;
  Resume?: string;
  resume?: string;
}

export interface ScoreJdResponse {
  Status: number;
  Message: string;
  JDScoring?: string | JdScoringResult | null;
  jdReport?: string | JdReport | null;
  userInformation?: string;
  ID?: string;
  JD?: string;
}

export type JobApplicationStatus =
  | "applied"
  | "interviewing"
  | "offer"
  | "rejected";

export interface JobApplication {
  id: string;
  resume_id: string;
  resume_filename: string;
  job_title: string;
  company_name: string;
  location: string;
  work_mode: string;
  match_score: number;
  missing_skills: string[];
  status: JobApplicationStatus;
  applied_at: string;
}

export interface CreateJobApplicationRequest {
  resume_id: string;
  resume_filename: string;
  job_title: string;
  company_name: string;
  location: string;
  work_mode: string;
  match_score: number;
  missing_skills: string[];
}

export interface JobApplicationsListResponse {
  Status: number;
  Message: string;
  Applications: JobApplication[] | null;
}

export interface CreateJobApplicationResponse {
  Status: number;
  Message: string;
  Application: JobApplication;
}

export type WriterDocumentType =
  | "application"
  | "motivation"
  | "cover"
  | "rephrase"
  | "studyplan"
  | "custom";

export interface WriterWordSwap {
  original: string;
  options: string[];
}

export interface WriterLineSuggestion {
  original: string;
  paraphrases?: string[] | null;
  adjectives?: WriterWordSwap[] | null;
  verbs?: WriterWordSwap[] | null;
}

export interface LlmConnectionPayload {
  mode: "online" | "local";
  provider: "openai" | "anthropic";
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface LlmTestResponse {
  Status: number;
  Message: string;
  Reply?: string;
  Usage?: TokenUsage;
}

export interface LlmModelsResponse {
  Status: number;
  Message: string;
  Models?: string[] | null;
}

export interface WriterGenerateRequest extends LlmConnectionPayload {
  documentType: WriterDocumentType;
  sourceText: string;
  wordCount: number;
  instructions: string;
  role?: string;
  company?: string;
  recipient?: string;
  tone?: string;
}

export interface WriterGenerateResponse {
  Status: number;
  Message: string;
  Text?: string;
  WordCount?: number;
  Suggestions?: WriterLineSuggestion[] | null;
  Usage?: TokenUsage;
}
