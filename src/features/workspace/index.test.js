// @vitest-environment jsdom

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mountWorkspace, WORKSPACE_IDS } from './index.js';
import * as workspace from './index.js';

// mountWorkspace appends the composed <main> to #appBody via
// insertAdjacentHTML with position 'beforeend' (main must follow the sidebar).
beforeEach(() => {
  document.body.innerHTML = '<div id="appBody"><div id="sentinel"></div></div>';
  mountWorkspace();
});

// --- DOM assertion helpers -------------------------------------------------
// Assert individual class tokens on a scoped element instead of exact class
// strings: token order, whitespace, and decorative neighbours may change
// freely, while the structural tokens listed at each call site must survive.

const byId = (id) => document.getElementById(id);

function mustById(id) {
  const el = byId(id);
  expect(el, `#${id}`).not.toBeNull();
  return el;
}

function expectClasses(el, tokens) {
  for (const token of tokens) {
    expect(
      el.classList.contains(token),
      `${el.id || el.tagName} lacks .${token} (has "${el.className}")`,
    ).toBe(true);
  }
}

const textOf = (el) => el.textContent.replace(/\s+/g, ' ').trim();

function expectIcon(scope, name) {
  expect(scope.querySelector(`[data-lucide="${name}"]`), `data-lucide=${name}`).not.toBeNull();
}

const root = () => mustById(WORKSPACE_IDS.WORKSPACE);

// Structural anchors (nesting under known ids — no test-only markup hooks):
// control bar = first div child of <main>; intro card = panel's first
// element child; its text wrapper = the card's first element child.
const controlBarEl = () => root().querySelector(':scope > div');
const tabStripEl = () => {
  const bookmarksTab = tabs().find((t) => t.dataset.tab === 'bookmarks');
  expect(bookmarksTab).not.toBeNull();
  return bookmarksTab.parentElement;
};
const rightControlsEl = () => tabStripEl().nextElementSibling;
const tabs = () => [...root().querySelectorAll('[data-tab]')];

function expectIntroCardLayout(panel) {
  const card = panel.firstElementChild;
  expectClasses(card, ['flex', 'flex-col', 'md:flex-row', 'md:items-center', 'md:justify-between']);
  expectClasses(card.firstElementChild, ['min-w-0', 'flex-1']);
  return card;
}

describe('mountWorkspace — composition', () => {
  it('mounts once into #appBody with beforeend (after the sidebar)', () => {
    const appBody = mustById('appBody');
    expect([...appBody.children].map((el) => el.id)).toEqual(['sentinel', 'appWorkspace']);
  });

  it('composes control bar → viewport → panels 1-4 inside <main>', () => {
    const main = root();
    expectClasses(main, ['flex-1', 'flex', 'flex-col', 'min-w-0', 'overflow-hidden']);

    // <main> children: control bar, then the scrolling viewport.
    const controlBar = controlBarEl();
    expect(main.firstElementChild).toBe(controlBar);
    expect(main.lastElementChild.id).toBe(WORKSPACE_IDS.CONTENT_VIEWPORT);

    const viewport = mustById(WORKSPACE_IDS.CONTENT_VIEWPORT);
    expect([...viewport.children].map((el) => el.id)).toEqual([
      'panelBookmarks',
      'panelWordcloud',
      'panelDomains',
      'panelLinkage',
    ]);
  });
});

describe('workspace facade — export parity', () => {
  it('resolves every name the facade promises', () => {
    // The bundle build catches a missing barrel export, but the test suite
    // does not, so pin the two surfaces here. A re-export of a name the
    // barrel does not have resolves to undefined rather than failing at
    // import time, so the value is what is asserted.
    const promised = ['workspaceHtml', 'mountWorkspace', 'WORKSPACE_IDS'];
    for (const name of promised) {
      expect(workspace[name], name).toBeDefined();
    }
  });
});

describe('WORKSPACE_IDS — markup parity', () => {
  it('renders every id the table names', () => {
    for (const [key, id] of Object.entries(WORKSPACE_IDS)) {
      if (key === 'APP_BODY') continue; // the mount target, not markup
      mustById(id);
    }
  });
});

describe('mountWorkspace — missing #appBody', () => {
  it('warns and skips mounting instead of throwing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      document.body.innerHTML = '';
      expect(() => mountWorkspace()).not.toThrow();
      expect(document.getElementById('appWorkspace')).toBeNull();
      expect(warn).toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });
});

