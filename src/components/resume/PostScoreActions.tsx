import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  FilePenLine,
  FileText,
  Plus,
  X,
} from "lucide-react";
import { warningHasContent } from "../../lib/coverLetter";
import LatexResumeOutput from "./LatexResumeOutput";
import type {
  CoverLetterResult,
  CoverLetterWarning,
  EligibilityRisk,
  ScoreJdBundle,
} from "../../types";

export interface ResumeUpdateInput {
  selectedMissingSkills: string[];
  additionalSkills: string[];
  additionalInformation: string;
}

export interface PostScoreActionsProps {
  scoreBundle: ScoreJdBundle;
  jobDescription: string;
  onGenerateCoverLetter: (
    jobDescription: string,
  ) => Promise<CoverLetterResult>;
  onGenerateResume: (
    updates: ResumeUpdateInput,
    jobDescription: string,
  ) => Promise<string>;
}

export default function PostScoreActions({
  scoreBundle,
  jobDescription,
  onGenerateCoverLetter,
  onGenerateResume,
}: PostScoreActionsProps) {
  const [showUpdatePanel, setShowUpdatePanel] = useState(false);
  const [selectedMissingSkills, setSelectedMissingSkills] = useState<string[]>(
    [],
  );
  const [customSkill, setCustomSkill] = useState("");
  const [additionalSkills, setAdditionalSkills] = useState<string[]>([]);
  const [additionalInformation, setAdditionalInformation] = useState("");

  const [isGeneratingCoverLetter, setIsGeneratingCoverLetter] = useState(false);
  const [isGeneratingResume, setIsGeneratingResume] = useState(false);
  const [coverLetterResult, setCoverLetterResult] =
    useState<CoverLetterResult | null>(null);
  const [generatedResume, setGeneratedResume] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const missingSkills = useMemo(
    () => uniqueSkills(scoreBundle.scoring.missing_skills),
    [scoreBundle.scoring.missing_skills],
  );

  const toggleMissingSkill = (skill: string) => {
    setSelectedMissingSkills((prev) =>
      prev.includes(skill)
        ? prev.filter((item) => item !== skill)
        : [...prev, skill],
    );
  };

  const addCustomSkill = () => {
    const next = customSkill.trim();
    if (!next) return;
    setAdditionalSkills((prev) =>
      prev.some((item) => item.toLowerCase() === next.toLowerCase())
        ? prev
        : [...prev, next],
    );
    setCustomSkill("");
  };

  const removeAdditionalSkill = (skill: string) => {
    setAdditionalSkills((prev) => prev.filter((item) => item !== skill));
  };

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

  const handleGenerateResume = async () => {
    setActionError(null);
    setIsGeneratingResume(true);
    try {
      const text = await onGenerateResume(
        {
          selectedMissingSkills,
          additionalSkills,
          additionalInformation: additionalInformation.trim(),
        },
        jobDescription,
      );
      setGeneratedResume(text);
      setShowUpdatePanel(false);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Failed to generate resume.",
      );
    } finally {
      setIsGeneratingResume(false);
    }
  };

  const hasUpdateContent =
    selectedMissingSkills.length > 0 ||
    additionalSkills.length > 0 ||
    additionalInformation.trim().length > 0;

  const warning =
    coverLetterResult && warningHasContent(coverLetterResult.warning)
      ? coverLetterResult.warning
      : null;

  return (
    <section
      aria-labelledby="post-score-actions-heading"
      className="mt-4 space-y-3 border-t border-border pt-4"
    >
      <div>
        <h4
          id="post-score-actions-heading"
          className="text-sm font-semibold text-ink"
        >
          Next steps
        </h4>
        <p className="mt-1 text-xs text-muted">
          Use your score report to generate a tailored cover letter or update
          the resume for this JD.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => void handleGenerateCoverLetter()}
          disabled={
            Boolean(coverLetterResult) ||
            isGeneratingCoverLetter ||
            isGeneratingResume
          }
          className="btn-secondary"
        >
          {isGeneratingCoverLetter ? (
            <span className="spinner" aria-hidden="true" />
          ) : (
            <FileText className="h-4 w-4" aria-hidden="true" />
          )}
          {isGeneratingCoverLetter
            ? "Generating cover letter…"
            : coverLetterResult
              ? "Cover letter generated"
              : "Generate a cover letter"}
        </button>

        <button
          type="button"
          onClick={() => setShowUpdatePanel((open) => !open)}
          disabled={
            Boolean(generatedResume) ||
            isGeneratingCoverLetter ||
            isGeneratingResume
          }
          className="btn-secondary"
          aria-expanded={showUpdatePanel}
        >
          <FilePenLine className="h-4 w-4" aria-hidden="true" />
          {generatedResume
            ? "Resume generated"
            : showUpdatePanel
              ? "Hide update resume"
              : "Update Resume"}
        </button>
      </div>

      {actionError && (
        <p role="alert" className="text-sm text-danger">
          {actionError}
        </p>
      )}

      {showUpdatePanel && !generatedResume && (
        <UpdateResumePanel
          missingSkills={missingSkills}
          selectedMissingSkills={selectedMissingSkills}
          onToggleMissingSkill={toggleMissingSkill}
          customSkill={customSkill}
          onCustomSkillChange={setCustomSkill}
          onAddCustomSkill={addCustomSkill}
          additionalSkills={additionalSkills}
          onRemoveAdditionalSkill={removeAdditionalSkill}
          additionalInformation={additionalInformation}
          onAdditionalInformationChange={setAdditionalInformation}
          canGenerate={hasUpdateContent}
          isGenerating={isGeneratingResume}
          onGenerate={() => void handleGenerateResume()}
        />
      )}

      {coverLetterResult && (
        <div className="space-y-3">
          <CoverLetterOutput
            letter={coverLetterResult.cover_letter}
            warning={warning}
          />
        </div>
      )}

      {generatedResume && <LatexResumeOutput latex={generatedResume} />}
    </section>
  );
}

