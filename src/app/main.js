/**
 * @fileoverview Application boot sequence — mount UI, wire listeners, restore
 * persisted state, render. Thin orchestrator: all persistence logic lives in
 * ./persist.js, all view rendering in ./shell.js.
 */
import '../styles/main.css';

import * as state from '../core/state';
import { loadState } from '../core/persistence';
import { showToast } from '../utils/dom';
import { initDomains } from '@/features/domains';
import { initWordCloud, warmWordCloud } from '@/features/wordcloud';
import { initBookmarks, renderBookmarkCards } from '@/features/bookmarks';
import { initReadingQueue } from '@/features/readingQueue';
import { renderAll } from './shell.js';

import { initImporter, registerImporterListeners } from '../io/import';
import { registerExporterListeners } from '../io/export';
import {
  mountHeader,
  initHeader as initHeaderBehavior,
  registerHeaderListeners,
  registerHeaderActionMenuListeners,
} from '@/features/header';
import {
  mountSidebar,
  initSidebarActions,
  registerSidebarListeners,
  registerSidebarDrawerListeners,
  updateStorageUsageUI,
} from '@/features/sidebar';
import { registerActionMenuDelegation } from '@/components/actionMenu';
import {
  mountWorkspace,
  initWorkspaceActions,
  registerWorkspaceListeners,
} from '@/features/workspace';
import { linkageGraph } from '@/features/linkage';
import { loadSettings } from '@/features/linkage/behavior/settingsStorage.js';
import { mountModals } from '../components/modals';
import { registerModalListeners } from './modalListeners.js';
import { initTrash, registerTrashListeners } from '@/features/trash';
import {
  persistAndRender as persistAndRenderCore,
  persistAfterAction,
  persistAfterActionFireAndForget,
} from './persist.js';

import {
  createIcons,
  CircleQuestionMark,
  GraphStar,
  ChartBarDecreasing,
  Letters,
  Orbit,
  ExternalLink,
  EllipsisVertical,
  Trash,
  X,
  Heart,
  SquareBookmark,
  SlidersHorizontal,
  Search,
  FileInput,
  FileOutput,
  GalleryVerticalEnd,
  ZoomIn,
  ZoomOut,
  Maximize,
  Info,
  TriangleExclamationPoint,
  BookOpen,
  ListClock,
  ListPlus,
  Menu,
} from 'lucide';

// Bind the central renderer so persist.js never imports shell.js (that edge
// formed app/persist -> app/shell -> features/bookmarks -> app/persist).
const persistAndRender = () => persistAndRenderCore(renderAll);

// Boot sequence — mount UI, wire listeners, restore persisted state, render.
async function boot() {
  mountHeader();
  mountSidebar();
  mountWorkspace();
  mountModals();
  // Hydrate persisted linkage view settings before the first render so the
  // graph opens with the user's last-chosen density and styling.
  linkageGraph.hydrateSettings(loadSettings());
  createIcons({
    icons: {
      CircleQuestionMark,
      GraphStar,
      ChartBarDecreasing,
      Letters,
      Orbit,
      ExternalLink,
      EllipsisVertical,
      Trash,
      X,
      Heart,
      SquareBookmark,
      SlidersHorizontal,
      Search,
      FileInput,
      FileOutput,
      GalleryVerticalEnd,
      ZoomIn,
      ZoomOut,
      Maximize,
      Info,
      TriangleExclamationPoint,
      BookOpen,
      ListClock,
      ListPlus,
      Menu,
    },
  });
  initHeaderBehavior({ render: renderAll, persistAndRender });
  initSidebarActions({
    persist: persistAfterAction,
    render: renderAll,
  });
  initBookmarks({
    persist: persistAfterActionFireAndForget,
    rerender: renderBookmarkCards,
  });
  initReadingQueue({ persist: persistAfterActionFireAndForget });
  initWordCloud({ render: renderAll });
  initDomains({ render: renderAll });
  initImporter({ persistAndRender, render: renderAll });
  initWorkspaceActions({
    persist: persistAfterAction,
    render: renderAll,
  });
  initTrash({
    persist: persistAfterAction,
    render: renderAll,
  });
  registerHeaderListeners();
  registerHeaderActionMenuListeners();
  registerSidebarListeners();
  registerSidebarDrawerListeners();
  registerActionMenuDelegation();
  registerWorkspaceListeners();
  registerTrashListeners();
  registerModalListeners();
  registerImporterListeners();
  registerExporterListeners();

  // Restore cached state, then render the live UI.
  try {
    const restored = await loadState();
    if (restored) {
      showToast(`已成功從 IndexedDB 快取復原 ${state.bookmarks.length} 筆書籤`);
    }
  } catch (err) {
    console.error('Cache restoration failed:', err);
  }
  try {
    await updateStorageUsageUI();
  } catch (err) {
    console.error('Storage usage update failed:', err);
  }
  renderAll();

  // Pre-warm the word cloud during idle time so the tab opens without waiting
  // for the Web Worker or the compromise chunk to download. Falls back to the
  // main-thread engine when Workers are unavailable. Skipped silently in
  // environments without requestIdleCallback (tests, older browsers).
  if (typeof requestIdleCallback !== 'undefined') {
    requestIdleCallback(() => {
      warmWordCloud();
    });
  }
}

export const ready = boot();
