import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BookmarkCheck,
  Briefcase,
  Check,
  Copy,
  FileText,
} from "lucide-react";
import { warningHasContent } from "../../lib/coverLetter";
import type {
  CoverLetterResult,
  CoverLetterWarning,
  EligibilityRisk,
  ScoreJdBundle,
} from "../../types";

export interface PostScoreActionsProps {
  scoreBundle: ScoreJdBundle;
  jobDescription: string;
  onGenerateCoverLetter: (jobDescription: string) => Promise<CoverLetterResult>;
  onMarkApplied: (scoreBundle: ScoreJdBundle) => Promise<void>;
}

export default function PostScoreActions({
  scoreBundle,
  jobDescription,
  onGenerateCoverLetter,
  onMarkApplied,
}: PostScoreActionsProps) {
  const [isGeneratingCoverLetter, setIsGeneratingCoverLetter] = useState(false);
  const [coverLetterResult, setCoverLetterResult] =
    useState<CoverLetterResult | null>(null);
  const [isSavingApplied, setIsSavingApplied] = useState(false);
  const [isApplied, setIsApplied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleGenerateCoverLetter = async () => {
    setActionError(null);
    setIsGeneratingCoverLetter(true);
    try {
      const result = await onGenerateCoverLetter(jobDescription);
      setCoverLetterResult(result);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Failed to generate cover letter.",
      );
    } finally {
      setIsGeneratingCoverLetter(false);
    }
  };

  const handleMarkApplied = async () => {
    setActionError(null);
    setIsSavingApplied(true);
    try {
      await onMarkApplied(scoreBundle);
      setIsApplied(true);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Failed to save job to tracker.",
      );
    } finally {
      setIsSavingApplied(false);
    }
  };

  const warning =
    coverLetterResult && warningHasContent(coverLetterResult.warning)
      ? coverLetterResult.warning
      : null;

  return (
    <section
      aria-labelledby="post-score-actions-heading"
      className="mt-4 space-y-3 border-t border-border pt-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4
            id="post-score-actions-heading"
            className="text-sm font-semibold text-ink"
          >
            Actions
          </h4>
          <p className="mt-0.5 text-xs text-muted">
            Generate a cover letter on demand or log this role in your
            application tracker.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleGenerateCoverLetter()}
            disabled={Boolean(coverLetterResult) || isGeneratingCoverLetter}
            className="btn-secondary"
          >
            {isGeneratingCoverLetter ? (
              <span className="spinner" aria-hidden="true" />
            ) : (
              <FileText className="h-4 w-4" aria-hidden="true" />
            )}
            {isGeneratingCoverLetter
              ? "Generating…"
              : coverLetterResult
                ? "Cover letter ready"
                : "Generate Cover Letter"}
          </button>

          {isApplied ? (
            <Link
              to="/tracker"
              className="inline-flex items-center gap-2 rounded-lg border border-success/30 bg-success-muted px-3.5 py-2 text-sm font-medium text-success transition-colors hover:bg-emerald-100"
            >
              <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
              Added to Tracker
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => void handleMarkApplied()}
              disabled={isSavingApplied}
              className="btn-primary"
            >
              {isSavingApplied ? (
                <span className="spinner-on-dark" aria-hidden="true" />
              ) : (
                <Briefcase className="h-4 w-4" aria-hidden="true" />
              )}
              {isSavingApplied ? "Saving…" : "Mark as Applied"}
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <p role="alert" className="text-sm text-danger">
          {actionError}
        </p>
      )}

      {coverLetterResult && (
        <CoverLetterOutput
          letter={coverLetterResult.cover_letter}
          warning={warning}
        />
      )}
    </section>
  );
}

function CoverLetterOutput({
  letter,
  warning,
}: {
  letter: string;
  warning: CoverLetterWarning | null;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(letter);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-3">
      <article className="rounded-xl border border-border bg-surface-raised p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <h5 className="text-sm font-semibold text-ink">Cover letter</h5>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-success">Generated</span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="btn-secondary px-2.5 py-1.5 text-xs"
              aria-label={copied ? "Copied cover letter" : "Copy cover letter"}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
        <label htmlFor="generated-cover-letter" className="sr-only">
          Generated cover letter
        </label>
        <textarea
          id="generated-cover-letter"
          readOnly
          value={letter}
          rows={14}
          className="input-field mt-2 min-h-56 resize-y font-sans text-sm leading-relaxed"
        />
      </article>
      {warning && <CoverLetterWarningCard warning={warning} />}
    </div>
  );
}

function CoverLetterWarningCard({ warning }: { warning: CoverLetterWarning }) {
  const riskStyles = riskTone(warning.eligibility_risk);

  return (
    <aside
      role="status"
      className={`rounded-xl border p-3 sm:p-4 ${riskStyles.container}`}
    >
      <div className="flex items-start gap-2">
        <AlertTriangle
          className={`mt-0.5 h-4 w-4 shrink-0 ${riskStyles.icon}`}
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h5 className={`text-sm font-semibold ${riskStyles.title}`}>
              Eligibility note
            </h5>
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-medium capitalize ${riskStyles.badge}`}
            >
              {warning.eligibility_risk} risk
            </span>
          </div>

          {warning.reason && (
            <p className="text-sm leading-relaxed text-ink-soft">
              {warning.reason}
            </p>
          )}

          {warning.missing_or_weak_requirements.length > 0 && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">
                Gaps
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-ink-soft">
                {warning.missing_or_weak_requirements.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {warning.recommendation && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">
                Recommendation
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                {warning.recommendation}
              </p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

function riskTone(risk: EligibilityRisk): {
  container: string;
  icon: string;
  title: string;
  badge: string;
} {
  if (risk === "high") {
    return {
      container: "border-danger/30 bg-danger-muted",
      icon: "text-danger",
      title: "text-danger",
      badge: "bg-danger text-white",
    };
  }
  if (risk === "medium") {
    return {
      container: "border-warning/30 bg-warning-muted",
      icon: "text-warning",
      title: "text-warning",
      badge: "bg-warning text-white",
    };
  }
  return {
    container: "border-border bg-surface-tint",
    icon: "text-muted",
    title: "text-ink",
    badge: "bg-surface-sunken text-ink-soft",
  };
}
