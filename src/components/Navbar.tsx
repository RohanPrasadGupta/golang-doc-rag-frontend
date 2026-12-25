import { NavLink } from "react-router-dom";
import {
  Briefcase,
  FileSearch,
  FolderOpen,
  ImageIcon,
  Moon,
  PenLine,
  Settings,
  Sun,
} from "lucide-react";
import ConnectionWidget from "./ConnectionWidget";
import { useTheme } from "./ThemeProvider";

export const APP_TABS = [
  { to: "/", label: "Ask documents", short: "Ask", icon: FolderOpen },
  { to: "/resume-analyzer", label: "Resume review", short: "Resume", icon: FileSearch },
  { to: "/tracker", label: "Job applications", short: "Jobs", icon: Briefcase },
  { to: "/images", label: "Photo editor", short: "Photos", icon: ImageIcon },
  { to: "/writer", label: "Writing", short: "Write", icon: PenLine },
  { to: "/settings", label: "Settings", short: "Settings", icon: Settings },
] as const;

function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <div
      className="flex shrink-0 items-center rounded-xl border border-border bg-surface-tint p-0.5"
      role="group"
      aria-label="Theme"
    >
      <button
        type="button"
        className={[
          "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors",
          theme === "light"
            ? "bg-surface-raised text-ink shadow-sm"
            : "text-muted hover:text-ink",
        ].join(" ")}
        aria-pressed={theme === "light"}
        onClick={() => setTheme("light")}
      >
        <Sun className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden md:inline">Day</span>
      </button>
      <button
        type="button"
        className={[
          "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors",
          theme === "dark"
            ? "bg-surface-raised text-ink shadow-sm"
            : "text-muted hover:text-ink",
        ].join(" ")}
        aria-pressed={theme === "dark"}
        onClick={() => setTheme("dark")}
      >
        <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden md:inline">Dark</span>
      </button>
    </div>
  );
}

export default function Navbar() {
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface-raised lg:flex">
      <div className="border-b border-border px-4 py-4">
        <p className="font-display text-lg font-semibold tracking-tight text-ink">
          Doc Intelligence
        </p>
        <p className="mt-1 text-xs text-muted">Ask, review, apply, edit, and write</p>
      </div>
      <nav aria-label="Primary" className="flex flex-1 flex-col gap-1 p-3">
        {APP_TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              [
                "inline-flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-ink-soft hover:bg-surface-tint hover:text-ink",
              ].join(" ")
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

export function MobileHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface-raised/95 backdrop-blur lg:hidden">
      <div className="flex h-14 items-center justify-between gap-3 px-3">
        <p className="font-display text-base font-semibold tracking-tight text-ink">
          Doc Intelligence
        </p>
        <div className="flex items-center gap-2">
          <ConnectionWidget />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export function DesktopTools() {
  return (
    <div className="hidden items-center justify-end gap-2 border-b border-border bg-surface-raised px-5 py-3 lg:flex">
      <ConnectionWidget />
      <ThemeToggle />
    </div>
  );
}

export function MobileNav() {
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface-raised px-1 py-1 lg:hidden"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-6 gap-0.5">
        {APP_TABS.map(({ to, short, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              [
                "flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-medium",
                isActive ? "bg-primary-muted text-primary" : "text-muted",
              ].join(" ")
            }
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span className="truncate">{short}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
