/** @fileoverview Web Worker bridge for word-cloud computation.
 *
 * Lazily creates a cached worker for off-main-thread extraction +
 * aggregation, falling back to synchronous computation when workers are
 * unavailable or error. Pure: no DOM beyond `Worker`/`MessageChannel`.
 *
 * Caching:
 *   - `resultCache` — bounded LRU (max 16) of corpus aggregates, keyed on an
 *     order-independent serial list + weighting, so re-opening the tab or
 *     changing `sortBy` never re-computes an unchanged cloud.
 *   - `inFlight` — deduplicates concurrent requests for the same corpus +
 *     weighting so a tab open mid-warmup coalesces onto one worker IPC.
 *
 * Recovery:
 *   - `worker.onerror` marks the worker unavailable for the session and falls
 *     all pending requests back to synchronous computation so the UI never
 *     hangs on a dead worker.
 */

import { wordCloudFrequencies, wordCloudItems } from './frequency.js';
import { serialOf } from './terms.js';

/**
 * Lazily-created, cached Web Worker for off-main-thread word cloud
 * computation. Created on first use so the worker chunk is never fetched
 * unless the word cloud tab is actually opened.
 *
 * @type {Worker | null}
 */
let wordCloudWorker = null;

/** Whether the worker is available for compute requests. Flipped to false
 * after an unrecoverable worker error; subsequent requests fall back to sync.
 * (The `typeof Worker === 'undefined'` check is done dynamically per call so
 * tests can mock `Worker` after module load.) */
let workerAvailable = true;

/** Last engine path observed from a successful worker response ('engine'|'legacy'). */
let lastWorkerEnginePath = null;

/** Max number of corpus-aggregate entries held in the result LRU cache. */
const RESULT_CACHE_LIMIT = 16;

/** Result cache keyed on corpus key (order-independent serials + weighting). */
const resultCache = new Map();

/** In-flight requests keyed on corpus key, for request deduplication. */
const inFlight = new Map();

/** @returns {Worker} The shared worker instance, creating it on first call. */
function getWordCloudWorker() {
  if (!wordCloudWorker) {
    wordCloudWorker = new Worker(new URL('../worker/index.js', import.meta.url), {
      type: 'module',
    });
    wordCloudWorker.onerror = () => {
      // An unrecoverable worker error: mark unavailable for the session and
      // fall all pending in-flight requests back to synchronous computation
      // so the UI never hangs on a dead worker.
      workerAvailable = false;
      const pending = Array.from(inFlight.entries());
      inFlight.clear();
      wordCloudWorker = null;
      for (const [, ctrl] of pending) {
        ctrl.resolve(syncCompute(ctrl.list, ctrl.weighting));
      }
    };
  }
  return wordCloudWorker;
}

/** @typedef {{ items: Array<{ word: string, count: number, sizeRatio: number }>, mode: 'tf'|'tfidf', enginePath: 'engine'|'legacy', hasEnglish: boolean }} WordCloudResult */

/**
 * Serialize BookmarkRecord objects to plain DTOs for transfer to the worker.
 * Only the fields needed for extraction are included, keeping the payload
 * small (~500 bytes/bookmark).
 *
 * @param {import('@/core/model/BookmarkRecord.js').BookmarkRecord[]} list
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
 * Canonical, order-independent corpus key.
 *
 * `aggregateEntries` is mathematically invariant to bookmark order, so
 * sorting numeric serials ensures changing `sortBy` in the Bookmarks tab
 * never busts the Word Cloud cache.
 *
 * @param {import('@/core/model/BookmarkRecord.js').BookmarkRecord[]} list
 * @param {'auto'|'tf'|'tfidf'} weighting
 * @returns {string}
 */
function corpusKeyOf(list, weighting) {
  const serials = [...list].map((b) => serialOf(b)).sort((a, b) => a - b);
  return `${weighting}|${serials.join(',')}`;
}

/** Whether any bookmark in the list is English-routed (needs compromise). */
function hasEnglishBookmarks(list) {
  return list.some((b) => b.detected_language === 'en');
}

/**
 * Synchronous fallback computation, used when Workers are unavailable, the
 * worker has errored, or a worker request fails.
 *
 * @param {import('@/core/model/BookmarkRecord.js').BookmarkRecord[]} list
 * @param {'auto'|'tf'|'tfidf'} weighting
 * @returns {WordCloudResult}
 */
