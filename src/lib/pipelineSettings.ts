import {
  notifyBrowserStorageChanged,
  notifySettingsChanged,
} from "./settingsEvents";

export type PipelineMode = "local" | "api";
export type EmbeddingProvider = "voyage" | "openai";

export interface PipelineSettings {
  embeddingMode: PipelineMode;
  embeddingProvider: EmbeddingProvider;
  embeddingBaseUrl: string;
  embeddingApiKey: string;
  embeddingModel: string;
  storageMode: PipelineMode;
}

export const PIPELINE_SETTINGS_KEY = "doc-intelligence.pipeline-settings";
export const DEFAULT_LOCAL_EMBED_URL = "http://localhost:11434";
export const DEFAULT_LOCAL_EMBED_MODEL = "nomic-embed-text:latest";
export const DEFAULT_API_EMBED_MODEL = "voyage-4-lite";
export const DEFAULT_OPENAI_EMBED_URL = "https://api.openai.com/v1";
export const DEFAULT_OPENAI_EMBED_MODEL = "text-embedding-3-small";

export const DEFAULT_PIPELINE_SETTINGS: PipelineSettings = {
  embeddingMode: "api",
  embeddingProvider: "voyage",
  embeddingBaseUrl: "",
  embeddingApiKey: "",
  embeddingModel: DEFAULT_API_EMBED_MODEL,
  storageMode: "api",
};

export function loadPipelineSettings(): PipelineSettings {
  try {
    const raw = localStorage.getItem(PIPELINE_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_PIPELINE_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<PipelineSettings>;
    const embeddingMode: PipelineMode =
      parsed.embeddingMode === "local" ? "local" : "api";
    const storageMode: PipelineMode =
      parsed.storageMode === "local" ? "local" : "api";
    const embeddingProvider: EmbeddingProvider =
      parsed.embeddingProvider === "openai" ? "openai" : "voyage";
    return {
      embeddingMode,
      embeddingProvider,
      embeddingBaseUrl:
        typeof parsed.embeddingBaseUrl === "string"
          ? parsed.embeddingBaseUrl.trim()
          : embeddingMode === "local"
            ? DEFAULT_LOCAL_EMBED_URL
            : "",
      embeddingApiKey:
        typeof parsed.embeddingApiKey === "string" ? parsed.embeddingApiKey : "",
      embeddingModel:
        typeof parsed.embeddingModel === "string" && parsed.embeddingModel.trim()
          ? parsed.embeddingModel.trim()
          : embeddingMode === "local"
            ? DEFAULT_LOCAL_EMBED_MODEL
            : embeddingProvider === "openai"
              ? DEFAULT_OPENAI_EMBED_MODEL
              : DEFAULT_API_EMBED_MODEL,
      storageMode,
    };
  } catch {
    return { ...DEFAULT_PIPELINE_SETTINGS };
  }
}

export function savePipelineSettings(settings: PipelineSettings): void {
  localStorage.setItem(PIPELINE_SETTINGS_KEY, JSON.stringify(settings));
  notifySettingsChanged();
  notifyBrowserStorageChanged();
}

export function resetPipelineSettings(): PipelineSettings {
  localStorage.removeItem(PIPELINE_SETTINGS_KEY);
  notifySettingsChanged();
  notifyBrowserStorageChanged();
  return { ...DEFAULT_PIPELINE_SETTINGS };
}

export function validatePipelineSettings(
  settings: PipelineSettings,
): string | null {
  if (settings.embeddingMode === "local") {
    if (!settings.embeddingBaseUrl.trim()) {
      return "Local search address is required.";
    }
    try {
      const url = new URL(settings.embeddingBaseUrl.trim());
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return "Search address must start with http:// or https://.";
      }
    } catch {
      return "Search address must be a valid URL.";
    }
    if (!settings.embeddingModel.trim()) {
      return "Local search model is required.";
    }
  }
  if (
    settings.embeddingMode === "api" &&
    settings.embeddingProvider === "openai"
  ) {
    if (!settings.embeddingApiKey.trim()) {
      return "API key is required for an OpenAI-compatible search API.";
    }
    if (!settings.embeddingModel.trim()) {
      return "Search model is required.";
    }
  }
  return null;
}

export function pipelineHeader(
  settings: PipelineSettings = loadPipelineSettings(),
): string {
  return JSON.stringify({
    embeddingMode: settings.embeddingMode,
    embeddingProvider: settings.embeddingProvider,
    embeddingBaseUrl: settings.embeddingBaseUrl,
    embeddingApiKey: settings.embeddingApiKey,
    embeddingModel: settings.embeddingModel,
    storageMode: settings.storageMode,
  });
}

export function pipelineSummary(settings: PipelineSettings = loadPipelineSettings()): {
  embeddings: string;
  storage: string;
} {
  const embeddings =
    settings.embeddingMode === "local"
      ? `Local search · ${settings.embeddingModel || DEFAULT_LOCAL_EMBED_MODEL}`
      : settings.embeddingProvider === "openai"
        ? `API search · ${settings.embeddingModel || DEFAULT_OPENAI_EMBED_MODEL}`
        : `API search · ${settings.embeddingModel || DEFAULT_API_EMBED_MODEL}`;
  const storage =
    settings.storageMode === "local" ? "Files on this computer" : "Cloud files";
  return { embeddings, storage };
}