describe('controlBar — markup parity', () => {
  it('keeps the four view tabs with data-tab values, labels and active start', () => {
    const allTabs = tabs();
    expect(allTabs.map((t) => t.dataset.tab)).toEqual([
      'bookmarks',
      'domains',
      'wordcloud',
      'linkage',
    ]);

    const [bookmarksTab, domainsTab, wordcloudTab, linkageTab] = allTabs;
    expectClasses(bookmarksTab, ['main-tab', 'active']);
    for (const tab of [domainsTab, wordcloudTab, linkageTab]) {
      expectClasses(tab, ['main-tab']);
      expect(tab.classList.contains('active')).toBe(false);
    }

    expect(textOf(bookmarksTab)).toContain('書籤列表');
    expect(mustById(WORKSPACE_IDS.FILTERED_COUNT).textContent).toBe('0');
    expect(textOf(wordcloudTab)).toContain('文字雲');
    expectIcon(wordcloudTab, 'letters');
    expect(textOf(domainsTab)).toContain('域名統計');
    expectIcon(domainsTab, 'chart-bar-decreasing');
    expect(textOf(linkageTab)).toContain('概念關聯網');
    expectIcon(linkageTab, 'graph-star');
  });

  it('wraps into a scrollable tab strip below lg and restores the desktop row at lg', () => {
    expectClasses(controlBarEl(), ['flex', 'flex-wrap', 'lg:flex-nowrap', 'lg:justify-between']);
    expectClasses(tabStripEl(), [
      'max-w-full',
      'min-w-0',
      'overflow-x-auto',
      'overscroll-x-contain',
    ]);
    expectClasses(rightControlsEl(), ['flex', 'flex-wrap']);

    // No max-* variants in the workspace: below-lg behaviour is expressed
    // with positive lg: tokens, so a max-sm:/max-lg: token is a regression.
    // (A stray quote in a class attribute is now a parse-level failure that
    // surfaces as a missing token above, so it needs no string check.)
    const offenders = [...root().querySelectorAll('*')]
      .filter((el) =>
        [...el.classList].some((t) => t.startsWith('max-sm:') || t.startsWith('max-lg:')),
      )
      .map((el) => el.id || el.tagName);
    expect(offenders).toEqual([]);

    // All four tabs must never shrink and never wrap so they stay on one line.
    for (const tab of tabs()) {
      expectClasses(tab, ['shrink-0', 'whitespace-nowrap']);
    }
  });

  it('keeps the sort dropdown with all five options', () => {
    const select = mustById(WORKSPACE_IDS.SORT_SELECT);
    expect(textOf(select.parentElement)).toContain('排序方式:');

    const options = [...select.options];
    const values = options.map((o) => o.value);
    for (const v of ['relevance', 'newer', 'older', 'title_asc', 'title_desc']) {
      expect(values, v).toContain(v);
    }
    expect(options.find((o) => o.value === 'relevance').textContent.trim()).toBe(
      '搜尋相關度 (Relevance)',
    );
    expect(options.find((o) => o.value === 'title_asc').textContent.trim()).toBe('標題 A-Z');
    expect(options.find((o) => o.value === 'title_desc').textContent.trim()).toBe('標題 Z-A');
  });

  it('keeps the batch action bar (hidden at start)', () => {
    const bar = mustById(WORKSPACE_IDS.BATCH_ACTION_BAR);
    expect(bar.classList.contains('hidden')).toBe(true);
    mustById(WORKSPACE_IDS.BATCH_DELETE_BTN);
    mustById(WORKSPACE_IDS.BATCH_CANCEL_BTN);
    expect(textOf(mustById(WORKSPACE_IDS.SELECTED_COUNT).parentElement)).toBe('已選擇 0 項');
    expect(textOf(mustById(WORKSPACE_IDS.BATCH_DELETE_BTN))).toBe('批量刪除');
  });
});

describe('panelBookmarks — markup parity', () => {
  it('keeps the select-all row, cards grid and empty state', () => {
    const panel = mustById('panelBookmarks');
    expectClasses(panel, ['tab-panel', '@container']); // visible at start
    expect(panel.classList.contains('hidden')).toBe(false);

    const checkbox = mustById('selectAllCheckbox');
    expect(textOf(checkbox.closest('label'))).toContain('全選本頁書籤');
    expect(mustById('activeFilterSummary').textContent.trim()).toBe('顯示全部資料');

    const grid = mustById('bookmarkCardsGrid');
    expect(panel.contains(grid)).toBe(true);
    // Container-query breakpoints are structural: the panel must stay a
    // container for the @min-*/@4xl grid tokens to mean anything.
    expectClasses(grid, [
      'grid',
      'grid-cols-1',
      '@min-[30rem]:grid-cols-2',
      '@4xl:grid-cols-3',
      '@min-[108rem]:grid-cols-4',
    ]);

    const emptyState = mustById('emptyState');
    expect(emptyState.classList.contains('hidden')).toBe(true); // hidden until a search is empty
    expect(textOf(emptyState)).toContain('尚未載入書籤或未找到符合的資料');
    expect(textOf(emptyState)).toContain(
      '點擊右上角的「匯入」載入 Instapaper 的 CSV, JSON 或 SQLite (.db) 檔案。',
    );
    expectIcon(emptyState, 'book-open'); // empty-state icon
  });
});

