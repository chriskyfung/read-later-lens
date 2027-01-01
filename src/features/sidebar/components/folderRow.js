/**
 * @fileoverview Sidebar folder-row presentational helpers.
 *
 * The class builder for `#allFolderBtn`, dynamic source-file rows, and the
 * static trash row are preserved from the monolith; Tailwind classes and DOM
 * hooks match the original byte-for-byte. The host view owns DOM creation and
 * dataset wiring.
 */

import { escapeHtml } from '@/utils/dom';
import {
  actionMenuTriggerClass,
  actionMenuPanelClass,
  actionMenuItemClass,
} from '@/components/actionMenu';

/**
 * Class list for the "all files" folder button, driven by selection state.
 * Touch targets are enlarged on coarse pointers; fine-pointer desktop rows are
 * unchanged.
 *
 * @param {boolean} isActive
 * @returns {string}
 */
export function sidebarAllFolderBtnClass(isActive) {
  return isActive
    ? 'folder-btn active w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 pointer-coarse:min-h-11'
    : 'folder-btn w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between text-slate-300 border border-transparent hover:bg-slate-700/50 pointer-coarse:min-h-11';
}

/**
 * Class list for a dynamic source-file button, driven by selection state.
 *
 * @param {boolean} isActive
 * @returns {string}
 */
export function sidebarFolderItemClass(isActive) {
  return `dynamic-file-btn folder-btn w-full group flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium border transition cursor-pointer pointer-coarse:min-h-11 ${
    isActive
      ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/30'
      : 'text-slate-300 border-transparent hover:bg-slate-700/50'
  }`;
}

/**
 * Class list for the static trash (回收桶) row, driven by selection state.
 *
 * Deliberately carries `folder-btn` but NOT `dynamic-file-btn`: the static row
 * must survive renderSidebarFolders()'s dynamic-row cleanup.
 *
 * @param {boolean} isActive
 * @returns {string}
 */
export function sidebarTrashBtnClass(isActive) {
  return `folder-btn w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between border transition pointer-coarse:min-h-11 ${isActive ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/30' : 'text-slate-300 border-transparent hover:bg-slate-700/50'}`;
}

/**
 * Badge colour classes for a source-file type (csv / json / other).
 *
 * @param {string} type
 * @returns {string}
 */
export function sidebarFolderBadgeColorClass(type) {
  return type === 'csv'
    ? 'bg-amber-900/60 text-amber-200'
    : type === 'json'
      ? 'bg-emerald-900/60 text-emerald-200'
      : 'bg-sky-900/60 text-sky-200';
}

/**
 * Build the inner HTML of a dynamic source-file row.
 *
 * Preserved exactly from the monolith: the type badge, the file name, the
 * bookmark count and the delete button. No DOM reads — pure string builder.
 *
 * The name and type originate from the file picker (and the IndexedDB cache that
 * replays them on later visits), so both are escaped before the host view assigns
 * this markup to `innerHTML`.
 *
 * @param {{file: {id: string, name: string, type: string}, count: number, isActive?: boolean}} opts
 * @returns {string}
 */
export function sidebarFolderItemHtml({ file, count, isActive = false }) {
  const typeBadgeColor = sidebarFolderBadgeColorClass(file.type);
  const focusRing =
    'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500';
  return `
        <button type="button"
          class="folder-row-primary flex min-w-0 flex-1 items-center gap-2 text-left rounded-md ${focusRing}"
          ${isActive ? 'aria-current="true"' : ''}'>
          <span class="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-sm ${typeBadgeColor} shrink-0">${escapeHtml(file.type)}</span>
          <span class="truncate">${escapeHtml(file.name)}</span>
        </button>
        <div class="flex items-center gap-1 shrink-0">
            <span class="block pointer-fine:group-hover:hidden pointer-fine:group-focus-within:hidden bg-slate-800 text-slate-400 text-xs px-1.5 py-0.5 rounded-sm">${count}</span>
            <button type="button" data-delete-folder class="hidden pointer-fine:group-hover:block pointer-fine:group-focus-within:block text-slate-400 hover:text-rose-400 p-1 ${focusRing}" title="刪除檔案與其書籤" aria-label="刪除檔案與其書籤">
              <i class="size-3.5" data-lucide="trash"></i>
            </button>
            <div data-action-menu class="relative shrink-0">
              <button data-action-menu-trigger type="button" aria-label="檔案操作" aria-haspopup="menu" aria-expanded="false"
                class="${actionMenuTriggerClass()} ${focusRing}">
                <i class="size-4" data-lucide="ellipsis"></i>
              </button>
              <div data-action-menu-panel role="menu" class="${actionMenuPanelClass()}">
                <button data-delete-folder data-action-menu-item role="menuitem" type="button"
                  class="${actionMenuItemClass(true)} ${focusRing}" title="刪除檔案與其書籤">
                  <i class="size-3.5" data-lucide="trash"></i> 刪除檔案
                </button>
              </div>
            </div>
        </div>
       `;
}
