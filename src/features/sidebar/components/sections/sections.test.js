import { describe, it, expect } from 'vitest';
import { sidebarHtml } from '../panel.js';
import { sidebarFoldersSectionHtml } from './folders.js';
import { sidebarLanguageFiltersSectionHtml } from './languageFilters.js';
import { sidebarTagCloudSectionHtml } from './tags.js';
import { sidebarStorageSectionHtml } from './storage.js';

/**
 * Tests for the static sidebar section modules: each owns exactly one monolith
 * section, and panel.js composes them in the original DOM order.
 */

describe('sidebar section helpers', () => {
  it('keeps the folders section anchors', () => {
    const html = sidebarFoldersSectionHtml();
    expect(html).toContain('id="folderList"');
    expect(html).toContain('id="allFolderBtn"');
    expect(html).toContain('id="totalSourceCount"');
    expect(html).toContain('id="allCountBadge"');
  });

  it('adds the static trash row with its badge inside #folderList', () => {
    const html = sidebarFoldersSectionHtml();
    expect(html).toContain('id="trashFolderBtn"');
    expect(html).toContain('data-folder="TRASH"');
    expect(html).toContain('id="trashCountBadge"');
    expect(html).toContain('回收桶 (Trash)');
    expect(html.indexOf('id="trashFolderBtn"')).toBeGreaterThan(html.indexOf('id="allFolderBtn"'));
    expect(html.indexOf('id="trashFolderBtn"')).toBeLessThan(
      html.indexOf('<!-- Dynamic File items inserted here -->'),
    );
  });

  it('separates system folders from imported file rows', () => {
    const html = sidebarFoldersSectionHtml();
    const sepIndex = html.indexOf('id="folderListSeparator"');
    expect(sepIndex).toBeGreaterThan(-1);
    expect(html).toContain('role="separator"');
    // Sits after the system rows and before the dynamic imported-file rows.
    expect(sepIndex).toBeGreaterThan(html.indexOf('id="trashFolderBtn"'));
    expect(sepIndex).toBeLessThan(html.indexOf('<!-- Dynamic File items inserted here -->'));
  });

  it('keeps the language pills section anchors', () => {
    const html = sidebarLanguageFiltersSectionHtml();
    expect(html).toContain('id="languageFilters"');
    expect(html.match(/data-lang=/g)).toHaveLength(5);
  });

  it('keeps the tag cloud section anchors and the shared placeholder', () => {
    const html = sidebarTagCloudSectionHtml();
    expect(html).toContain('id="tagFilterCloud"');
    expect(html).toContain('尚無標籤');
  });

  it('keeps the storage section anchors', () => {
    const html = sidebarStorageSectionHtml();
    expect(html).toContain('id="storageUsageText"');
    expect(html).toContain('id="storageProgressBar"');
    expect(html).toContain('pb-[max(1rem,env(safe-area-inset-bottom))]');
  });

  it('keeps scroll-end clearance on the storage section inside the composed sidebar', () => {
    const html = sidebarHtml();
    const clearance = 'pb-[max(1rem,env(safe-area-inset-bottom))]';
    // Declared exactly once, owned by storage before </aside>.
    expect(html.split(clearance)).toHaveLength(2);
    const [before, after] = html.split(clearance);
    expect(before).toContain('<div class="pt-4 border-t border-slate-700/60 mt-auto ');
    expect(after).toContain('</aside>');
  });

  it('composes the sections in the monolith DOM order', () => {
    const html = sidebarHtml();
    const order = [
      '<!-- Source Files / Folders -->',
      '<!-- Language Filters -->',
      '<!-- Custom Tags Filter -->',
      '<!-- IndexedDB Storage Info -->',
    ].map((marker) => html.indexOf(marker));
    expect(order.every((i) => i > -1)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
});
