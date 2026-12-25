import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import type { ConversationEntry, Document } from "../types";
import AnswerCard from "./AnswerCard";

const MIN_QUESTION_LENGTH = 20;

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
    ? `Asking about ${selectedDocument.filename}`
    : "Asking about every file";

  const trimmedQuestion = question.trim();
  const hasEnoughInput = trimmedQuestion.length >= MIN_QUESTION_LENGTH;
  const canAsk = !isAsking && hasEnoughInput;

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation, isAsking]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    onClearError();
    if (!hasEnoughInput) {
      setValidationError(null);
      return;
    }
    setValidationError(null);
    try {
      await onAsk(trimmedQuestion);
      setQuestion("");
    } catch {
      // Parent surfaces API errors via the error prop.
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!canAsk) return;
      void handleSubmit(event);
    }
  };

  return (
    <section
      aria-labelledby="ask-heading"
      className="flex min-h-0 flex-1 flex-col"
    >
      <header className="mb-4 shrink-0 border-b border-border pb-3">
        <h2 id="ask-heading" className="text-base font-semibold text-ink">
          Ask a question
        </h2>
        <p className="mt-1 truncate text-sm text-muted">{scopeLabel}</p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {conversation.length === 0 && !isAsking ? (
          <div className="empty-state">
            <div>
              <p className="text-sm font-medium text-ink">No questions yet</p>
              <p className="mt-1 max-w-sm text-sm text-muted">
                {selectedDocument
                  ? `Ask something about ${selectedDocument.filename}.`
                  : "Ask something about your uploaded documents."}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {conversation.map((entry) => (
              <AnswerCard
                key={entry.id}
                question={entry.question}
                answer={entry.answer}
                scopeLabel={
                  entry.documentFilename
                    ? `About ${entry.documentFilename}`
                    : "About every file"
                }
              />
            ))}
            {isAsking && (
              <div
                className="flex items-center gap-2 rounded-xl border border-border bg-surface-tint px-3 py-4 text-sm text-muted"
                role="status"
                aria-live="polite"
              >
                <span className="spinner" aria-hidden="true" />
                Generating answer…
              </div>
            )}
            <div ref={conversationEndRef} />
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-4 shrink-0 space-y-3 border-t border-border pt-4"
      >
        <label htmlFor="question-input" className="sr-only">
          Your question
        </label>
        <textarea
          id="question-input"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a question…"
          rows={3}
          disabled={isAsking}
          className="input-field min-h-20 resize-y"
        />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="order-2 text-xs text-muted sm:order-1">
            {trimmedQuestion.length}/{MIN_QUESTION_LENGTH} characters minimum ·
            Enter to send
          </p>
          <button
            type="submit"
            disabled={!canAsk}
            className="btn-primary order-1 w-full sm:order-2 sm:w-auto"
          >
            {isAsking && <span className="spinner-on-dark" aria-hidden="true" />}
            {isAsking ? "Looking…" : "Get answer"}
          </button>
        </div>
        {(validationError || error) && (
          <p role="alert" className="text-sm text-danger">
            {validationError ?? error}
          </p>
        )}
      </form>
    </section>
  );
}
