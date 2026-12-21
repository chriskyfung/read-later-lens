import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { mountWorkspace, workspaceHtml, WORKSPACE_IDS } from './index.js';
import * as workspace from './index.js';

// ---- DOM stubs -----------------------------------------------------------
// mountWorkspace appends the composed <main> to #appBody via
// insertAdjacentHTML with position 'beforeend' (main must follow the sidebar).
const captured = [];

beforeAll(() => {
  globalThis.window = globalThis.window || {};
  globalThis.document = {
    getElementById: (id) => {
      if (id === 'appBody') {
        return {
          insertAdjacentHTML: (position, html) => {
            captured.push({ position, html });
          },
        };
      }
      return null;
    },
    createElement: () => ({ innerHTML: '', className: '' }),
  };
});

beforeEach(() => {
  captured.length = 0;
  mountWorkspace();
});

const html = () => workspaceHtml();

describe('mountWorkspace — composition', () => {
  it('mounts once into #appBody with beforeend (after the sidebar)', () => {
    expect(captured).toHaveLength(1);
    expect(captured[0].position).toBe('beforeend');
  });

  it('composes control bar → viewport → panels 1-4 inside <main>', () => {
    const order = [
      'Control Bar: Sort, View Tabs & Batch Actions',
      'Main Display Panels Container',
      'id="panelBookmarks"',
      'id="panelWordcloud"',
      'id="panelDomains"',
      'id="panelLinkage"',
    ];
    const positions = order.map((m) => html().indexOf(m));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(html()).toMatch(
      /^[\s\S]*<main id="appWorkspace" class="flex-1 flex flex-col min-w-0 bg-slate-900 overflow-hidden">/,
    );
    expect(html()).toMatch(/<\/main>\s*$/);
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
      expect(html(), key).toContain(`id="${id}"`);
    }
  });
});

describe('mountWorkspace — missing #appBody', () => {
  it('warns and skips mounting instead of throwing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const original = globalThis.document.getElementById;
    globalThis.document.getElementById = (id) => (id === 'appBody' ? null : original(id));

    try {
      captured.length = 0;
      expect(() => mountWorkspace()).not.toThrow();
      expect(captured).toHaveLength(0);
      expect(warn).toHaveBeenCalled();
    } finally {
      globalThis.document.getElementById = original;
      warn.mockRestore();
    }
  });
});

