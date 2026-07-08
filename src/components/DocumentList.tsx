import type { Document } from "../types";

interface DocumentListProps {
  documents: Document[];
  selectedDocumentId: string | null;
  onSelect: (documentId: string | null) => void;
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
  isLoading,
  error,
}: DocumentListProps) {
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
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => onSelect(doc.id)}
                  aria-pressed={isSelected}
                  className={[
                    "w-full rounded-lg border px-3 py-2.5 text-left text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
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
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
