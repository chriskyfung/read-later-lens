/**
 * @fileoverview Persistence for linkage view settings (localStorage).
 *
 * Settings are a UI preference, not bookmark data, so they live in
 * localStorage rather than the IndexedDB bookmark store. localStorage is
 * guarded: in private browsing or jsdom it may be unavailable, in which case
 * calls fall back silently to defaults and the settings stay session-only.
 */

import { clampSettings, createDefaultSettings, DEFAULT_LINKAGE_SETTINGS } from './settings.js';

/** localStorage key for the linkage view settings. */
export const SETTINGS_STORAGE_KEY = 'rll.linkageSettings';

/** @returns {boolean} Whether localStorage is usable in this environment. */
function storageAvailable() {
  try {
    const key = '__rll_storage_probe__';
    const store = window.localStorage;
    store.setItem(key, key);
    store.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * Read persisted linkage settings, clamped to valid ranges.
 * @returns {LinkageSettings}
 */
export function loadSettings() {
  if (!storageAvailable()) return createDefaultSettings();
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return createDefaultSettings();
    const parsed = JSON.parse(raw);
    return clampSettings(parsed);
  } catch {
    // Malformed JSON or a shape from a future version: fall back to defaults
    // rather than breaking the graph render.
    return createDefaultSettings();
  }
}

/**
 * Persist linkage settings, clamped before writing. Swallows storage errors
 * (quota, private mode) so a settings change never blocks the graph.
 * @param {LinkageSettings} settings
 */
export function saveSettings(settings) {
  if (!storageAvailable()) return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clampSettings(settings)));
  } catch {
    // Best-effort persistence only.
  }
}

/**
 * Reset persisted settings to the defaults and return them.
 * @returns {LinkageSettings}
 */
export function resetSettings() {
  saveSettings(DEFAULT_LINKAGE_SETTINGS);
  return createDefaultSettings();
}
