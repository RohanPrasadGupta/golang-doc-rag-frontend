import { notifySettingsChanged } from "./settingsEvents";

export interface TokenUsage {
  Sent?: number;
  Received?: number;
}

export interface TokenTotals {
  sent: number;
  received: number;
}

export const TOKEN_USAGE_KEY = "doc-intelligence.token-usage";
export const TOKEN_USAGE_EVENT = "doc-intelligence:tokens";

export function loadTokenTotals(): TokenTotals {
  try {
    const raw = localStorage.getItem(TOKEN_USAGE_KEY);
    if (!raw) return { sent: 0, received: 0 };
    const parsed = JSON.parse(raw) as Partial<TokenTotals>;
    return {
      sent: Number.isFinite(parsed.sent) ? Math.max(0, Number(parsed.sent)) : 0,
      received: Number.isFinite(parsed.received)
        ? Math.max(0, Number(parsed.received))
        : 0,
    };
  } catch {
    return { sent: 0, received: 0 };
  }
}

export function recordTokenUsage(usage?: TokenUsage | null): void {
  if (!usage) return;
  const sent = Math.max(0, Math.round(usage.Sent ?? 0));
  const received = Math.max(0, Math.round(usage.Received ?? 0));
  if (sent === 0 && received === 0) return;
  const current = loadTokenTotals();
  const next = {
    sent: current.sent + sent,
    received: current.received + received,
  };
  localStorage.setItem(TOKEN_USAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(TOKEN_USAGE_EVENT));
  window.dispatchEvent(new Event("doc-intelligence:storage"));
}

export function resetTokenTotals(): void {
  localStorage.removeItem(TOKEN_USAGE_KEY);
  window.dispatchEvent(new Event(TOKEN_USAGE_EVENT));
  window.dispatchEvent(new Event("doc-intelligence:storage"));
  notifySettingsChanged();
}
