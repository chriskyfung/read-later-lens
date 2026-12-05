/** @fileoverview Word-cloud computation barrel — stable public surface.
 *
 * Re-exports the public API so `src/analytics/index.js` and consumers keep a
 * single import path (`@/analytics`) while the implementation lives in
 * `terms.js` / `frequency.js` / `worker.js`.
 */

export { wordCloudFrequencies, wordCloudItems } from './frequency.js';
export { wordCloudFrequenciesAsync, warmWordCloudWorker } from './worker.js';