function UpdateResumePanel({
  missingSkills,
  selectedMissingSkills,
  onToggleMissingSkill,
  customSkill,
  onCustomSkillChange,
  onAddCustomSkill,
  additionalSkills,
  onRemoveAdditionalSkill,
  additionalInformation,
  onAdditionalInformationChange,
  canGenerate,
  isGenerating,
  onGenerate,
}: {
  missingSkills: string[];
  selectedMissingSkills: string[];
  onToggleMissingSkill: (skill: string) => void;
  customSkill: string;
  onCustomSkillChange: (value: string) => void;
  onAddCustomSkill: () => void;
  additionalSkills: string[];
  onRemoveAdditionalSkill: (skill: string) => void;
  additionalInformation: string;
  onAdditionalInformationChange: (value: string) => void;
  canGenerate: boolean;
  isGenerating: boolean;
  onGenerate: () => void;
}) {
  return (
    <div className="space-y-4 rounded-md border border-border bg-surface-raised p-3 sm:p-4">
      <div>
        <p className="text-sm font-semibold text-ink">Update Resume</p>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-ink">Missing skills to add</p>
        {missingSkills.length === 0 ? (
          <p className="text-sm text-muted">No missing skills from the score.</p>
        ) : (
          <ul className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto overscroll-contain">
            {missingSkills.map((skill) => {
              const selected = selectedMissingSkills.includes(skill);
              return (
                <li key={skill}>
                  <button
                    type="button"
                    onClick={() => onToggleMissingSkill(skill)}
                    aria-pressed={selected}
                    className={[
                      "rounded-md border px-2.5 py-1 text-left text-xs transition-colors",
                      selected
                        ? "border-primary/40 bg-primary-muted text-primary"
                        : "border-border bg-surface-tint text-ink-soft hover:border-border-strong",
                    ].join(" ")}
                  >
                    {skill}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-ink">Add more skills</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={customSkill}
            onChange={(event) => onCustomSkillChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onAddCustomSkill();
              }
            }}
            placeholder="e.g. TypeScript, System design"
            className="input-field"
          />
          <button
            type="button"
            onClick={onAddCustomSkill}
            className="btn-secondary shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add skill
          </button>
        </div>
        {additionalSkills.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {additionalSkills.map((skill) => (
              <li key={skill}>
                <span className="chip inline-flex items-center gap-1">
                  {skill}
                  <button
                    type="button"
                    onClick={() => onRemoveAdditionalSkill(skill)}
                    aria-label={`Remove ${skill}`}
                    className="rounded p-0.5 text-muted hover:text-danger"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2">
        <label htmlFor="resume-extra-info" className="text-sm font-medium text-ink">
          More information
        </label>
        <textarea
          id="resume-extra-info"
          value={additionalInformation}
          onChange={(event) => onAdditionalInformationChange(event.target.value)}
          rows={4}
          placeholder="Add achievements, projects, experience details, or wording you want included…"
          className="input-field min-h-24 resize-y"
        />
      </div>

      <button
        type="button"
        onClick={onGenerate}
        disabled={!canGenerate || isGenerating}
        className="btn-primary w-full sm:w-auto"
      >
        {isGenerating && <span className="spinner-on-dark" aria-hidden="true" />}
        {isGenerating ? "Generating resume…" : "Generate Resume"}
      </button>
    </div>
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
      <article className="rounded-md border border-border bg-surface-raised p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <h5 className="text-sm font-semibold text-ink">Cover letter</h5>
          <div className="flex items-center gap-2">
            <span className="text-xs text-success">Generated</span>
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
          rows={16}
          className="input-field mt-2 min-h-64 resize-y font-sans text-sm leading-relaxed"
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
      className={`rounded-md border p-3 sm:p-4 ${riskStyles.container}`}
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

function uniqueSkills(skills: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const skill of skills) {
    const key = skill.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(skill.trim());
  }
  return result;
}
