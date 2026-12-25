import {
  AlertTriangle,
  Briefcase,
  Building2,
  CheckCircle2,
  CircleSlash,
  ListChecks,
  MapPin,
  ShieldAlert,
} from "lucide-react";
import type { JdReport, JdScoringResult, ScoreJdBundle } from "../../types";
import SectionAccordion from "../SectionAccordion";

interface JdScoreResultProps {
  result: ScoreJdBundle;
}

export default function JdScoreResult({ result }: JdScoreResultProps) {
  const { scoring, report } = result;

  return (
    <div className="mt-4 space-y-3 border-t border-border pt-4">
      <SectionAccordion
        title="Resume match"
        subtitle={`Overall score ${scoring.overall_score}/100`}
        defaultExpanded
      >
        <ScoringSection scoring={scoring} />
      </SectionAccordion>

      {report && (
        <SectionAccordion
          title="Job description"
          subtitle={
            [report.job_title, report.company_name].filter(Boolean).join(" · ") ||
            undefined
          }
          defaultExpanded={false}
        >
          <JdReportSection report={report} />
        </SectionAccordion>
      )}
    </div>
  );
}

function JdReportSection({ report }: { report: JdReport }) {
  const meta = [
    report.company_name && { label: "Company", value: report.company_name },
    report.location && { label: "Location", value: report.location },
    report.work_mode && { label: "Work mode", value: report.work_mode },
    report.employment_type && {
      label: "Type",
      value: report.employment_type,
    },
    report.required_years_of_experience.length > 0 && {
      label: "Experience",
      value: report.required_years_of_experience.join(", "),
    },
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <div className="space-y-3">
      {report.job_title && (
        <p className="text-base font-semibold text-ink">{report.job_title}</p>
      )}

      {meta.length > 0 && (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {meta.map((item) => (
            <div
              key={item.label}
              className="rounded-md border border-border bg-surface-tint px-3 py-2"
            >
              <dt className="section-label">{item.label}</dt>
              <dd className="mt-1 text-sm font-medium break-words text-ink">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {report.summary && (
        <div className="rounded-md border border-border bg-surface-tint p-3">
          <p className="section-label mb-1.5">Job summary</p>
          <p className="text-sm leading-relaxed text-ink-soft">{report.summary}</p>
        </div>
      )}

      <div className="grid items-start gap-3 md:grid-cols-2">
        <ResultList
          title="Must-have requirements"
          items={report.must_have_requirements}
          icon={ShieldAlert}
          tone="danger"
        />
        <ResultList
          title="Nice-to-have"
          items={report.nice_to_have_requirements}
          icon={ListChecks}
          tone="accent"
        />
        <ResultList
          title="Required skills"
          items={report.required_skills}
          icon={CheckCircle2}
          tone="success"
        />
        <ResultList
          title="Preferred skills"
          items={report.preferred_skills}
          icon={Building2}
          tone="accent"
        />
        <ResultList
          title="Responsibilities"
          items={report.responsibilities}
          icon={Briefcase}
          tone="accent"
        />
        <ResultList
          title="Deal breakers"
          items={report.deal_breakers}
          icon={AlertTriangle}
          tone="warning"
        />
        <ResultList
          title="Soft skills"
          items={report.soft_skills}
          icon={MapPin}
          tone="success"
        />
        <ResultList
          title="Domain / industry"
          items={[
            ...report.domain_keywords,
            ...report.industry_keywords,
          ].filter((item, index, arr) => arr.indexOf(item) === index)}
          icon={Building2}
          tone="accent"
        />
      </div>
    </div>
  );
}

function ScoringSection({ scoring }: { scoring: JdScoringResult }) {
  const hasAdditions =
    scoring.missing_skills.length > 0 || scoring.gaps.length > 0;

  return (
    <div className="space-y-3">
      {scoring.summary && (
        <div className="rounded-lg border border-border bg-surface-tint p-3">
          <p className="section-label mb-1.5">Match summary</p>
          <p className="text-sm leading-relaxed text-ink-soft">
            {scoring.summary}
          </p>
        </div>
      )}

      {hasAdditions && (
        <div className="rounded-lg border border-warning/30 bg-warning-muted/60 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-warning">
            What to add to your resume for this role
          </p>
          {scoring.missing_skills.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {scoring.missing_skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center rounded-md border border-danger/25 bg-surface-raised px-2.5 py-0.5 text-xs font-medium text-danger"
                >
                  + {skill}
                </span>
              ))}
            </div>
          )}
          {scoring.gaps.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-ink-soft">
              {scoring.gaps.map((gap) => (
                <li key={gap}>{gap}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="grid items-start gap-3 md:grid-cols-2">
        <ResultList
          title="Missing skills to add"
          items={scoring.missing_skills}
          icon={CircleSlash}
          tone="danger"
        />
        <ResultList
          title="Matched skills"
          items={scoring.matched_skills}
          icon={CheckCircle2}
          tone="success"
        />
        <ResultList
          title="Gaps to address"
          items={scoring.gaps}
          icon={AlertTriangle}
          tone="warning"
        />
        <ResultList
          title="Matched requirements"
          items={scoring.matched_requirements}
          icon={ListChecks}
          tone="accent"
        />
      </div>
    </div>
  );
}

function ResultList({
  title,
  items,
  icon: Icon,
  tone,
}: {
  title: string;
  items: string[];
  icon: typeof CheckCircle2;
  tone: "success" | "danger" | "accent" | "warning";
}) {
  if (items.length === 0) return null;

  const toneClass = {
    success: "text-success",
    danger: "text-danger",
    accent: "text-accent",
    warning: "text-warning",
  }[tone];

  return (
    <section className="flex h-52 flex-col overflow-hidden rounded-md border border-border bg-surface-tint p-3">
      <div className="mb-2 flex shrink-0 items-center gap-2">
        <Icon className={`h-4 w-4 shrink-0 ${toneClass}`} aria-hidden="true" />
        <h5 className="text-sm font-semibold text-ink">{title}</h5>
        <span className="ml-auto rounded bg-surface-sunken px-1.5 py-0.5 text-xs font-medium tabular-nums text-muted">
          {items.length}
        </span>
      </div>
      <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain pr-0.5">
        {items.map((item) => (
          <li key={item}>
            <span className="chip block w-full">{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