describe('controlBar — markup parity', () => {
  it('keeps the four view tabs with data-tab values, labels and active start', () => {
    expect(html()).toContain('data-tab="bookmarks"');
    expect(html()).toContain('data-tab="wordcloud"');
    expect(html()).toContain('data-tab="domains"');
    expect(html()).toContain('data-tab="linkage"');
    expect(html()).toContain('書籤列表 (<span id="filteredCount">0</span>)');
    expect(html()).toContain('<i class="size-3" data-lucide="letters"></i> 文字雲');
    expect(html()).toContain('<i class="size-3" data-lucide="chart-bar-decreasing"></i> 域名統計');
    expect(html()).toContain(
      '<i class="size-4 shrink-0" data-lucide="graph-star"></i> 書籤概念關聯圖 (D3 Force Graph)',
    );
    expect(html()).toMatch(/data-tab="bookmarks"\s*\n?\s*class="main-tab active /);
    expect(html()).toContain(
      'main-tab shrink-0 whitespace-nowrap px-3 py-1 rounded-md text-xs font-medium text-slate-400',
    );
  });

  it('wraps into a scrollable tab strip below lg and restores the desktop row at lg', () => {
    expect(html()).toContain('flex flex-wrap items-center justify-center gap-x-2 gap-y-2');
    expect(html()).toContain('max-w-full min-w-0 overflow-x-auto overscroll-x-contain');
    expect(html()).toContain('pb-2 sm:pb-1');
    expect(html()).toContain(
      'lg:flex-nowrap lg:justify-between lg:gap-x-0 lg:gap-y-0 lg:px-6 lg:py-3',
    );
    expect(html()).toContain('flex flex-wrap items-center justify-center gap-2 sm:gap-3');
    expect(html()).not.toContain('max-sm:');
    expect(html()).not.toContain('max-lg:');
    // No stray quote leaking into the linkage tab class attribute.
    expect(html()).not.toContain('gap-1""');
    // All four tabs must never shrink and never wrap so they stay on one line.
    expect((html().match(/shrink-0/g) || []).length).toBeGreaterThanOrEqual(4);
    expect((html().match(/whitespace-nowrap/g) || []).length).toBeGreaterThanOrEqual(4);
  });

  it('keeps the sort dropdown with all five options', () => {
    expect(html()).toContain('id="sortSelect"');
    expect(html()).toContain('排序方式:');
    for (const v of ['relevance', 'newer', 'older', 'title_asc', 'title_desc']) {
      expect(html(), v).toContain(`value="${v}"`);
    }
    expect(html()).toContain('搜尋相關度 (Relevance)');
    expect(html()).toContain('標題 A-Z');
    expect(html()).toContain('標題 Z-A');
  });

  it('keeps the batch action bar (hidden at start)', () => {
    expect(html()).toContain('id="batchActionBar"');
    expect(html()).toContain('id="selectedCount"');
    expect(html()).toContain('id="batchDeleteBtn"');
    expect(html()).toContain('id="batchCancelBtn"');
    expect(html()).toContain('已選擇 <strong id="selectedCount">0</strong> 項');
    expect(html()).toContain('批量刪除');
    expect(html()).toMatch(/id="batchActionBar"\s*\n?\s*class="hidden /);
  });
});
// END-PART1

describe('panelBookmarks — markup parity', () => {
  it('keeps the select-all row, cards grid and empty state', () => {
    expect(html()).toContain('id="panelBookmarks"');
    expect(html()).toMatch(/id="panelBookmarks" class="tab-panel @container">/); // visible at start
    expect(html()).toContain('id="selectAllCheckbox"');
    expect(html()).toContain('全選本頁書籤');
    expect(html()).toContain('id="activeFilterSummary"');
    expect(html()).toContain('顯示全部資料');
    expect(html()).toContain('id="bookmarkCardsGrid"');
    expect(html()).toMatch(/grid grid-cols-1 .* gap-4/s);
    expect(html()).toMatch(
      /grid-cols-1 @min-\[30rem\]:grid-cols-2 @4xl:grid-cols-3 @min-\[108rem\]:grid-cols-4/,
    );
    expect(html()).toContain('id="emptyState"');
    expect(html()).toContain('尚未載入書籤或未找到符合的資料');
    expect(html()).toContain(
      '點擊右上角的「匯入」載入 Instapaper 的 CSV, JSON 或 SQLite (.db) 檔案。',
    );
    expect(html()).toContain('data-lucide="book-open"'); // empty-state icon
  });
});

describe('panelWordcloud — markup parity', () => {
  it('keeps the hidden panel, intro card and container', () => {
    expect(html()).toMatch(/id="panelWordcloud" class="tab-panel hidden h-full flex flex-col">/);
    expect(html()).toContain(
      'class="bg-slate-800/60 border border-slate-700/70 rounded-xl p-4 sm:p-5 mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4 z-10"',
    );
    expect(html()).toContain('<div class="min-w-0 flex-1">');
    expect(html()).toContain(
      '<i class="size-4 shrink-0" data-lucide="letters"></i> 關鍵字文字雲 (Word Cloud Analytics)',
    );
    expect(html()).toContain('N-Gram 斷詞分析');
    expect(html()).toContain('id="wordCloudContainer"');
    expect(html()).toContain('flex flex-wrap items-center justify-center gap-3');
  });
});

describe('panelDomains — markup parity', () => {
  it('keeps the hidden panel, intro card and container', () => {
    expect(html()).toMatch(/id="panelDomains" class="tab-panel hidden">/);
    expect(html()).toContain(
      '<i class="size-4" data-lucide="chart-bar-decreasing"></i> 來源域名與網站統計分析',
    );
    expect(html()).toContain('前 15 大熱門網站來源與比例');
    expect(html()).toContain('id="domainChartContainer"');
    expect(html()).toContain('space-y-3 max-w-3xl mx-auto');
  });
});

describe('panelLinkage — markup parity', () => {
  it('keeps the hidden panel, zoom controls and canvas', () => {
    expect(html()).toMatch(
      /id="panelLinkage" class="tab-panel hidden h-full flex flex-col relative">/,
    );
    expect(html()).toContain(
      'class="bg-slate-800/60 border border-slate-700/70 rounded-xl p-4 mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4 z-10"',
    );
    expect(html()).toContain('<div class="min-w-0 flex-1">');
    expect(html()).toContain(
      '<i class="size-4 shrink-0" data-lucide="graph-star"></i> 書籤概念關聯圖 (D3 Force Graph)',
    );
    expect(html()).toContain(
      '依據共用關鍵字與域名建立拓撲。節點大小代表關聯度，顏色代表域名。支援滾輪縮放與拖曳。',
    );
    expect(html()).toContain('id="zoomInBtn"');
    expect(html()).toContain('id="zoomOutBtn"');
    expect(html()).toContain('id="resetGraphBtn"');
    expect(html()).toContain('title="放大"');
    expect(html()).toContain('title="縮小"');
    expect(html()).toContain('title="顯示全部節點"'); // fit-all-nodes control
    expect(html()).toContain('重置視圖');
    expect(html()).toContain('<div class="flex flex-wrap items-center gap-2 shrink-0">');
    // Coarse-pointer touch targets and accessible names on the toolbar.
    expect(html()).toContain('id="zoomInBtn" type="button" aria-label="放大"');
    expect(html()).toContain('id="zoomOutBtn" type="button" aria-label="縮小"');
    expect(html()).toContain('id="fitAllNodesBtn" type="button" aria-label="顯示全部節點"');
    expect(html()).toContain('id="linkageSettingsBtn" type="button" aria-label="關聯圖設定"');
    expect(html()).toContain('id="resetGraphBtn" type="button"');
    expect(html()).toContain(
      'inline-flex items-center justify-center bg-slate-700 hover:bg-slate-600 text-slate-200 p-1.5 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 pointer-coarse:min-h-11 pointer-coarse:min-w-11"',
    );
    expect(html()).toContain(
      'class="bg-slate-700 hover:bg-slate-600 text-xs text-slate-200 px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 pointer-coarse:min-h-11"',
    );
    expect(html()).toContain('data-lucide="zoom-in"'); // zoom-in control icon
    expect(html()).toContain('data-lucide="zoom-out"'); // zoom-out control icon
    expect(html()).toContain('data-lucide="maximize"'); // fit-all-nodes control icon
    expect(html()).toContain('id="d3GraphCanvas"');
    expect(html()).toContain('min-h-112.5');
    // Linkage settings button opens the reusable popover.
    expect(html()).toContain('id="linkageSettingsBtn"');
    expect(html()).toContain('title="關聯圖設定"');
    expect(html()).toContain('data-lucide="sliders-horizontal"');
  });

  it('keeps the fixed D3 tooltip with its field ids', () => {
    expect(html()).toContain('id="graphTooltip"');
    expect(html()).toContain('-translate-x-1/2 -translate-y-full');
    expect(html()).toContain('id="ttTitle"');
    expect(html()).toContain('id="ttDomain"');
    expect(html()).toContain('id="ttTags"');
    expect(html()).toContain('line-clamp-2');
  });
});
