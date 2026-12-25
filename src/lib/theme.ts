export type Theme = "light" | "dark";

export const THEME_KEY = "doc-intelligence.theme";

export function isTheme(value: string | null): value is Theme {
  return value === "light" || value === "dark";
}

export function getPreferredTheme(): Theme {
  if (typeof window === "undefined") return "light";
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (isTheme(saved)) return saved;
  } catch {
    // Ignore storage access errors and fall back to the system theme.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
  root.dataset.theme = theme;
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Theme still applies for this session if storage is unavailable.
  }
  window.dispatchEvent(new Event("doc-intelligence:storage"));
}

export function resetThemeToSystem(): Theme {
  try {
    localStorage.removeItem(THEME_KEY);
  } catch {
    // Fall through and apply the system theme for this session.
  }
  const theme = getPreferredTheme();
  applyTheme(theme);
  window.dispatchEvent(new Event("doc-intelligence:storage"));
  return theme;
}
