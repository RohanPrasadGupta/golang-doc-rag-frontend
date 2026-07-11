import type {
  CoverLetterResult,
  CoverLetterWarning,
  EligibilityRisk,
} from "../types";

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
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

  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  return data as Record<string, unknown>;
}

function normalizeRisk(value: unknown): EligibilityRisk {
  const risk = asString(value).toLowerCase();
  if (risk === "high" || risk === "medium" || risk === "low") {
    return risk;
  }
  return "low";
}

export function parseWarning(value: unknown): CoverLetterWarning | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;

  return {
    has_warning: Boolean(record.has_warning),
    eligibility_risk: normalizeRisk(record.eligibility_risk),
    missing_or_weak_requirements: asStringArray(
      record.missing_or_weak_requirements,
    ),
    reason: asString(record.reason),
    recommendation: asString(record.recommendation),
  };
}

function letterFromRecord(
  record: Record<string, unknown>,
): CoverLetterResult | null {
  const letter = asString(
    record.cover_letter ?? record.CoverLetter ?? record.coverLetter,
  ).trim();
  if (!letter) return null;

  return {
    cover_letter: letter,
    warning: parseWarning(record.warning ?? record.Warning),
  };
}

/**
 * Parses API `CoverLetter` which may be:
 * - a JSON string: `{ "cover_letter": "...", "warning": {...} }`
 * - an already-decoded object with those fields
 * - a plain cover-letter string (fallback)
 */
export function parseCoverLetterPayload(payload: unknown): CoverLetterResult {
  if (typeof payload === "string") {
    const trimmed = payload.trim();
    if (!trimmed) {
      throw new Error("Cover letter was empty.");
    }

    const record = parseJsonPayload(trimmed);
    if (record) {
      const parsed = letterFromRecord(record);
      if (parsed) return parsed;
    }

    // Plain letter text (not JSON)
    if (!trimmed.startsWith("{") && !trimmed.startsWith("```")) {
      return { cover_letter: trimmed, warning: null };
    }

    throw new Error("Cover letter payload could not be parsed.");
  }

  const record = parseJsonPayload(payload);
  if (record) {
    const parsed = letterFromRecord(record);
    if (parsed) return parsed;
  }

  throw new Error("Cover letter was empty.");
}

/**
 * Parses the full `/resumeAnalysis/cover_letter` HTTP JSON body:
 * `{ Status, Message, CoverLetter }` where CoverLetter is a JSON string/object
 * with `{ cover_letter, warning }`, or those fields at the top level.
 */
export function parseCoverLetterResponse(
  data: Record<string, unknown>,
): CoverLetterResult {
  const candidates: unknown[] = [
    data.CoverLetter,
    data.coverLetter,
    data.cover_letter,
  ];

  for (const candidate of candidates) {
    if (candidate == null || candidate === "") continue;

    // Nested object already shaped like { cover_letter, warning }
    if (typeof candidate === "object") {
      const nested = letterFromRecord(candidate as Record<string, unknown>);
      if (nested) return nested;
    }

    try {
      return parseCoverLetterPayload(candidate);
    } catch {
      // try next candidate
    }
  }

  // Top-level { cover_letter, warning } alongside Status/Message
  const topLevel = letterFromRecord(data);
  if (topLevel) return topLevel;

  const message = asString(data.Message).trim();
  throw new Error(
    message
      ? `Could not read CoverLetter from response (${message})`
      : "Cover letter was empty.",
  );
}

export function warningHasContent(
  warning: CoverLetterWarning | null | undefined,
): boolean {
  if (!warning) return false;
  return (
    warning.has_warning ||
    warning.reason.trim().length > 0 ||
    warning.recommendation.trim().length > 0 ||
    warning.missing_or_weak_requirements.length > 0
  );
}
