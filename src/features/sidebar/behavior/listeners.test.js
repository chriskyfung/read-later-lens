/* global MouseEvent, KeyboardEvent */
// @vitest-environment jsdom

/**
 * Real-DOM proxy for the trash-row test: the row now opens the dedicated
 * trash modal (no pseudo-folder flip anymore) and the layer stack behind it
 * is the real implementation.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { initSidebarActions } from './deps.js';
import { registerSidebarListeners } from './listeners.js';
import { closeActionMenus, registerActionMenuDelegation } from '@/components/actionMenu';
import { activeFolder, setBookmarks, setSelectedIds } from '@/core/state';
import { FOLDER_ALL } from './constants.js';
import { MODAL_Z_BASE } from '@/utils/dom';

vi.mock('@/core/persistence', async (importOriginal) => ({
  ...(await importOriginal()),
  isStateFresh: async () => true,
}));
function click(el) {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

function keydown(el, key) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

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
    '<div data-action-menu-panel class="hidden">' +
    '<button data-action-menu-item data-delete-folder="F1">刪除檔案</button>' +
    '</div>' +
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
  vi.stubGlobal(
    'confirm',
    vi.fn(() => true),
  );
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

describe('row action menu', () => {
  let dispose;

  beforeEach(() => {
    dispose = registerActionMenuDelegation();
  });

  afterEach(() => {
    dispose();
    closeActionMenus();
  });

  it('opens on trigger click without selecting the folder', () => {
    const renderFn = vi.fn();
    initSidebarActions({ persist: vi.fn(async () => {}), render: renderFn });
    registerSidebarListeners();

    const folderList = document.getElementById('folderList');
    const trigger = folderList.querySelector('[data-action-menu-trigger]');
    click(trigger);

    const panel = folderList.querySelector('[data-action-menu-panel]');
    expect(panel.classList.contains('hidden')).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(renderFn).not.toHaveBeenCalled();
    expect(activeFolder).toBe(FOLDER_ALL);
  });

  it('opens with ArrowDown, focuses the first item, Escape restores focus', () => {
    const renderFn = vi.fn();
    initSidebarActions({ persist: vi.fn(async () => {}), render: renderFn });
    registerSidebarListeners();

    const folderList = document.getElementById('folderList');
    const trigger = folderList.querySelector('[data-action-menu-trigger]');
    const panel = folderList.querySelector('[data-action-menu-panel]');
    const item = panel.querySelector('[data-action-menu-item]');

    keydown(trigger, 'ArrowDown');
    expect(panel.classList.contains('hidden')).toBe(false);
    expect(document.activeElement).toBe(item);

    const focusSpy = vi.spyOn(trigger, 'focus');
    const preventSpy = vi.fn();
    const ev = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    ev.preventDefault = preventSpy;
    document.dispatchEvent(ev);
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(focusSpy).toHaveBeenCalled();
    expect(preventSpy).toHaveBeenCalled();
    focusSpy.mockRestore();
  });

  it('deletes the folder via the menuitem', async () => {
    const renderFn = vi.fn();
    initSidebarActions({ persist: vi.fn(async () => {}), render: renderFn });
    registerSidebarListeners();

    const folderList = document.getElementById('folderList');
    const trigger = folderList.querySelector('[data-action-menu-trigger]');
    const panel = folderList.querySelector('[data-action-menu-panel]');
    click(trigger);
    expect(panel.classList.contains('hidden')).toBe(false);

    const item = panel.querySelector('[data-action-menu-item]');
    click(item);
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(activeFolder).toBe(FOLDER_ALL);
    await vi.waitFor(() => expect(renderFn).toHaveBeenCalled());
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