describe('panelWordcloud — markup parity', () => {
  it('keeps the hidden panel, intro card and container', () => {
    const panel = mustById('panelWordcloud');
    expectClasses(panel, ['tab-panel', 'hidden', 'h-full', 'flex', 'flex-col']);

    const card = expectIntroCardLayout(panel);
    expectIcon(card, 'letters');
    expect(textOf(card)).toContain('關鍵字文字雲 (Word Cloud Analytics)');
    expect(textOf(card)).toContain('N-Gram 斷詞分析');

    const container = mustById('wordCloudContainer');
    expect(panel.contains(container)).toBe(true);
    expectClasses(container, ['flex', 'flex-wrap']);
  });
});

describe('panelDomains — markup parity', () => {
  it('keeps the hidden panel, intro card and container', () => {
    const panel = mustById('panelDomains');
    expectClasses(panel, ['tab-panel', 'hidden']);

    expectIcon(panel, 'chart-bar-decreasing');
    expect(textOf(panel)).toContain('來源域名與網站統計分析');
    expect(textOf(panel)).toContain('前 15 大熱門網站來源與比例');

    // Container layout (max-width, spacing) is presentation, not contracted.
    expect(panel.contains(mustById('domainChartContainer'))).toBe(true);
  });
});

describe('panelLinkage — markup parity', () => {
  it('keeps the hidden panel, zoom controls and canvas', () => {
    const panel = mustById('panelLinkage');
    expectClasses(panel, ['tab-panel', 'hidden', 'h-full', 'flex', 'flex-col', 'relative']);

    const card = expectIntroCardLayout(panel);
    expectIcon(card, 'graph-star');
    expect(textOf(card)).toContain('書籤概念關聯圖 (D3 Force Graph)');
    expect(textOf(card)).toContain(
      '依據共用關鍵字與域名建立拓撲。節點大小代表關聯度，顏色代表域名。支援滾輪縮放與拖曳。',
    );

    // Toolbar wrapper: wraps on narrow widths and never shrinks away.
    const toolbar = mustById('zoomInBtn').parentElement;
    expect(card.contains(toolbar)).toBe(true);
    expectClasses(toolbar, ['flex', 'flex-wrap', 'shrink-0']);

    // Coarse-pointer touch targets, a visible focus ring, and accessible
    // names on the toolbar. Attribute values are read individually, so
    // attribute order in the template is free to change.
    const toolbarButtons = [
      { id: 'zoomInBtn', label: '放大', icon: 'zoom-in', minW: true },
      { id: 'zoomOutBtn', label: '縮小', icon: 'zoom-out', minW: true },
      { id: 'fitAllNodesBtn', label: '顯示全部節點', icon: 'maximize', minW: true },
      {
        id: 'linkageSettingsBtn',
        label: '關聯圖設定',
        icon: 'sliders-horizontal',
        minW: true,
        aria: {
          'aria-haspopup': 'dialog',
          'aria-expanded': 'false',
          'aria-controls': 'rllPopover',
        },
      },
      { id: 'resetGraphBtn', label: null, icon: null, minW: false, text: '重置視圖' },
    ];
    for (const { id, label, icon, minW, text: buttonText, aria = {} } of toolbarButtons) {
      const btn = mustById(id);
      expect(btn.getAttribute('type'), id).toBe('button');
      if (label !== null) {
        expect(btn.getAttribute('aria-label'), id).toBe(label);
        expect(btn.getAttribute('title'), id).toBe(label);
      }
      if (icon !== null) expectIcon(btn, icon);
      if (buttonText) expect(textOf(btn)).toBe(buttonText);
      expectClasses(btn, [
        'pointer-coarse:min-h-11',
        'focus-visible:ring-2',
        ...(minW ? ['pointer-coarse:min-w-11'] : []),
      ]);
      // Static ARIA contract for the dialog trigger (added by #200).
      for (const [attr, value] of Object.entries(aria)) {
        expect(btn.getAttribute(attr), `${id}.${attr}`).toBe(value);
      }
    }

    // Canvas sizing is presentation; only its mount point is contracted.
    expect(panel.contains(mustById('d3GraphCanvas'))).toBe(true);
    // The D3 tooltip is portaled to document.body, not rendered inside the panel.
    expect(panel.querySelector('#graphTooltip')).toBeNull();
  });
});
