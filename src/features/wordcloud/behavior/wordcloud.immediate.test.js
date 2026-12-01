/** Regression test: the resolved-mode label updates immediately on mode
 * change, without waiting for the slow Web Worker promise.
 *
 * In particular, `auto` must render a pending state synchronously instead
 * of leaving a stale label until `wordCloudFrequenciesAsync` resolves.
 *
 * `@/analytics` is mocked so `wordCloudFrequenciesAsync` never resolves,
 * isolating the synchronous label update from the worker.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setBookmarks } from '@/core/state';
import { pendingModeLabel } from './settings.js';

const neverResolve = new Promise(() => {});
const mockAnalytics = vi.hoisted(() => ({
  wordCloudFrequenciesAsync: vi.fn(() => neverResolve),
}));

vi.mock('@/analytics', () => mockAnalytics);

import { renderWordCloud, initWordCloud } from './wordcloud.js';

let created;
const els = {};

function makeEl() {
  return {
    innerText: '',
    innerHTML: '',
    className: '',
    style: {},
    value: '',
    children: [],
    appendChild(c) {
      this.children.push(c);
    },
  };
}

function makePanel(id) {
  return {
    id,
    classList: {
      _s: new Set(['tab-panel', 'hidden']),
      add(c) {
        this._s.add(c);
      },
      remove(c) {
        this._s.delete(c);
      },
      contains(c) {
        return this._s.has(c);
      },
    },
  };
}

const tabStubs = [
  { dataset: { tab: 'bookmarks' }, className: '' },
  { dataset: { tab: 'wordcloud' }, className: '' },
  { dataset: { tab: 'domains' }, className: '' },
  { dataset: { tab: 'linkage' }, className: '' },
];
const panelStubs = {};

beforeEach(() => {
  mockAnalytics.wordCloudFrequenciesAsync.mockClear();

  globalThis.document = globalThis.document || {};
  globalThis.document.getElementById = (id) => {
    if (!els[id]) els[id] = makeEl();
    return els[id];
  };
  globalThis.document.createElement = () => {
    const e = makeEl();
    created.push(e);
    return e;
  };
  const panels = ['panelBookmarks', 'panelWordcloud', 'panelDomains', 'panelLinkage'].map((id) => {
    const p = makePanel(id);
    panelStubs[id] = p;
    els[id] = p; // getElementById must resolve to the panel stub
    return p;
  });
  globalThis.document.querySelectorAll = (sel) => (sel === '.main-tab' ? tabStubs : panels);
  globalThis.window = globalThis.window || {};

  created = [];
  setBookmarks([
    {
      id: '1',
      title: 'apple pie recipe',
      url: 'https://a.com/x',
      article_preview: 'pie text',
      content: '',
      instapaper_url: 'https://www.instapaper.com/read/1',
      detected_language: 'en',
      tags: [],
      source_file_id: 'f1',
      source_file_name: 'a.csv',
    },
  ]);

  initWordCloud({ render: () => {} });
});

afterEach(() => {
  delete globalThis.document;
});

describe('renderWordCloud — immediate mode label', () => {
  it('shows the pending auto label synchronously, before the worker resolves', () => {
    // Call without awaiting: execution stops at the first await inside
    // renderWordCloud, but the label set runs synchronously before it.
    renderWordCloud();

    const label = els.wordCloudModeLabel;
    expect(label).toBeTruthy();
    // auto → pending state shown immediately (this was the gap).
    expect(label.textContent).toBe(pendingModeLabel('auto'));
    // The mock worker was invoked exactly once.
    expect(mockAnalytics.wordCloudFrequenciesAsync).toHaveBeenCalledTimes(1);
  });
});
