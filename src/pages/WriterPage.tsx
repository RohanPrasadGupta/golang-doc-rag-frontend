import { useState } from "react";
import { Link } from "react-router-dom";
import { Copy, FileDown, Paperclip, PenLine, X } from "lucide-react";
import { generateWriterDocument } from "../api";
import SelectField from "../components/SelectField";
import WorkspaceShell from "../components/WorkspaceShell";
import { downloadBlob } from "../lib/latexPdf";
import {
  countWords,
  isLlmConfigured,
  loadLlmSettings,
} from "../lib/llmSettings";
import { buildWriterPdf, writerPdfFilename } from "../lib/writerPdf";
import {
  MAX_UPLOAD_BYTES,
  type WriterDocumentType,
  type WriterLineSuggestion,
  type WriterWordSwap,
} from "../types";

const DOCUMENT_TYPES: { id: WriterDocumentType; label: string }[] = [
  { id: "application", label: "Application letter" },
  { id: "motivation", label: "Motivation letter" },
  { id: "cover", label: "Cover letter" },
  { id: "rephrase", label: "Rephrase passage" },
  { id: "studyplan", label: "Study plan" },
  { id: "custom", label: "Custom" },
];

const WORD_PRESETS = [500, 750, 1000, 1500];
const MIN_WORD_COUNT = 50;
const DEFAULT_WORD_COUNT = 500;
const MAX_WORD_COUNT = 2000;
const MAX_EXTRA_PDFS = 4;

function isPdfFile(file: File): boolean {
  return (
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
  );
}

function replaceOnce(text: string, from: string, to: string): string {
  const index = text.indexOf(from);
  if (index < 0) return text;
  return text.slice(0, index) + to + text.slice(index + from.length);
}

