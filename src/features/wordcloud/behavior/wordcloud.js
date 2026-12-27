/**
 * @fileoverview Word-cloud view.
 *
 * Matches the original monolith exactly: monolith span classes, visible
 * `${word} (${count})` labels, the monolith empty-state span, and the click
 * flow (set search query → activateTab('bookmarks') → renderAll()). Tab
 * switching uses the extracted mechanics in ./tabs.js; `renderAll` lives
 * in src/app/shell.js (set by src/main.js).
 *
 * The dynamic markup (empty-state, loading, and item spans) has been moved
 * to ../components/item.js to keep components pure; this file now
 * handles only DOM creation, the click flow, and delegates markup via
 * helpers from ./item.js.
 */

import { getFilteredBookmarks } from 'src/core/filters.js';
import { wordCloudFrequenciesAsync } from '@/analytics';
import { warmWordCloudWorker } from '@/analytics/wordcloud';
import { setSearchQuery } from '@/core/state';
import { setSearchInputValue } from '@/features/header';
import { activateTab } from '@/components/tabs';
import {
  wordCloudEmptyStateHtml,
  wordCloudItemClass,
  wordCloudItemLabel,
  wordCloudLoadingStateHtml,
} from '../components';
import { loadSettings, saveSettings } from './settingsStorage.js';
import { clampSettings, modeLabelText, pendingModeLabel } from './settings.js';

let deps = { render: () => {} };
/** Persisted user preference (default 'auto'); session-only if localStorage unavailable. */
let settings = loadSettings();
let weightingWired = false;
let weightingSelect = null;

/**
 * Resolve the idle warm-up level: 'full' (Level 2, default), 'engine-only'
 * (Level 1), or 'off'. Precedence: query param (?warmup=level2|level1|off) >
 * localStorage('rll.warmLevel') > default 'full'. Exported for testing.
 *
 * @returns {'full'|'engine-only'|'off'}
 */
export function resolveWarmLevel() {
  // Query-param override (guarded for jsdom/tests without a real location).
  let param;
  try {
    const url = new URL(globalThis.location?.href ?? 'http://localhost/');
    param = url.searchParams.get('warmup');
  } catch {
    param = null;
  }
  if (param === 'level2') return 'full';
  if (param === 'level1') return 'engine-only';
  if (param === 'off') return 'off';
  // localStorage override (best-effort, guarded like settingsStorage).
  try {
    const stored = globalThis.window?.localStorage?.getItem('rll.warmLevel');
    if (stored === 'level2') return 'full';
    if (stored === 'level1') return 'engine-only';
    if (stored === 'off') return 'off';
  } catch {
    // localStorage unavailable: ignore.
  }
  return 'full';
}

/**
 * Local serial helper (mirrors `terms.js` serialOf) so that changing `sortBy`
 * in the Bookmarks tab never busts the Word Cloud cache. Keyed on bookmark
 * object identity, which `getFilteredBookmarks()` preserves (it filters the
 * state array but returns the same record references).
 *
 * @type {WeakMap<object, number>}
 */
const recordSerial = new WeakMap();
/** @type {number} */
let nextSerial = 1;
/** @param {object} b */
function serialOfLocal(b) {
  let serial = recordSerial.get(b);
  if (serial === undefined) {
    serial = nextSerial += 1;
    recordSerial.set(b, serial);
  }
  return serial;
}

/**
 * Order-independent corpus key: numeric serials sorted, prefixed by weighting.
 * `aggregateEntries` is order-invariant, so `sortBy` changes don't bust cache.
 *
 * @param {import('@/core/model/BookmarkRecord.js').BookmarkRecord[]} list
 * @param {'auto'|'tf'|'tfidf'} weighting
 * @returns {string}
 */
function corpusKey(list, weighting) {
  const serials = [...list].map(serialOfLocal).sort((a, b) => a - b);
  return `${weighting}|${serials.join(',')}`;
}

// --- Render state ---

/** Monotonically increasing counter to discard out-of-order async resolutions. */
let renderGeneration = 0;

/**
 * Last render fingerprint: `{ key, container, mode, firstChild }`. When the
 * container still shows our last render (same first child) and the corpus key
 * matches, we skip all work synchronously — no loading flash, no IPC.
 */
let lastRendered = { key: null, container: null, mode: null, firstChild: null };

/** View cache: bounded LRU (max 16) of previously rendered clouds, keyed on
 * corpus key, so toggling filters/weighting and back is synchronous. */
const VIEW_CACHE_LIMIT = 16;
const viewCache = new Map();

function viewCacheGet(key) {
  const cached = viewCache.get(key);
  if (!cached) return null;
  // Refresh LRU recency.
  viewCache.delete(key);
  viewCache.set(key, cached);
  return cached;
}

