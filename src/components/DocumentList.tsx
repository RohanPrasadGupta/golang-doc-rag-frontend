import { useState } from "react";
import type { Document } from "../types";

interface DocumentListProps {
  documents: Document[];
  selectedDocumentId: string | null;
  onSelect: (documentId: string | null) => void;
  onDelete: (document: Document) => Promise<void>;
  isLoading: boolean;
  error: string | null;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function TrashIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.5}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
      />
    </svg>
  );
}

export default function DocumentList({
  documents,
  selectedDocumentId,
  onSelect,
  onDelete,
  isLoading,
  error,
}: DocumentListProps) {
  const [documentToDelete, setDocumentToDelete] = useState<Document | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!documentToDelete || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await onDelete(documentToDelete);
      setDocumentToDelete(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete document.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section aria-labelledby="documents-heading" className="flex min-h-0 flex-1 flex-col">
      <h2 id="documents-heading" className="text-sm font-semibold text-slate-900">
        Documents
      </h2>

      {isLoading && (
        <div className="mt-4 flex items-center gap-2 text-sm text-muted">
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-primary"
            aria-hidden="true"
          />
          Loading documents…
        </div>
      )}

      {error && !isLoading && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {error}
        </p>
      )}

      {!isLoading && !error && (
        <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
          <button
            type="button"
            onClick={() => onSelect(null)}
            aria-pressed={selectedDocumentId === null}
            className={[
              "w-full rounded-lg border px-3 py-2.5 text-left text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
              selectedDocumentId === null
                ? "border-primary bg-primary-muted text-primary"
                : "border-border bg-surface-raised text-slate-700 hover:border-slate-300 hover:bg-slate-50",
            ].join(" ")}
          >
            <span className="font-medium">All documents</span>
            <span className="mt-0.5 block text-xs text-muted">
              Search across every uploaded PDF
            </span>
          </button>

          {documents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-surface px-4 py-8 text-center">
              <p className="text-sm text-muted">
                No documents yet — upload one to get started.
              </p>
            </div>
          ) : (
            documents.map((doc) => {
              const isSelected = selectedDocumentId === doc.id;
              return (
                <div key={doc.id} className="flex items-stretch gap-1">
                  <button
                    type="button"
                    onClick={() => onSelect(doc.id)}
                    aria-pressed={isSelected}
                    className={[
                      "min-w-0 flex-1 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
                      isSelected
                        ? "border-primary bg-primary-muted"
                        : "border-border bg-surface-raised hover:border-slate-300 hover:bg-slate-50",
                    ].join(" ")}
                  >
                    <p
                      className={[
                        "font-medium truncate",
                        isSelected ? "text-primary" : "text-slate-800",
                      ].join(" ")}
                    >
                      {doc.filename}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {doc.chunk_count} chunk{doc.chunk_count === 1 ? "" : "s"} ·{" "}
                      {formatDate(doc.created_at)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setDocumentToDelete(doc);
                    }}
                    aria-label={`Delete ${doc.filename}`}
                    className="flex shrink-0 items-center justify-center rounded-lg border border-border bg-surface-raised px-2.5 text-muted transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2"
                  >
                    <TrashIcon />
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {documentToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="presentation"
          onClick={() => {
            if (!isDeleting) setDocumentToDelete(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            className="w-full max-w-sm rounded-2xl border border-border bg-surface-raised p-5 shadow-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <h3
              id="delete-dialog-title"
              className="text-base font-semibold text-slate-900"
            >
              Delete document?
            </h3>
            <p className="mt-2 text-sm text-muted">
              <span className="font-medium text-slate-800">
                {documentToDelete.filename}
              </span>{" "}
              will be permanently removed from your knowledge base.
            </p>
            {deleteError && (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {deleteError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDocumentToDelete(null)}
                disabled={isDeleting}
                className="rounded-lg border border-border bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isDeleting && (
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                    aria-hidden="true"
                  />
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
