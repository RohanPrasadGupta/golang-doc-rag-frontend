import type { ReactNode } from "react";
import { useEffect, useState } from "react";

interface WorkspaceShellProps {
  sidebar: ReactNode;
  main: ReactNode;
  title?: string;
  description?: string;
  sidebarLabel?: string;
  mainLabel?: string;
}

export default function WorkspaceShell({
  sidebar,
  main,
  title,
  description,
  sidebarLabel = "Files",
  mainLabel = "Workspace",
}: WorkspaceShellProps) {
  const [mobilePane, setMobilePane] = useState<"sidebar" | "main">("main");

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const sync = () => {
      if (media.matches) setMobilePane("main");
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {(title || description) && (
        <header className="shrink-0">
          {title && <h1 className="page-title">{title}</h1>}
          {description && (
            <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>
          )}
        </header>
      )}

      <div
        role="tablist"
        aria-label="Workspace views"
        className="grid shrink-0 grid-cols-2 gap-1 rounded-2xl border border-border bg-surface-raised p-1 lg:hidden"
      >
        {(
          [
            ["sidebar", sidebarLabel],
            ["main", mainLabel],
          ] as const
        ).map(([pane, label]) => (
          <button
            key={pane}
            type="button"
            role="tab"
            aria-selected={mobilePane === pane}
            onClick={() => setMobilePane(pane)}
            className={[
              "rounded-xl px-3 py-2 text-sm font-medium transition-colors",
              mobilePane === pane
                ? "bg-primary text-primary-foreground"
                : "text-muted hover:text-ink",
            ].join(" ")}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(260px,300px)_minmax(0,1fr)] lg:gap-4">
        <aside
          className={[
            "panel h-full min-h-0",
            mobilePane === "sidebar" ? "flex" : "hidden lg:flex",
          ].join(" ")}
        >
          <div className="panel-body min-h-0 gap-4 overflow-y-auto overscroll-contain">
            {sidebar}
          </div>
        </aside>

        <section
          className={[
            "panel h-full min-h-0",
            mobilePane === "main" ? "flex" : "hidden lg:flex",
          ].join(" ")}
        >
          <div className="panel-body flex min-h-0 flex-1 flex-col overflow-hidden">
            {main}
          </div>
        </section>
      </div>
    </div>
  );
}
