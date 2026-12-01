/** @fileoverview Word-cloud frequency aggregation.
 *
 * Builds the ranked term list from per-document entries and caps at 60.
 * Pure: no DOM, no worker. Consumed by `worker.js` and the word-cloud view.
 *
 * The TF default is byte-identical to the original monolith behaviour
 * (top 60 terms, score === count). TF-IDF / auto are resolved here via
 * `core/ranking.js`.
 */

import { aggregateEntries } from '../core/ranking.js';
import { termsFor, gating, modeFor, serialOf } from './terms.js';
import { documentLanguage } from '../keywords.js';

/**
 * Memo of the aggregated result, keyed on the filtered list's record serials
 * and the active weighting, so a toggle never serves a stale aggregate.
 *
 * The aggregation itself is cheap next to extraction, but it runs on every
 * `renderAll` even when nothing that feeds it changed (tab away and back,
 * selection-only updates). The key carries the active path too, so an engine
 * arriving never serves a legacy aggregate.
 *
 * @type {{ key: string, entries: Array<{ word: string, count: number, score: number }>, mode: string } | null}
 */
let aggregateMemo = null;

/** @param {import('../../../core/model/BookmarkRecord.js').BookmarkRecord[]} list */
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
 * @param {import('../../../core/model/BookmarkRecord.js').BookmarkRecord[]} list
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
