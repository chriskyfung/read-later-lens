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

import { wordCloudFrequenciesAsync } from './worker.js';

let capturedUrl;
const originalWorker = globalThis.Worker;
const originalMessageChannel = globalThis.MessageChannel;

/** Captures the URL passed to the Worker constructor and returns a no-op worker. */
class CapturingWorker {
  constructor(url) {
    capturedUrl = url;
  }
  postMessage() {}
  terminate() {}
  addEventListener() {}
  removeEventListener() {}
}

function minimalMessageChannel() {
  const port = { postMessage: () => {}, close: () => {} };
  return { port1: port, port2: port };
}

beforeEach(() => {
  capturedUrl = undefined;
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

    const path = fileURLToPath(capturedUrl);
    expect(existsSync(path)).toBe(true);
    expect(path).toContain('src/analytics/worker/index.js');
    expect(path).not.toContain('src/analytics/wordcloud/worker/index.js');
  });
});
