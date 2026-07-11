import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, RefreshCw } from "lucide-react";
import { compileLatexToPdf, downloadBlob } from "../../lib/latexPdf";

interface LatexResumeOutputProps {
  latex: string;
  filename?: string;
}

export default function LatexResumeOutput({
  latex,
  filename = "resume.pdf",
}: LatexResumeOutputProps) {
  const [draftLatex, setDraftLatex] = useState(latex);
  const [compiledLatex, setCompiledLatex] = useState(latex);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const pdfUrlRef = useRef<string | null>(null);

  const isDirty = draftLatex !== compiledLatex;

  useEffect(() => {
    setDraftLatex(latex);
    setCompiledLatex(latex);
  }, [latex]);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setIsCompiling(true);
      setCompileError(null);

      try {
        const blob = await compileLatexToPdf(compiledLatex);
        if (cancelled) return;

        if (pdfUrlRef.current) {
          URL.revokeObjectURL(pdfUrlRef.current);
        }
        const objectUrl = URL.createObjectURL(blob);
        pdfUrlRef.current = objectUrl;
        setPdfBlob(blob);
        setPdfUrl(objectUrl);
      } catch (error) {
        if (cancelled) return;
        setPdfBlob(null);
        setPdfUrl(null);
        setCompileError(
          error instanceof Error
            ? error.message
            : "Failed to compile LaTeX to PDF.",
        );
      } finally {
        if (!cancelled) setIsCompiling(false);
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [compiledLatex]);

  useEffect(() => {
    return () => {
      if (pdfUrlRef.current) {
        URL.revokeObjectURL(pdfUrlRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draftLatex);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleUpdatePdf = () => {
    const next = draftLatex.trim();
    if (!next) {
      setCompileError("LaTeX source is empty.");
      return;
    }
    setCompiledLatex(draftLatex);
  };

  const handleDownload = () => {
    if (!pdfBlob) return;
    downloadBlob(pdfBlob, filename);
  };

  return (
    <article className="space-y-3 rounded-md border border-border bg-surface-raised p-3 sm:p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h5 className="text-sm font-semibold text-ink">Updated resume</h5>
          <p className="mt-0.5 text-xs text-muted">
            Edit the LaTeX, then click Update PDF to refresh the preview
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="btn-secondary px-2.5 py-1.5 text-xs"
            aria-label={copied ? "Copied LaTeX" : "Copy LaTeX"}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? "Copied" : "Copy LaTeX"}
          </button>
          <button
            type="button"
            onClick={handleUpdatePdf}
            disabled={!isDirty || isCompiling || !draftLatex.trim()}
            className="btn-secondary px-2.5 py-1.5 text-xs"
          >
            {isCompiling ? (
              <span className="spinner" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {isCompiling ? "Updating…" : "Update PDF"}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!pdfBlob || isCompiling}
            className="btn-primary px-2.5 py-1.5 text-xs"
            aria-label="Download resume PDF"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download PDF
          </button>
        </div>
      </div>

      <div>
        <label
          htmlFor="generated-resume-latex"
          className="mb-1.5 block text-xs font-medium text-ink"
        >
          LaTeX source
        </label>
        <textarea
          id="generated-resume-latex"
          value={draftLatex}
          onChange={(event) => setDraftLatex(event.target.value)}
          rows={16}
          spellCheck={false}
          className="input-field min-h-64 resize-y font-mono text-xs leading-relaxed"
        />
        {isDirty && (
          <p className="mt-1.5 text-xs text-warning">
            Unsaved LaTeX changes — click Update PDF to refresh the preview.
          </p>
        )}
      </div>

      {compileError && (
        <p role="alert" className="text-sm text-danger">
          {compileError}
        </p>
      )}

      {isCompiling && (
        <div className="flex items-center gap-2 text-sm text-muted">
          <span className="spinner" aria-hidden="true" />
          Compiling PDF…
        </div>
      )}

      {pdfUrl && (
        <div className="overflow-hidden rounded-md border border-border bg-surface-sunken">
          <iframe
            title="Resume PDF preview"
            src={pdfUrl}
            className="h-[70vh] min-h-96 w-full bg-white"
          />
        </div>
      )}
    </article>
  );
}
