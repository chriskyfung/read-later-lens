/** @fileoverview Pure word-cloud view settings — defaults, clamping and labels.
 *
 * No DOM, no localStorage: pure data rules that are unit-testable. The live
 * settings are loaded/persisted by ./settingsStorage.js and applied by
 * ./wordcloud.js.
 *
 * @typedef {{ weighting: 'auto'|'tf'|'tfidf' }} WordCloudSettings
 */

/** Frozen defaults — never mutated directly. */
export const DEFAULT_WORDCLOUD_SETTINGS = /** @type {Readonly<WordCloudSettings>} */ (
  Object.freeze({ weighting: 'auto' })
);

/** localStorage key for the word-cloud view settings. */
export const WORDCLOUD_SETTINGS_STORAGE_KEY = 'rll.wordcloudSettings';

/** Selectable weighting options, in display order. */
/** @typedef {{ value: 'auto'|'tf'|'tfidf', label: string }} WeightingOption */
export const WEIGHTING_OPTIONS = /** @type {WeightingOption[]} */ ([
  { value: 'auto', label: '自動' },
  { value: 'tf', label: '純次數' },
  { value: 'tfidf', label: 'TF-IDF' },
]);

/**
 * Coerce a partial settings object into a complete WordCloudSettings.
 * Unknown keys are dropped; an invalid weighting falls back to 'auto'.
 * @param {object} [partial]
 * @returns {WordCloudSettings}
 */
export function clampSettings(partial) {
  const p = partial ?? {};
  const out = { ...DEFAULT_WORDCLOUD_SETTINGS };
  const { weighting } = p;
  if (weighting === 'auto' || weighting === 'tf' || weighting === 'tfidf') {
    out.weighting = weighting;
  }
  return out;
}

/** @returns {WordCloudSettings} A mutable copy of the frozen defaults. */
export function createDefaultSettings() {
  return { ...DEFAULT_WORDCLOUD_SETTINGS };
}

/** Human-readable label for a select option value. */
export function weightingLabel(value) {
  return { auto: '自動', tf: '純次數', tfidf: 'TF-IDF' }[value] || value;
}

/**
 * Human-readable label for the resolved ranking mode, shown under the cloud.
 * @param {'tf'|'tfidf'} mode
 * @returns {string}
 */
export function modeLabelText(mode) {
  return (
    {
      tf: '依出現次數排序',
      tfidf: '已降低常見詞權重',
    }[mode] || ''
  );
}

/**
 * Immediate label shown while the worker is computing, before the resolved
 * mode is known. `auto` cannot display its resolved mode until the worker
 * returns (small/flat corpora fall back to tf), so it renders a pending
 * state instead; `tf`/`tfidf` pass straight through to `modeLabelText`.
 * @param {'auto'|'tf'|'tfidf'} weighting
 * @returns {string}
 */
export function pendingModeLabel(weighting) {
  if (weighting === 'auto') return '自動判斷中…';
  return modeLabelText(weighting);
}
