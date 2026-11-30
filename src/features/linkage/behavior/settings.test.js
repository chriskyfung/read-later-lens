// @vitest-environment jsdom

/** @fileoverview Tests for linkage view settings: defaults, clamp rules,
 * field metadata, and the localStorage load/save roundtrip. */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  clampSettings,
  createDefaultSettings,
  DEFAULT_LINKAGE_SETTINGS,
  SETTINGS_FIELDS,
} from './settings.js';
import {
  loadSettings,
  saveSettings,
  resetSettings,
  SETTINGS_STORAGE_KEY,
} from './settingsStorage.js';

/** A minimal localStorage double. */
function installLocalStorage() {
  const store = new Map();
  const ls = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    get: () => ls,
  });
  return store;
}

beforeEach(() => {
  installLocalStorage();
  window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
});

afterEach(() => {
  window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
});

describe('defaults', () => {
  it('exposes frozen defaults matching the source constants', () => {
    expect(DEFAULT_LINKAGE_SETTINGS.maxNodes).toBe(50);
    expect(DEFAULT_LINKAGE_SETTINGS.maxLinkStroke).toBe(8);
    expect(DEFAULT_LINKAGE_SETTINGS.nodeLabelChars).toBe(10);
    expect(DEFAULT_LINKAGE_SETTINGS.linkThreshold).toBe(0.15);
    expect(DEFAULT_LINKAGE_SETTINGS.weighting).toBe('tf');
    expect(DEFAULT_LINKAGE_SETTINGS.showNodeLabels).toBe(true);
    expect(Object.isFrozen(DEFAULT_LINKAGE_SETTINGS)).toBe(true);
  });

  it('createDefaultSettings returns a mutable copy', () => {
    const s = createDefaultSettings();
    expect(s).toEqual(DEFAULT_LINKAGE_SETTINGS);
    expect(s).not.toBe(DEFAULT_LINKAGE_SETTINGS);
    s.maxNodes = 999;
    expect(DEFAULT_LINKAGE_SETTINGS.maxNodes).toBe(50);
  });
});

describe('SETTINGS_FIELDS', () => {
  it('covers every settings key exactly once', () => {
    const keys = SETTINGS_FIELDS.map((f) => f.key);
    expect(keys.sort()).toEqual([
      'linkThreshold',
      'maxLinkStroke',
      'maxNodes',
      'nodeLabelChars',
      'showNodeLabels',
      'weighting',
    ]);
  });

  it('ranges match clamp bounds', () => {
    const byKey = Object.fromEntries(SETTINGS_FIELDS.map((f) => [f.key, f]));
    expect(byKey.maxNodes.max).toBe(1000);
    expect(byKey.maxLinkStroke.max).toBe(16);
    expect(byKey.nodeLabelChars.min).toBe(10);
    expect(byKey.nodeLabelChars.max).toBe(100);
    expect(byKey.linkThreshold.min).toBe(0.05);
    expect(byKey.linkThreshold.max).toBe(0.5);
    expect(byKey.showNodeLabels.control).toBe('toggle');
    expect(byKey.weighting.control).toBe('toggle');
  });
});

