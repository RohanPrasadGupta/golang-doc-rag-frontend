import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  loadPipelineSettings,
  pipelineSummary,
  type PipelineSettings,
} from "../lib/pipelineSettings";
import { SETTINGS_EVENT } from "../lib/settingsEvents";

export default function PipelineBanner({ area }: { area: string }) {
  const [settings, setSettings] = useState<PipelineSettings>(() =>
    loadPipelineSettings(),
  );

  useEffect(() => {
    const sync = () => setSettings(loadPipelineSettings());
    window.addEventListener(SETTINGS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SETTINGS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const summary = pipelineSummary(settings);

  return (
    <div className="rounded-xl border border-border bg-surface-tint px-3 py-2">
      <p className="text-xs text-muted">
        {area}: {summary.embeddings} · {summary.storage}
      </p>
      <Link to="/settings" className="text-xs font-semibold text-primary">
        Change search and storage
      </Link>
    </div>
  );
}