function viewCacheSet(key, value) {
  if (viewCache.size >= VIEW_CACHE_LIMIT) {
    const oldestKey = viewCache.keys().next().value;
    viewCache.delete(oldestKey);
  }
  viewCache.set(key, value);
}

export function initWordCloud(injectedDeps) {
  deps = { ...deps, ...injectedDeps };
  settings = loadSettings();
  // Re-initialized dependencies bind fresh handlers; drop stale render
  // fingerprints and cached views so nothing from a previous init leaks in.
  lastRendered = { key: null, container: null, mode: null, firstChild: null };
  viewCache.clear();
  wireWeighting();
}

/** Wire the weighting select once; re-applies the saved value on every render. */
function wireWeighting() {
  if (weightingWired) return;
  weightingSelect = document.getElementById('wordCloudWeighting');
  // Guard for test/jsdom stubs that lack the real DOM API.
  if (!weightingSelect || typeof weightingSelect.addEventListener !== 'function') {
    return;
  }
  weightingSelect.value = settings.weighting;
  weightingSelect.addEventListener('change', (event) => {
    settings = clampSettings({ weighting: event.target.value });
    saveSettings(settings);
    renderWordCloud();
  });
  weightingWired = true;
}

/** Reflect the current setting on the select (idempotent). */
function syncWeightingSelect() {
  if (weightingSelect) weightingSelect.value = settings.weighting;
}

/**
 * Build the word-cloud item spans into a DocumentFragment (guarded for
 * minimal test DOM stubs that lack `createDocumentFragment`), then append
 * to the container in one batch.
 *
 * @param {HTMLElement} container
 * @param {Array<{ word: string, count: number, sizeRatio: number }>} items
 */
function renderItems(container, items) {
  const hasFragment = typeof document.createDocumentFragment === 'function';
  const fragment = hasFragment ? document.createDocumentFragment() : container;

  items.forEach(({ word, count, sizeRatio }) => {
    const item = document.createElement('span');
    item.className = wordCloudItemClass();
    item.style.fontSize = `${sizeRatio}rem`;
    item.innerText = wordCloudItemLabel({ word, count });
    item.onclick = () => {
      setSearchQuery(word);
      setSearchInputValue(word);
      activateTab('bookmarks');
      deps.render();
    };
    fragment.appendChild(item);
  });

  if (!hasFragment) {
    // Fragment fell back to the container itself (already appended live);
    // nothing further to do.
    return;
  }
  container.appendChild(fragment);
}

/**
 * Render the word-cloud tab.
 *
 * Extraction and aggregation run in a Web Worker (see `wordCloudFrequenciesAsync`),
 * so the main thread stays free for UI work. A loading placeholder renders
 * immediately; the worker result replaces it when ready. Engine loading and
 * failure handling happen inside the worker — this file no longer manages
 * the compromise lifecycle on the main thread.
 *
 * Caching layers:
 *   - `lastRendered` fast-path skips all work when the container already
 *     displays the up-to-date cloud (no loading flash, no IPC).
 *   - `viewCache` re-renders previously computed filter/weighting
 *     combinations synchronously from cached items.
 *   - `renderGeneration` is claimed before any synchronous return path, so
 *     fast-path and view-cache renders supersede older in-flight worker
 *     results; a stale async resolution is then discarded.
 */