describe('clampSettings', () => {
  it('returns defaults for empty or non-object input', () => {
    expect(clampSettings()).toEqual(DEFAULT_LINKAGE_SETTINGS);
    expect(clampSettings(null)).toEqual(DEFAULT_LINKAGE_SETTINGS);
    expect(clampSettings('nope')).toEqual(DEFAULT_LINKAGE_SETTINGS);
    expect(clampSettings({})).toEqual(DEFAULT_LINKAGE_SETTINGS);
  });

  it('drops unknown keys', () => {
    const out = clampSettings({ maxNodes: 60, bogus: 123, another: 'x' });
    expect(out.maxNodes).toBe(60);
    expect(out.bogus).toBeUndefined();
    expect(out.another).toBeUndefined();
  });

  it('clamps maxNodes to [1, 1000]', () => {
    expect(clampSettings({ maxNodes: 0 }).maxNodes).toBe(1);
    expect(clampSettings({ maxNodes: 1 }).maxNodes).toBe(1);
    expect(clampSettings({ maxNodes: 1000 }).maxNodes).toBe(1000);
    expect(clampSettings({ maxNodes: 1001 }).maxNodes).toBe(1000);
    expect(clampSettings({ maxNodes: -5 }).maxNodes).toBe(1);
  });
  describe('localStorage persistence', () => {
    it('roundtrips settings through load/save', () => {
      const original = {
        maxNodes: 250,
        maxLinkStroke: 12,
        nodeLabelChars: 40,
        linkThreshold: 0.3,
        weighting: 'tfidf',
        showNodeLabels: false,
      };
      saveSettings(original);
      const loaded = loadSettings();
      expect(loaded).toEqual(original);
    });

    it('clamps persisted values on load', () => {
      window.localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify({ maxNodes: 9999, maxLinkStroke: 99 }),
      );
      const loaded = loadSettings();
      expect(loaded.maxNodes).toBe(1000);
      expect(loaded.maxLinkStroke).toBe(16);
    });

    it('falls back to defaults on malformed JSON', () => {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, '{not json');
      expect(loadSettings()).toEqual(DEFAULT_LINKAGE_SETTINGS);
    });

    it('falls back to defaults when localStorage is unavailable', () => {
      const original = window.localStorage;
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get: () => {
          throw new Error('QuotaExceededError');
        },
      });
      try {
        expect(loadSettings()).toEqual(DEFAULT_LINKAGE_SETTINGS);
        expect(() => saveSettings({ maxNodes: 10 })).not.toThrow();
      } finally {
        Object.defineProperty(window, 'localStorage', {
          configurable: true,
          get: () => original,
        });
      }
    });

    it('resetSettings writes defaults and returns them', () => {
      saveSettings({ maxNodes: 500 });
      const reset = resetSettings();
      expect(reset).toEqual(DEFAULT_LINKAGE_SETTINGS);
      expect(loadSettings()).toEqual(DEFAULT_LINKAGE_SETTINGS);
    });
  });

  it('clamps maxLinkStroke to [1, 16]', () => {
    expect(clampSettings({ maxLinkStroke: 0 }).maxLinkStroke).toBe(1);
    expect(clampSettings({ maxLinkStroke: 1 }).maxLinkStroke).toBe(1);
    expect(clampSettings({ maxLinkStroke: 16 }).maxLinkStroke).toBe(16);
    expect(clampSettings({ maxLinkStroke: 17 }).maxLinkStroke).toBe(16);
  });

  it('clamps nodeLabelChars to [10, 100]', () => {
    expect(clampSettings({ nodeLabelChars: 9 }).nodeLabelChars).toBe(10);
    expect(clampSettings({ nodeLabelChars: 100 }).nodeLabelChars).toBe(100);
    expect(clampSettings({ nodeLabelChars: 101 }).nodeLabelChars).toBe(100);
  });

  it('clamps linkThreshold to [0.05, 0.5]', () => {
    expect(clampSettings({ linkThreshold: 0.01 }).linkThreshold).toBe(0.05);
    expect(clampSettings({ linkThreshold: 0.5 }).linkThreshold).toBe(0.5);
    expect(clampSettings({ linkThreshold: 0.51 }).linkThreshold).toBe(0.5);
  });

  it('coerces weighting to tf or tfidf', () => {
    expect(clampSettings({ weighting: 'tfidf' }).weighting).toBe('tfidf');
    expect(clampSettings({ weighting: 'tf' }).weighting).toBe('tf');
    expect(clampSettings({ weighting: 'bogus' }).weighting).toBe('tf');
    expect(clampSettings({ weighting: undefined }).weighting).toBe('tf');
  });

  it('coerces showNodeLabels to boolean and keeps other keys intact', () => {
    const out = clampSettings({ showNodeLabels: 'yes', maxNodes: 70 });
    expect(out.showNodeLabels).toBe(true);
    expect(out.maxNodes).toBe(70);
    const off = clampSettings({ showNodeLabels: 0 });
    expect(off.showNodeLabels).toBe(false);
  });

  it('keeps unspecified keys at their defaults', () => {
    const out = clampSettings({ maxNodes: 3 });
    expect(out.maxNodes).toBe(3);
    expect(out.maxLinkStroke).toBe(DEFAULT_LINKAGE_SETTINGS.maxLinkStroke);
    expect(out.linkThreshold).toBe(DEFAULT_LINKAGE_SETTINGS.linkThreshold);
  });
});
