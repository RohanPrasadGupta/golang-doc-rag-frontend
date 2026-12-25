import { LLM_SETTINGS_KEY } from "./llmSettings";
import { PIPELINE_SETTINGS_KEY } from "./pipelineSettings";
import { THEME_KEY } from "./theme";
import { TOKEN_USAGE_KEY } from "./tokenUsage";
import {
  BROWSER_STORAGE_EVENT,
  notifyBrowserStorageChanged,
  notifySettingsChanged,
} from "./settingsEvents";

export { BROWSER_STORAGE_EVENT };
export const BROWSER_STORAGE_PREFIX = "doc-intelligence.";

export interface BrowserStorageItem {
  key: string;
  label: string;
  bytes: number;
}

export interface BrowserStorageUsage {
  bytes: number;
  items: BrowserStorageItem[];
}

const LABELS: Record<string, string> = {
  [LLM_SETTINGS_KEY]: "Writing model",
  [PIPELINE_SETTINGS_KEY]: "Search and file storage",
  [TOKEN_USAGE_KEY]: "Token totals",
  [THEME_KEY]: "Appearance",
};

function utf16Bytes(value: string): number {
  return value.length * 2;
}

function itemBytes(key: string, value: string): number {
  return utf16Bytes(key) + utf16Bytes(value);
}

export function listBrowserStorageKeys(): string[] {
  if (typeof localStorage === "undefined") return [];
  const keys: string[] = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key?.startsWith(BROWSER_STORAGE_PREFIX)) keys.push(key);
  }
  return keys.sort();
}

export function measureBrowserStorage(): BrowserStorageUsage {
  try {
    const items = listBrowserStorageKeys().map((key) => {
      const value = localStorage.getItem(key) ?? "";
      return {
        key,
        label: LABELS[key] ?? key.replace(BROWSER_STORAGE_PREFIX, ""),
        bytes: itemBytes(key, value),
      };
    });
    return {
      bytes: items.reduce((total, item) => total + item.bytes, 0),
      items,
    };
  } catch {
    return { bytes: 0, items: [] };
  }
}

export function clearBrowserStorage(): BrowserStorageUsage {
  try {
    for (const key of listBrowserStorageKeys()) {
      localStorage.removeItem(key);
    }
  } catch {
    // Keep going so the UI can still reset in-memory state.
  }
  notifySettingsChanged();
  notifyBrowserStorageChanged();
  window.dispatchEvent(new Event("doc-intelligence:tokens"));
  return measureBrowserStorage();
}

export function formatStorageBytes(bytes: number): string {
  const value = Math.max(0, Math.round(Number.isFinite(bytes) ? bytes : 0));
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
