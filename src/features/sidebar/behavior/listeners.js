/**
 * @fileoverview Sidebar listeners — tag cloud, folder list, All/Trash rows and
 * the language-filter pills.
 *
 * The element ids come from SIDEBAR_IDS and the row selectors from
 * SIDEBAR_DATA_ATTRS, so the markup side and the view side cannot drift apart.
 *
 * Register listeners AFTER mountSidebar() (../components/panel.js).
 */

import * as state from '@/core/state';
import { openTrashModal } from '@/features/trash';
import { openQueueModal } from '@/features/readingQueue';
import { getDeps } from './deps.js';
import { SIDEBAR_IDS, SIDEBAR_DATA_ATTRS, FOLDER_ALL } from './constants.js';
import { selectFolder, confirmDeleteFolder } from './actions.js';
import { closeSidebarDrawer } from './drawer.js';
import { ACTION_MENU_ATTRS, closeActionMenus } from '@/components/actionMenu';

/**
 * Attach the all-bookmarks and language-filter listeners.
 */
export function registerSidebarListeners() {
  document.getElementById(SIDEBAR_IDS.tagFilterCloud)?.addEventListener('click', (e) => {
    const pill = e.target.closest(`[${SIDEBAR_DATA_ATTRS.filterTag}]`);
    if (!pill) return;
    const tag = pill.dataset.filterTag;
    state.setActiveTag(state.activeTag === tag ? null : tag);
    getDeps().render();
    closeSidebarDrawer();
  });
  // Folder list — delegated select/delete
  document.getElementById(SIDEBAR_IDS.folderList)?.addEventListener('click', async (e) => {
    const deleteBtn = e.target.closest(`[${SIDEBAR_DATA_ATTRS.deleteFolder}]`);
    if (deleteBtn) {
      // Deleting from the row action menu: close it before the action so the
      // stopPropagation() below doesn't leave an open menu behind.
      if (deleteBtn.closest?.(`[${ACTION_MENU_ATTRS.root}]`)) closeActionMenus();
      await confirmDeleteFolder(e, deleteBtn.dataset.deleteFolder);
      return;
    }
    const selectBtn = e.target.closest(`[${SIDEBAR_DATA_ATTRS.selectFolder}]`);
    if (selectBtn) {
      // Tapping a row's action menu must not select the folder.
      if (e.target.closest(`[${ACTION_MENU_ATTRS.root}]`)) return;
      selectFolder(selectBtn.dataset.selectFolder);
      closeSidebarDrawer();
    }
  });

  // "All bookmarks" folder button
  document.getElementById(SIDEBAR_IDS.allFolderBtn)?.addEventListener('click', () => {
    state.setActiveFolder(FOLDER_ALL);
    getDeps().render();
    closeSidebarDrawer();
  });

  // Trash (回收桶) row — opens the dedicated trash modal instead of switching
  // the pseudo-folder (the grid behind it stays mounted). See src/features/trash/behavior/.
  document.getElementById(SIDEBAR_IDS.trashFolderBtn)?.addEventListener('click', () => {
    closeSidebarDrawer();
    // The modal opens on top of whatever is on screen.
    openTrashModal();
  });

  // Reading Queue (閱讀佇列) row — opens the dedicated queue modal.
  document.getElementById(SIDEBAR_IDS.queueFolderBtn)?.addEventListener('click', () => {
    closeSidebarDrawer();
    openQueueModal();
  });

  // Language filter pill click delegation
  document.getElementById(SIDEBAR_IDS.languageFilters)?.addEventListener('click', (e) => {
    if (e.target.classList.contains('lang-btn')) {
      document.querySelectorAll('.lang-btn').forEach((b) => {
        b.classList.remove('active', 'bg-indigo-600', 'text-white');
        b.classList.add('bg-slate-700', 'text-slate-300');
      });
      e.target.classList.add('active', 'bg-indigo-600', 'text-white');
      state.setActiveLang(e.target.dataset.lang);
      getDeps().render();
      closeSidebarDrawer();
    }
  });
}
