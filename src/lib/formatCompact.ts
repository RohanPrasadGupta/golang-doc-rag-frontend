export function formatCompact(value: number): string {
  const n = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
  if (n < 1000) return String(n);

  const units = [
    { size: 1_000_000_000, suffix: "b" },
    { size: 1_000_000, suffix: "m" },
    { size: 1_000, suffix: "k" },
  ] as const;

  for (const unit of units) {
    if (n >= unit.size) {
      const scaled = n / unit.size;
      const digits = scaled >= 10 ? 0 : 1;
      const text = scaled.toFixed(digits).replace(/\.0$/, "");
      return `${text}${unit.suffix}`;
    }
  }
  return String(n);
}
