/** @fileoverview Per-record term extraction with memoization.
 *
 * Routes each bookmark through the right extraction path (engine / legacy,
 * grouped / plain) and memoizes the result per record so repeated renders
 * are lookups instead of full compromise parses.
 *
 * Pure: no DOM, no worker. Consumed by `frequency.js`.
 */

import { bookmarkText, tokenizeFrequency } from '../core/tokenize.js';
import {
  extractKeywordTerms,
  extractPlainEnglishTerms,
  extractCjkKeywordTerms,
  keywordsReady,
  keywordsFailed,
  documentLanguage,
} from '../keywords.js';
import { segmentationAvailable } from '../core/segmentZh.js';

/** @type {WeakMap<object, { path: 'engine'|'legacy', mode: 'grouped'|'plain', terms: object[] }>} */
const termsMemo = new WeakMap();

/** @type {WeakMap<object, number>} */
const recordSerial = new WeakMap();

/** @type {number} */
let nextSerial = 1;

/**
 * @param {import('../../../core/model/BookmarkRecord.js').BookmarkRecord} b
 * @returns {number} the record's serial, assigned on first sight
 */
export function serialOf(b) {
  let serial = recordSerial.get(b);
  if (serial === undefined) {
    serial = nextSerial;
    nextSerial += 1;
    recordSerial.set(b, serial);
  }
  return serial;
}

/** @returns {'engine'|'legacy'} The path that must produce terms right now. */
export function activePath() {
  return keywordsReady() ? 'engine' : 'legacy';
}

/**
 * The two GLOBAL extraction gates, evaluated together and threaded through
 * the per-document branching below so they never hide inside it:
 *
 * - `path` — the engine chunk state (`activePath()`).
 * - `segmenting` — `Intl.Segmenter` exists AND the engine has not failed.
 *
 * Both operands are cheap, so evaluating this once per record is fine.
 *
 * @returns {{ path: 'engine'|'legacy', segmenting: boolean }}
 */
export function gating() {
  return { path: activePath(), segmenting: segmentationAvailable('zh') && !keywordsFailed() };
}

/**
 * Grouping mode for one document.
 *
 * - English documents group only when the engine is loaded.
 * - CJK documents group while `gate.segmenting` holds (see `gating()`).
 *
 * @param {string} lang `documentLanguage(b)`
 * @param {{ path: 'engine'|'legacy', segmenting: boolean }} gate `gating()`
 * @returns {'grouped'|'plain'}
 */
export function modeFor(lang, gate) {
  if (lang === 'en') return gate.path === 'engine' ? 'grouped' : 'plain';
  return gate.segmenting ? 'grouped' : 'plain';
}

/**
 * Terms for one bookmark, memoized per record, extraction path, AND grouping
 * mode — the mode can flip without a path change, so the cache compares it
 * explicitly.
 *
 * @param {import('../../../core/model/BookmarkRecord.js').BookmarkRecord} b
 * @returns {{ mode: 'grouped'|'plain', terms: object[] }} `grouped`:
 *   `{ key, display, count }[]`; `plain`: `[term, count][]` surface entries.
 */
export function termsFor(b) {
  const gate = gating();
  const lang = documentLanguage(b);
  const mode = modeFor(lang, gate);
  const cached = termsMemo.get(b);
  if (cached && cached.path === gate.path && cached.mode === mode) return cached;

  let terms;
  if (mode === 'grouped') {
    terms =
      lang === 'en'
        ? extractKeywordTerms(bookmarkText(b))
        : extractCjkKeywordTerms(bookmarkText(b), lang);
  } else {
    terms =
      lang === 'en' && segmentationAvailable('en')
        ? extractPlainEnglishTerms(bookmarkText(b))
        : [...tokenizeFrequency(bookmarkText(b))];
  }
  const entry = { path: gate.path, mode, terms };
  termsMemo.set(b, entry);
  return entry;
}
