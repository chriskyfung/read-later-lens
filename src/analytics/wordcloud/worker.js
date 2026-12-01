/** @fileoverview Web Worker bridge for word-cloud computation.
 *
 * Lazily creates a cached worker for off-main-thread extraction +
 * aggregation, falling back to synchronous computation when workers are
 * unavailable or error. Pure: no DOM beyond `Worker`/`MessageChannel`.
 */

import { wordCloudFrequencies, wordCloudItems } from './frequency.js';

/**
 * Lazily-created, cached Web Worker for off-main-thread word cloud
 * computation. Created on first use so the worker chunk is never fetched
 * unless the word cloud tab is actually opened.
 *
 * @type {Worker | null}
 */
let wordCloudWorker = null;

/** @returns {Worker} The shared worker instance, creating it on first call. */
function getWordCloudWorker() {
  if (!wordCloudWorker) {
    wordCloudWorker = new Worker(new URL('../worker/index.js', import.meta.url), {
      type: 'module',
    });
  }
  return wordCloudWorker;
}

/**
 * Serialize BookmarkRecord objects to plain DTOs for transfer to the worker.
 * Only the fields needed for extraction are included, keeping the payload
 * small (~500 bytes/bookmark).
 *
 * @param {import('../../../core/model/BookmarkRecord.js').BookmarkRecord[]} list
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
 * @param {import('../../../core/model/BookmarkRecord.js').BookmarkRecord[]} list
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
