import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { mountSidebar } from './panel.js';

// ---- DOM stubs -----------------------------------------------------------
// mountSidebar appends sidebar markup into #appBody via insertAdjacentHTML
// with position 'afterbegin' (sidebar must be the FIRST child of the wrapper).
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
  mountSidebar();
});

const html = () => captured[0].html;

describe('mountSidebar — markup parity', () => {
  it('mounts once into #appBody as its first child (afterbegin)', () => {
    expect(captured).toHaveLength(1);
    expect(captured[0].position).toBe('afterbegin');
  });

  it('keeps the aside chrome and folders section', () => {
    expect(html()).toContain('<aside');
    expect(html()).toContain('id="appSidebar"');
    expect(html()).toContain('aria-label="篩選與來源"');
    // Base (below lg): off-canvas drawer, invisible off-screen.
    expect(html()).toContain('w-72 max-w-[85vw] bg-slate-800 border-r border-slate-700/80');
    expect(html()).toContain('fixed inset-y-0 left-0 z-40');
    expect(html()).toContain('invisible -translate-x-full');
    expect(html()).toContain('transition-[transform,visibility] duration-200 ease-out');
    expect(html()).toContain('overscroll-contain px-4 pt-4 gap-6 shadow-2xl');
    // lg: restores the static translucent monolith sidebar.
    expect(html()).toContain('lg:static lg:inset-auto lg:z-auto lg:max-w-none');
    expect(html()).toContain('lg:bg-slate-800/50 lg:shadow-none');
    expect(html()).toContain('lg:visible lg:translate-x-0 lg:transition-none lg:overscroll-auto');
    // No max-* viewport downgrades in the shell.
    expect(html()).not.toMatch(/\bmax-(sm|md|lg|xl|2xl):/);
    expect(html()).toContain('資料夾 / 來源檔案');
    expect(html()).toContain('id="folderList"');
    expect(html()).toContain('id="totalSourceCount"');
    expect(html()).toContain('id="allFolderBtn"');
    expect(html()).toContain('data-folder="ALL"');
    expect(html()).toContain('id="allCountBadge"');
    expect(html()).toContain('全部書籤 (All Items)');
    expect(html()).toContain('data-lucide="gallery-vertical-end"'); // folder svg
  });

  it('keeps the drawer backdrop and drawer header chrome below lg', () => {
    expect(html()).toContain('id="sidebarBackdrop"');
    expect(html()).toContain('hidden fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden');
    expect(html()).toContain('id="sidebarDrawerHeader"');
    expect(html()).toContain('篩選與來源');
    expect(html()).toContain('id="sidebarCloseBtn"');
    expect(html()).toContain('aria-label="關閉篩選選單"');
    expect(html()).toContain('data-lucide="x"');
    // Square base (32px), coarse square (44px), icon centered.
    expect(html()).toContain('inline-flex items-center justify-center size-8 -mr-1 rounded-lg');
    expect(html()).toContain('pointer-coarse:min-h-11 pointer-coarse:min-w-11');
    // Close button links to the drawer shell for explicit dismissal wiring.
    const closeBtnMarkup = html().match(/<button id="sidebarCloseBtn"[^>]*>/)?.[0] ?? '';
    expect(closeBtnMarkup).toContain('aria-controls="appSidebar"');
    expect(closeBtnMarkup).not.toContain('aria-expanded=');
    // The drawer header sits before the folders marker inside the single scroll.
    expect(html().indexOf('id="sidebarDrawerHeader"')).toBeLessThan(
      html().indexOf('資料夾 / 來源檔案'),
    );
  });

  it('keeps all five language pills with their data-lang values and labels', () => {
    expect(html()).toContain('id="languageFilters"');
    expect(html()).toContain('語系過濾');
    expect(html()).toContain('data-lang="ALL"');
    expect(html()).toContain('data-lang="en"');
    expect(html()).toContain('data-lang="zh"');
    expect(html()).toContain('data-lang="ja"');
    expect(html()).toContain('data-lang="other"');
    expect(html()).toContain('>全部</button>');
    expect(html()).toContain('英文');
    expect(html()).toContain('中文');
    expect(html()).toContain('日文');
    expect(html()).toContain('其他');
    // The ALL pill starts active, the rest inactive (monolith classes).
    expect(html()).toMatch(/data-lang="ALL"\s*\n?\s*class="lang-btn active /);
    expect(html()).toContain(
      'lang-btn text-xs px-2.5 py-1 pointer-coarse:py-1.5 rounded-md bg-slate-700',
    );
  });

  it('keeps the tag cloud section with its empty-state hint', () => {
    expect(html()).toContain('id="tagFilterCloud"');
    expect(html()).toContain('自訂標籤');
    expect(html()).toContain('尚無標籤');
  });

  it('keeps the storage usage indicator', () => {
    expect(html()).toContain('id="storageUsageText"');
    expect(html()).toContain('id="storageProgressBar"');
    expect(html()).toContain('快取儲存空間');
    expect(html()).toContain('0 KB / 50MB');
    expect(html()).toContain('bg-indigo-500 h-full w-0 transition-all duration-300');
  });
});
