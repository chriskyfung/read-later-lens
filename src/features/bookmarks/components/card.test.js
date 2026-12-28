import { describe, it, expect } from 'vitest';
import { bookmarkCardClass, bookmarkCardHtml } from './card.js';

// Minimal record mirroring tests/views-bookmarks.test.js fixtures.
const bookmark = {
  id: '1',
  title: 'Apple <News>',
  url: 'https://www.apple.com/x',
  instapaper_url: 'https://www.instapaper.com/read/1',
  article_preview: 'pie text',
  detected_language: 'en',
  source_file_name: 'My Export.csv',
  tags: ['tech', 'fruit'],
};

describe('bookmarkCardClass', () => {
  it('highlights a selected card with the indigo ring', () => {
    const cls = bookmarkCardClass(true);
    expect(cls).toContain('border-indigo-500 ring-1 ring-indigo-500');
  });

  it('uses the muted border for an unselected card', () => {
    const cls = bookmarkCardClass(false);
    expect(cls).toContain('border-slate-700/80 hover:border-slate-600');
    expect(cls).not.toContain('border-indigo-500 ring-1');
    expect(cls).toContain('min-w-[15rem]');
  });

  it('is keyboard-focusable (cursor-pointer + focus ring)', () => {
    const cls = bookmarkCardClass(false);
    expect(cls).toContain('cursor-pointer');
    expect(cls).toContain('focus-visible:ring-2 focus-visible:ring-indigo-500');
    expect(cls).toContain('focus-visible:outline-hidden');
    expect(cls).not.toContain('focus:outline-hidden');
  });
});

describe('bookmarkCardHtml', () => {
  it('escapes the title and omits checked for an unselected card', () => {
    const html = bookmarkCardHtml({ bookmark, domain: 'apple.com', isSelected: false });
    expect(html).toContain('Apple &lt;News&gt;');
    expect(html).not.toContain('checked');
  });

  it('checks the checkbox when selected', () => {
    const html = bookmarkCardHtml({ bookmark, domain: 'apple.com', isSelected: true });
    expect(html).toContain('checked');
  });

  it('falls back to the 無預覽內容 placeholder when preview is empty', () => {
    const html = bookmarkCardHtml({
      bookmark: { ...bookmark, article_preview: '' },
      domain: 'web',
      isSelected: false,
    });
    expect(html).toContain('無預覽內容');
  });

  it('renders every #tag', () => {
    const html = bookmarkCardHtml({ bookmark, domain: 'apple.com', isSelected: false });
    expect(html).toContain('#tech');
    expect(html).toContain('#fruit');
  });

  it('renders no tag pills when the tag list is empty', () => {
    const html = bookmarkCardHtml({
      bookmark: { ...bookmark, tags: [] },
      domain: 'apple.com',
      isSelected: false,
    });
    expect(html).not.toContain('#tech');
  });

  it('emits the original-site and Instapaper links with their tooltips', () => {
    const html = bookmarkCardHtml({ bookmark, domain: 'apple.com', isSelected: false });
    expect(html).toContain('href="https://www.apple.com/x"');
    expect(html).toContain('title="前往原始網站"');
    expect(html).toContain('href="https://www.instapaper.com/read/1"');
    expect(html).toContain('title="於 Instapaper 開啟"');
  });

  it('renders the delete, similarity and linkage buttons (reader opens on card click)', () => {
    const html = bookmarkCardHtml({ bookmark, domain: 'apple.com', isSelected: false });
    expect(html).toContain('data-delete-bookmark');
    expect(html).toContain('open-similarity-btn');
    expect(html).toContain('<i class="size-3" data-lucide="orbit"></i> 相似');
    expect(html).toContain('open-linkage-btn');
    expect(html).toContain('<i class="size-3" data-lucide="graph-star"></i> 關聯');
    expect(html).toContain('title="在概念關聯圖中檢視"');
    expect(html).not.toContain('open-reader-btn');
    expect(html).not.toContain('📖 閱讀');
  });

  it('keeps action labels visible and wrap-safe on narrow cards', () => {
    const html = bookmarkCardHtml({ bookmark, domain: 'apple.com', isSelected: false });
    expect(html).toContain('flex-wrap');
    expect(html).toContain('shrink-0');
    expect(html).toContain('whitespace-nowrap');
    // Labels stay visible — no icon-only collapse.
    expect(html).toContain('> 相似');
    expect(html).toContain('> 關聯');
    expect(html).toContain('加入佇列');
  });

  it('renders badges: language, domain and source file with its tooltip', () => {
    const html = bookmarkCardHtml({ bookmark, domain: 'apple.com', isSelected: false });
    expect(html).toContain(`>${bookmark.detected_language}<`); // raw, CSS uppercases it
    expect(html).toContain('apple.com');
    expect(html).toContain(
      '<i class="size-3 text-amber-300" data-lucide="layers-2"></i> My Export.csv',
    );
    expect(html).toContain('title="My Export.csv"');
  });

  it('renders no favorite control on the card (starring lives in the reader)', () => {
    const html = bookmarkCardHtml({ bookmark, domain: 'apple.com', isSelected: false });
    expect(html).not.toContain('data-bookmark-favorite');
    expect(html).not.toContain('加星收藏');
  });

  it('prefixes a spaced pink heart before the source file when starred', () => {
    const html = bookmarkCardHtml({
      bookmark: { ...bookmark, is_favorite: true },
      domain: 'apple.com',
      isSelected: false,
    });
    expect(html).toMatch(
      /aria-hidden="true" class="text-pink-500">\s*<i class="size-3" fill="currentColor" data-lucide="heart"><\/i>/,
    );
    expect(html).toContain('aria-label="已收藏，來自檔案 My Export.csv"');
  });

  it('renders no heart and a plain file label when unstarred', () => {
    const html = bookmarkCardHtml({ bookmark, domain: 'apple.com', isSelected: false });
    expect(html).not.toMatch(
      /aria-hidden="true" class="text-pink-500">\s*<i class="size-3" fill="currentColor" data-lucide="heart"><\/i>/,
    );
    expect(html).toContain('aria-label="來自檔案 My Export.csv"');
  });

  it('keeps the trash button visually separated from links', () => {
    const html = bookmarkCardHtml({ bookmark, domain: 'apple.com', isSelected: false });
    expect(html).toContain('ml-3'); // delete button has margin-left for separation
  });
});
