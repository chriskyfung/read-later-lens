import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { renderWordCloud, initWordCloud, resolveWarmLevel, warmWordCloud } from './wordcloud.js';
import { setBookmarks, setSearchQuery, setSortBy, searchQuery, activeTab } from '@/core/state';
import { loadKeywordsEngine } from '@/analytics/keywords.js';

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

const els = {};
const created = [];
const tabStubs = [
  { dataset: { tab: 'bookmarks' }, className: '' },
  { dataset: { tab: 'wordcloud' }, className: '' },
  { dataset: { tab: 'domains' }, className: '' },
  { dataset: { tab: 'linkage' }, className: '' },
];
const panelStubs = {};

beforeAll(async () => {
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

  setSearchQuery('');
  setBookmarks([
    {
      id: '1',
      title: 'apple pie recipe apple pie recipe',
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
  // Pre-warm the engine so the synchronous fallback path in
  // wordCloudFrequenciesAsync uses the engine (not legacy) when Worker is
  // unavailable in the test environment.
  await loadKeywordsEngine();
});

describe('renderWordCloud', () => {
  it('renders monolith-parity spans with visible counts', async () => {
    created.length = 0;
    await renderWordCloud();

    expect(created.length).toBeGreaterThan(0);
    for (const span of created) {
      // Class parity guards W4.
      expect(span.className).toContain('font-bold');
      expect(span.className).toContain('text-indigo-300');
      expect(span.className).toContain('hover:text-white');
      expect(span.className).toContain('word-cloud-item');
      // Label format guards W3 (count visible, not hover-only).
      expect(span.innerText).toMatch(/\(\d+\)$/);
      expect(span.style.fontSize).toMatch(/rem$/);
    }
  });

  it('click flow sets search, activates the bookmarks tab, renders', async () => {
    let renderCount = 0;
    const renderCb = () => {
      renderCount += 1;
    };
    setSearchQuery('');

    initWordCloud({ render: renderCb });
    created.length = 0;
    await renderWordCloud();
    created[0].onclick();

    expect(els.searchInput.value).not.toBe('');
    // Extracted tab-switch mechanics: activateTab runs directly (no switchTab
    // spy) — state and tab-bar styling both update.
    expect(activeTab).toBe('bookmarks');
    expect(tabStubs[0].className).toContain('main-tab active');
    // The bookmarks panel is unhidden by activateTab.
    expect(panelStubs.panelBookmarks.classList.contains('hidden')).toBe(false);
    expect(renderCount).toBe(1);
  });

  it('searchQuery state is set from the clicked word', async () => {
    setSearchQuery('');
    await renderWordCloud();
    created[0].onclick();
    // The label is `word (count)`; the query must be the bare word.
    const word = created[0].innerText.replace(/ \(\d+\)$/, '');
    expect(searchQuery).toBe(word);
  });

  it('shows the exact monolith empty-state span (guards W5)', async () => {
    setBookmarks([]);
    await renderWordCloud();
    expect(els.wordCloudContainer.innerHTML).toBe(
      '<span class="text-slate-500 text-xs">尚無文字資料可分析</span>',
    );
  });

  it('renders the resolved ranking mode label', async () => {
    setBookmarks([
      {
        id: '1',
        title: 'apple pie',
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
    // A single bookmark is a tiny corpus, so auto resolves to tf.
    await renderWordCloud();
    const label = els.wordCloudModeLabel;
    expect(label).toBeTruthy();
    expect(label.textContent).toBe('依出現次數排序');
  });

  it('does not leave a loading spinner after the worker resolves', async () => {
    setBookmarks([
      {
        id: '1',
        title: 'apple pie',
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
    await renderWordCloud();
    expect(els.wordCloudContainer.innerHTML).not.toContain('animate-spin');
    expect(els.wordCloudContainer.innerHTML).not.toContain('正在分析關鍵字…');
  });
});

// The lazy engine-load tests were removed: engine loading now happens inside
// the Web Worker, not on the main thread. Worker-level engine lifecycle is
// covered by src/analytics/worker/index.test.js.

describe('resolveWarmLevel', () => {
  const originalLocation = globalThis.location;
  const originalWindow = globalThis.window;

  afterEach(() => {
    globalThis.location = originalLocation;
    globalThis.window = originalWindow;
  });

  it('defaults to full when no override is present', () => {
    delete globalThis.location;
    globalThis.window = {};
    expect(resolveWarmLevel()).toBe('full');
  });

  it('honors the ?warmup=level1 query param', () => {
    globalThis.location = { href: 'http://localhost/?warmup=level1' };
    globalThis.window = {};
    expect(resolveWarmLevel()).toBe('engine-only');
  });

  it('honors the ?warmup=level2 query param', () => {
    globalThis.location = { href: 'http://localhost/?warmup=level2' };
    globalThis.window = {};
    expect(resolveWarmLevel()).toBe('full');
  });

  it('honors the ?warmup=off query param', () => {
    globalThis.location = { href: 'http://localhost/?warmup=off' };
    globalThis.window = {};
    expect(resolveWarmLevel()).toBe('off');
  });

  it('honors the localStorage override', () => {
    delete globalThis.location;
    globalThis.window = { localStorage: { getItem: () => 'level1' } };
    expect(resolveWarmLevel()).toBe('engine-only');
  });

  it('lets the query param win over localStorage', () => {
    globalThis.location = { href: 'http://localhost/?warmup=off' };
    globalThis.window = { localStorage: { getItem: () => 'level2' } };
    expect(resolveWarmLevel()).toBe('off');
  });
});

describe('renderWordCloud fast-path', () => {
  it('skips re-rendering when container and corpus key are unchanged', async () => {
    // Reset render state so the first render in this test is a genuine miss.
    initWordCloud({ render: () => {} });
    created.length = 0;
    await renderWordCloud();
    const firstRenderSpanCount = created.length;
    expect(firstRenderSpanCount).toBeGreaterThan(0);

    // Same bookmarks + same weighting: fast-path must skip all work.
    await renderWordCloud();
    expect(created.length).toBe(firstRenderSpanCount);
  });
});

describe('renderWordCloud view cache', () => {
  const bookmarkA = {
    id: 'vc-a',
    title: 'apple pie',
    url: 'https://a.com',
    article_preview: 'pie',
    content: '',
    instapaper_url: '',
    detected_language: 'en',
    tags: [],
    source_file_id: 'f1',
    source_file_name: 'a.csv',
  };
  const bookmarkB = {
    id: 'vc-b',
    title: 'orange tart',
    url: 'https://b.com',
    article_preview: 'tart',
    content: '',
    instapaper_url: '',
    detected_language: 'en',
    tags: [],
    source_file_id: 'f1',
    source_file_name: 'b.csv',
  };

  it('re-renders a previously cached corpus synchronously from cache', async () => {
    // Render A -> cached.
    setBookmarks([bookmarkA]);
    created.length = 0;
    await renderWordCloud();
    const aFirst = created[0].innerText;
    expect(aFirst).not.toBe('');

    // Render B -> different key, cache miss (re-computes).
    setBookmarks([bookmarkB]);
    created.length = 0;
    await renderWordCloud();

    // Back to A -> view-cache hit, re-render A's items synchronously.
    setBookmarks([bookmarkA]);
    created.length = 0;
    await renderWordCloud();
    expect(created.length).toBeGreaterThan(0);
    expect(created[0].innerText).toBe(aFirst);
    expect(created[0].innerText).toBe(aFirst);
  });
});

describe('warmWordCloud', () => {
  it('skips silently when there are no bookmarks', () => {
    setBookmarks([]);
    expect(() => warmWordCloud()).not.toThrow();
  });

  it('does not throw when bookmarks are present at the default level', async () => {
    setBookmarks([
      {
        id: 'warm-1',
        title: 'apple pie',
        url: 'https://a.com',
        article_preview: 'pie',
        content: '',
        instapaper_url: '',
        detected_language: 'en',
        tags: [],
        source_file_id: 'f1',
        source_file_name: 'a.csv',
      },
    ]);
    expect(() => warmWordCloud()).not.toThrow();
  });
});

describe('renderWordCloud label with auto weighting after sortBy change', () => {
  const bookmarks = [
    {
      id: 'label-1',
      title: 'apple pie',
      url: 'https://a.com',
      article_preview: 'pie',
      content: '',
      instapaper_url: '',
      detected_language: 'en',
      tags: [],
      source_file_id: 'f1',
      source_file_name: 'a.csv',
    },
    {
      id: 'label-2',
      title: 'orange tart',
      url: 'https://b.com',
      article_preview: 'tart',
      content: '',
      instapaper_url: '',
      detected_language: 'en',
      tags: [],
      source_file_id: 'f1',
      source_file_name: 'b.csv',
    },
  ];

  it('keeps the resolved mode label when sortBy changes with auto weighting', async () => {
    // Weighting default is 'auto'; tiny corpus resolves to 'tf'.
    setSortBy('newer');
    setBookmarks(bookmarks);
    await renderWordCloud();
    const label = document.getElementById('wordCloudModeLabel');
    expect(label.textContent).toBe('依出現次數排序');
    expect(label.textContent).not.toBe('自動判斷中…');

    // Reorder the same corpus (sortBy change). The order-independent corpus
    // key is identical, so the fast-path must skip and keep the resolved
    // label rather than clobbering it with '自動判斷中…'.
    setSortBy('older');
    await renderWordCloud();
    expect(label.textContent).toBe('依出現次數排序');
    expect(label.textContent).not.toBe('自動判斷中…');
  });
});
