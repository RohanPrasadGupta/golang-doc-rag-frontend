import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Briefcase,
  Building2,
  Calendar,
  MapPin,
  Trash2,
} from "lucide-react";
import {
  deleteJobApplication,
  listJobApplications,
  updateJobApplicationStatus,
} from "../api";
import type { JobApplication, JobApplicationStatus } from "../types";

const STATUS_OPTIONS: { value: JobApplicationStatus; label: string }[] = [
  { value: "applied", label: "Applied" },
  { value: "interviewing", label: "Interviewing" },
  { value: "offer", label: "Offer" },
  { value: "rejected", label: "Rejected" },
];

function scoreBadgeTone(score: number): string {
  if (score >= 75) return "border-success/30 bg-success-muted text-success";
  if (score >= 60) return "border-warning/30 bg-warning-muted text-warning";
  return "border-danger/30 bg-danger-muted text-danger";
}

function statusTone(status: JobApplicationStatus): string {
  switch (status) {
    case "offer":
      return "border-success/30 bg-success-muted text-success";
    case "interviewing":
      return "border-primary/30 bg-primary-muted text-primary";
    case "rejected":
      return "border-danger/30 bg-danger-muted text-danger";
    default:
      return "border-border bg-surface-tint text-ink-soft";
  }
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function JobTrackerPage() {
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchApplications = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await listJobApplications();
      setApplications(response.Applications ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load applications.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchApplications();
  }, [fetchApplications]);

  const handleStatusChange = async (
    id: string,
    status: JobApplicationStatus,
  ) => {
    setUpdatingId(id);
    try {
      await updateJobApplicationStatus(id, status);
      setApplications((prev) =>
        prev.map((app) => (app.id === id ? { ...app, status } : app)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setUpdatingId(id);
    try {
      await deleteJobApplication(id);
      setApplications((prev) => prev.filter((app) => app.id !== id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete application.",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const interviewingCount = applications.filter(
    (a) => a.status === "interviewing",
  ).length;
  const offerCount = applications.filter((a) => a.status === "offer").length;
  const avgScore =
    applications.length > 0
      ? Math.round(
          applications.reduce((sum, a) => sum + a.match_score, 0) /
            applications.length,
        )
      : 0;

  return (
    <div className="panel h-full">
      <div className="panel-body min-h-0 gap-4 overflow-y-auto overscroll-contain">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-ink">
              Application Tracker
            </h1>
            <p className="text-xs text-muted">
              Essential details recorded from roles you marked as applied.
            </p>
          </div>
          <Link to="/resume-analyzer" className="btn-primary w-full sm:w-auto">
            Score another job
          </Link>
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Total Applied" value={String(applications.length)} />
          <StatCard label="Interviewing" value={String(interviewingCount)} />
          <StatCard label="Offers" value={String(offerCount)} />
          <StatCard
            label="Avg Match"
            value={applications.length > 0 ? `${avgScore}%` : "—"}
          />
        </dl>

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        {isLoading ? (
          <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted">
            <span className="spinner" aria-hidden="true" />
            Loading tracked applications…
          </div>
        ) : applications.length === 0 ? (
          <div className="empty-state">
            <div className="space-y-2">
              <Briefcase
                className="mx-auto h-6 w-6 text-muted"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-ink">
                No tracked applications yet
              </p>
              <p className="max-w-sm text-sm text-muted">
                Score a resume against a job description, then click{" "}
                <span className="font-medium text-ink">Mark as Applied</span> to
                save the role here.
              </p>
            </div>
          </div>
        ) : (
          <ul className="space-y-3">
            {applications.map((app) => (
              <li
                key={app.id}
                className="rounded-xl border border-border bg-surface-tint p-4 transition-colors hover:border-border-strong"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-ink">
                        {app.job_title}
                      </h2>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums ${scoreBadgeTone(app.match_score)}`}
                      >
                        {app.match_score}% match
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                      {app.company_name && (
                        <span className="inline-flex items-center gap-1 text-ink-soft">
                          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {app.company_name}
                        </span>
                      )}
                      {(app.location || app.work_mode) && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          {[app.location, app.work_mode]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatDate(app.applied_at)}
                      </span>
                      {app.resume_filename && (
                        <span className="truncate">
                          CV: {app.resume_filename}
                        </span>
                      )}
                    </div>

                    {app.missing_skills.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-xs font-medium text-muted">
                          Missing skills:
                        </span>
                        {app.missing_skills.slice(0, 6).map((skill) => (
                          <span
                            key={skill}
                            className="rounded-md border border-danger/20 bg-danger-muted px-2 py-0.5 text-xs font-medium text-danger"
                          >
                            {skill}
                          </span>
                        ))}
                        {app.missing_skills.length > 6 && (
                          <span className="text-xs text-muted">
                            +{app.missing_skills.length - 6} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      aria-label={`Status for ${app.job_title}`}
                      value={app.status}
                      disabled={updatingId === app.id}
                      onChange={(e) =>
                        void handleStatusChange(
                          app.id,
                          e.target.value as JobApplicationStatus,
                        )
                      }
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 ${statusTone(app.status)}`}
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => void handleDelete(app.id)}
                      disabled={updatingId === app.id}
                      className="btn-ghost px-2 py-1.5"
                      aria-label={`Delete ${app.job_title}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface-tint px-3.5 py-3">
      <dt className="section-label">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink">
        {value}
      </dd>
    </div>
  );
}
