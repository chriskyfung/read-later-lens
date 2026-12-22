/**
 * @fileoverview Sidebar folders / source-files renderer.
 *
 * The folder / source-files renderer is preserved from the monolith; Tailwind
 * classes and DOM hooks match the original byte-for-byte. This module owns DOM
 * creation, dataset wiring and the trash fallback policy.
 *
 * Preserves the monolith's folder counts, badges, classes and empty
 * placeholder. Missing sidebar elements are skipped; counts are explicitly
 * converted to strings to match browser innerText coercion.
 */

import { activeFolder, setActiveFolder, sourceFiles, persistError } from '@/core/state';
import {
  sidebarAllFolderBtnClass,
  sidebarFolderItemClass,
  sidebarFolderItemHtml,
  sidebarTrashBtnClass,
} from '../components';
import {
  SIDEBAR_IDS,
  SIDEBAR_DATA_ATTRS,
  DYNAMIC_FILE_BTN_CLASS,
  FOLDER_ALL,
  FOLDER_TRASH,
} from './constants.js';
import { partitionBookmarks, countActiveByFolder } from './service.js';
import { getQueueLength } from '@/features/readingQueue';
import { createIcons, Ellipsis, GalleryVerticalEnd, ListClock, Trash } from 'lucide';

/**
 * Fallback policy: with an empty trash, the TRASH pseudo-row shows nothing, so
 * the sidebar must not sit on a dead row.
 *
 * Deliberately a state mutation inside the render path — it must happen
 * BEFORE the "All" row's active state is computed, so the All row renders
 * active in the same pass.
 *
 * @param {string} currentFolder
 * @param {number} trashedCount
 * @returns {boolean} True when the active folder was reset to ALL.
 */
export function applyTrashFallback(currentFolder, trashedCount) {
  if (currentFolder === FOLDER_TRASH && trashedCount === 0) {
    setActiveFolder(FOLDER_ALL);
    return true;
  }
  return false;
}

/**
 * Render the folder / source-file list in the sidebar.
 *
 * Counts only active (non-trashed) bookmarks so the badges agree with the
 * grid; the trash row carries its own badge fed by the trashed population.
 */
