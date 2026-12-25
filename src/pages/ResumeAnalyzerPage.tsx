import { useCallback, useEffect, useState } from "react";
import {
  createJobApplication,
  getResumeAnalysis,
  listResumeAnalyses,
  uploadResumeAndWait,
  deleteResume,
  scoreResumeAgainstJd,
  generateCoverLetter,
} from "../api";
import PipelineBanner from "../components/PipelineBanner";
import UploadZone from "../components/UploadZone";
import WorkspaceShell from "../components/WorkspaceShell";
import { useSettingsRevision } from "../hooks/useSettingsRevision";
import JdScorePanel from "../components/resume/JdScorePanel";
import ResumeAnalysisView from "../components/resume/ResumeAnalysisView";
import ResumeList from "../components/resume/ResumeList";
import {
  extractAnalysisData,
  normalizeResumeList,
  type NormalizedResume,
} from "../lib/resume";
import { parseScoreJdResponse } from "../lib/jdScore";
import type { CoverLetterResult, ResumeAnalysisData, ScoreJdBundle } from "../types";

const EMPTY_ANALYSIS: ResumeAnalysisData = {
  skills: [],
  experience_keywords: [],
  job_titles: [],
  project_keywords: [],
  education_keywords: [],
  certifications: [],
  domain_keywords: [],
  soft_skills: [],
  action_verbs: [],
  quantified_achievements: [],
  explicit_years_of_experience: [],
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isResumeFile(file: File): string | null {
  const name = file.name.toLowerCase();
  const ok = file.type === "application/pdf" || name.endsWith(".pdf");
  return ok ? null : "Only PDF resumes are supported.";
}

export default function ResumeAnalyzerPage() {
  const [resumes, setResumes] = useState<NormalizedResume[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [selectedAnalysis, setSelectedAnalysis] =
    useState<ResumeAnalysisData | null>(null);
  const [selectedFilename, setSelectedFilename] = useState("");
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [cvExpanded, setCvExpanded] = useState(true);
  const settingsRevision = useSettingsRevision();

  const showResume = useCallback(
    (resume: NormalizedResume, analysis?: ResumeAnalysisData) => {
      setSelectedKey(resume.key);
      setSelectedFilename(resume.filename);
      setSelectedAnalysis(analysis ?? resume.analysis);
      setDetailError(null);
      setCvExpanded(true);
    },
    [],
  );

  const loadDetail = useCallback(
    async (resume: NormalizedResume) => {
      showResume(resume);

      if (!resume.id) return;

      setIsLoadingDetail(true);
      try {
        const response = await getResumeAnalysis(resume.id);
        setSelectedAnalysis(response.Analysis);
        setDetailError(null);
      } catch (error) {
        // Keep list payload if detail fetch fails.
        setSelectedAnalysis(resume.analysis);
        setDetailError(
          error instanceof Error
            ? error.message
            : "Failed to load resume analysis.",
        );
      } finally {
        setIsLoadingDetail(false);
      }
    },
    [showResume],
  );

  const fetchResumes = useCallback(async () => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const response = await listResumeAnalyses();
      return normalizeResumeList(response.Analyses);
    } catch (error) {
      setListError(
        error instanceof Error
          ? error.message
          : "Failed to load resume analyses.",
      );
      return null;
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const list = await fetchResumes();
      if (cancelled || !list) return;
      setResumes(list);
      if (list[0]) {
        await loadDetail(list[0]);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [fetchResumes, loadDetail, settingsRevision]);

  const handleSelect = (key: string) => {
    const resume = resumes.find((item) => item.key === key);
    if (!resume || resume.key === selectedKey) return;
    void loadDetail(resume);
  };

  const handleDelete = async (resume: NormalizedResume) => {
    const id =
      resume.id ??
      (UUID_RE.test(resume.key) ? resume.key : null);
    const s3_path =
      resume.s3_path ?? (id ? `resume_analysis/${id}` : null);

    if (!id || !s3_path) {
      throw new Error(
        "This resume is missing an id. Restart the Go backend so /resumeAnalysis/getAll returns id and s3_path, then refresh the page.",
      );
    }

    await deleteResume({ id, s3_path });

    const list = await fetchResumes();
    if (!list) {
      setResumes((prev) => prev.filter((item) => item.key !== resume.key));
      if (selectedKey === resume.key) {
        setSelectedKey(null);
        setSelectedAnalysis(null);
        setSelectedFilename("");
      }
      return;
    }

    setResumes(list);

    if (selectedKey === resume.key) {
      if (list[0]) {
        await loadDetail(list[0]);
      } else {
        setSelectedKey(null);
        setSelectedAnalysis(null);
        setSelectedFilename("");
      }
    }
  };

  const handleUpload = async (file: File) => {
    setIsUploading(true);
    try {
      // POST returns 202; poll GET /resumeAnalysis/get/{id} until analysis is ready.
      const { upload, analysis: detail, id: uploadedId } =
        await uploadResumeAndWait(file);
      const uploadedName = upload.File ?? upload.filename ?? file.name;
      const analysis = extractAnalysisData(detail.Analysis);

      const optimistic: NormalizedResume = {
        key: uploadedId,
        id: uploadedId,
        s3_path:
          upload.s3_path ??
          upload.Path ??
          `resume_analysis/${uploadedId}`,
        filename: uploadedName,
        analysis,
      };

      showResume(optimistic, analysis);

      const list = await fetchResumes();
      if (!list) {
        setResumes((prev) => {
          const without = prev.filter((item) => item.key !== optimistic.key);
          return [optimistic, ...without];
        });
        return;
      }

      const matched =
        list.find((item) => item.id === uploadedId || item.key === uploadedId) ??
        list.find(
          (item) =>
            item.filename.toLowerCase() === uploadedName.toLowerCase(),
        ) ??
        optimistic;

      const merged = list.some((item) => item.key === matched.key)
        ? list
        : [optimistic, ...list];

      setResumes(merged);
      showResume({ ...matched, filename: uploadedName }, analysis);
    } finally {
      setIsUploading(false);
    }
  };

  const showEmpty =
    !isLoadingDetail && !selectedAnalysis && resumes.length === 0;
  const showPlaceholder =
    !isLoadingDetail && !selectedAnalysis && resumes.length > 0;

  const selectedResume =
    resumes.find((item) => item.key === selectedKey) ?? null;

  const handleScoreResume = async (
    jobDescription: string,
  ): Promise<ScoreJdBundle> => {
    const resumeId = selectedResume?.id;
    if (!resumeId) {
      throw new Error("Selected resume is missing an id.");
    }

    const response = await scoreResumeAgainstJd({
      id: resumeId,
      content: jobDescription,
    });

    return parseScoreJdResponse(response);
  };

  const handleGenerateCoverLetter = async (
    jobDescription: string,
  ): Promise<CoverLetterResult> => {
    const resumeId = selectedResume?.id;
    if (!resumeId) {
      throw new Error("Selected resume is missing an id.");
    }

    return generateCoverLetter({
      id: resumeId,
      job_description: jobDescription,
    });
  };

  const handleMarkApplied = async (bundle: ScoreJdBundle): Promise<void> => {
    const resumeId = selectedResume?.id ?? "";
    await createJobApplication({
      resume_id: resumeId,
      resume_filename: selectedFilename,
      job_title: bundle.report?.job_title || "Untitled Role",
      company_name: bundle.report?.company_name || "",
      location: bundle.report?.location || "",
      work_mode: bundle.report?.work_mode || "",
      match_score: bundle.scoring.overall_score,
      missing_skills: bundle.scoring.missing_skills,
    });
  };

  return (
    <WorkspaceShell
      title="Resume review"
      description="Review a resume, check how well it matches a job, and save applications."
      sidebarLabel="Resumes"
      mainLabel="Review"
      sidebar={
        <>
          <PipelineBanner area="Resume review" />
          <UploadZone
            onUpload={handleUpload}
            isUploading={isUploading}
            title="Add a resume"
            hint="Drop a PDF resume here, or choose a file"
            accept=".pdf,application/pdf"
            validateFile={isResumeFile}
            buttonLabel="Review resume"
            busyLabel="Reviewing…"
            successLabel="Resume review is ready."
          />
          <div className="h-px bg-border" />
          <ResumeList
            resumes={resumes}
            selectedKey={selectedKey}
            onSelect={handleSelect}
            onDelete={handleDelete}
            isLoading={isLoadingList}
            error={listError}
          />
        </>
      }
      main={
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {detailError && (
            <p role="alert" className="mb-3 shrink-0 text-sm text-danger">
              {detailError}
            </p>
          )}

          {isLoadingDetail && !selectedAnalysis ? (
            <ResumeAnalysisView
              filename={selectedFilename || "Resume"}
              analysis={EMPTY_ANALYSIS}
              isLoading
            />
          ) : showEmpty || showPlaceholder ? (
            <div className="empty-state">
              <div>
                <p className="text-sm font-semibold text-ink">
                  {showEmpty ? "No resumes yet" : "No resume selected"}
                </p>
                <p className="mt-1 max-w-sm text-sm text-muted">
                  Add a resume or choose one from the list to review it.
                </p>
              </div>
            </div>
          ) : (
            selectedAnalysis && (
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pr-0.5">
                <JdScorePanel
                  key={selectedKey ?? "none"}
                  resumeId={selectedResume?.id ?? null}
                  resumeFilename={selectedFilename}
                  disabled={isLoadingDetail}
                  onScore={handleScoreResume}
                  onScored={() => setCvExpanded(false)}
                  onGenerateCoverLetter={handleGenerateCoverLetter}
                  onMarkApplied={handleMarkApplied}
                />
                <ResumeAnalysisView
                  filename={selectedFilename}
                  analysis={selectedAnalysis}
                  isLoading={isLoadingDetail}
                  expanded={cvExpanded}
                  onExpandedChange={setCvExpanded}
                />
              </div>
            )
          )}
        </div>
      }
    />
  );
}
