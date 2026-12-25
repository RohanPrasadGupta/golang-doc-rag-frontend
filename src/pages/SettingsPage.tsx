import { useEffect, useMemo, useState } from "react";
import {
  Database,
  HardDrive,
  KeyRound,
  Moon,
  PlugZap,
  RotateCcw,
  Sun,
  Trash2,
} from "lucide-react";
import {
  clearLocalStorage,
  getLocalStorageStats,
  listLlmModels,
  testLlmConnection,
} from "../api";
import SelectField from "../components/SelectField";
import { useTheme } from "../components/ThemeProvider";
import { useBrowserStorage } from "../hooks/useBrowserStorage";
import {
  clearBrowserStorage,
  formatStorageBytes,
} from "../lib/browserStorage";
import { notifySettingsChanged } from "../lib/settingsEvents";
import type { LocalStorageStats } from "../types";
import {
  defaultBaseUrl,
  loadLlmSettings,
  resetLlmSettings,
  saveLlmSettings,
  validateLlmSettings,
  type LlmMode,
  type LlmProvider,
  type LlmSettings,
} from "../lib/llmSettings";
import {
  DEFAULT_API_EMBED_MODEL,
  DEFAULT_LOCAL_EMBED_MODEL,
  DEFAULT_LOCAL_EMBED_URL,
  DEFAULT_OPENAI_EMBED_MODEL,
  DEFAULT_OPENAI_EMBED_URL,
  loadPipelineSettings,
  resetPipelineSettings,
  savePipelineSettings,
  validatePipelineSettings,
  type EmbeddingProvider,
  type PipelineMode,
  type PipelineSettings,
} from "../lib/pipelineSettings";
import { resetTokenTotals } from "../lib/tokenUsage";

