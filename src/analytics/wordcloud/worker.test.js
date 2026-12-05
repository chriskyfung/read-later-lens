/** Regression test: the word-cloud Web Worker URL must resolve to the real entry.
 *
 * Guards against the class of bug introduced when `src/analytics/wordcloud.js`
 * was split into `src/analytics/wordcloud/worker.js`: the `new URL(...)`
 * relative path must still point at `src/analytics/worker/index.js`. A wrong
 * relative path resolves to a missing file, which Vite dev serves as
 * `index.html` (text/html) and browsers reject with a Strict MIME type error.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';

import { wordCloudFrequenciesAsync, warmWordCloudWorker } from './worker.js';

let capturedUrl;
let capturedMessages = [];
let capturedPort;
let capturedWorker;
const originalWorker = globalThis.Worker;
const originalMessageChannel = globalThis.MessageChannel;

/** Captures the URL passed to the Worker constructor and returns a no-op worker. */
class CapturingWorker {
  constructor(url) {
    capturedUrl = url;
    capturedWorker = this;
    this.onerror = null;
  }
  postMessage(msg, transfer) {
    capturedMessages.push(msg);
    if (transfer && transfer[0]) capturedPort = transfer[0];
  }
  terminate() {}
  addEventListener() {}
  removeEventListener() {}
}

function minimalMessageChannel() {
  const port = {
    postMessage: () => {},
    close: () => {},
    onmessage: null,
    onmessageerror: null,
  };
  return { port1: port, port2: port };
}

/** Simulate the worker replying through the transferred port. */
function simulateWorkerResponse(data) {
  capturedPort.onmessage?.({ data, ports: [] });
}

beforeEach(() => {
  capturedUrl = undefined;
  capturedMessages = [];
  capturedPort = undefined;
  // capturedWorker is intentionally NOT reset: it persists from the first test
  // that creates a worker, so the onerror test can reference the live worker.
  globalThis.Worker = CapturingWorker;
  globalThis.MessageChannel = minimalMessageChannel;
});

afterEach(() => {
  globalThis.Worker = originalWorker;
  globalThis.MessageChannel = originalMessageChannel;
});

describe('worker URL resolution', () => {
  it('resolves the worker to src/analytics/worker/index.js', async () => {
    // Fire-and-forget: the Worker constructor runs synchronously inside
    // wordCloudFrequenciesAsync before the first await, so capturedUrl is set.
    wordCloudFrequenciesAsync([
      { id: '1', title: 'machine learning', article_preview: '', detected_language: 'en' },
    ]);

    expect(capturedUrl).toBeInstanceOf(URL);
    expect(capturedUrl.pathname).toContain('src/analytics/worker/index.js');

    const filePath = fileURLToPath(capturedUrl);
    expect(existsSync(filePath)).toBe(true);
    // Normalize to forward slashes for cross-platform compatibility
    const normalizedPath = filePath.replace(/\\/g, '/');
    expect(normalizedPath).toContain('src/analytics/worker/index.js');
    expect(normalizedPath).not.toContain('src/analytics/wordcloud/worker/index.js');
  });
});

