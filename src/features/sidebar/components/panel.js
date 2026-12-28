/**
 * @fileoverview Left sidebar — presentational markup only.
 *
 * The core markup structure (sidebar wrapper, section modules, folder rows,
 * trash rows, storage usage, tag cloud) is preserved from the monolith; Tailwind
 * classes match the original except bottom clearance, which this slice
 * intentionally moves from scroller padding into the storage section, and DOM
 * hooks match byte-for-byte. The markup is split into single-concern section
 * modules under ./sections/;
 * sidebarHtml() composes them in the monolith DOM order. mountSidebar()
 * inserts the sidebar as the FIRST child of the #appBody wrapper
 * (insertAdjacentHTML "afterbegin"), preserving the monolith DOM
 * order (header > body-wrapper > [sidebar, main]).
 *
 * Behavior mapping:
 *  - folder rows (dynamic)  → ../behavior/folders.js (renderer)
 *  - folder select/delete   → ../behavior/listeners.js (delegated listeners)
 *  - allFolderBtn / trashFolderBtn / languageFilters → ../behavior/listeners.js
 *  - trash rows (dynamic)   → src/features/trash/ (renderer)
 *  - storage usage          → ../behavior/storage.js (updateStorageUsageUI)
 *  - tag cloud (dynamic)    → ../behavior/tags.js
 */

import { SIDEBAR_IDS } from '../behavior/constants.js';
import { sidebarFoldersSectionHtml } from './sections/folders.js';
import { sidebarLanguageFiltersSectionHtml } from './sections/languageFilters.js';
import { sidebarTagCloudSectionHtml } from './sections/tags.js';
import { sidebarStorageSectionHtml } from './sections/storage.js';

/** @returns {string} The sidebar markup.
 *
 *  Below lg this is an off-canvas drawer (fixed, invisible off-screen by
 *  default) with a backdrop and a drawer-only header; at lg the lg: layer
 *  restores the static translucent monolith sidebar. The drawer header lives
 *  inside the single overflow-y scroll and is hidden at lg.
 */
export function sidebarHtml() {
  return `
    <div id="${SIDEBAR_IDS.sidebarBackdrop}" aria-hidden="true"
      class="hidden fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"></div>

    <!-- Left Sidebar (off-canvas drawer below lg) -->
    <aside
      id="${SIDEBAR_IDS.sidebar}"
      aria-label="篩選與來源"
      class="fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] bg-slate-800 border-r border-slate-700/80
             flex flex-col shrink-0 overflow-y-auto overscroll-contain px-4 pt-4 gap-6 shadow-2xl
             invisible -translate-x-full transition-[transform,visibility] duration-200 ease-out
             motion-reduce:transition-none
             lg:static lg:inset-auto lg:z-auto lg:max-w-none lg:bg-slate-800/50 lg:shadow-none
             lg:visible lg:translate-x-0 lg:transition-none lg:overscroll-auto">

      <!-- Drawer chrome: visible below lg, display:none at lg -->
      <div id="sidebarDrawerHeader"
        class="sticky top-0 z-10 -mx-4 -mt-4 px-4 py-3 bg-slate-800/95 backdrop-blur-sm
               border-b border-slate-700/80 flex items-center justify-between lg:hidden">
        <h2 class="text-xs font-bold uppercase tracking-wider text-slate-300">篩選與來源</h2>
        <button id="${SIDEBAR_IDS.sidebarCloseBtn}" type="button" aria-label="關閉篩選選單"
          aria-controls="${SIDEBAR_IDS.sidebar}"
          class="inline-flex items-center justify-center size-8 -mr-1 rounded-lg text-slate-400 hover:text-white
                 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500
                 pointer-coarse:min-h-11 pointer-coarse:min-w-11">
          <i class="size-5" data-lucide="x"></i>
        </button>
      </div>

${sidebarFoldersSectionHtml()}

${sidebarLanguageFiltersSectionHtml()}

${sidebarTagCloudSectionHtml()}

${sidebarStorageSectionHtml()}
    </aside>
`;
}

/**
 * Insert the sidebar as the first child of the #appBody wrapper
 * (monolith DOM order: header > body-wrapper > [sidebar, main]).
 */
export function mountSidebar() {
  document.getElementById('appBody').insertAdjacentHTML('afterbegin', sidebarHtml());
}
