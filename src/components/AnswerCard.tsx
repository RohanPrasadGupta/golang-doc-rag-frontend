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
    <article className="rounded-md border border-border bg-surface-tint p-3 sm:p-4">
      <div className="mb-3">
        <p className="section-label">Question</p>
        <p className="mt-1 break-words text-sm font-medium text-ink">
          {question}
        </p>
        {scopeLabel && (
          <p className="mt-1 break-words text-xs text-muted">{scopeLabel}</p>
        )}
      </div>
      <div className="border-t border-border pt-3">
        <p className="section-label mb-1.5">Answer</p>
        <div className="prose-answer break-words text-sm">
          <ReactMarkdown>{answer}</ReactMarkdown>
        </div>
      </div>
    </article>
  );
}
