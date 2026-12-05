/**
 * @fileoverview Web Worker entry point for word-cloud computation.
 *
 * Receives serialized bookmark DTOs from the main thread, performs term
 * extraction + frequency aggregation entirely off the main thread, and
 * posts the results back through the transferred MessagePort.
 *
 * Protocol:
 *   in:  { requestId, bookmarks: BookmarkDTO[], weighting } (with a transferred port in event.ports[0])
 *   in:  { type: 'warmup', preloadEngine: boolean } (no reply port; idle warm-up)
 *   out: { requestId, items: { word, count, sizeRatio }[], mode, enginePath, error: string|null } (via the transferred port)
 */

import { computeWordCloudFrequencies, computeWordCloudItems } from './aggregate.js';
import { preloadWorkerEngine } from './extract.js';

/* global self */

self.onmessage = async (event) => {
  const data = event.data || {};
  /** @type {MessagePort} */
  const replyPort = event.ports[0];

  // Idle warm-up: spawn the worker and/or start loading `compromise` ahead of
  // time. No reply port is required; the worker just warms its engine state.
  if (data.type === 'warmup') {
    if (data.preloadEngine) {
      await preloadWorkerEngine();
    }
    return;
  }

  const { requestId, bookmarks, weighting } = data;

  if (!requestId || !Array.isArray(bookmarks) || !replyPort) {
    if (replyPort) {
      replyPort.postMessage({
        requestId: requestId ?? null,
        items: null,
        error: 'Invalid request: expected { requestId, bookmarks[] } with a reply port',
      });
    }
    return;
  }

  // Await the engine when English bookmarks are present so Visit #1 uses the
  // same compromise noun-phrase path as Visit #2+, never a throwaway legacy
  // pass while `compromise` is still mid-load. CJK-only libraries never need
  // compromise — Intl.Segmenter suffices — so they skip this entirely.
  const hasEnglish = bookmarks.some((b) => b.detected_language === 'en');
  if (hasEnglish) {
    await preloadWorkerEngine();
  }

  try {
    const { entries, mode, enginePath } = computeWordCloudFrequencies(bookmarks, weighting);
    const items = computeWordCloudItems(entries);
    replyPort.postMessage({ requestId, items, mode, enginePath, error: null });
  } catch (err) {
    console.error('Worker: word cloud computation failed:', err);
    replyPort.postMessage({
      requestId,
      items: null,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
