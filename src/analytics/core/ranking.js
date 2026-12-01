/** @fileoverview Shared word-cloud ranking.
 *
 * Pure text math: count aggregation, document frequency, IDF weighting and
 * score-based ordering. No DOM, no `BookmarkRecord`, no engine.
 *
 * Consumed by both the main thread (`wordcloud/frequency.js`) and the Web
 * Worker (`worker/aggregate.js`), so the two paths share ONE ranking and
 * cannot drift.
 *
 * The TF default is byte-identical to the previous monolith behaviour:
 * score = count, order = count desc, size = count/maxCount.
 *
 * TF-IDF scores each term `count * idf(term)`, so rare-but-distinctive
 * jargon rises above frequent-but-generic words. A `MIN_DF` floor keeps a
 * one-off hapax from winning on maximum IDF.
 */

import { idfFromDf } from './scoring.js';
import { MIN_AUTO_N, MIN_IDF_SPREAD, MIN_DF } from './constants.js';

const CLOUD_LIMIT = 60;

/** One document's extracted terms, as produced by the extraction adapters. */
/** @typedef {{ mode: 'grouped'|'plain', terms: object[] }} DocEntry */

/** Ranked cloud entry returned to callers. */
/** @typedef {{ word: string, count: number, score: number }} CloudEntry */

/** Most frequent surface form of a local lemma group; ties break to first-seen. */
function displayFor(surfaces) {
  let best = '';
  let bestCount = -1;
  for (const [surface, count] of surfaces) {
    if (count > bestCount) {
      best = surface;
      bestCount = count;
    }
  }
  return best;
}

/** Lowercased display keys one document contributes to the corpus df. */
function docKeySet(entry) {
  const keys = new Set();
  if (entry.mode === 'grouped') {
    const groups = new Map();
    for (const { key, display, count } of entry.terms) {
      let group = groups.get(key);
      if (!group) {
        group = { count: 0, surfaces: new Map() };
        groups.set(key, group);
      }
      group.count += count;
      group.surfaces.set(display, (group.surfaces.get(display) || 0) + count);
    }
    for (const [, group] of groups) {
      keys.add(displayFor(group.surfaces).toLowerCase());
    }
  } else {
    for (const [term] of entry.terms) keys.add(term.toLowerCase());
  }
  return keys;
}

/** Resolve the effective weighting for a corpus. */
export function resolveWeighting(weighting, N, idfSpread) {
  if (weighting === 'tf') return 'tf';
  if (weighting === 'tfidf') return 'tfidf';
  // 'auto': engage TF-IDF only when the corpus is large enough and the
  // vocabulary has enough IDF spread; otherwise IDF estimates are noise.
  if (N < MIN_AUTO_N || idfSpread < MIN_IDF_SPREAD) return 'tf';
  return 'tfidf';
}

/**
 * Aggregate per-document entries into ranked cloud entries.
 *
 * @param {DocEntry[]} docEntries one entry per document
 * @param {'auto'|'tf'|'tfidf'} weighting
 * @returns {{ entries: CloudEntry[], mode: 'tf'|'tfidf' }}
 */
export function aggregateEntries(docEntries, weighting) {
  const merged = new Map(); // word -> { count, df }
  const df = new Map();
  let N = 0;

  for (const entry of docEntries) {
    N += 1;
    for (const key of docKeySet(entry)) {
      df.set(key, (df.get(key) || 0) + 1);
    }

    const pairs =
      entry.mode === 'grouped'
        ? [...entry.terms].reduce((acc, { display, count }) => {
            // Local display form; merged globally on lowercased surface below.
            acc.push([display, count]);
            return acc;
          }, [])
        : [...entry.terms];

    for (const [display, count] of pairs) {
      const word = display.toLowerCase();
      const cur = merged.get(word);
      if (cur) cur.count += count;
      else merged.set(word, { count, df: 0 });
    }
  }

  // IDF over the corpus, then the effective weighting.
  const idf = new Map();
  let idfMin = Infinity;
  let idfMax = -Infinity;
  for (const [word] of merged) {
    const d = df.get(word) || 0;
    const v = idfFromDf(d, N);
    idf.set(word, v);
    if (v < idfMin) idfMin = v;
    if (v > idfMax) idfMax = v;
  }
  const idfSpread = idfMax === -Infinity ? 0 : idfMax - idfMin;
  const mode = resolveWeighting(weighting, N, idfSpread);

  // Score each term, apply the MIN_DF floor under TF-IDF, then rank by score.
  const entries = [];
  for (const [word, { count }] of merged) {
    if (mode === 'tfidf') {
      const d = df.get(word) || 0;
      if (d < MIN_DF) continue;
    }
    const score = mode === 'tfidf' ? count * (idf.get(word) || 1) : count;
    entries.push({ word, count, score });
  }

  entries.sort((a, b) => b.score - a.score || b.count - a.count || a.word.localeCompare(b.word));
  return { entries: entries.slice(0, CLOUD_LIMIT), mode };
}