function syncCompute(list, weighting) {
  const { entries, mode } = wordCloudFrequencies(list, { weighting });
  return {
    items: wordCloudItems(entries),
    mode,
    enginePath: 'legacy',
    hasEnglish: false,
  };
}

/**
 * Async wrapper around `wordCloudFrequencies` that performs extraction and
 * aggregation in a Web Worker, keeping the main thread free for UI work.
 *
 * Falls back to the synchronous `wordCloudFrequencies` if Workers are
 * unavailable or the worker errors, so rendering never breaks.
 *
 * @param {import('@/core/model/BookmarkRecord.js').BookmarkRecord[]} list
 * @param {{ weighting?: 'auto'|'tf'|'tfidf' }} options
 * @returns {Promise<WordCloudResult>}
 */
export async function wordCloudFrequenciesAsync(list, options = {}) {
  const weighting = options.weighting ?? 'auto';

  // No Worker support or worker previously failed: synchronous fallback.
  if (typeof Worker === 'undefined' || !workerAvailable) {
    return syncCompute(list, weighting);
  }

  const corpusKey = corpusKeyOf(list, weighting);

  // In-flight dedup: coalesce concurrent requests for the same corpus +
  // weighting so a tab open mid-warmup lands on one worker IPC.
  if (inFlight.has(corpusKey)) {
    return inFlight.get(corpusKey).promise;
  }

  // Result cache hit.
  const cached = resultCache.get(corpusKey);
  if (cached) {
    // Upgrade rule: bypass a stale cached 'legacy' entry once the engine is
    // ready, so English corpora get recomputed with compromise noun phrases.
    if (!(
      cached.enginePath === 'legacy' &&
      cached.hasEnglish &&
      lastWorkerEnginePath === 'engine'
    )) {
      return { ...cached, items: cached.items.slice() };
    }
  }

  const ctrl = { list, weighting };
  ctrl.promise = new Promise((resolve) => {
    ctrl.resolve = resolve;
  });
  inFlight.set(corpusKey, ctrl);

  try {
    const worker = getWordCloudWorker();
    const channel = new MessageChannel();

    channel.port1.onmessage = (event) => {
      const { items, error, mode, enginePath } = event.data || {};
      channel.port1.close();
      inFlight.delete(corpusKey);

      let result;
      if (error || !items) {
        result = syncCompute(list, weighting);
      } else {
        const hasEnglish = hasEnglishBookmarks(list);
        result = {
          items,
          mode,
          enginePath: enginePath ?? 'legacy',
          hasEnglish,
        };
        lastWorkerEnginePath = result.enginePath;

        // Store in the result cache (LRU eviction if over the limit).
        if (resultCache.size >= RESULT_CACHE_LIMIT) {
          const oldestKey = resultCache.keys().next().value;
          resultCache.delete(oldestKey);
        }
        resultCache.set(corpusKey, result);
      }

      ctrl.resolve(result);
    };

    channel.port1.onmessageerror = () => {
      channel.port1.close();
      inFlight.delete(corpusKey);
      ctrl.resolve(syncCompute(list, weighting));
    };

    const requestId = `wc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    worker.postMessage({ requestId, bookmarks: serializeForWorker(list), weighting }, [
      channel.port2,
    ]);
  } catch {
    inFlight.delete(corpusKey);
    ctrl.resolve(syncCompute(list, weighting));
  }

  return ctrl.promise;
}

/**
 * Spawn the worker (if not already) and start loading `compromise` ahead of
 * time for idle warm-up. No result is returned; the worker just warms its
 * engine state so the first real compute request hits a warm engine.
 *
 * Best-effort: a failure here must never block the UI.
 *
 * @param {{ preloadEngine?: boolean }} options
 */
export function warmWordCloudWorker({ preloadEngine = false } = {}) {
  if (typeof Worker === 'undefined' || !workerAvailable) return;
  try {
    const worker = getWordCloudWorker();
    worker.postMessage({ type: 'warmup', preloadEngine });
  } catch {
    // Warm-up is best-effort; a failure must not block the UI.
  }
}
