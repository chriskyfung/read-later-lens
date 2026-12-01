/** Tests for word-cloud settings persistence (localStorage, best-effort). */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  loadSettings,
  saveSettings,
  resetSettings,
  SETTINGS_STORAGE_KEY,
} from './settingsStorage.js';

let storage;

function installLocalStorage() {
  storage = {};
  globalThis.window = {
    localStorage: {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => {
        storage[k] = String(v);
      },
      removeItem: (k) => {
        delete storage[k];
      },
    },
  };
}

beforeEach(() => {
  installLocalStorage();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  delete globalThis.window;
  vi.restoreAllMocks();
});

const W = () => globalThis.window.localStorage;

describe('loadSettings', () => {
  it('returns defaults when nothing is persisted', () => {
    expect(loadSettings()).toEqual({ weighting: 'auto' });
  });

  it('round-trips a persisted setting', () => {
    saveSettings({ weighting: 'tfidf' });
    expect(loadSettings()).toEqual({ weighting: 'tfidf' });
  });

  it('clamps a persisted value to a valid weighting', () => {
    W().setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ weighting: 'bogus' }));
    expect(loadSettings()).toEqual({ weighting: 'auto' });
  });

  it('falls back to defaults on malformed JSON', () => {
    W().setItem(SETTINGS_STORAGE_KEY, 'not-json');
    expect(loadSettings()).toEqual({ weighting: 'auto' });
  });

  it('stays session-only when localStorage is unavailable', () => {
    delete globalThis.window;
    expect(loadSettings()).toEqual({ weighting: 'auto' });
    // saveSettings must not throw.
    expect(() => saveSettings({ weighting: 'tf' })).not.toThrow();
  });
});

describe('saveSettings', () => {
  it('writes clamped JSON to localStorage', () => {
    saveSettings({ weighting: 'tf' });
    const raw = W().getItem(SETTINGS_STORAGE_KEY);
    expect(JSON.parse(raw)).toEqual({ weighting: 'tf' });
    expect(storage[SETTINGS_STORAGE_KEY]).toBe(raw);
  });
});

describe('resetSettings', () => {
  it('resets to defaults and returns them', () => {
    saveSettings({ weighting: 'tfidf' });
    const out = resetSettings();
    expect(out).toEqual({ weighting: 'auto' });
    expect(loadSettings()).toEqual({ weighting: 'auto' });
  });
});

describe('SETTINGS_STORAGE_KEY', () => {
  it('is a namespaced key', () => {
    expect(SETTINGS_STORAGE_KEY).toBe('rll.wordcloudSettings');
  });
});
