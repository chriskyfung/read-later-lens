/**
 * @fileoverview Word-cloud computation.
 *
 * Pure aggregation: `wordCloudFrequencies` builds the term frequency list; the
 * DOM side (creating `<span>` nodes) lives in `renderWordCloud`
 * (`src/features/wordcloud/behavior`), so this module stays testable without a DOM.
 * Matches the original monolith behaviour (top 60 terms, size ratio
 * 0.75 + (count/max)*1.5).
 *
 * Term extraction is routed per document by `detectLanguage`:
 * - English documents go through `keywords.js` (compromise): nouns and
 *   noun-phrase topics, grouped by lemma, displayed by their most frequent
 *   surface form — once the engine is loaded; until then (or after a load
 *   failure) they use the universal `Intl.Segmenter` splitter with the
 *   legacy stem key (`extractPlainEnglishTerms`), falling back to the
 *   legacy tokenizer only when the runtime lacks the API.
 * - CJK documents segment into words via `Intl.Segmenter`
 *   (`segmentZh.js`) whenever the API exists — NO engine chunk required,
 *   so a Chinese-only library renders segmented words with zero downloads.
 *   Latin runs inside them group with the engine's lemma (the legacy
 *   stemmer until the chunk arrives). A failed chunk load degrades every
 *   language to the plain path together; a runtime without
 *   Intl.Segmenter falls back to the legacy tokenizer for every language.
 *
 * Whatever path produced a term, the final aggregation merges both
 * namespaces on the display form, so each word renders exactly once.
 *
 * The returned list carries `[[display, count], …]` — never a raw lemma — so
 * the click-to-search round-trip in the view always issues a verbatim
 * substring query.
 */

import { bookmarkText, tokenizeFrequency } from './core/tokenize.js';
import {
  extractKeywordTerms,
  extractPlainEnglishTerms,
  extractCjkKeywordTerms,
  keywordsReady,
  keywordsFailed,
  documentLanguage,
} from './keywords.js';
import { segmentationAvailable } from './core/segmentZh.js';
import { aggregateEntries } from './core/ranking.js';

/**
 * Per-record memo of the extracted terms, keyed on the bookmark object itself.
 *
 * The word cloud recomputes on every `renderAll` (tab switch, filter change,
 * debounced keystroke), and the extraction — a full compromise POS parse per
 * English document — is the dominant cost (~0.6–0.8 ms/doc measured). Memoizing
 * per record turns repeated renders into lookups.
 *
 * A WeakMap (not a text-keyed Map) because it cannot outlive its key: a
 * re-import replaces the record objects wholesale, so stale entries are
 * collected instead of pinned in memory with their full preview text. This is
 * safe only because no code mutates `title`/`article_preview` in place — every
 * mutation path (import, trash, restore) builds new record objects.
 *
 * Entries record which path produced them (`engine` vs `legacy`), because the
 * two disagree: an entry computed through the legacy tokenizer while the
 * engine was unloaded must not be served after the engine arrives (the
 * `failed → ready` transition is the real case), and vice versa.
 *
 * @type {WeakMap<object, { path: 'engine'|'legacy',
 *   mode: 'grouped'|'plain', terms: object[] }>}
 */
const termsMemo = new WeakMap();

/**
 * Stable, unique-per-record token, assigned once per bookmark object.
 *
 * The aggregate memo is keyed on the filtered list, but an id sequence is not
 * a content fingerprint: a re-import replaces the record objects, so the same
 * ids can carry different text (a re-imported, edited CSV is the realistic
 * case). Serializing the record *objects* rather than their ids makes the key
 * self-invalidating — a new record object is a new serial, so a stale
 * aggregate can never be served.
 *
 * @type {WeakMap<object, number>}
 */
const recordSerial = new WeakMap();

/** @type {number} */
let nextSerial = 1;

/**
 * @param {import('../../core/model/BookmarkRecord.js').BookmarkRecord} b
 * @returns {number} the record's serial, assigned on first sight
 */
function serialOf(b) {
  let serial = recordSerial.get(b);
  if (serial === undefined) {
    serial = nextSerial;
    nextSerial += 1;
    recordSerial.set(b, serial);
  }
  return serial;
}

/** @returns {'engine'|'legacy'} The path that must produce terms right now. */
function activePath() {
  return keywordsReady() ? 'engine' : 'legacy';
}

