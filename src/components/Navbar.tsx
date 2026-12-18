import { NavLink } from "react-router-dom";
import { Briefcase, FileSearch, FileText } from "lucide-react";

const tabs = [
  { to: "/", label: "Documents", icon: FileText },
  { to: "/resume-analyzer", label: "Resumes", icon: FileSearch },
  { to: "/tracker", label: "Tracker", icon: Briefcase },
] as const;

export default function Navbar() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface-raised">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight text-ink sm:text-base">
            Doc Intelligence
          </p>
        </div>

        <nav aria-label="Primary" className="flex items-center gap-1">
          {tabs.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                [
                  "inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary-muted text-primary"
                    : "text-muted hover:bg-surface-tint hover:text-ink",
                ].join(" ")
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