function replaceWordInLine(
  draft: string,
  line: string,
  from: string,
  to: string,
): string {
  const lineIndex = draft.indexOf(line);
  const pattern = new RegExp(`\\b${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
  if (lineIndex < 0) return draft.replace(pattern, to);
  const updatedLine = line.replace(pattern, to);
  return draft.slice(0, lineIndex) + updatedLine + draft.slice(lineIndex + line.length);
}

function updateSuggestionLine(
  suggestions: WriterLineSuggestion[],
  original: string,
  nextLine: string,
): WriterLineSuggestion[] {
  return suggestions.map((item) =>
    item.original === original ? { ...item, original: nextLine } : item,
  );
}

function ExtraAttachmentField({
  label,
  file,
  onChange,
  emptyLabel = "Attach PDF",
}: {
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
  emptyLabel?: string;
}) {
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-1.5">
      <span className="section-label">{label}</span>
      {file ? (
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-tint px-3 py-2">
          <Paperclip className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          <p className="min-w-0 flex-1 truncate text-sm text-ink">{file.name}</p>
          <button
            type="button"
            className="btn-secondary px-2 py-1"
            onClick={() => {
              setError(null);
              onChange(null);
            }}
            aria-label={`Remove ${label}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <label className="btn-secondary w-full cursor-pointer">
          <Paperclip className="h-4 w-4" aria-hidden="true" />
          {emptyLabel}
          <input
            type="file"
            accept=".pdf,application/pdf"
            className="sr-only"
            aria-label={label}
            onChange={(event) => {
              const next = event.target.files?.[0] ?? null;
              event.target.value = "";
              if (!next) return;
              if (!isPdfFile(next)) {
                setError("Only PDF files are supported.");
                return;
              }
              if (next.size > MAX_UPLOAD_BYTES) {
                setError("That PDF is larger than 10 MB.");
                return;
              }
              setError(null);
              onChange(next);
            }}
          />
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export default function WriterPage() {
  const [settings] = useState(() => loadLlmSettings());
  const configured = isLlmConfigured(settings);

  const [documentType, setDocumentType] =
    useState<WriterDocumentType>("motivation");
  const [sourceText, setSourceText] = useState("");
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [extraNotes, setExtraNotes] = useState("");
  const [extraPdfs, setExtraPdfs] = useState<File[]>([]);
  const [wordCount, setWordCount] = useState(DEFAULT_WORD_COUNT);
  const [wordCountInput, setWordCountInput] = useState(String(DEFAULT_WORD_COUNT));
  const [unlimitedOutput, setUnlimitedOutput] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [role, setRole] = useState("");
  const [company, setCompany] = useState("");
  const [recipient, setRecipient] = useState("");
  const [tone, setTone] = useState("");
  const [draft, setDraft] = useState("");
  const [draftWords, setDraftWords] = useState(0);
  const [suggestions, setSuggestions] = useState<WriterLineSuggestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [exported, setExported] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const applyDraft = (text: string) => {
    setDraft(text);
    setDraftWords(countWords(text));
  };

  const applyWordCount = (value: number) => {
    setWordCount(value);
    setWordCountInput(String(value));
  };

  const handleGenerate = async () => {
    setError(null);
    setCopied(false);
    setExported(false);
    setSuggestions([]);
    const latest = loadLlmSettings();
    if (!isLlmConfigured(latest)) {
      setError("Save a writing model in Settings before writing.");
      return;
    }
    const pasted = [sourceText.trim(), extraNotes.trim() ? `Additional notes:\n${extraNotes.trim()}` : ""]
      .filter(Boolean)
      .join("\n\n");
    if (!pasted && !sourceFile && extraPdfs.length === 0) {
      setError("Add starting text, notes, or at least one PDF.");
      return;
    }
    if (!instructions.trim()) {
      setError("Add the information you want included.");
      return;
    }
    const requestedWordCount = unlimitedOutput ? 0 : Number(wordCountInput);
    if (
      !unlimitedOutput &&
      (!Number.isInteger(requestedWordCount) ||
        requestedWordCount < MIN_WORD_COUNT ||
        requestedWordCount > MAX_WORD_COUNT)
    ) {
      setError(`Word count must be between ${MIN_WORD_COUNT} and ${MAX_WORD_COUNT}.`);
      return;
    }

    setIsGenerating(true);
    try {
      const result = await generateWriterDocument(
        {
          ...latest,
          documentType,
          sourceText: pasted,
          wordCount: requestedWordCount,
          instructions,
          role,
          company,
          recipient,
          tone,
        },
        {
          source: sourceFile,
          attachments: extraPdfs,
        },
      );
      const text = result.Text ?? "";
      applyDraft(text);
      setSuggestions(result.Suggestions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the document.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!draft) return;
    await navigator.clipboard.writeText(draft);
    setCopied(true);
  };

  const handleExportPdf = () => {
    if (!draft.trim()) return;
    try {
      downloadBlob(buildWriterPdf(draft), writerPdfFilename(documentType));
      setExported(true);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export the PDF.");
    }
  };

  const applyParaphrase = (original: string, paraphrase: string) => {
    const next = replaceOnce(draft, original, paraphrase);
    applyDraft(next);
    setSuggestions((current) => updateSuggestionLine(current, original, paraphrase));
  };

  const applyWordSwap = (
    line: string,
    swap: WriterWordSwap,
    option: string,
  ) => {
    const next = replaceWordInLine(draft, line, swap.original, option);
    applyDraft(next);
    const updatedLine = replaceWordInLine(line, line, swap.original, option);
    setSuggestions((current) =>
      current.map((item) => {
        if (item.original !== line) return item;
        const replaceSwap = (entry: WriterWordSwap) =>
          entry.original.toLowerCase() === swap.original.toLowerCase()
            ? {
                original: option,
                options: [entry.original, ...entry.options.filter((item) => item !== option)],
              }
            : entry;
        return {
          ...item,
          original: updatedLine,
          adjectives: (item.adjectives ?? []).map(replaceSwap),
          verbs: (item.verbs ?? []).map(replaceSwap),
        };
      }),
    );
  };

  return (
    <WorkspaceShell
      title="Writing"
      description="Draft a letter, study plan, or other document from PDFs, pasted text, or both."
      sidebarLabel="Brief"
      mainLabel="Draft"
      sidebar={
        <>
          <div>
            <h2 className="text-sm font-semibold text-ink">Writing brief</h2>
            <p className="mt-1 text-xs text-muted">
              Uses the writing model saved in Settings.
            </p>
          </div>

          {!configured && (
            <p className="rounded-xl border border-warning/30 bg-warning-muted px-3 py-2 text-xs text-warning">
              No model is saved yet.{" "}
              <Link to="/settings" className="font-medium underline">
                Open Settings
              </Link>{" "}
              and connect an online API or a local model.
            </p>
          )}

          <label className="block space-y-1.5">
            <span className="section-label">What to write</span>
            <SelectField
              value={documentType}
              ariaLabel="What to write"
              options={DOCUMENT_TYPES.map((item) => ({
                value: item.id,
                label: item.label,
              }))}
              onChange={(value) =>
                setDocumentType(value as WriterDocumentType)
              }
            />
          </label>

          <ExtraAttachmentField
            label="Starting PDF (optional)"
            file={sourceFile}
            onChange={setSourceFile}
            emptyLabel="Attach a starting PDF"
          />

          <label className="block space-y-1.5">
            <span className="section-label">Starting text (optional)</span>
            <textarea
              className="input-field min-h-28"
              value={sourceText}
              onChange={(event) => setSourceText(event.target.value)}
              placeholder="Paste a resume, passage, or other source text."
            />
          </label>

          <label className="block space-y-1.5">
            <span className="section-label">Extra notes (optional)</span>
            <textarea
              className="input-field min-h-20"
              value={extraNotes}
              onChange={(event) => setExtraNotes(event.target.value)}
              placeholder="Add extra details that are not in the PDF or source text."
            />
          </label>

          <div className="space-y-3">
            <p className="text-xs text-muted">
              Optional extra PDFs, such as a job description, resume, or
              publication list. You can add up to {MAX_EXTRA_PDFS}.
            </p>
            {extraPdfs.map((file, index) => (
              <ExtraAttachmentField
                key={`${file.name}-${index}`}
                label={`Extra PDF ${index + 1}`}
                file={file}
                onChange={(next) => {
                  setExtraPdfs((current) =>
                    next
                      ? current.map((item, itemIndex) =>
                          itemIndex === index ? next : item,
                        )
                      : current.filter((_, itemIndex) => itemIndex !== index),
                  );
                }}
              />
            ))}
            {extraPdfs.length < MAX_EXTRA_PDFS && (
              <ExtraAttachmentField
                label={`Extra PDF ${extraPdfs.length + 1} (optional)`}
                file={null}
                onChange={(file) => {
                  if (!file) return;
                  setExtraPdfs((current) =>
                    current.length >= MAX_EXTRA_PDFS ? current : [...current, file],
                  );
                }}
              />
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="section-label">Length</span>
              <button
                type="button"
                className={[
                  "btn-secondary px-2 py-1 text-xs",
                  unlimitedOutput ? "border-primary text-primary" : "",
                ].join(" ")}
                onClick={() => setUnlimitedOutput((current) => !current)}
              >
                {unlimitedOutput ? "Use word limit" : "No word limit"}
              </button>
            </div>
            {unlimitedOutput ? (
              <p className="text-xs text-muted">
                The model can write a complete draft with no word-count cap.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted">
                    Default 500 words. Choose a maximum up to {MAX_WORD_COUNT}.
                  </span>
                  <input
                    className="input-field w-24"
                    type="number"
                    min={MIN_WORD_COUNT}
                    max={MAX_WORD_COUNT}
                    step={1}
                    value={wordCountInput}
                    aria-label="Custom word count"
                    onChange={(event) => {
                      const next = event.target.value;
                      setWordCountInput(next);
                      const parsed = Number(next);
                      if (Number.isInteger(parsed)) setWordCount(parsed);
                    }}
                    onBlur={() => {
                      const parsed = Number(wordCountInput);
                      if (!Number.isInteger(parsed)) {
                        setWordCountInput(String(wordCount));
                      }
                    }}
                  />
                </div>
                <input
                  className="w-full"
                  type="range"
                  min={MIN_WORD_COUNT}
                  max={MAX_WORD_COUNT}
                  step={1}
                  value={Math.min(MAX_WORD_COUNT, Math.max(MIN_WORD_COUNT, wordCount))}
                  onChange={(event) => applyWordCount(Number(event.target.value))}
                />
                <div className="flex flex-wrap gap-1">
                  {WORD_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="btn-secondary px-2 py-1 text-xs"
                      onClick={() => applyWordCount(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <label className="block space-y-1.5">
            <span className="section-label">Instructions</span>
            <textarea
              className="input-field min-h-24"
              value={instructions}
              onChange={(event) => setInstructions(event.target.value)}
              placeholder="What should the document include?"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="section-label">Role or program (optional)</span>
            <input
              className="input-field"
              value={role}
              onChange={(event) => setRole(event.target.value)}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="section-label">Company or institution (optional)</span>
            <input
              className="input-field"
              value={company}
              onChange={(event) => setCompany(event.target.value)}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="section-label">Recipient (optional)</span>
            <input
              className="input-field"
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="section-label">Tone (optional)</span>
            <input
              className="input-field"
              value={tone}
              onChange={(event) => setTone(event.target.value)}
              placeholder="Professional, warm, concise"
            />
          </label>

          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}

          <button
            type="button"
            className="btn-primary"
            onClick={() => void handleGenerate()}
            disabled={isGenerating}
          >
            <PenLine className="h-4 w-4" aria-hidden="true" />
            {isGenerating ? "Writing…" : "Create draft"}
          </button>
        </>
      }
      main={
        draft ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-muted">{draftWords} words</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void handleCopy()}
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleExportPdf}
                >
                  <FileDown className="h-4 w-4" aria-hidden="true" />
                  {exported ? "Exported" : "Export PDF"}
                </button>
              </div>
            </div>
            <textarea
              className="input-field min-h-56 flex-1 resize-none"
              value={draft}
              onChange={(event) => {
                applyDraft(event.target.value);
              }}
            />
            <section className="space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-ink">Wording suggestions</h2>
                <p className="mt-1 text-xs text-muted">
                  Pick a paraphrase, adjective, or verb if a line sounds too
                  polished or machine-written.
                </p>
              </div>
              {suggestions.length === 0 ? (
                <p className="text-sm text-muted">
                  No wording suggestions came back for this draft.
                </p>
              ) : (
                suggestions.map((item) => (
                  <article
                    key={item.original}
                    className="space-y-2 rounded-lg border border-border bg-surface-tint p-3"
                  >
                    <p className="text-sm text-ink">{item.original}</p>
                    {(item.paraphrases ?? []).length > 0 && (
                      <div className="space-y-1.5">
                        <p className="section-label">Paraphrase</p>
                        <div className="flex flex-col gap-1.5">
                          {(item.paraphrases ?? []).map((paraphrase) => (
                            <button
                              key={paraphrase}
                              type="button"
                              className="btn-secondary justify-start text-left text-xs"
                              onClick={() =>
                                applyParaphrase(item.original, paraphrase)
                              }
                            >
                              {paraphrase}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {(item.adjectives ?? []).length > 0 && (
                      <div className="space-y-1.5">
                        <p className="section-label">Adjectives</p>
                        {(item.adjectives ?? []).map((swap) => (
                          <div
                            key={`${item.original}-${swap.original}`}
                            className="flex flex-wrap items-center gap-1.5"
                          >
                            <span className="text-xs text-muted">
                              {swap.original} →
                            </span>
                            {swap.options
                              .filter(
                                (option) =>
                                  option.toLowerCase() !==
                                  swap.original.toLowerCase(),
                              )
                              .map((option) => (
                              <button
                                key={option}
                                type="button"
                                className="chip hover:border-primary hover:text-primary"
                                onClick={() =>
                                  applyWordSwap(item.original, swap, option)
                                }
                              >
                                {option}
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                    {(item.verbs ?? []).length > 0 && (
                      <div className="space-y-1.5">
                        <p className="section-label">Verbs</p>
                        {(item.verbs ?? []).map((swap) => (
                          <div
                            key={`${item.original}-${swap.original}`}
                            className="flex flex-wrap items-center gap-1.5"
                          >
                            <span className="text-xs text-muted">
                              {swap.original} →
                            </span>
                            {swap.options
                              .filter(
                                (option) =>
                                  option.toLowerCase() !==
                                  swap.original.toLowerCase(),
                              )
                              .map((option) => (
                              <button
                                key={option}
                                type="button"
                                className="chip hover:border-primary hover:text-primary"
                                onClick={() =>
                                  applyWordSwap(item.original, swap, option)
                                }
                              >
                                {option}
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                ))
              )}
            </section>
          </div>
        ) : (
          <div className="empty-state">
            <div className="space-y-2">
              <PenLine className="mx-auto h-6 w-6 text-muted" aria-hidden="true" />
              <p className="text-sm font-semibold text-ink">No draft yet</p>
              <p className="max-w-sm text-sm text-muted">
                Add starting text, notes, or PDFs, choose a length, and create a
                draft with your saved writing model.
              </p>
            </div>
          </div>
        )
      }
    />
  );
}
