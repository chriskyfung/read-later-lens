import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { mountHeader } from './shell.js';

// ---- DOM stubs -----------------------------------------------------------
// mountHeader appends header markup to document.body via insertAdjacentHTML
// with position 'afterbegin' (header must be the FIRST child of body).
const captured = [];

beforeAll(() => {
  globalThis.window = globalThis.window || {};
  globalThis.document = {
    body: {
      insertAdjacentHTML: (position, html) => {
        captured.push({ position, html });
      },
    },
    getElementById: () => null,
    createElement: () => ({ innerHTML: '', className: '' }),
  };
});

beforeEach(() => {
  captured.length = 0;
  mountHeader();
});

const html = () => captured[0].html;

describe('mountHeader — markup parity', () => {
  it('mounts once, as the first child of body (afterbegin)', () => {
    expect(captured).toHaveLength(1);
    expect(captured[0].position).toBe('afterbegin');
  });

  it('keeps the brand block and zh-TW title', () => {
    expect(html()).toContain('稍後閱讀透鏡 Read Later Lens');
    expect(html()).toContain('跨格式書籤聚合、智慧搜尋與動態文字分析系統');
    expect(html()).toContain('d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"'); // brand svg
  });

  it('keeps the search input with shortened placeholder and help button', () => {
    expect(html()).toContain('id="searchInput"');
    expect(html()).toContain('placeholder="搜尋標題、網址、預覽或標籤..."');
    expect(html()).toContain('title="輸入搜尋；Enter 立即搜尋；點擊 ❔ 看完整語法"');
    expect(html()).toContain('aria-describedby="rllTooltip"');
    expect(html()).toContain('id="searchHelpBtn"');
    expect(html()).toContain('data-lucide="circle-question-mark"');
    expect(html()).toContain('data-lucide="search"'); // search svg
    // Inner bar caps at xl so the wrapper's justify-center can center it.
    expect(html()).toContain('class="relative w-full max-w-xl"');
  });

  it('adds the quick-reset button with room reserved in the input', () => {
    expect(html()).toContain('id="clearSearchBtn"');
    expect(html()).toContain('清除搜尋條件');
    expect(html()).toContain('data-lucide="x"'); // reset svg
    expect(html()).toContain('pr-14'); // input padding leaves room for the button
  });

  it('keeps the import button with the hidden file input', () => {
    expect(html()).toContain('id="importBtn"');
    expect(html()).toContain('id="fileInput"');
    expect(html()).toContain('multiple accept=".csv,.json,.db,.sqlite"');
    expect(html()).toContain('選擇匯入來源並載入 CSV, JSON, 或 SQLite (.db) 檔案'); // title tooltip
    expect(html()).toContain('aria-label="匯入"');
    expect(html()).toContain('<span class="hidden sm:inline">匯入</span>');
    expect(html()).toContain('data-lucide="file-input"'); // import svg
    // The picker is opened by the button now — no label-wrapped input.
    expect(html()).not.toContain('<label');
    // Desktop buttons live in a sm:flex wrapper; mobile actions are in the More menu.
    expect(html()).toContain('hidden sm:flex items-center gap-1.5 sm:gap-2 shrink-0');
    // Touch target and compact padding below sm; original padding from sm up.
    expect(html()).toContain('pointer-coarse:min-h-11');
    expect(html()).toContain('px-2.5 sm:px-3.5');
  });

  it('keeps the save/back (export) button', () => {
    expect(html()).toContain('id="saveBackBtn"');
    expect(html()).toContain('儲存變更或匯出檔案');
    expect(html()).toContain('aria-label="匯出"');
    expect(html()).toContain('<span class="hidden sm:inline">匯出</span>');
    expect(html()).toContain('data-lucide="file-output"'); // export svg
    expect(html()).toContain('pointer-coarse:min-h-11');
    expect(html()).toContain('px-2.5 sm:px-3.5');
  });

  it('keeps the clear-cache button and its spinnerable icon', () => {
    expect(html()).toContain('id="clearCacheBtn"');
    expect(html()).toContain('id="clearCacheIcon"');
    expect(html()).toContain('清除本地快取');
    expect(html()).toContain('aria-label="清除本地快取"');
    expect(html()).toContain('data-lucide="trash"'); // clear-cache icon
    // Destructive emphasis below sm; original slate chrome from sm up.
    expect(html()).toContain('bg-rose-900/30 hover:bg-rose-900/50 text-rose-200');
    expect(html()).toContain('pointer-coarse:min-h-11 pointer-coarse:min-w-11');
    expect(html()).toContain('inline-flex items-center justify-center');
    expect(html()).toContain('sm:bg-slate-700 sm:hover:bg-slate-600 sm:text-slate-300');
  });

  it('renders the More actions menu trigger below sm', () => {
    expect(html()).toContain('id="actionsMenuBtn"');
    expect(html()).toContain('aria-label="更多操作"');
    expect(html()).toContain('aria-haspopup="menu"');
    expect(html()).toContain('aria-expanded="false"');
    expect(html()).toContain('data-lucide="ellipsis-vertical"');
    expect(html()).toContain('sm:hidden'); // desktop shows separate buttons instead
    expect(html()).toContain('pointer-coarse:min-h-11 pointer-coarse:min-w-11');
  });

  it('renders the More menu panel with icon + text items and a divider', () => {
    expect(html()).toContain('role="menu"');
    expect(html()).toContain('data-header-action="import"');
    expect(html()).toContain('data-header-action="export"');
    expect(html()).toContain('data-header-action="clear-cache"');
    expect(html()).toContain('<i class="size-4" data-lucide="file-input"></i> 匯入');
    expect(html()).toContain('<i class="size-4" data-lucide="file-output"></i> 匯出');
    expect(html()).toContain('<i class="size-4" data-lucide="trash"></i> 清除本地快取');
    expect(html()).toContain('role="separator"');
    // Destructive menuitem uses the shared destructive variant.
    expect(html()).toContain('hover:bg-rose-900/30 text-rose-300');
    // Non-destructive items use the shared base variant.
    expect(html()).toContain('hover:bg-slate-700 text-slate-200');
  });

  it('wraps into two rows below lg and restores the single row at lg', () => {
    expect(html()).toContain('flex flex-wrap items-center justify-between gap-x-3 gap-y-2');
    expect(html()).toContain('px-4 py-2.5');
    // Search: full-width second row below lg, floored at 200px, centered via
    // justify-center (inner bar caps at xl); original flex row at lg.
    expect(html()).toContain('order-last basis-full min-w-50 flex justify-center');
    expect(html()).toContain('lg:order-0 lg:basis-auto lg:flex-1 lg:max-w-xl lg:mx-8');
    // Actions row wraps below sm.
    expect(html()).toContain('gap-1.5 sm:gap-2');
    // Desktop restoration: original px-6/py-3 single row.
    expect(html()).toContain('lg:flex-nowrap lg:gap-x-0 lg:gap-y-0 lg:px-6 lg:py-3');
    expect(html()).toContain('z-20 shrink-0');
    // Mobile-first authoring: no max-* viewport downgrades anywhere.
    expect(html()).not.toMatch(/\bmax-(sm|md|lg|xl|2xl):/);
  });

  it('renders the hamburger toggle wired to the sidebar drawer', () => {
    expect(html()).toContain('id="sidebarToggleBtn"');
    expect(html()).toContain('aria-label="開啟篩選與來源"');
    expect(html()).toContain('aria-controls="appSidebar"');
    expect(html()).toContain('aria-expanded="false"');
    expect(html()).toContain('data-lucide="menu"');
    expect(html()).toContain('lg:hidden'); // drawer is static at lg
    expect(html()).toContain('pointer-coarse:min-h-11 pointer-coarse:min-w-11');
  });

  it('shows the short brand below sm and the full bilingual title from sm up', () => {
    expect(html()).toContain('<span class="sm:hidden">Read Later Lens</span>');
    expect(html()).toContain('<span class="hidden sm:inline">稍後閱讀透鏡 Read Later Lens</span>');
    expect(html()).toContain(
      'font-bold text-sm text-white tracking-wide truncate sm:text-base lg:text-lg',
    );
    // Tagline stays on desktop only.
    expect(html()).toContain('hidden lg:block');
    expect(html()).toContain('跨格式書籤聚合、智慧搜尋與動態文字分析系統');
  });

  it('uses the monolith header chrome classes at desktop sizes', () => {
    expect(html()).toContain('bg-slate-800/90 backdrop-blur-sm border-b border-slate-700');
    expect(html()).toContain('z-20 shrink-0');
  });
});
