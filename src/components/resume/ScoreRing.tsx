interface ScoreRingProps {
  score: number | null;
  isLoading?: boolean;
  label?: string;
  size?: number;
}

function clampScore(score: number): number {
  return Math.min(100, Math.max(0, Math.round(score)));
}

/** Red < 40 · Orange 40–59 · Yellow 60–74 · Green 75+ */
function scoreTone(value: number): string {
  if (value >= 75) return "text-[#16a34a]";
  if (value >= 60) return "text-[#ca8a04]";
  if (value >= 40) return "text-[#ea580c]";
  return "text-[#dc2626]";
}

export default function ScoreRing({
  score,
  isLoading = false,
  label = "Match score",
  size = 120,
}: ScoreRingProps) {
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const value = score == null ? null : clampScore(score);
  const progress = value == null ? 0 : value / 100;
  const offset = circumference * (1 - progress);
  const tone = value == null ? "text-muted" : scoreTone(value);

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className="relative"
        style={{ width: size, height: size }}
        role="img"
        aria-label={
          isLoading
            ? "Calculating match score"
            : value == null
              ? "No match score yet"
              : `Match score ${value} out of 100`
        }
      >
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            className="text-border"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className={[
              "transition-[stroke-dashoffset,color] duration-500",
              value == null ? "text-border" : tone,
            ].join(" ")}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {isLoading ? (
            <span className="spinner" aria-hidden="true" />
          ) : (
            <>
              <span className={`text-2xl font-semibold tabular-nums ${tone}`}>
                {value == null ? "—" : value}
              </span>
              {value != null && (
                <span className="text-[10px] font-medium tracking-wide text-muted uppercase">
                  / 100
                </span>
              )}
            </>
          )}
        </div>
      </div>
      <p className="text-xs font-medium text-muted">{label}</p>
    </div>
  );
}
