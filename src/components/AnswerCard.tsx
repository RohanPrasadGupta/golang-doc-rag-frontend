import ReactMarkdown from "react-markdown";

interface AnswerCardProps {
  question: string;
  answer: string;
  scopeLabel?: string;
}

export default function AnswerCard({
  question,
  answer,
  scopeLabel,
}: AnswerCardProps) {
  return (
    <article className="rounded-xl border border-border bg-surface-raised p-4 shadow-sm">
      <div className="mb-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">
          Question
        </p>
        <p className="mt-1 text-sm font-medium text-slate-900">{question}</p>
        {scopeLabel && (
          <p className="mt-1 text-xs text-muted">{scopeLabel}</p>
        )}
      </div>
      <div className="border-t border-border pt-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted mb-2">
          Answer
        </p>
        <div className="prose-answer text-sm">
          <ReactMarkdown>{answer}</ReactMarkdown>
        </div>
      </div>
    </article>
  );
}
