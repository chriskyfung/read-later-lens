import { describe, it, expect } from 'vitest';
import {
  sidebarAllFolderBtnClass,
  sidebarFolderItemClass,
  sidebarFolderBadgeColorClass,
  sidebarFolderItemHtml,
  sidebarTrashBtnClass,
} from './folderRow.js';

/**
 * Tests for the pure folder-row helpers extracted from src/features/sidebar/behavior/folders.js.
 * They mirror the parity guards the monolith asserted in
 * tests/views-sidebar.test.js (exact button classes, badge colours and row
 * markup).
 */

describe('sidebar folder helpers', () => {
  it('exports the active/inactive all-files button classes', () => {
    expect(sidebarAllFolderBtnClass(true)).toBe(
      'folder-btn active w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 pointer-coarse:min-h-11',
    );
    expect(sidebarAllFolderBtnClass(false)).toBe(
      'folder-btn w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between text-slate-300 border border-transparent hover:bg-slate-700/50 pointer-coarse:min-h-11',
    );
  });

  it('exports the dynamic file-button classes', () => {
    expect(sidebarFolderItemClass(true)).toBe(
      'dynamic-file-btn folder-btn w-full group flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium border transition cursor-pointer pointer-coarse:min-h-11 bg-indigo-600/20 text-indigo-300 border-indigo-500/30',
    );
    expect(sidebarFolderItemClass(false)).toBe(
      'dynamic-file-btn folder-btn w-full group flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium border transition cursor-pointer pointer-coarse:min-h-11 text-slate-300 border-transparent hover:bg-slate-700/50',
    );
  });

  it('exports the trash-row classes without the dynamic-file-btn marker', () => {
    expect(sidebarTrashBtnClass(true)).toBe(
      'folder-btn w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between border transition pointer-coarse:min-h-11 bg-indigo-600/20 text-indigo-300 border-indigo-500/30',
    );
    expect(sidebarTrashBtnClass(false)).toBe(
      'folder-btn w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between border transition pointer-coarse:min-h-11 text-slate-300 border-transparent hover:bg-slate-700/50',
    );
    // The static row must survive renderSidebarFolders()'s dynamic-row cleanup.
    expect(sidebarTrashBtnClass(true)).not.toContain('dynamic-file-btn');
  });

  it('maps file types to their badge colours', () => {
    expect(sidebarFolderBadgeColorClass('csv')).toBe('bg-amber-900/60 text-amber-200');
    expect(sidebarFolderBadgeColorClass('json')).toBe('bg-emerald-900/60 text-emerald-200');
    expect(sidebarFolderBadgeColorClass('db')).toBe('bg-sky-900/60 text-sky-200');
  });

  it('renders the file name, badge, count and delete button', () => {
    const file = { id: 'f1', name: 'Export.csv', type: 'csv' };
    const html = sidebarFolderItemHtml({ file, count: 2 });
    expect(html).toContain('>Export.csv</span>');
    expect(html).toContain('bg-amber-900/60 text-amber-200');
    expect(html).toContain('shrink-0">csv</span>');
    expect(html).toContain('rounded-sm">2</span>');
    // Both the fine-pointer hover trash and the coarse-pointer menu item carry
    // the delete attribute.
    expect(html.match(/data-delete-folder/g)).toHaveLength(2);
    expect(html).toContain('title="刪除檔案與其書籤"');
    // Desktop trash stays hover-only on fine pointers.
    expect(html).toContain('hidden pointer-fine:group-hover:block');
    // Touch trigger: ellipsis menu, always visible on coarse pointers.
    expect(html).toContain('data-action-menu-trigger');
    expect(html).toContain('aria-label="檔案操作"');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('data-action-menu-panel');
    expect(html).toContain('role="menu"');
    expect(html).toContain('data-action-menu-item');
    expect(html).toContain('刪除檔案');
    expect(html).toContain('flex w-full items-center gap-2'); // icon + text on one row
    expect(html).toContain('pointer-coarse:min-h-11');
    expect(html).toContain('data-lucide="ellipsis"');
    // The primary button is a real, focusable selection control that owns the
    // badge and name only; action controls are siblings, not descendants.
    expect(html).toContain('<button type="button"');
    expect(html).toContain('folder-row-primary');
    expect(html).toContain('flex-1');
    expect(html).toContain('text-left');
    expect(html).toContain('min-w-0');
    expect(html).toContain('focus-visible:ring-2 focus-visible:ring-indigo-500');
    expect(html).toContain('focus-visible:outline-hidden');
    expect(html).not.toContain('focus:outline-hidden');
    expect(html).not.toContain('aria-current');
    // Keyboard users on fine pointers can reach the delete control once the row
    // has focus; the count hides for visual parity on focus-within.
    expect(html).toContain('pointer-fine:group-focus-within:block');
    expect(html).toContain('pointer-fine:group-focus-within:hidden');
    expect(html).toContain('aria-label="刪除檔案與其書籤"');
    // No file id is interpolated into the markup; ids are assigned via dataset.
    expect(html).not.toContain('f1');
  });

  it('marks the active row with aria-current on the primary button', () => {
    const file = { id: 'f1', name: 'Export.csv', type: 'csv' };
    const active = sidebarFolderItemHtml({ file, count: 2, isActive: true });
    const inactive = sidebarFolderItemHtml({ file, count: 2, isActive: false });
    expect(active).toContain('aria-current="true"');
    expect(inactive).not.toContain('aria-current');
  });

  it('keeps action controls as siblings of the primary button (no nested buttons)', () => {
    const file = { id: 'f1', name: 'Export.csv', type: 'csv' };
    const html = sidebarFolderItemHtml({ file, count: 2 });
    const buttonStart = html.indexOf('<button type="button"');
    const buttonEnd = html.indexOf('</button>', buttonStart);
    const primaryButton = html.slice(buttonStart, buttonEnd + '</button>'.length);
    // The primary button wraps only the badge and name — never the delete or
    // menu controls, so the row stays valid HTML.
    expect(primaryButton).not.toContain('data-delete-folder');
    expect(primaryButton).not.toContain('data-action-menu-trigger');
    expect(primaryButton).not.toContain('data-action-menu-panel');
    // The delete button and menu trigger appear after the primary button closes.
    expect(html.indexOf('data-delete-folder')).toBeGreaterThan(buttonEnd);
    expect(html.indexOf('data-action-menu-trigger')).toBeGreaterThan(buttonEnd);
  });

  it('escapes a hostile file name and type instead of emitting markup', () => {
    const html = sidebarFolderItemHtml({
      file: { id: 'f1', name: '"><img src=x onerror=alert(1)>.csv', type: '<i>evil</i>' },
      count: 2,
    });

    expect(html).toContain('&quot;&gt;&lt;img src=x onerror=alert(1)&gt;.csv');
    expect(html).toContain('&lt;i&gt;evil&lt;/i&gt;');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<i>');
    // The badge stays a whitelisted class, so type cannot inject attributes.
    expect(html).toContain('bg-sky-900/60 text-sky-200');
    expect(html).toContain('data-delete-folder');
    expect(html).toContain('title="刪除檔案與其書籤"');
  });
});