/**
 * The two GLOBAL extraction gates, evaluated together and threaded through
 * the per-document branching below so they never hide inside it:
 *
 * - `path` — the engine chunk state (`activePath()`).
 * - `segmenting` — `Intl.Segmenter` exists AND the engine has not failed.
 *   A chunk failure degrades every language to the legacy path together,
 *   because an English document on the plain path shows stem displays
 *   ('runn') while a CJK document on the grouped path would show surface
 *   displays ('running') — splitting one word into two rows again.
 *   Segmentation itself needs NO engine chunk: a Chinese-only library
 *   segments while the compromise download stays at zero.
 *
 * Both operands are cheap (memoized segmenter, O(1) engine state), so
 * evaluating this once per record and once per aggregate is fine.
 *
 * @returns {{ path: 'engine'|'legacy', segmenting: boolean }}
 */
function gating() {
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
function modeFor(lang, gate) {
  if (lang === 'en') return gate.path === 'engine' ? 'grouped' : 'plain';
  return gate.segmenting ? 'grouped' : 'plain';
}

/**
 * Terms for one bookmark, memoized per record, extraction path, AND
 * grouping mode — the mode can flip without a path change (a chunk failure
 * moves CJK documents from 'grouped' to 'plain' while both states are
 * 'legacy'), so the cache must compare it explicitly.
 *
 * @param {import('../../core/model/BookmarkRecord.js').BookmarkRecord} b
 * @returns {{ mode: 'grouped'|'plain', terms: object[] }} `grouped`:
 *   `{ key, display, count }[]` (English via compromise once loaded, CJK
 *   via Intl.Segmenter); `plain`: `[term, count][]` surface entries
 *   (English before the engine arrives or after a failure, CJK without
 *   Intl.Segmenter or after a failure).
 */
function termsFor(b) {
  const gate = gating();
  const lang = documentLanguage(b);
  const mode = modeFor(lang, gate);
  const cached = termsMemo.get(b);
  if (cached && cached.path === gate.path && cached.mode === mode) return cached;

  let terms;
  if (mode === 'grouped') {
    // English documents go through compromise; CJK documents segment into
    // words with Latin runs lemma-grouped (stem-keyed until the engine
    // arrives), so one word never renders twice.
    terms =
      lang === 'en'
        ? extractKeywordTerms(bookmarkText(b))
        : extractCjkKeywordTerms(bookmarkText(b), lang);
  } else {
    // Plain path: surface forms grouped by the token itself. English
    // documents use the universal splitter when the runtime has it
    // (whole ICU words, legacy stem key); CJK documents only land here
    // without Intl.Segmenter or after a chunk failure, on the legacy
    // tokenizer — which is also what similarity.js uses.
    terms =
      lang === 'en' && segmentationAvailable('en')
        ? extractPlainEnglishTerms(bookmarkText(b))
        : [...tokenizeFrequency(bookmarkText(b))];
  }
  const entry = { path: gate.path, mode, terms };
  termsMemo.set(b, entry);
  return entry;
}

/**
 * Memo of the aggregated result, keyed on the filtered list's record serials
 * and the active weighting, so a toggle never serves a stale aggregate.
 *
 * The aggregation itself is cheap next to extraction, but it runs on every
 * `renderAll` even when nothing that feeds it changed (tab away and back,
 * selection-only updates). The key carries the active path too, so an engine
 * arriving never serves a legacy aggregate.
 *
 * @type {{ key: string, entries: Array<[string, number]>, mode: string } | null}
 */
let aggregateMemo = null;

/** @param {import('../../core/model/BookmarkRecord.js').BookmarkRecord[]} list */
/** @param {'auto'|'tf'|'tfidf'} weighting */
function aggregateKey(list, weighting) {
  const gate = gating();
  // Each record's serial carries its grouping mode too: a chunk failure
  // flips CJK documents from 'grouped' to 'plain' WITHOUT changing
  // gate.path (both are 'legacy'), and a mode-blind key would serve the
  // pre-failure aggregate with the stale terms. The weighting string is
  // part of the key so a toggle never serves a stale aggregate.
  return `${gate.path}|${weighting}|${list.map((b) => `${serialOf(b)}:${modeFor(documentLanguage(b), gate)}`).join(',')}`;
}

/**
 * @param {import('../../core/model/BookmarkRecord.js').BookmarkRecord[]} list
 * @param {{ weighting?: 'auto'|'tf'|'tfidf' }} options
 * @returns {{ entries: Array<{ word: string, count: number, score: number }>, mode: 'tf'|'tfidf' }} entries
 *   sorted desc by score (== count under TF), capped at 60. The term is the
 *   display form (a verbatim substring of the source text). `mode` is the
 *   resolved weighting after auto-blend guards.
 */
export function wordCloudFrequencies(list, options = {}) {
  const weighting = options.weighting ?? 'auto';
  const key = aggregateKey(list, weighting);
  if (aggregateMemo && aggregateMemo.key === key) {
    return { entries: aggregateMemo.entries.slice(), mode: aggregateMemo.mode };
  }

  const docEntries = list.map((b) => termsFor(b));
  const { entries, mode } = aggregateEntries(docEntries, weighting);
  // entries: [{ word, count, score }] sorted desc by score, capped 60.
  // The label keeps the verbatim word + raw count; score drives order + size.

  aggregateMemo = { key, entries: entries.slice(), mode };
  return { entries: aggregateMemo.entries.slice(), mode: aggregateMemo.mode };
}

/**
 * @param {Array<{ word: string, count: number, score: number }>} entries
 *   sorted desc by score
 * @returns {{ word: string, count: number, sizeRatio: number }[]}
 */
export function wordCloudItems(entries) {
  if (entries.length === 0) return [];
  const maxScore = entries[0].score;
  return entries.map(({ word, count, score }) => ({
    word,
    count,
    sizeRatio: 0.75 + (score / maxScore) * 1.5,
  }));
}

/**
 * Lazily-created, cached Web Worker for off-main-thread word cloud
 * computation. Created on first use so the worker chunk is never fetched
 * unless the word cloud tab is actually opened.
 *
 * @type {Worker | null}
 */
let wordCloudWorker = null;

/**
 * @returns {Worker} The shared worker instance, creating it on first call.
 */
function getWordCloudWorker() {
  if (!wordCloudWorker) {
    wordCloudWorker = new Worker(new URL('./worker/index.js', import.meta.url), { type: 'module' });
  }
  return wordCloudWorker;
}

/**
 * Serialize BookmarkRecord objects to plain DTOs for transfer to the worker.
 * Only the fields needed for extraction are included, keeping the payload
 * small (~500 bytes/bookmark).
 *
 * @param {import('../../core/model/BookmarkRecord.js').BookmarkRecord[]} list
 * @returns {Array<{ id: string|number, title: string, article_preview: string, detected_language: string }>}
 */
function serializeForWorker(list) {
  return list.map((b) => ({
    id: b.id,
    title: b.title || '',
    article_preview: b.article_preview || '',
    detected_language: b.detected_language,
  }));
}

/**
 * Async wrapper around `wordCloudFrequencies` that performs extraction and
 * aggregation in a Web Worker, keeping the main thread free for UI work.
 *
 * Falls back to the synchronous `wordCloudFrequencies` if Workers are
 * unavailable or the worker errors, so rendering never breaks.
 *
 * @param {import('../../core/model/BookmarkRecord.js').BookmarkRecord[]} list
 * @param {{ weighting?: 'auto'|'tf'|'tfidf' }} options
 * @returns {Promise<{ items: Array<{ word: string, count: number, sizeRatio: number }>, mode: 'tf'|'tfidf' }>}
 */
export function wordCloudFrequenciesAsync(list, options = {}) {
  return new Promise((resolve) => {
    const weighting = options.weighting ?? 'auto';
    if (typeof Worker === 'undefined') {
      // No Worker support — fall back to synchronous computation.
      const { entries, mode } = wordCloudFrequencies(list, { weighting });
      resolve({ items: wordCloudItems(entries), mode });
      return;
    }

    const worker = getWordCloudWorker();
    const channel = new MessageChannel();

    channel.port1.onmessage = (event) => {
      const { items, error, mode } = event.data || {};
      channel.port1.close();
      if (error || !items) {
        // Fall back to synchronous computation on worker error.
        const { entries, mode: syncMode } = wordCloudFrequencies(list, { weighting });
        resolve({ items: wordCloudItems(entries), mode: syncMode });
        return;
      }
      resolve({ items, mode });
    };
    channel.port1.onmessageerror = () => {
      channel.port1.close();
      const { entries, mode: syncMode } = wordCloudFrequencies(list, { weighting });
      resolve({ items: wordCloudItems(entries), mode: syncMode });
    };

    const requestId = `wc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    worker.postMessage({ requestId, bookmarks: serializeForWorker(list), weighting }, [
      channel.port2,
    ]);
  });
}
