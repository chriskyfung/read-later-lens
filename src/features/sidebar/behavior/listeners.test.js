/* global MouseEvent */
// @vitest-environment jsdom

/**
 * Real-DOM proxy for the trash-row test: the row now opens the dedicated
 * trash modal (no pseudo-folder flip anymore) and the layer stack behind it
 * is the real implementation.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { initSidebarActions } from './deps.js';
import { registerSidebarListeners } from './listeners.js';
import { activeFolder, setBookmarks, setSelectedIds } from '@/core/state';
import { FOLDER_ALL } from './constants.js';
import { MODAL_Z_BASE } from '@/utils/dom';

vi.mock('@/core/persistence', async (importOriginal) => ({
  ...(await importOriginal()),
  isStateFresh: async () => true,
}));

function mountAppDom() {
  document.body.innerHTML =
    '<button id="trashFolderBtn">回收桶</button>' +
    '<button id="allFolderBtn">全部書籤</button>' +
    '<div id="trashModal" class="hidden">' +
    '<div id="trashList"></div>' +
    '<div id="trashSummary"></div>' +
    '</div>' +
    '<div id="bookmarkCardsGrid"></div>' +
    '<div id="folderList">' +
    '<div data-select-folder="F1" class="folder-btn group">' +
    '<span>Export.csv</span>' +
    '<div data-action-menu class="relative shrink-0">' +
    '<button data-action-menu-trigger>⋮</button>' +
    '</div>' +
    '</div>' +
    '</div>';
}

beforeEach(() => {
  mountAppDom();
  setBookmarks([
    {
      id: '1',
      title: 'b',
      article_preview: 'b preview',
      source_file_name: 'b.csv',
      deleted_at: null,
    },
    {
      id: '2',
      title: 'a',
      article_preview: 'a preview',
      source_file_name: 'a.csv',
      deleted_at: null,
    },
  ]);
  setSelectedIds(new Set());
  vi.clearAllMocks();
});

describe('trash folder row (real DOM)', () => {
  it('opens the trash modal without touching the grid or the pseudo-folder', () => {
    const renderFn = vi.fn();
    initSidebarActions({ persist: vi.fn(async () => {}), render: renderFn });
    registerSidebarListeners();

    document
      .getElementById('trashFolderBtn')
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));

    const modal = document.getElementById('trashModal');
    // The modal shell is unhidden, becomes the top layer, and sits above the
    // rest of the page (focus moves into the top layer).
    expect(modal.classList.contains('hidden')).toBe(false);
    expect(modal.style.zIndex).toBe(String(MODAL_Z_BASE + 1));
    expect(modal.getAttribute('aria-hidden')).toBe('false');

    // Grid + sidebar stay exactly as the current view left them; the trash
    // view is owned by the modal, not by a grid tab.
    expect(document.getElementById('bookmarkCardsGrid').children.length).toBe(0);
  });
});

describe('action menu guard', () => {
  it('tapping the row action menu does not select the folder', () => {
    const renderFn = vi.fn();
    initSidebarActions({ persist: vi.fn(async () => {}), render: renderFn });
    registerSidebarListeners();

    const folderList = document.getElementById('folderList');
    const trigger = folderList.querySelector('[data-action-menu-trigger]');
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(renderFn).not.toHaveBeenCalled();
    expect(activeFolder).toBe(FOLDER_ALL);
  });
});
