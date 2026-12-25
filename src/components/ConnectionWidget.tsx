import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, Database, HardDrive, PlugZap } from "lucide-react";
import { checkHealth, getLocalStorageStats } from "../api";
import { useBrowserStorage } from "../hooks/useBrowserStorage";
import { formatStorageBytes } from "../lib/browserStorage";
import { formatCompact } from "../lib/formatCompact";
import { loadLlmSettings, type LlmSettings } from "../lib/llmSettings";
import {
  loadPipelineSettings,
  pipelineSummary,
  type PipelineSettings,
} from "../lib/pipelineSettings";
import { SETTINGS_EVENT } from "../lib/settingsEvents";
import {
  loadTokenTotals,
  TOKEN_USAGE_EVENT,
  type TokenTotals,
} from "../lib/tokenUsage";
import type { HealthResponse, LocalStorageStats } from "../types";

function llmLabel(settings: LlmSettings): string {
  if (!settings.model.trim()) return "Writing model not set";
  if (settings.mode === "local") return `Local model · ${settings.model}`;
  const provider = settings.provider === "anthropic" ? "Anthropic" : "OpenAI";
  return `${provider} · ${settings.model}`;
}

export default function ConnectionWidget() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const [llm, setLlm] = useState<LlmSettings>(() => loadLlmSettings());
  const [pipeline, setPipeline] = useState<PipelineSettings>(() =>
    loadPipelineSettings(),
  );
  const [tokens, setTokens] = useState<TokenTotals>(() => loadTokenTotals());
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [localStats, setLocalStats] = useState<LocalStorageStats | null>(null);
  const browserStorage = useBrowserStorage();

  useEffect(() => {
    const sync = () => {
      setLlm(loadLlmSettings());
      setPipeline(loadPipelineSettings());
      setTokens(loadTokenTotals());
    };
    window.addEventListener(SETTINGS_EVENT, sync);
    window.addEventListener(TOKEN_USAGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SETTINGS_EVENT, sync);
      window.removeEventListener(TOKEN_USAGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const ping = async () => {
      try {
        const next = await checkHealth();
        if (!cancelled) {
          setHealth(next);
          setHealthError(false);
        }
      } catch {
        if (!cancelled) {
          setHealth(null);
          setHealthError(true);
        }
      }
    };
    const loadLocal = async () => {
      try {
        const stats = await getLocalStorageStats();
        if (!cancelled) setLocalStats(stats);
      } catch {
        if (!cancelled) setLocalStats(null);
      }
    };
    void ping();
    void loadLocal();
    const timer = window.setInterval(() => {
      void ping();
      void loadLocal();
    }, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const summary = pipelineSummary(pipeline);
  const dbReady = health?.DatabaseReady ?? false;
  const dbLabel = healthError
    ? "Server offline"
    : dbReady
      ? "Database ready"
      : "Database waiting";

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className="inline-flex max-w-[11rem] items-center gap-2 rounded-xl border border-border bg-surface-tint px-2.5 py-1.5 text-left sm:max-w-none"
        aria-expanded={open}
        aria-label="Connection and token usage"
        onClick={() => setOpen((current) => !current)}
      >
        <span
          className={`h-2 w-2 shrink-0 rounded-full ${
            healthError ? "bg-danger" : dbReady ? "bg-success" : "bg-warning"
          }`}
          aria-hidden="true"
        />
        <span className="min-w-0">
          <span className="block truncate text-[11px] font-medium text-ink">
            {llm.mode === "local" ? "Local" : "API"} · {formatCompact(tokens.sent)}↑{" "}
            {formatCompact(tokens.received)}↓
          </span>
        </span>
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(20rem,calc(100vw-1.5rem))] rounded-xl border border-border bg-surface-raised p-3 shadow-lg">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink">Connections</p>
            <Link
              to="/settings"
              className="text-xs font-medium text-primary underline"
              onClick={() => setOpen(false)}
            >
              Settings
            </Link>
          </div>

          <dl className="space-y-2 text-xs">
            <div className="flex items-start gap-2">
              <PlugZap className="mt-0.5 h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <div>
                <dt className="text-muted">Writing model</dt>
                <dd className="font-medium text-ink">{llmLabel(llm)}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Activity className="mt-0.5 h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <div>
                <dt className="text-muted">Search</dt>
                <dd className="font-medium text-ink">{summary.embeddings}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <HardDrive className="mt-0.5 h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <div>
                <dt className="text-muted">Files</dt>
                <dd className="font-medium text-ink">{summary.storage}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Database className="mt-0.5 h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <div>
                <dt className="text-muted">Database</dt>
                <dd className="font-medium text-ink">{dbLabel}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <HardDrive className="mt-0.5 h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <div>
                <dt className="text-muted">This browser</dt>
                <dd className="font-medium text-ink">
                  {formatStorageBytes(browserStorage.bytes)}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <HardDrive className="mt-0.5 h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <div>
                <dt className="text-muted">Local files</dt>
                <dd className="font-medium text-ink">
                  {localStats
                    ? formatStorageBytes(localStats.TotalBytes ?? 0)
                    : "—"}
                </dd>
              </div>
            </div>
          </dl>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-border bg-surface-tint px-3 py-2 text-center">
              <p className="text-lg font-semibold tabular-nums text-ink">
                {formatCompact(tokens.sent)}
              </p>
              <p className="text-[11px] text-muted">Sent</p>
            </div>
            <div className="rounded-lg border border-border bg-surface-tint px-3 py-2 text-center">
              <p className="text-lg font-semibold tabular-nums text-ink">
                {formatCompact(tokens.received)}
              </p>
              <p className="text-[11px] text-muted">Received</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
