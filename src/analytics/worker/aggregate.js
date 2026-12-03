/**
 * @fileoverview Worker-scoped frequency aggregation for the word cloud.
 *
 * Mirrors the aggregation logic in `src/analytics/wordcloud/frequency.js` but operates
 * on serialized bookmark DTOs (plain objects) instead of live BookmarkRecord
 * instances. Per-bookmark terms are memoized in a bounded LRU `termsCache`
 * (max 10_000 entries) so repeated renders reuse extraction instead of
 * re-parsing every document.
 *
 * Input:  Array<{ id, title, article_preview, detected_language, ... }>
 * Output: Array<[word, count]> sorted desc, capped at 60.
 */

import {
  extractKeywordTerms,
  extractPlainEnglishTerms,
  extractCjkKeywordTerms,
  workerEngineState,
} from './extract.js';
import { segmentationAvailable } from '../core/segmentZh.js';
import { simpleStem } from './constants.js';
import { aggregateEntries } from '../core/ranking.js';

/** Max number of per-bookmark term entries held in the worker LRU cache. */
const TERMS_CACHE_LIMIT = 10_000;

/**
 * Per-bookmark term cache, keyed by bookmark `id`. A hit is only served when
 * `title`, `article_preview`, `detected_language`, the engine `path`, and the
 * grouping `mode` all match verbatim — so a re-import that reuses an `id` with
 * updated text is never served stale terms.
 *
 * @type {Map<string, { title: string, preview: string, lang: string, path: 'engine'|'legacy', mode: 'grouped'|'plain', terms: unknown[] }>}
 */
const termsCache = new Map();

/**
 * Per-document gate for the worker. Mirrors `gating()` in wordcloud/terms.js but
 * uses the worker's own engine state.
 *
 * @returns {{ path: 'engine'|'legacy', segmenting: boolean }}
 */
function workerGate() {
  const { state } = workerEngineState();
  const path = state === 'ready' ? 'engine' : 'legacy';
  const segmenting = segmentationAvailable('zh') && state !== 'failed';
  return { path, segmenting };
}

/**
 * Grouping mode for one document.
 *
 * - English documents group only when the engine is loaded.
 * - CJK documents group while `gate.segmenting` holds.
 *
 * @param {string} lang
 * @param {{ path: 'engine'|'legacy', segmenting: boolean }} gate
 * @returns {'grouped'|'plain'}
 */
function modeFor(lang, gate) {
  if (lang === 'en') return gate.path === 'engine' ? 'grouped' : 'plain';
  return gate.segmenting ? 'grouped' : 'plain';
}

/**
 * Terms for one bookmark DTO, memoized per bookmark id in `termsCache`.
 * A cache hit is served only when `title`, `article_preview`,
 * `detected_language`, the engine `path`, and the grouping `mode` all match
 * verbatim, so a re-import that reuses an `id` with updated text is never
 * served stale terms.
 *
 * @param {{ id: string|number, title: string, article_preview: string, detected_language: string }} b
 * @param {{ path: 'engine'|'legacy', segmenting: boolean }} gate
 * @returns {{ mode: 'grouped'|'plain', terms: object[] }}
 */
function termsFor(b, gate) {
  const lang = b.detected_language;
  const mode = modeFor(lang, gate);
  const title = b.title || '';
  const preview = b.article_preview || '';
  // Only bookmarks with a stable, non-empty id can be memoized.
  const cacheKey = b.id != null && b.id !== '' ? String(b.id) : null;

  if (cacheKey) {
    const cached = termsCache.get(cacheKey);
    if (
      cached &&
      cached.title === title &&
      cached.preview === preview &&
      cached.lang === lang &&
      cached.path === gate.path &&
      cached.mode === mode
    ) {
      // Refresh LRU recency: delete and re-set moves the entry to the end.
      termsCache.delete(cacheKey);
      termsCache.set(cacheKey, cached);
      return { mode, terms: cached.terms };
    }
  }

  const text = `${title} ${preview}`;
  let terms;
  if (mode === 'grouped') {
    terms = lang === 'en' ? extractKeywordTerms(text) : extractCjkKeywordTerms(text, lang);
  } else {
    terms =
      lang === 'en' && segmentationAvailable('en')
        ? extractPlainEnglishTerms(text)
        : [...tokenizeFrequency(text)];
  }

  if (cacheKey) {
    if (termsCache.size >= TERMS_CACHE_LIMIT) {
      // Evict the oldest (first-inserted) entry to keep the cache bounded.
      const oldestKey = termsCache.keys().next().value;
      termsCache.delete(oldestKey);
    }
    termsCache.set(cacheKey, { title, preview, lang, path: gate.path, mode, terms });
  }
  return { mode, terms };
}

/**
 * Legacy tokenizer frequency (plain path fallback when no Intl.Segmenter).
 * Mirrors `tokenizeFrequency` in `src/analytics/core/tokenize.js`.
 *
 * @param {string} text
 * @returns {Map<string, number>}
 */
function tokenizeFrequency(text) {
  if (!text) return new Map();
  const freq = new Map();
  const cleaned = text.toLowerCase().replace(/[^\w\s\u4e00-\u9fa5\u3040-\u30ff]/g, ' ');
  const rawTokens = cleaned.split(/\s+/);
  for (const word of rawTokens) {
    if (!word || word.length < 2) continue;
    if (/^[a-z0-9]+$/.test(word)) {
      const stemmed = simpleStem(word);
      freq.set(stemmed, (freq.get(stemmed) || 0) + 1);
    } else if (/[\u4e00-\u9fa5\u3040-\u30ff]/.test(word)) {
      for (let i = 0; i < word.length - 1; i++) {
        freq.set(word.substring(i, i + 2), (freq.get(word.substring(i, i + 2)) || 0) + 1);
      }
    }
  }
  return freq;
}

/**
 * Compute word-cloud frequencies for a list of serialized bookmark DTOs.
 *
 * @param {Array<{ id: string|number, title: string, article_preview: string, detected_language: string }>} list
 * @param {'auto'|'tf'|'tfidf'} [weighting='auto']
 * @returns {{ entries: Array<{ word: string, count: number, score: number }>, mode: 'tf'|'tfidf' }} entries
 *   sorted desc by score (== count under TF), capped at 60. `mode` is the
 *   resolved weighting after auto-blend guards. Mirrors wordcloud/frequency.js exactly.
 */
export function computeWordCloudFrequencies(list, weighting = 'auto') {
  const gate = workerGate();
  const docEntries = list.map((b) => termsFor(b, gate));
  const { entries, mode } = aggregateEntries(docEntries, weighting);
  return { entries, mode, enginePath: gate.path };
}

/**
 * Compute size ratios for display.
 *
 * @param {Array<{ word: string, count: number, score: number }>} entries
 *   sorted desc by score
 * @returns {{ word: string, count: number, sizeRatio: number }[]}
 */
export function computeWordCloudItems(entries) {
  if (entries.length === 0) return [];
  const maxScore = entries[0].score;
  return entries.map(({ word, count, score }) => ({
    word,
    count,
    sizeRatio: 0.75 + (score / maxScore) * 1.5,
  }));
}
