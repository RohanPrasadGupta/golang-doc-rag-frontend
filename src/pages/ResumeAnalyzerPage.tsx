import { useCallback, useEffect, useState } from "react";
import {
  getResumeAnalysis,
  listResumeAnalyses,
  uploadResume,
  deleteResume,
  scoreResumeAgainstJd,
  generateCoverLetter,
  generateUpdatedResume,
} from "../api";
import UploadZone from "../components/UploadZone";
import WorkspaceShell from "../components/WorkspaceShell";
import JdScorePanel from "../components/resume/JdScorePanel";
import type { ResumeUpdateInput } from "../components/resume/PostScoreActions";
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
  const ok =
    file.type === "application/pdf" ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    file.type === "application/msword" ||
    name.endsWith(".pdf") ||
    name.endsWith(".doc") ||
    name.endsWith(".docx");
  return ok ? null : "Only PDF or Word resumes are supported.";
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

  const showResume = useCallback(
    (resume: NormalizedResume, analysis?: ResumeAnalysisData) => {
      setSelectedKey(resume.key);
      setSelectedFilename(resume.filename);
      setSelectedAnalysis(analysis ?? resume.analysis);
      setDetailError(null);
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
  }, [fetchResumes, loadDetail]);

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
      const response = await uploadResume(file);
      const uploadedId = response.ID ?? response.id ?? null;
      const uploadedName = response.File ?? response.filename ?? file.name;

      let analysis = response.Analysis
        ? extractAnalysisData(response.Analysis)
        : null;

      if (uploadedId && !analysis) {
        try {
          const detail = await getResumeAnalysis(uploadedId);
          analysis = detail.Analysis;
        } catch {
          analysis = null;
        }
      }

      const optimistic: NormalizedResume = {
        key: uploadedId ?? `uploaded-${Date.now()}`,
        id: uploadedId,
        s3_path:
          response.s3_path ??
          response.Path ??
          (uploadedId ? `resume_analysis/${uploadedId}` : null),
        filename: uploadedName,
        analysis: analysis ?? EMPTY_ANALYSIS,
      };

      // Newly uploaded resume becomes the default selection.
      showResume(optimistic, analysis ?? EMPTY_ANALYSIS);
      if (uploadedId && !analysis) {
        await loadDetail(optimistic);
      }

      const list = await fetchResumes();
      if (!list) {
        setResumes((prev) => {
          const without = prev.filter((item) => item.key !== optimistic.key);
          return [optimistic, ...without];
        });
        return;
      }

      const matched =
        (uploadedId
          ? list.find((item) => item.id === uploadedId || item.key === uploadedId)
          : null) ??
        list.find(
          (item) =>
            item.filename.toLowerCase() === uploadedName.toLowerCase(),
        ) ??
        list[0] ??
        optimistic;

      // Prefer server list, but keep the uploaded item selected.
      const merged = list.some((item) => item.key === matched.key)
        ? list
        : [optimistic, ...list];

      setResumes(merged);
      showResume(
        { ...matched, filename: uploadedName },
        analysis ?? matched.analysis,
      );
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

  const handleGenerateResume = async (
    updates: ResumeUpdateInput,
    jobDescription: string,
  ): Promise<string> => {
    const resumeId = selectedResume?.id;
    if (!resumeId) {
      throw new Error("Selected resume is missing an id.");
    }

    return generateUpdatedResume({
      id: resumeId,
      job_description: jobDescription,
      userUpdates: {
        selected_missing_skills: updates.selectedMissingSkills,
        additional_skills: updates.additionalSkills,
        additional_information: updates.additionalInformation,
      },
    });
  };

  return (
    <WorkspaceShell
      sidebarLabel="Library"
      mainLabel="Analysis"
      sidebar={
        <>
          <UploadZone
            onUpload={handleUpload}
            isUploading={isUploading}
            title="Upload resume"
            hint="Drag and drop a resume here"
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            validateFile={isResumeFile}
            buttonLabel="Analyze resume"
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
                  Upload a resume or pick one from the library to view analysis.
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
                  onGenerateCoverLetter={handleGenerateCoverLetter}
                  onGenerateResume={handleGenerateResume}
                />
                <ResumeAnalysisView
                  filename={selectedFilename}
                  analysis={selectedAnalysis}
                  isLoading={isLoadingDetail}
                />
              </div>
            )
          )}
        </div>
      }
    />
  );
}
