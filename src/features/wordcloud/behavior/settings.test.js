/** Tests for pure word-cloud settings: clamping, labels. */

import { describe, it, expect } from 'vitest';
import {
  clampSettings,
  createDefaultSettings,
  DEFAULT_WORDCLOUD_SETTINGS,
  WEIGHTING_OPTIONS,
  weightingLabel,
  modeLabelText,
  pendingModeLabel,
} from './settings.js';

describe('clampSettings', () => {
  it('returns defaults for undefined input', () => {
    expect(clampSettings()).toEqual({ weighting: 'auto' });
    expect(clampSettings(null)).toEqual({ weighting: 'auto' });
  });

  it('keeps a valid weighting', () => {
    expect(clampSettings({ weighting: 'tfidf' })).toEqual({ weighting: 'tfidf' });
    expect(clampSettings({ weighting: 'tf' })).toEqual({ weighting: 'tf' });
    expect(clampSettings({ weighting: 'auto' })).toEqual({ weighting: 'auto' });
  });

  it('drops unknown keys and falls back to auto on invalid weighting', () => {
    expect(clampSettings({ weighting: 'bogus', extra: 1 })).toEqual({ weighting: 'auto' });
    expect(clampSettings({ weighting: '' })).toEqual({ weighting: 'auto' });
  });

  it('never mutates the frozen defaults', () => {
    const before = { ...DEFAULT_WORDCLOUD_SETTINGS };
    clampSettings({ weighting: 'tfidf' });
    expect(DEFAULT_WORDCLOUD_SETTINGS).toEqual(before);
    expect(Object.isFrozen(DEFAULT_WORDCLOUD_SETTINGS)).toBe(true);
  });
});

describe('createDefaultSettings', () => {
  it('returns a mutable copy of the defaults', () => {
    const s = createDefaultSettings();
    expect(s).toEqual({ weighting: 'auto' });
    s.weighting = 'tfidf';
    expect(s.weighting).toBe('tfidf');
    expect(DEFAULT_WORDCLOUD_SETTINGS.weighting).toBe('auto');
  });
});

describe('WEIGHTING_OPTIONS', () => {
  it('lists auto, tf and tfidf in order', () => {
    expect(WEIGHTING_OPTIONS.map((o) => o.value)).toEqual(['auto', 'tf', 'tfidf']);
    expect(WEIGHTING_OPTIONS).toHaveLength(3);
  });
});

describe('weightingLabel', () => {
  it('maps each value to its label', () => {
    expect(weightingLabel('auto')).toBe('自動');
    expect(weightingLabel('tf')).toBe('純次數');
    expect(weightingLabel('tfidf')).toBe('TF-IDF');
  });
});

describe('modeLabelText', () => {
  it('shows frequency order for tf and down-weighting for tfidf', () => {
    expect(modeLabelText('tf')).toBe('依出現次數排序');
    expect(modeLabelText('tfidf')).toBe('已降低常見詞權重');
    expect(modeLabelText('bogus')).toBe('');
  });
});

describe('pendingModeLabel', () => {
  it('shows a pending state for auto until the worker resolves', () => {
    expect(pendingModeLabel('auto')).toBe('自動判斷中…');
  });

  it('passes tf and tfidf straight through to modeLabelText', () => {
    expect(pendingModeLabel('tf')).toBe(modeLabelText('tf'));
    expect(pendingModeLabel('tfidf')).toBe(modeLabelText('tfidf'));
    expect(pendingModeLabel('tf')).toBe('依出現次數排序');
    expect(pendingModeLabel('tfidf')).toBe('已降低常見詞權重');
  });

  it('yields empty string for an invalid weighting', () => {
    expect(pendingModeLabel('bogus')).toBe('');
  });
});
