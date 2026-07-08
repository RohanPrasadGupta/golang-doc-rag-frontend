import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import type { ConversationEntry, Document } from "../types";
import AnswerCard from "./AnswerCard";

interface AskPanelProps {
  selectedDocumentId: string | null;
  documents: Document[];
  conversation: ConversationEntry[];
  onAsk: (question: string) => Promise<void>;
  isAsking: boolean;
  error: string | null;
  onClearError: () => void;
}

export default function AskPanel({
  selectedDocumentId,
  documents,
  conversation,
  onAsk,
  isAsking,
  error,
  onClearError,
}: AskPanelProps) {
  const [question, setQuestion] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const conversationEndRef = useRef<HTMLDivElement>(null);

  const selectedDocument = documents.find((doc) => doc.id === selectedDocumentId);
  const scopeLabel = selectedDocument
    ? `Asking about: ${selectedDocument.filename}`
    : "Asking across all documents";

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation, isAsking]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    onClearError();
    const trimmed = question.trim();
    if (!trimmed) {
      setValidationError("Please enter a question.");
      return;
    }
    setValidationError(null);
    try {
      await onAsk(trimmed);
      setQuestion("");
    } catch {
      // Parent surfaces API errors via the error prop.
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSubmit(event);
    }
  };

  return (
    <section
      aria-labelledby="ask-heading"
      className="flex min-h-0 flex-1 flex-col"
    >
      <header className="mb-4">
        <h2 id="ask-heading" className="text-lg font-semibold text-slate-900">
          Ask a question
        </h2>
        <p className="mt-1 text-sm text-muted">{scopeLabel}</p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {conversation.length === 0 && !isAsking ? (
          <div className="flex h-full min-h-48 items-center justify-center rounded-xl border border-dashed border-border bg-surface px-6 py-12 text-center">
            <div>
              <p className="text-sm font-medium text-slate-700">
                No questions yet
              </p>
              <p className="mt-1 text-sm text-muted">
                Ask anything about your uploaded documents.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {conversation.map((entry) => (
              <AnswerCard
                key={entry.id}
                question={entry.question}
                answer={entry.answer}
                scopeLabel={
                  entry.documentFilename
                    ? `Scoped to: ${entry.documentFilename}`
                    : "Scoped to: all documents"
                }
              />
            ))}
            {isAsking && (
              <div
                className="flex items-center gap-2 rounded-xl border border-border bg-surface-raised px-4 py-6 text-sm text-muted"
                role="status"
                aria-live="polite"
              >
                <span
                  className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-primary"
                  aria-hidden="true"
                />
                Generating answer…
              </div>
            )}
            <div ref={conversationEndRef} />
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-border pt-4">
        <label htmlFor="question-input" className="sr-only">
          Your question
        </label>
        <textarea
          id="question-input"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="What would you like to know?"
          rows={3}
          disabled={isAsking}
          className="w-full resize-none rounded-xl border border-border bg-surface-raised px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted">
            Press Enter to submit · Shift+Enter for a new line
          </p>
          <button
            type="submit"
            disabled={isAsking}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isAsking && (
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                aria-hidden="true"
              />
            )}
            {isAsking ? "Asking…" : "Ask"}
          </button>
        </div>
        {(validationError || error) && (
          <p role="alert" className="text-sm text-red-600">
            {validationError ?? error}
          </p>
        )}
      </form>
    </section>
  );
}
