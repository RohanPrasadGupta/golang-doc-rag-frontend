import type { JdReport, JdScoringResult, ScoreJdBundle } from "../types";

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function stripCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced?.[1]) return fenced[1].trim();

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) {
    return trimmed.slice(start, end + 1);
  }
  return trimmed;
}

function parseJsonPayload(payload: unknown): Record<string, unknown> | null {
  let data: unknown = payload;

  if (typeof data === "string") {
    try {
      data = JSON.parse(stripCodeFence(data));
    } catch {
      return null;
    }
  }

  if (!data || typeof data !== "object") return null;
  return data as Record<string, unknown>;
}

function normalizeScore(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.min(100, Math.max(0, Math.round(value)));
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return Math.min(100, Math.max(0, Math.round(parsed)));
    }
  }
  return null;
}

export function parseJdScoring(payload: unknown): JdScoringResult | null {
  const record = parseJsonPayload(payload);
  if (!record) return null;

  const overallScore = normalizeScore(record.overall_score);
  if (overallScore == null) return null;

  return {
    overall_score: overallScore,
    matched_skills: asStringArray(record.matched_skills),
    missing_skills: asStringArray(record.missing_skills),
    matched_requirements: asStringArray(record.matched_requirements),
    gaps: asStringArray(record.gaps),
    summary: asString(record.summary),
  };
}

export function parseJdReport(payload: unknown): JdReport | null {
  const record = parseJsonPayload(payload);
  if (!record) return null;

  return {
    job_title: asString(record.job_title),
    company_name: asString(record.company_name),
    location: asString(record.location),
    work_mode: asString(record.work_mode),
    employment_type: asString(record.employment_type),
    required_skills: asStringArray(record.required_skills),
    preferred_skills: asStringArray(record.preferred_skills),
    technical_skills: asStringArray(record.technical_skills),
    soft_skills: asStringArray(record.soft_skills),
    tools_and_technologies: asStringArray(record.tools_and_technologies),
    programming_languages: asStringArray(record.programming_languages),
    frameworks_and_libraries: asStringArray(record.frameworks_and_libraries),
    databases: asStringArray(record.databases),
    cloud_and_devops: asStringArray(record.cloud_and_devops),
    ai_ml_data_skills: asStringArray(record.ai_ml_data_skills),
    cybersecurity_skills: asStringArray(record.cybersecurity_skills),
    business_domain_skills: asStringArray(record.business_domain_skills),
    required_experience: asStringArray(record.required_experience),
    preferred_experience: asStringArray(record.preferred_experience),
    required_years_of_experience: asStringArray(
      record.required_years_of_experience,
    ),
    responsibilities: asStringArray(record.responsibilities),
    education_requirements: asStringArray(record.education_requirements),
    certification_requirements: asStringArray(
      record.certification_requirements,
    ),
    domain_keywords: asStringArray(record.domain_keywords),
    industry_keywords: asStringArray(record.industry_keywords),
    role_keywords: asStringArray(record.role_keywords),
    ats_keywords: asStringArray(record.ats_keywords),
    must_have_requirements: asStringArray(record.must_have_requirements),
    nice_to_have_requirements: asStringArray(record.nice_to_have_requirements),
    required_qualifications: asStringArray(record.required_qualifications),
    preferred_qualifications: asStringArray(record.preferred_qualifications),
    action_verbs: asStringArray(record.action_verbs),
    important_phrases: asStringArray(record.important_phrases),
    screening_criteria: asStringArray(record.screening_criteria),
    deal_breakers: asStringArray(record.deal_breakers),
    summary: asString(record.summary),
  };
}

export function parseScoreJdResponse(response: {
  JDScoring?: unknown;
  jdReport?: unknown;
}): ScoreJdBundle {
  const scoring = parseJdScoring(response.JDScoring);
  if (!scoring) {
    throw new Error("Scoring response was missing valid JDScoring data.");
  }

  return {
    scoring,
    report: parseJdReport(response.jdReport),
  };
}
