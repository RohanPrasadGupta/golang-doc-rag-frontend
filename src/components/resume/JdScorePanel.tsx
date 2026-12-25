import { useState, type FormEvent } from "react";
import type { ScoreJdBundle } from "../../types";
import JdScoreResult from "./JdScoreResult";
import PostScoreActions, {
  type PostScoreActionsProps,
} from "./PostScoreActions";
import ScoreRing from "./ScoreRing";

const MIN_JD_LENGTH = 20;

interface JdScorePanelProps {
  resumeId: string | null;
  resumeFilename: string;
  disabled?: boolean;
  onScore: (jobDescription: string) => Promise<ScoreJdBundle>;
  onScored?: () => void;
  onGenerateCoverLetter: PostScoreActionsProps["onGenerateCoverLetter"];
  onMarkApplied: PostScoreActionsProps["onMarkApplied"];
}

export default function JdScorePanel({
  resumeId,
  resumeFilename,
  disabled = false,
  onScore,
  onScored,
  onGenerateCoverLetter,
  onMarkApplied,
}: JdScorePanelProps) {
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState<ScoreJdBundle | null>(null);
  const [scoreSessionId, setScoreSessionId] = useState(0);
  const [isScoring, setIsScoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedJd = jobDescription.trim();
  const hasEnoughInput = trimmedJd.length >= MIN_JD_LENGTH;
  const canScore = !disabled && !isScoring && Boolean(resumeId) && hasEnoughInput;

  const handleScore = async (event?: FormEvent) => {
    event?.preventDefault();
    setError(null);

    if (!hasEnoughInput) {
      return;
    }
    if (!resumeId) {
      setError("Choose a resume before checking the job match.");
      return;
    }

    setIsScoring(true);
    try {
      const nextResult = await onScore(trimmedJd);
      setResult(nextResult);
      // New score session unlocks one cover-letter generation & collapses CV details.
      setScoreSessionId((id) => id + 1);
      onScored?.();
    } catch (err) {
      setResult(null);
      setError(
        err instanceof Error ? err.message : "Could not check the job match.",
      );
    } finally {
      setIsScoring(false);
    }
  };

  return (
    <section
      aria-labelledby="jd-score-heading"
      className="shrink-0 rounded-2xl border border-border bg-surface-tint p-3 sm:p-4"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <h3
              id="jd-score-heading"
              className="text-sm font-semibold text-ink"
            >
              Check job match
            </h3>
            <p className="mt-1 text-xs text-muted">
              Comparing this job with{" "}
              <span className="font-medium text-ink-soft">{resumeFilename}</span>
            </p>
          </div>

          <form onSubmit={(event) => void handleScore(event)} className="space-y-3">
            <label htmlFor="jd-input" className="sr-only">
              Job description
            </label>
            <textarea
              id="jd-input"
              value={jobDescription}
              onChange={(event) => setJobDescription(event.target.value)}
              placeholder="Paste the job description here…"
              rows={5}
              disabled={disabled || isScoring}
              className="input-field min-h-28 resize-y"
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted">
                {trimmedJd.length}/{MIN_JD_LENGTH} characters minimum
              </p>
              <button
                type="submit"
                disabled={!canScore}
                className="btn-primary w-full sm:w-auto"
              >
                {isScoring && (
                  <span className="spinner-on-dark" aria-hidden="true" />
                )}
                {isScoring ? "Checking…" : "Check job match"}
              </button>
            </div>
            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}
          </form>
        </div>

        <div className="flex shrink-0 justify-center sm:pt-1">
          <ScoreRing
            score={result?.scoring.overall_score ?? null}
            isLoading={isScoring}
            label="Job match"
          />
        </div>
      </div>

      {result && !isScoring && (
        <>
          <JdScoreResult result={result} />
          {resumeId && (
            <PostScoreActions
              key={scoreSessionId}
              scoreBundle={result}
              jobDescription={trimmedJd}
              onGenerateCoverLetter={onGenerateCoverLetter}
              onMarkApplied={onMarkApplied}
            />
          )}
        </>
      )}
    </section>
  );
}
