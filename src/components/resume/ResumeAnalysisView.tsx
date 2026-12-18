import {
  Award,
  Briefcase,
  Building2,
  CalendarRange,
  FolderKanban,
  GraduationCap,
  HeartHandshake,
  Sparkles,
  Target,
  TrendingUp,
  Wrench,
} from "lucide-react";
import type { ResumeAnalysisData } from "../../types";
import { countAnalysisItems } from "../../lib/resume";
import SectionAccordion from "../SectionAccordion";
import KeywordSection from "./KeywordSection";

interface ResumeAnalysisViewProps {
  filename: string;
  analysis: ResumeAnalysisData;
  isLoading?: boolean;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
}

const sections = [
  {
    key: "job_titles" as const,
    title: "Job titles",
    icon: Briefcase,
    defaultOpen: true,
  },
  {
    key: "skills" as const,
    title: "Skills",
    icon: Wrench,
    defaultOpen: true,
  },
  {
    key: "soft_skills" as const,
    title: "Soft skills",
    icon: HeartHandshake,
    defaultOpen: true,
  },
  {
    key: "domain_keywords" as const,
    title: "Domains",
    icon: Building2,
    defaultOpen: true,
  },
  {
    key: "experience_keywords" as const,
    title: "Experience",
    icon: Sparkles,
    defaultOpen: false,
  },
  {
    key: "project_keywords" as const,
    title: "Projects",
    icon: FolderKanban,
    defaultOpen: false,
  },
  {
    key: "education_keywords" as const,
    title: "Education",
    icon: GraduationCap,
    defaultOpen: true,
  },
  {
    key: "certifications" as const,
    title: "Certifications",
    icon: Award,
    defaultOpen: true,
  },
  {
    key: "quantified_achievements" as const,
    title: "Achievements",
    icon: TrendingUp,
    defaultOpen: true,
  },
  {
    key: "explicit_years_of_experience" as const,
    title: "Timeline",
    icon: CalendarRange,
    defaultOpen: true,
  },
  {
    key: "action_verbs" as const,
    title: "Action verbs",
    icon: Target,
    defaultOpen: false,
  },
] as const;

export default function ResumeAnalysisView({
  filename,
  analysis,
  isLoading = false,
  expanded,
  onExpandedChange,
}: ResumeAnalysisViewProps) {
  const totalSignals = countAnalysisItems(analysis);

  if (isLoading) {
    return (
      <div
        className="flex h-full min-h-64 items-center justify-center gap-2 text-sm text-muted"
        role="status"
        aria-live="polite"
      >
        <span className="spinner" aria-hidden="true" />
        Loading analysis…
      </div>
    );
  }

  return (
    <SectionAccordion
      title="CV Skills & Profile"
      subtitle={`${filename} · ${analysis.skills.length} skills · ${totalSignals} extracted signals`}
      defaultExpanded
      expanded={expanded}
      onExpandedChange={onExpandedChange}
    >
      <div className="space-y-4">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Skills" value={analysis.skills.length} />
          <Stat label="Titles" value={analysis.job_titles.length} />
          <Stat
            label="Achievements"
            value={analysis.quantified_achievements.length}
          />
          <Stat label="Total Signals" value={totalSignals} />
        </dl>

        <div className="grid items-start gap-2.5 md:grid-cols-2">
          {sections.map((section) => (
            <KeywordSection
              key={section.key}
              title={section.title}
              items={analysis[section.key]}
              icon={section.icon}
              defaultOpen={section.defaultOpen}
            />
          ))}
        </div>
      </div>
    </SectionAccordion>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-border bg-surface-tint px-3 py-2">
      <dt className="section-label">{label}</dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums text-ink">
        {value}
      </dd>
    </div>
  );
}
