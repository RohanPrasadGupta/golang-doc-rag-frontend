import { useState } from "react";
import { Trash2 } from "lucide-react";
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
    <section
      aria-labelledby="documents-heading"
      className="flex min-h-0 flex-1 flex-col"
    >
      <h2 id="documents-heading" className="text-sm font-semibold text-ink">
        Your files
      </h2>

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
          <button
            type="button"
            onClick={() => onSelect(null)}
            aria-pressed={selectedDocumentId === null}
            className={[
              "list-item",
              selectedDocumentId === null
                ? "list-item-active"
                : "list-item-idle border-border",
            ].join(" ")}
          >
            <span className="font-medium">Every file</span>
            <span className="mt-0.5 block text-xs text-muted">
              Search every document
            </span>
          </button>

          {documents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-sm text-muted">
              No files yet. Add a PDF to get started.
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
                      "list-item min-w-0 flex-1",
                      isSelected
                        ? "list-item-active"
                        : "list-item-idle border-border",
                    ].join(" ")}
                  >
                    <p className="truncate font-medium">{doc.filename}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {doc.chunk_count} {doc.chunk_count === 1 ? "section" : "sections"} · {formatDate(doc.created_at)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setDocumentToDelete(doc);
                    }}
                    aria-label={`Delete ${doc.filename}`}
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

      {documentToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center"
          role="presentation"
          onClick={() => {
            if (!isDeleting) setDocumentToDelete(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            className="w-full max-w-sm rounded-2xl border border-border bg-surface-raised p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <h3
              id="delete-dialog-title"
              className="text-base font-semibold text-ink"
            >
              Delete this file?
            </h3>
            <p className="mt-2 text-sm text-muted">
              <span className="font-medium text-ink">
                {documentToDelete.filename}
              </span>{" "}
              will be permanently removed.
            </p>
            {deleteError && (
              <p role="alert" className="mt-3 text-sm text-danger">
                {deleteError}
              </p>
            )}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDocumentToDelete(null)}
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
