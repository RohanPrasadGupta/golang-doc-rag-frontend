export type LlmMode = "online" | "local";
export type LlmProvider = "openai" | "anthropic";

export interface LlmSettings {
  mode: LlmMode;
  provider: LlmProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export const LLM_SETTINGS_KEY = "doc-intelligence.llm-settings";

export const DEFAULT_ONLINE_OPENAI_URL = "https://api.openai.com/v1";
export const DEFAULT_ONLINE_ANTHROPIC_URL = "https://api.anthropic.com";
export const DEFAULT_LOCAL_URL = "http://localhost:11434/v1";

export const EMPTY_LLM_SETTINGS: LlmSettings = {
  mode: "online",
  provider: "openai",
  baseUrl: DEFAULT_ONLINE_OPENAI_URL,
  apiKey: "",
  model: "",
};

export function defaultBaseUrl(mode: LlmMode, provider: LlmProvider): string {
  if (mode === "local") return DEFAULT_LOCAL_URL;
  return provider === "anthropic"
    ? DEFAULT_ONLINE_ANTHROPIC_URL
    : DEFAULT_ONLINE_OPENAI_URL;
}

export function loadLlmSettings(): LlmSettings {
  try {
    const raw = localStorage.getItem(LLM_SETTINGS_KEY);
    if (!raw) return { ...EMPTY_LLM_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<LlmSettings>;
    const mode: LlmMode = parsed.mode === "local" ? "local" : "online";
    const provider: LlmProvider =
      parsed.provider === "anthropic" ? "anthropic" : "openai";
    return {
      mode,
      provider: mode === "local" ? "openai" : provider,
      baseUrl:
        typeof parsed.baseUrl === "string" && parsed.baseUrl.trim()
          ? parsed.baseUrl.trim()
          : defaultBaseUrl(mode, provider),
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      model: typeof parsed.model === "string" ? parsed.model : "",
    };
  } catch {
    return { ...EMPTY_LLM_SETTINGS };
  }
}

export function saveLlmSettings(settings: LlmSettings): void {
  localStorage.setItem(LLM_SETTINGS_KEY, JSON.stringify(settings));
  window.dispatchEvent(new Event("doc-intelligence:settings"));
  window.dispatchEvent(new Event("doc-intelligence:storage"));
}

export function resetLlmSettings(): LlmSettings {
  localStorage.removeItem(LLM_SETTINGS_KEY);
  window.dispatchEvent(new Event("doc-intelligence:settings"));
  window.dispatchEvent(new Event("doc-intelligence:storage"));
  return { ...EMPTY_LLM_SETTINGS };
}

export function validateLlmSettings(
  settings: LlmSettings,
  options: { requireModel?: boolean } = {},
): string | null {
  const requireModel = options.requireModel ?? true;
  if (!settings.baseUrl.trim()) return "Address is required.";
  try {
    const url = new URL(settings.baseUrl.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return "Address must start with http:// or https://.";
    }
  } catch {
    return "Address must be a valid URL.";
  }
  if (settings.mode === "online") {
    if (!settings.provider) return "Provider is required for an online API.";
    if (!settings.apiKey.trim()) return "API key is required for an online API.";
  }
  if (requireModel && !settings.model.trim()) return "Model is required.";
  return null;
}

export function isLlmConfigured(settings: LlmSettings = loadLlmSettings()): boolean {
  return validateLlmSettings(settings) === null;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