export default function SettingsPage() {
  const { theme, setTheme, resetTheme } = useTheme();
  const browserStorage = useBrowserStorage();
  const [settings, setSettings] = useState<LlmSettings>(() => loadLlmSettings());
  const [pipeline, setPipeline] = useState<PipelineSettings>(() =>
    loadPipelineSettings(),
  );
  const [models, setModels] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [localStats, setLocalStats] = useState<LocalStorageStats | null>(null);
  const [localStatsError, setLocalStatsError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState<"browser" | "local" | null>(
    null,
  );
  const [isClearing, setIsClearing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const stats = await getLocalStorageStats();
        if (!cancelled) {
          setLocalStats(stats);
          setLocalStatsError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setLocalStats(null);
          setLocalStatsError(
            err instanceof Error
              ? err.message
              : "Could not measure files kept on this computer.",
          );
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const requiredHint = useMemo(() => {
    if (settings.mode === "local") {
      return "A local model needs an address and a model name. API key is optional.";
    }
    return "An online API needs provider, address, API key, and model.";
  }, [settings.mode]);

  const update = (patch: Partial<LlmSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
    setError(null);
    setStatus(null);
  };

  const updatePipeline = (patch: Partial<PipelineSettings>) => {
    setPipeline((current) => ({ ...current, ...patch }));
    setError(null);
    setStatus(null);
  };

  const handleModeChange = (mode: LlmMode) => {
    const provider = mode === "local" ? "openai" : settings.provider;
    update({
      mode,
      provider,
      baseUrl: defaultBaseUrl(mode, provider),
    });
    setModels([]);
  };

  const handleProviderChange = (provider: LlmProvider) => {
    update({
      provider,
      baseUrl: defaultBaseUrl(settings.mode, provider),
    });
    setModels([]);
  };

  const handleEmbeddingMode = (embeddingMode: PipelineMode) => {
    updatePipeline({
      embeddingMode,
      embeddingBaseUrl:
        embeddingMode === "local" ? DEFAULT_LOCAL_EMBED_URL : "",
      embeddingModel:
        embeddingMode === "local"
          ? DEFAULT_LOCAL_EMBED_MODEL
          : pipeline.embeddingProvider === "openai"
            ? DEFAULT_OPENAI_EMBED_MODEL
            : DEFAULT_API_EMBED_MODEL,
    });
  };

  const handleEmbeddingProvider = (embeddingProvider: EmbeddingProvider) => {
    updatePipeline({
      embeddingProvider,
      embeddingBaseUrl:
        embeddingProvider === "openai" ? DEFAULT_OPENAI_EMBED_URL : "",
      embeddingModel:
        embeddingProvider === "openai"
          ? DEFAULT_OPENAI_EMBED_MODEL
          : DEFAULT_API_EMBED_MODEL,
    });
  };

  const handleSave = () => {
    const pipelineProblem = validatePipelineSettings(pipeline);
    if (pipelineProblem) {
      setError(pipelineProblem);
      return;
    }
    savePipelineSettings(pipeline);
    const llmProblem = validateLlmSettings(settings);
    if (llmProblem) {
      setStatus("Search and storage saved. Finish the writing model fields to save that connection.");
      return;
    }
    saveLlmSettings(settings);
    setStatus("Settings saved in this browser.");
  };

  const handleReset = () => {
    const nextLlm = resetLlmSettings();
    const nextPipeline = resetPipelineSettings();
    resetTokenTotals();
    setSettings(nextLlm);
    setPipeline(nextPipeline);
    setModels([]);
    setError(null);
    setStatus("Settings and token totals were reset.");
  };

  const handleClearBrowser = () => {
    clearBrowserStorage();
    resetTheme();
    setSettings(loadLlmSettings());
    setPipeline(loadPipelineSettings());
    setModels([]);
    setConfirmClear(null);
    setError(null);
    setStatus("Browser data for this app was cleared.");
  };

  const handleClearLocal = async () => {
    setIsClearing(true);
    setError(null);
    try {
      const stats = await clearLocalStorage();
      setLocalStats(stats);
      setConfirmClear(null);
      notifySettingsChanged();
      setStatus("Files kept on this computer were cleared.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not clear files kept on this computer.",
      );
    } finally {
      setIsClearing(false);
    }
  };

  const handleLoadModels = async () => {
    const problem = validateLlmSettings(settings, { requireModel: false });
    if (problem) {
      setError(problem);
      return;
    }
    setIsLoadingModels(true);
    setError(null);
    try {
      const next = await listLlmModels(settings);
      setModels(next);
      if (next.length === 0) {
        setStatus("The server returned no models. Enter a model name manually.");
      } else {
        if (!settings.model && next[0]) {
          setSettings((current) => ({ ...current, model: next[0] }));
        }
        setStatus(`Loaded ${next.length} model${next.length === 1 ? "" : "s"}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load models.");
    } finally {
      setIsLoadingModels(false);
    }
  };

  const handleTest = async () => {
    const problem = validateLlmSettings(settings);
    if (problem) {
      setError(problem);
      return;
    }
    setIsTesting(true);
    setError(null);
    try {
      const result = await testLlmConnection(settings);
      saveLlmSettings(settings);
      setStatus(result.Message || "Connection succeeded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed.");
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-4 overflow-y-auto pb-2">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="mt-1 text-sm text-muted">
          Choose how files are searched, where they are kept, and which writing
          model to use. These choices stay in this browser until you reset them.
        </p>
      </div>

      <section className="space-y-4 rounded-2xl border border-border bg-surface-raised p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-ink">
          {theme === "dark" ? (
            <Moon className="h-4 w-4 text-primary" aria-hidden="true" />
          ) : (
            <Sun className="h-4 w-4 text-primary" aria-hidden="true" />
          )}
          Appearance
        </div>
        <p className="text-xs text-muted">
          Choose the day theme or the dark theme for the whole app.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              ["light", "Day", Sun],
              ["dark", "Dark", Moon],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              className={[
                "flex items-center gap-2 rounded-xl border px-3 py-2 text-sm",
                theme === value
                  ? "border-primary bg-primary-muted text-primary"
                  : "border-border text-ink-soft",
              ].join(" ")}
              aria-pressed={theme === value}
              onClick={() => setTheme(value)}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-surface-raised p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-ink">
          <Database className="h-4 w-4 text-primary" aria-hidden="true" />
          Documents, resumes, and job applications
        </div>
        <p className="text-xs text-muted">
          Search can use a local model or an online API. Files can stay on this
          computer or in the cloud. Application records stay in the app database.
        </p>

        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="section-label mb-1">Search method</legend>
          {(
            [
              ["local", "Local search model"],
              ["api", "Search API"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={[
                "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm",
                pipeline.embeddingMode === value
                  ? "border-primary bg-primary-muted text-primary"
                  : "border-border text-ink-soft",
              ].join(" ")}
            >
              <input
                type="radio"
                name="embedding-mode"
                checked={pipeline.embeddingMode === value}
                onChange={() => handleEmbeddingMode(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>

        {pipeline.embeddingMode === "api" && (
          <label className="block space-y-1.5">
            <span className="section-label">Search provider</span>
            <SelectField
              value={pipeline.embeddingProvider}
              ariaLabel="Search provider"
              options={[
                { value: "voyage", label: "Voyage" },
                { value: "openai", label: "OpenAI-compatible" },
              ]}
              onChange={(value) =>
                handleEmbeddingProvider(value as EmbeddingProvider)
              }
            />
          </label>
        )}

        {(pipeline.embeddingMode === "local" ||
          pipeline.embeddingProvider === "openai") && (
          <label className="block space-y-1.5">
            <span className="section-label">Search address</span>
            <input
              className="input-field"
              value={pipeline.embeddingBaseUrl}
              onChange={(event) =>
                updatePipeline({ embeddingBaseUrl: event.target.value })
              }
              placeholder={
                pipeline.embeddingMode === "local"
                  ? DEFAULT_LOCAL_EMBED_URL
                  : DEFAULT_OPENAI_EMBED_URL
              }
            />
          </label>
        )}

        {pipeline.embeddingMode === "api" &&
          pipeline.embeddingProvider === "openai" && (
            <label className="block space-y-1.5">
              <span className="section-label">Search API key</span>
              <input
                className="input-field"
                type="password"
                autoComplete="off"
                value={pipeline.embeddingApiKey}
                onChange={(event) =>
                  updatePipeline({ embeddingApiKey: event.target.value })
                }
              />
            </label>
          )}

        <label className="block space-y-1.5">
          <span className="section-label">Search model</span>
          <input
            className="input-field"
            value={pipeline.embeddingModel}
            onChange={(event) =>
              updatePipeline({ embeddingModel: event.target.value })
            }
            placeholder={
              pipeline.embeddingMode === "local"
                ? DEFAULT_LOCAL_EMBED_MODEL
                : DEFAULT_API_EMBED_MODEL
            }
          />
        </label>

        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="section-label mb-1">Where to keep files</legend>
          {(
            [
              ["local", "This computer"],
              ["api", "Cloud"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={[
                "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm",
                pipeline.storageMode === value
                  ? "border-primary bg-primary-muted text-primary"
                  : "border-border text-ink-soft",
              ].join(" ")}
            >
              <input
                type="radio"
                name="storage-mode"
                checked={pipeline.storageMode === value}
                onChange={() => updatePipeline({ storageMode: value })}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <p className="flex items-start gap-2 text-xs text-muted">
          <HardDrive className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          This computer keeps PDFs on the app server and searches them locally.
          Cloud storage uses S3 and Pinecone.
        </p>
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-surface-raised p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-ink">
          <HardDrive className="h-4 w-4 text-primary" aria-hidden="true" />
          Saved data
        </div>
        <p className="text-xs text-muted">
          This app keeps settings, keys, token totals, and appearance in this
          browser. Files set to this computer are kept on the app server disk.
          Clearing removes that saved data for real.
        </p>

        <div className="rounded-xl border border-border bg-surface-tint px-3 py-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-ink">This browser</p>
              <p className="mt-0.5 text-xs text-muted">
                {browserStorage.items.length === 0
                  ? "Nothing saved yet."
                  : `${browserStorage.items.length} saved item${browserStorage.items.length === 1 ? "" : "s"}`}
              </p>
            </div>
            <p className="text-lg font-semibold tabular-nums text-ink">
              {formatStorageBytes(browserStorage.bytes)}
            </p>
          </div>
          {browserStorage.items.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-muted">
              {browserStorage.items.map((item) => (
                <li key={item.key} className="flex justify-between gap-3">
                  <span>{item.label}</span>
                  <span className="tabular-nums">{formatStorageBytes(item.bytes)}</span>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="btn-secondary mt-3"
            onClick={() => setConfirmClear("browser")}
            disabled={browserStorage.items.length === 0}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear browser data
          </button>
        </div>

        <div className="rounded-xl border border-border bg-surface-tint px-3 py-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-ink">Files on this computer</p>
              <p className="mt-0.5 text-xs text-muted">
                {localStatsError
                  ? localStatsError
                  : localStats
                    ? `${localStats.FileCount ?? 0} file${(localStats.FileCount ?? 0) === 1 ? "" : "s"} · ${localStats.Documents ?? 0} document${(localStats.Documents ?? 0) === 1 ? "" : "s"} · ${localStats.Resumes ?? 0} resume${(localStats.Resumes ?? 0) === 1 ? "" : "s"}`
                    : "Measuring…"}
              </p>
            </div>
            <p className="text-lg font-semibold tabular-nums text-ink">
              {localStats ? formatStorageBytes(localStats.TotalBytes ?? 0) : "—"}
            </p>
          </div>
          {localStats && (
            <ul className="mt-3 space-y-1 text-xs text-muted">
              <li className="flex justify-between gap-3">
                <span>PDF files</span>
                <span className="tabular-nums">
                  {formatStorageBytes(localStats.FileBytes ?? 0)}
                </span>
              </li>
              <li className="flex justify-between gap-3">
                <span>Search index</span>
                <span className="tabular-nums">
                  {formatStorageBytes(localStats.VectorBytes ?? 0)}
                </span>
              </li>
            </ul>
          )}
          <button
            type="button"
            className="btn-secondary mt-3"
            onClick={() => setConfirmClear("local")}
            disabled={!localStats || (localStats.TotalBytes ?? 0) === 0}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear local files
          </button>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-surface-raised p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-ink">
          <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
          Writing model
        </div>
        <p className="text-xs text-muted">{requiredHint}</p>

        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="section-label mb-1">Writing source</legend>
          {(
            [
              ["online", "Online API"],
              ["local", "Local model"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={[
                "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm",
                settings.mode === value
                  ? "border-primary bg-primary-muted text-primary"
                  : "border-border text-ink-soft",
              ].join(" ")}
            >
              <input
                type="radio"
                name="llm-mode"
                checked={settings.mode === value}
                onChange={() => handleModeChange(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>

        {settings.mode === "online" && (
          <label className="block space-y-1.5">
            <span className="section-label">Provider</span>
            <SelectField
              value={settings.provider}
              ariaLabel="Writing provider"
              options={[
                { value: "openai", label: "OpenAI-compatible" },
                { value: "anthropic", label: "Anthropic" },
              ]}
              onChange={(value) => handleProviderChange(value as LlmProvider)}
            />
          </label>
        )}

        <label className="block space-y-1.5">
          <span className="section-label">Address</span>
          <input
            className="input-field"
            value={settings.baseUrl}
            onChange={(event) => update({ baseUrl: event.target.value })}
            placeholder={
              settings.mode === "local"
                ? "http://localhost:11434/v1"
                : "https://api.openai.com/v1"
            }
          />
        </label>

        <label className="block space-y-1.5">
          <span className="section-label">
            API key {settings.mode === "local" ? "(optional)" : ""}
          </span>
          <input
            className="input-field"
            type="password"
            autoComplete="off"
            value={settings.apiKey}
            onChange={(event) => update({ apiKey: event.target.value })}
            placeholder={settings.mode === "local" ? "Optional" : "Required"}
          />
        </label>

        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <label className="block space-y-1.5">
            <span className="section-label">Model name</span>
            {models.length > 0 ? (
              <SelectField
                value={settings.model}
                ariaLabel="Writing model"
                options={[
                  { value: "", label: "Select a model" },
                  ...models.map((model) => ({ value: model, label: model })),
                ]}
                onChange={(model) => update({ model })}
              />
            ) : (
              <input
                className="input-field"
                value={settings.model}
                onChange={(event) => update({ model: event.target.value })}
                placeholder="llama3.2 or gpt-4o-mini"
              />
            )}
          </label>
          <button
            type="button"
            className="btn-secondary self-end"
            onClick={() => void handleLoadModels()}
            disabled={isLoadingModels}
          >
            {isLoadingModels ? "Loading…" : "Load models"}
          </button>
        </div>

        {models.length > 0 && (
          <label className="block space-y-1.5">
            <span className="section-label">Or type a model name</span>
            <input
              className="input-field"
              value={settings.model}
              onChange={(event) => update({ model: event.target.value })}
            />
          </label>
        )}
      </section>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {status && (
        <p role="status" className="text-sm text-success">
          {status}
        </p>
      )}

      <div className="flex flex-wrap gap-2 pb-2">
        <button type="button" className="btn-primary" onClick={handleSave}>
          Save settings
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => void handleTest()}
          disabled={isTesting}
        >
          <PlugZap className="h-4 w-4" aria-hidden="true" />
          {isTesting ? "Testing…" : "Test connection"}
        </button>
        <button type="button" className="btn-secondary" onClick={handleReset}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset settings
        </button>
      </div>

      {confirmClear && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center"
          role="presentation"
          onClick={() => {
            if (!isClearing) setConfirmClear(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="clear-storage-title"
            className="w-full max-w-sm rounded-2xl border border-border bg-surface-raised p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <h2
              id="clear-storage-title"
              className="text-base font-semibold text-ink"
            >
              {confirmClear === "browser"
                ? "Clear browser data?"
                : "Clear local files?"}
            </h2>
            <p className="mt-2 text-sm text-muted">
              {confirmClear === "browser"
                ? "This removes saved settings, keys, token totals, and appearance from this browser."
                : "This deletes PDFs, resumes, and search data kept on this computer. Cloud files stay as they are."}
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setConfirmClear(null)}
                disabled={isClearing}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                disabled={isClearing}
                onClick={() => {
                  if (confirmClear === "browser") handleClearBrowser();
                  else void handleClearLocal();
                }}
              >
                {isClearing ? "Clearing…" : "Clear"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
