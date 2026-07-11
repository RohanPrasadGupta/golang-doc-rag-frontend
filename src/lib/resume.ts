import type { ResumeAnalysisData, ResumeAnalysisRecord } from "../types";

export interface NormalizedResume {
  /** Stable key for React lists / selection (API id when available). */
  key: string;
  id: string | null;
  s3_path: string | null;
  filename: string;
  analysis: ResumeAnalysisData;
}

const ANALYSIS_KEYS: (keyof ResumeAnalysisData)[] = [
  "skills",
  "experience_keywords",
  "job_titles",
  "project_keywords",
  "education_keywords",
  "certifications",
  "domain_keywords",
  "soft_skills",
  "action_verbs",
  "quantified_achievements",
  "explicit_years_of_experience",
];

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export function extractAnalysisData(
  record: ResumeAnalysisRecord | ResumeAnalysisData,
): ResumeAnalysisData {
  const result = {} as ResumeAnalysisData;
  for (const key of ANALYSIS_KEYS) {
    result[key] = asStringArray(
      (record as ResumeAnalysisRecord)[key],
    );
  }
  return result;
}

export function getResumeId(record: ResumeAnalysisRecord): string | null {
  const id = record.id ?? record.ID;
  return typeof id === "string" && id.length > 0 ? id : null;
}

export function getResumeFilename(
  record: ResumeAnalysisRecord,
  fallbackIndex: number,
): string {
  const name = record.filename ?? record.File;
  if (typeof name === "string" && name.length > 0) return name;

  const title = record.job_titles?.[0];
  if (title) return title;

  return `Resume ${fallbackIndex + 1}`;
}

export function getResumeS3Path(
  record: ResumeAnalysisRecord,
  id: string | null,
): string | null {
  const path = record.s3_path ?? record.Path;
  if (typeof path === "string" && path.length > 0) return path;
  if (id) return `resume_analysis/${id}`;
  return null;
}

export function normalizeResumeList(
  records: ResumeAnalysisRecord[] | null | undefined,
): NormalizedResume[] {
  return (records ?? []).map((record, index) => {
    const id = getResumeId(record);
    return {
      key: id ?? `resume-${index}`,
      id,
      s3_path: getResumeS3Path(record, id),
      filename: getResumeFilename(record, index),
      analysis: extractAnalysisData(record),
    };
  });
}

export function countAnalysisItems(analysis: ResumeAnalysisData): number {
  return ANALYSIS_KEYS.reduce(
    (total, key) => total + (analysis[key]?.length ?? 0),
    0,
  );
}