describe('wordCloudFrequenciesAsync result cache', () => {
  const base = (id, title) => ({
    id,
    title,
    article_preview: '',
    detected_language: 'en',
  });

  async function computeAndRespond(list, weighting = 'auto') {
    const promise = wordCloudFrequenciesAsync(list, { weighting });
    const msg = capturedMessages[capturedMessages.length - 1];
    expect(msg).toMatchObject({ weighting, requestId: expect.any(String) });
    simulateWorkerResponse({
      requestId: msg.requestId,
      items: [{ word: 'apple', count: 1, sizeRatio: 1.5 }],
      mode: 'tf',
      enginePath: 'legacy',
      error: null,
    });
    return promise;
  }

  it('returns a cached result on repeated identical lists (no second worker message)', async () => {
    const list = [base('wc-cache-1', 'apple pie')];
    const msgCountBefore = capturedMessages.length;

    const first = await computeAndRespond(list);
    expect(capturedMessages.length).toBe(msgCountBefore + 1); // one worker message

    const second = wordCloudFrequenciesAsync(list);
    expect(capturedMessages.length).toBe(msgCountBefore + 1); // no new message
    const result = await second;
    expect(result).toEqual(first);
  });

  it('returns a cached result for reordered lists (order-independent key)', async () => {
    const a = base('wc-order-1', 'apple');
    const b = base('wc-order-2', 'banana');
    const listA = [a, b];
    const listB = [b, a]; // same object instances, reversed order

    const first = await computeAndRespond(listA);
    const second = wordCloudFrequenciesAsync(listB);
    expect(capturedMessages.length).toBe(1); // no second worker message
    const result = await second;
    expect(result).toEqual(first);
  });

  it('misses the cache when weighting changes', async () => {
    const list = [base('wc-weight-1', 'apple pie')];

    await computeAndRespond(list, 'auto');
    const msgCountAfterAuto = capturedMessages.length; // 1

    const promise = wordCloudFrequenciesAsync(list, { weighting: 'tfidf' });
    expect(capturedMessages.length).toBe(msgCountAfterAuto + 1); // new worker message

    const msg = capturedMessages[capturedMessages.length - 1];
    simulateWorkerResponse({
      requestId: msg.requestId,
      items: [{ word: 'apple', count: 1, sizeRatio: 1.5 }],
      mode: 'tfidf',
      enginePath: 'legacy',
      error: null,
    });
    await promise;
  });
});

describe('wordCloudFrequenciesAsync in-flight dedup', () => {
  it('coalesces concurrent requests for the same corpus onto one worker message', async () => {
    const list = [
      { id: 'wc-inflight-1', title: 'apple', article_preview: '', detected_language: 'en' },
    ];

    // Fire two concurrent calls without awaiting the first.
    const p1 = wordCloudFrequenciesAsync(list);
    const p2 = wordCloudFrequenciesAsync(list);

    // Exactly one worker message was sent for both calls.
    expect(capturedMessages).toHaveLength(1);
    const msg = capturedMessages[0];
    expect(msg).toMatchObject({ requestId: expect.any(String), weighting: 'auto' });

    // Resolve the single in-flight request; both promises get the same result.
    simulateWorkerResponse({
      requestId: msg.requestId,
      items: [{ word: 'apple', count: 1, sizeRatio: 1.5 }],
      mode: 'tf',
      enginePath: 'legacy',
      error: null,
    });

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toEqual(r2);
    expect(r1.items).toHaveLength(1);
  });
});

describe('warmWordCloudWorker', () => {
  it('sends a warmup message without preloading the engine', () => {
    warmWordCloudWorker({ preloadEngine: false });

    expect(capturedMessages).toContainEqual({ type: 'warmup', preloadEngine: false });
  });

  it('sends a warmup message with preloadEngine when requested', () => {
    warmWordCloudWorker({ preloadEngine: true });

    expect(capturedMessages).toContainEqual({ type: 'warmup', preloadEngine: true });
  });

  it('is a no-op when Workers are unavailable', () => {
    const original = globalThis.Worker;
    globalThis.Worker = undefined;

    expect(() => warmWordCloudWorker({ preloadEngine: true })).not.toThrow();
    expect(capturedMessages).not.toContainEqual(expect.objectContaining({ type: 'warmup' }));

    globalThis.Worker = original;
  });
});

describe('worker.onerror recovery', () => {
  it('falls pending requests back to synchronous computation and stops using the worker', async () => {
    const list = [
      { id: 'wc-error-1', title: 'apple', article_preview: '', detected_language: 'en' },
    ];

    // Start a request but leave it pending (the mock worker never replies).
    const pending = wordCloudFrequenciesAsync(list);
    expect(capturedMessages.length).toBe(1);

    // Trigger the worker's uncaught error.
    capturedWorker.onerror();

    // The pending request resolves with the sync fallback.
    const result = await pending;
    expect(result.enginePath).toBe('legacy');
    expect(result.hasEnglish).toBe(false);
    expect(result.items).toEqual([{ word: 'apple', count: 1, sizeRatio: 0.75 + (1 / 1) * 1.5 }]);

    // A subsequent request falls back to sync without sending a new worker message.
    const msgCountBefore = capturedMessages.length;
    const fallback = await wordCloudFrequenciesAsync(list);
    expect(capturedMessages.length).toBe(msgCountBefore);
    expect(fallback.enginePath).toBe('legacy');
    expect(fallback.hasEnglish).toBe(false);
  });
});
