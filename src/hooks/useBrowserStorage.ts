import { useEffect, useState } from "react";
import {
  BROWSER_STORAGE_EVENT,
  measureBrowserStorage,
  type BrowserStorageUsage,
} from "../lib/browserStorage";
import { SETTINGS_EVENT } from "../lib/settingsEvents";
import { TOKEN_USAGE_EVENT } from "../lib/tokenUsage";

export function useBrowserStorage(): BrowserStorageUsage {
  const [usage, setUsage] = useState<BrowserStorageUsage>(() =>
    measureBrowserStorage(),
  );

  useEffect(() => {
    const sync = () => setUsage(measureBrowserStorage());
    window.addEventListener(BROWSER_STORAGE_EVENT, sync);
    window.addEventListener(SETTINGS_EVENT, sync);
    window.addEventListener(TOKEN_USAGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(BROWSER_STORAGE_EVENT, sync);
      window.removeEventListener(SETTINGS_EVENT, sync);
      window.removeEventListener(TOKEN_USAGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return usage;
}