export async function renderWordCloud() {
  const container = document.getElementById('wordCloudContainer');
  const labelEl = document.getElementById('wordCloudModeLabel');

  // Reflect the user's persisted weighting choice on the select.
  syncWeightingSelect();

  // The filtered list is expensive (relevance scoring, sorting) — compute
  // once per render rather than once per check.
  const filtered = getFilteredBookmarks();
  const key = corpusKey(filtered, settings.weighting);

  // Claim a generation before any return path so synchronous cache /
  // fast-path renders supersede older in-flight worker results. Claiming
  // here (after corpus prep, before the await) means a prep failure does
  // not orphan a spinner owned by a still-valid pending render.
  const generation = ++renderGeneration;

  // Fast path: the container already shows this exact corpus + weighting.
  // `children[0]` is used instead of `firstChild` so the check also works in
  // minimal test DOM stubs that don't implement `firstChild`. The corpus key
  // already incorporates the weighting, so a key match implies the same
  // weighting; comparing the resolved `mode` here would wrongly skip (e.g.
  // `weighting: 'auto'` resolves to `mode: 'tf'`).
  if (
    lastRendered.firstChild !== null &&
    container.children?.[0] === lastRendered.firstChild &&
    lastRendered.key === key
  ) {
    return;
  }

  // View-cache hit: re-render from cached items synchronously — no loading
  // flash, no worker IPC.
  const cached = viewCacheGet(key);
  if (cached) {
    container.innerHTML = '';
    if (cached.items.length === 0) {
      container.innerHTML = wordCloudEmptyStateHtml();
      if (labelEl) labelEl.textContent = '';
      lastRendered = {
        key,
        container,
        mode: settings.weighting,
        firstChild: container.children?.[0] ?? null,
      };
      return;
    }
    renderItems(container, cached.items);
    if (labelEl) labelEl.textContent = modeLabelText(cached.mode);
    lastRendered = {
      key,
      container,
      mode: settings.weighting,
      firstChild: container.children?.[0] ?? null,
    };
    return;
  }

  // Show the resolved-mode label immediately so users are not left waiting
  // on the slow worker. `auto` renders a pending state until the worker
  // returns its true resolved mode (see `pendingModeLabel`). This runs only
  // when we genuinely await the worker, so order-only changes (e.g. sortBy)
  // that hit the fast-path never clobber an already-resolved label.
  if (labelEl) labelEl.textContent = pendingModeLabel(settings.weighting);

  // Show a loading state immediately so the UI never freezes while the
  // worker extracts terms across thousands of bookmarks. The spinner and
  // text are rendered synchronously, before the worker await, so there is
  // no empty-container flash between showing the panel and the first paint.
  // Generation was claimed above, before any synchronous return path.
  container.innerHTML = wordCloudLoadingStateHtml();

  try {
    // Off-main-thread: extraction + aggregation in the Web Worker.
    // Falls back to synchronous computation if Workers are unavailable
    // or the worker errors — rendering never breaks.
    const { items, mode } = await wordCloudFrequenciesAsync(filtered, {
      weighting: settings.weighting,
    });

    // Stale-response guard: a newer render already started; discard this result.
    if (generation !== renderGeneration) return;

    if (items.length === 0) {
      container.innerHTML = wordCloudEmptyStateHtml();
      if (labelEl) labelEl.textContent = '';
      lastRendered = {
        key,
        container,
        mode,
        firstChild: container.children?.[0] ?? null,
      };
      viewCacheSet(key, { items: [], mode, enginePath: 'legacy', hasEnglish: false });
      return;
    }

    container.innerHTML = '';
    renderItems(container, items);
    if (labelEl) labelEl.textContent = modeLabelText(mode);
    lastRendered = {
      key,
      container,
      mode,
      firstChild: container.children?.[0] ?? null,
    };
    viewCacheSet(key, { items, mode, enginePath: 'legacy', hasEnglish: false });
  } catch (err) {
    // `wordCloudFrequenciesAsync` already falls back to sync computation,
    // so this is only for unexpected errors. Render nothing to avoid a
    // half-updated UI; the next renderAll() will retry. A stale failure is
    // still logged so it stays observable, but it must not clobber a newer
    // render's pending label, and the spinner must never be left spinning
    // after the current render fails.
    console.error('Word cloud render failed:', err);
    if (generation !== renderGeneration) return;
    container.innerHTML = '';
    if (labelEl) labelEl.textContent = '';
  }
}

/**
 * Idle pre-warming for the Word Cloud tab. Called at boot (see `main.js`).
 *
 * - Skips when there are no bookmarks.
 * - Without `Worker`, falls back to `preloadEngine()` (only if English
 *   bookmarks exist).
 * - With `Worker`, calls `warmWordCloudWorker({ preloadEngine: hasEnglish })`
 *   and, at Level 2 (`full`), pre-populates the view + bridge caches via
 *   `wordCloudFrequenciesAsync(filtered, { weighting })`.
 *
 * Best-effort: a failure here must never block the UI.
 */
export function warmWordCloud() {
  const filtered = getFilteredBookmarks();
  if (filtered.length === 0) return;

  const level = resolveWarmLevel();
  const hasEnglish = filtered.some((b) => b.detected_language === 'en');

  if (typeof Worker === 'undefined') {
    // No Worker: warm the main-thread engine only (only if English present).
    if (level !== 'off' && hasEnglish) {
      import('@/analytics/engine.js').then(({ preloadEngine }) => preloadEngine());
    }
    return;
  }

  if (level === 'engine-only' || level === 'full') {
    warmWordCloudWorker({ preloadEngine: hasEnglish });
  }

  if (level === 'full') {
    // Pre-compute the initial cloud so even the very first tab open is
    // instant. Best-effort: a failure here must not block the UI.
    wordCloudFrequenciesAsync(filtered, { weighting: settings.weighting }).catch(() => {});
  }
}
