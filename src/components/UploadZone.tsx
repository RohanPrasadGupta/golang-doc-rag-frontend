import { useCallback, useRef, useState, type DragEvent } from "react";
import { Upload } from "lucide-react";
import { MAX_UPLOAD_BYTES } from "../types";

interface UploadZoneProps {
  onUpload: (file: File) => Promise<void>;
  isUploading: boolean;
  title?: string;
  hint?: string;
  accept?: string;
  validateFile?: (file: File) => string | null;
  buttonLabel?: string;
  /** Shown while `isUploading` is true. */
  busyLabel?: string;
  /** Shown after a successful upload+process cycle. */
  successLabel?: string;
  maxBytes?: number;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function defaultIsPdf(file: File): string | null {
  const ok =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  return ok ? null : "Only PDF files are supported.";
}

export default function UploadZone({
  onUpload,
  isUploading,
  title = "Add a PDF",
  hint = "Drop a PDF here, or choose a file",
  accept = ".pdf,application/pdf",
  validateFile = defaultIsPdf,
  buttonLabel = "Add file",
  busyLabel = "Processing…",
  successLabel = "Ready — processing complete.",
  maxBytes = MAX_UPLOAD_BYTES,
}: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleFile = useCallback(
    (file: File | null) => {
      setSuccessMessage(null);
      if (!file) {
        setSelectedFile(null);
        return;
      }
      if (file.size > maxBytes) {
        setSelectedFile(null);
        setValidationError(
          `File is too large (${formatFileSize(file.size)}). Maximum is ${formatFileSize(maxBytes)}.`,
        );
        return;
      }
      const error = validateFile(file);
      if (error) {
        setSelectedFile(null);
        setValidationError(error);
        return;
      }
      setValidationError(null);
      setSelectedFile(file);
    },
    [maxBytes, validateFile],
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDragging(false);
      const file = event.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const handleUpload = async () => {
    if (!selectedFile || isUploading) return;
    setValidationError(null);
    setSuccessMessage(null);
    try {
      await onUpload(selectedFile);
      setSuccessMessage(successLabel);
      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = "";
    } catch (error) {
      setValidationError(
        error instanceof Error ? error.message : "Upload failed.",
      );
    }
  };

  return (
    <section aria-labelledby="upload-heading" className="space-y-3">
      <h2 id="upload-heading" className="text-sm font-semibold text-ink">
        {title}
      </h2>

      <div
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          setIsDragging(false);
        }}
        onDrop={handleDrop}
        className={[
          "rounded-2xl border border-dashed px-4 py-6 text-center transition-colors",
          isDragging
            ? "border-primary bg-primary-muted"
            : "border-border-strong bg-surface-tint hover:border-primary/40",
        ].join(" ")}
      >
        <Upload
          className="mx-auto h-5 w-5 text-muted"
          aria-hidden="true"
        />
        <p className="mt-2 text-sm text-ink-soft">{hint}</p>
        <p className="mt-1 text-xs text-muted">
          Max {formatFileSize(maxBytes)}
        </p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
          className="btn-secondary mt-3"
        >
          Choose file
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="sr-only"
          aria-label="Choose file"
          onChange={(event) => handleFile(event.target.files?.[0] ?? null)}
        />
      </div>

      {selectedFile && (
        <div className="rounded-xl border border-border bg-surface-tint px-3 py-2 text-sm">
          <p className="truncate font-medium text-ink">{selectedFile.name}</p>
          <p className="mt-0.5 text-xs text-muted">
            {formatFileSize(selectedFile.size)}
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={handleUpload}
        disabled={!selectedFile || isUploading}
        className="btn-primary w-full"
      >
        {isUploading && <span className="spinner-on-dark" aria-hidden="true" />}
        {isUploading ? busyLabel : buttonLabel}
      </button>

      {validationError && (
        <p role="alert" className="text-sm text-danger">
          {validationError}
        </p>
      )}
      {successMessage && (
        <p role="status" className="text-sm text-success">
          {successMessage}
        </p>
      )}
    </section>
  );
}
