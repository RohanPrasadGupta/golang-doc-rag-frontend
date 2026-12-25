import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { NormalizedResume } from "../../lib/resume";

interface ResumeListProps {
  resumes: NormalizedResume[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
  onDelete: (resume: NormalizedResume) => Promise<void>;
  isLoading: boolean;
  error: string | null;
}

export default function ResumeList({
  resumes,
  selectedKey,
  onSelect,
  onDelete,
  isLoading,
  error,
}: ResumeListProps) {
  const [resumeToDelete, setResumeToDelete] = useState<NormalizedResume | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!resumeToDelete || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await onDelete(resumeToDelete);
      setResumeToDelete(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete resume.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section
      aria-labelledby="resumes-heading"
      className="flex min-h-0 flex-1 flex-col"
    >
      <h2 id="resumes-heading" className="text-sm font-semibold text-ink">
        Saved resumes
      </h2>
      <p className="mt-1 text-xs text-muted">Choose one to review.</p>

      {isLoading && (
        <div className="mt-3 flex items-center gap-2 text-sm text-muted">
          <span className="spinner" aria-hidden="true" />
          Loading…
        </div>
      )}

      {error && !isLoading && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}

      {!isLoading && !error && (
        <div className="mt-3 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain">
          {resumes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-sm text-muted">
              No resumes yet. Add one to get started.
            </div>
          ) : (
            resumes.map((resume) => {
              const isSelected = selectedKey === resume.key;
              return (
                <div key={resume.key} className="flex items-stretch gap-1">
                  <button
                    type="button"
                    onClick={() => onSelect(resume.key)}
                    aria-pressed={isSelected}
                    className={[
                      "list-item min-w-0 flex-1",
                      isSelected
                        ? "list-item-active"
                        : "list-item-idle border-border",
                    ].join(" ")}
                  >
                    <p className="truncate font-medium">{resume.filename}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {resume.analysis.skills.length} skills ·{" "}
                      {resume.analysis.job_titles.length} titles
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setResumeToDelete(resume);
                    }}
                    aria-label={`Delete ${resume.filename}`}
                    className="btn-ghost"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {resumeToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center"
          role="presentation"
          onClick={() => {
            if (!isDeleting) setResumeToDelete(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-resume-dialog-title"
            className="w-full max-w-sm rounded-2xl border border-border bg-surface-raised p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <h3
              id="delete-resume-dialog-title"
              className="text-base font-semibold text-ink"
            >
              Delete resume?
            </h3>
            <p className="mt-2 text-sm text-muted">
              <span className="font-medium text-ink">
                {resumeToDelete.filename}
              </span>{" "}
              and its review will be permanently removed.
            </p>
            {deleteError && (
              <p role="alert" className="mt-3 text-sm text-danger">
                {deleteError}
              </p>
            )}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setResumeToDelete(null)}
                disabled={isDeleting}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="btn-danger"
              >
                {isDeleting && (
                  <span className="spinner-on-dark" aria-hidden="true" />
                )}
                {isDeleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
