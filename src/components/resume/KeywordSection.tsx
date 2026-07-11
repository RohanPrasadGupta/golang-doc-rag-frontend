import { useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronDown, Search } from "lucide-react";

interface KeywordSectionProps {
  title: string;
  items: string[];
  icon: LucideIcon;
  defaultOpen?: boolean;
}

export default function KeywordSection({
  title,
  items,
  icon: Icon,
  defaultOpen = true,
}: KeywordSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.toLowerCase().includes(q));
  }, [items, query]);

  if (items.length === 0) return null;

  return (
    <section className="overflow-hidden rounded-md border border-border">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-surface-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
      >
        <Icon className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
        <span className="min-w-0 flex-1 text-sm font-medium text-ink">
          {title}
        </span>
        <span className="rounded bg-surface-sunken px-1.5 py-0.5 text-xs font-medium tabular-nums text-muted">
          {items.length}
        </span>
        <ChevronDown
          className={[
            "h-4 w-4 shrink-0 text-muted transition-transform",
            open ? "rotate-180" : "",
          ].join(" ")}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="border-t border-border px-3 py-3">
          {items.length > 8 && (
            <div className="relative mb-3">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={`Filter ${title.toLowerCase()}…`}
                className="input-field py-1.5 pl-8"
              />
            </div>
          )}

          {filtered.length === 0 ? (
            <p className="text-sm text-muted">No matches for “{query}”.</p>
          ) : (
            <ul className="flex flex-wrap gap-1.5">
              {filtered.map((item) => (
                <li key={item}>
                  <span className="chip">{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
