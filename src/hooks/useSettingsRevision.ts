import { useEffect, useState } from "react";
import { SETTINGS_EVENT } from "../lib/settingsEvents";

export function useSettingsRevision(): number {
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const bump = () => setRevision((current) => current + 1);
    window.addEventListener(SETTINGS_EVENT, bump);
    window.addEventListener("storage", bump);
    return () => {
      window.removeEventListener(SETTINGS_EVENT, bump);
      window.removeEventListener("storage", bump);
    };
  }, []);

  return revision;
}
