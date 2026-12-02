/** @fileoverview Persistence for word-cloud view settings (localStorage).
 *
 * Settings are a UI preference, not bookmark data, so they live in
 * localStorage rather than the IndexedDB bookmark store. localStorage is
 * guarded: in private browsing or jsdom it may be unavailable, in which case
 * calls fall back silently to defaults and the settings stay session-only.
 */

import { clampSettings, createDefaultSettings, DEFAULT_WORDCLOUD_SETTINGS } from './settings.js';

/** localStorage key for the word-cloud view settings. */
export const SETTINGS_STORAGE_KEY = 'rll.wordcloudSettings';

/** @returns {boolean} Whether localStorage is usable in this environment. */
function storageAvailable() {
  try {
    const store = globalThis.window?.localStorage;
    if (!store) return false;
    const key = '__rll_storage_probe__';
    store.setItem(key, key);
    store.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * Read persisted word-cloud settings, clamped to valid values.
 * @returns {import('./settings.js').WordCloudSettings}
 */
export function loadSettings() {
  if (!storageAvailable()) return createDefaultSettings();
  try {
    const raw = globalThis.window?.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return createDefaultSettings();
    const parsed = JSON.parse(raw);
    return clampSettings(parsed);
  } catch {
    // Malformed JSON or a shape from a future version: fall back to defaults
    // rather than breaking the cloud render.
    return createDefaultSettings();
  }
}

/**
 * Persist word-cloud settings, clamped before writing. Swallows storage errors
 * (quota, private mode) so a settings change never blocks the cloud render.
 * @param {import('./settings.js').WordCloudSettings} settings
 */
export function saveSettings(settings) {
  if (!storageAvailable()) return;
  try {
    globalThis.window?.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify(clampSettings(settings)),
    );
  } catch {
    // Best-effort persistence only.
  }
}

/** Reset persisted settings to the defaults and return them. */
export function resetSettings() {
  saveSettings(DEFAULT_WORDCLOUD_SETTINGS);
  return createDefaultSettings();
}
