export const SETTINGS_EVENT = "doc-intelligence:settings";
export const BROWSER_STORAGE_EVENT = "doc-intelligence:storage";

export function notifySettingsChanged(): void {
  window.dispatchEvent(new Event(SETTINGS_EVENT));
}

export function notifyBrowserStorageChanged(): void {
  window.dispatchEvent(new Event(BROWSER_STORAGE_EVENT));
}