export function renderSidebarFolders() {
  const folderList = document.getElementById(SIDEBAR_IDS.folderList);
  const allFolderBtn = document.getElementById(SIDEBAR_IDS.allFolderBtn);
  const totalSourceCount = document.getElementById(SIDEBAR_IDS.totalSourceCount);
  const allCountBadge = document.getElementById(SIDEBAR_IDS.allCountBadge);
  const queueFolderBtn = document.getElementById(SIDEBAR_IDS.queueFolderBtn);
  const queueCountBadge = document.getElementById(SIDEBAR_IDS.queueCountBadge);
  const trashFolderBtn = document.getElementById(SIDEBAR_IDS.trashFolderBtn);
  const trashCountBadge = document.getElementById(SIDEBAR_IDS.trashCountBadge);

  const { activeList, active, trashed } = partitionBookmarks();

  applyTrashFallback(activeFolder, trashed);

  if (totalSourceCount) totalSourceCount.innerText = String(sourceFiles.size);
  if (allCountBadge) allCountBadge.innerText = String(active);
  if (queueCountBadge) {
    queueCountBadge.innerText = String(getQueueLength());
    queueCountBadge.classList.toggle('bg-red-900/50', persistError);
    queueCountBadge.classList.toggle('text-red-200', persistError);
    queueCountBadge.classList.toggle('bg-amber-900/50', !persistError);
    queueCountBadge.classList.toggle('text-amber-200', !persistError);
  }
  if (trashCountBadge) trashCountBadge.innerText = String(trashed);

  const isAllActive = activeFolder === FOLDER_ALL;
  if (allFolderBtn) {
    allFolderBtn.className = sidebarAllFolderBtnClass(isAllActive);
  }
  if (queueFolderBtn) {
    queueFolderBtn.classList.toggle('hidden', getQueueLength() === 0);
  }
  if (trashFolderBtn) {
    trashFolderBtn.className = sidebarTrashBtnClass(activeFolder === FOLDER_TRASH);
    // Applied after the className reset above, which would otherwise drop it.
    trashFolderBtn.classList.toggle('hidden', trashed === 0);
  }

  if (folderList) {
    // Remember which dynamic row had focus so a re-render (triggered by
    // selecting or deleting a row from the keyboard) does not dump focus
    // back to document.body. Only restore when focus was actually inside a
    // dynamic row; background renders leave focus alone.
    const activeEl = document.activeElement;
    let focusedFileId = null;
    let focusedIndex = -1;
    if (activeEl && folderList.contains(activeEl)) {
      const focusedRow = activeEl.closest(`.${DYNAMIC_FILE_BTN_CLASS}`);
      if (focusedRow && focusedRow.dataset.selectFolder) {
        const rowsBefore = Array.from(folderList.querySelectorAll(`.${DYNAMIC_FILE_BTN_CLASS}`));
        focusedFileId = focusedRow.dataset.selectFolder;
        focusedIndex = rowsBefore.indexOf(focusedRow);
      }
    }

    folderList.querySelectorAll(`.${DYNAMIC_FILE_BTN_CLASS}`).forEach((el) => el.remove());

    const counts = countActiveByFolder(activeList);
    sourceFiles.forEach((file) => {
      const count = counts.get(file.id) || 0;
      const btn = document.createElement('div');
      const isActive = activeFolder === file.id;

      btn.className = sidebarFolderItemClass(isActive);

      btn.dataset.selectFolder = file.id;
      btn.innerHTML = sidebarFolderItemHtml({ file, count, isActive });
      // Both the fine-pointer hover trash and the coarse-pointer menu item
      // carry the file id. Some test-stub DOMs implement querySelector but a
      // crude querySelectorAll, so cover the first match as a fallback.
      const deleteBtns = btn.querySelectorAll(`[${SIDEBAR_DATA_ATTRS.deleteFolder}]`);
      if (deleteBtns.length) {
        deleteBtns.forEach((deleteBtn) => {
          deleteBtn.dataset.deleteFolder = file.id;
        });
      } else {
        const first = btn.querySelector(`[${SIDEBAR_DATA_ATTRS.deleteFolder}]`);
        if (first) first.dataset.deleteFolder = file.id;
      }
      folderList.appendChild(btn);
    });

    if (focusedFileId) {
      const rows = Array.from(folderList.querySelectorAll(`.${DYNAMIC_FILE_BTN_CLASS}`));
      let target = rows.find((row) => row.dataset.selectFolder === focusedFileId);
      if (!target && rows.length) {
        // The focused row was deleted: fall back to the nearest surviving row.
        target = rows[Math.min(focusedIndex, rows.length - 1)] ?? rows[0];
      }
      const primary = target?.querySelector(':scope > button');
      if (primary && typeof primary.focus === 'function') primary.focus();
    }

    createIcons({ icons: { Trash, GalleryVerticalEnd, ListClock, Ellipsis }, root: folderList });
  }
}

/**
 * Update only the queue count badge — used after queue mutations so the
 * sidebar counter stays in sync without a full re-render.
 * If a fire-and-forget persist failed, show a warning indicator.
 */
export function updateQueueBadge() {
  const queueCountBadge = document.getElementById(SIDEBAR_IDS.queueCountBadge);
  const queueFolderBtn = document.getElementById(SIDEBAR_IDS.queueFolderBtn);
  const length = getQueueLength();
  if (queueCountBadge) {
    queueCountBadge.innerText = String(length);
    queueCountBadge.classList.toggle('bg-red-900/50', persistError);
    queueCountBadge.classList.toggle('text-red-200', persistError);
    queueCountBadge.classList.toggle('bg-amber-900/50', !persistError);
    queueCountBadge.classList.toggle('text-amber-200', !persistError);
  }
  if (queueFolderBtn) queueFolderBtn.classList.toggle('hidden', length === 0);
}
