// @vitest-environment jsdom
/**
 * Real-DOM tests for keyboard focus on dynamic sidebar folder rows.
 *
 * Covers: rows are rendered with a real focusable primary <button>, focus is
 * restored to the matching row after a re-render, focus falls back to the next
 * row (or All) when the focused row is deleted, and background renders do not
 * steal focus.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderSidebarFolders } from './folders.js';
import * as state from '@/core/state';
import { SIDEBAR_IDS, FOLDER_ALL } from './constants.js';

function mountDom() {
  // Build with createElement/setAttribute instead of innerHTML so no
  // interpolated data reaches a DOM sink.
  const folderList = document.createElement('div');
  folderList.setAttribute('id', SIDEBAR_IDS.folderList);
  for (const [id, text] of [
    [SIDEBAR_IDS.allFolderBtn, '全部書籤'],
    [SIDEBAR_IDS.queueFolderBtn, '閱讀佇列'],
    [SIDEBAR_IDS.trashFolderBtn, '回收桶'],
  ]) {
    const btn = document.createElement('button');
    btn.setAttribute('id', id);
    btn.textContent = text;
    document.body.appendChild(btn);
  }
  for (const [id, value] of [
    [SIDEBAR_IDS.totalSourceCount, '0'],
    [SIDEBAR_IDS.allCountBadge, '0'],
    [SIDEBAR_IDS.queueCountBadge, '0'],
    [SIDEBAR_IDS.trashCountBadge, '0'],
  ]) {
    const span = document.createElement('span');
    span.setAttribute('id', id);
    span.textContent = value;
    document.body.appendChild(span);
  }
  document.body.appendChild(folderList);
}

function el(id) {
  return document.getElementById(id);
}

function rowsOf() {
  return Array.from(el(SIDEBAR_IDS.folderList).querySelectorAll('.dynamic-file-btn'));
}

function primaryButtonOf(row) {
  return row.querySelector(':scope > button[type="button"]');
}

function seedTwoFiles() {
  state.setSourceFiles(
    new Map([
      ['f1', { id: 'f1', name: 'Export.csv', type: 'csv' }],
      ['f2', { id: 'f2', name: 'Export.json', type: 'json' }],
    ]),
  );
  state.setBookmarks([
    { id: '1', source_file_id: 'f1' },
    { id: '2', source_file_id: 'f1' },
    { id: '3', source_file_id: 'f2' },
  ]);
}

beforeEach(() => {
  state.setBookmarks([]);
  state.setSourceFiles(new Map());
  state.setActiveFolder(FOLDER_ALL);
  state.setActiveTag(null);
  state.setPersistError(false);
  mountDom();
});

afterEach(() => {
  state.setBookmarks([]);
  state.setSourceFiles(new Map());
  state.setActiveFolder(FOLDER_ALL);
  state.setActiveTag(null);
  state.setPersistError(false);
  document.body.innerHTML = '';
});

describe('dynamic folder rows are keyboard-reachable', () => {
  it('renders a real focusable primary <button> per row', () => {
    seedTwoFiles();
    renderSidebarFolders();
    const rows = rowsOf();
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      const btn = primaryButtonOf(row);
      expect(btn).not.toBeNull();
      expect(btn.tagName).toBe('BUTTON');
      expect(btn.type).toBe('button');
      expect(btn.disabled).toBe(false);
      // .focus() moves focus onto it, proving it is focusable/tabbable.
      btn.focus();
      expect(document.activeElement).toBe(btn);
    }
  });

  it('keeps focus on the re-rendered row after selection', () => {
    seedTwoFiles();
    state.setActiveFolder('f1');
    renderSidebarFolders();
    const btn = primaryButtonOf(rowsOf().find((r) => r.dataset.selectFolder === 'f1'));
    btn.focus();
    expect(document.activeElement).toBe(btn);

    // Simulate the selection re-render (selectFolder triggers getDeps().render()).
    renderSidebarFolders();
    const nextBtn = primaryButtonOf(rowsOf().find((r) => r.dataset.selectFolder === 'f1'));
    expect(document.activeElement).toBe(nextBtn);
  });

  it('falls back to the next surviving row when the focused row is deleted', () => {
    seedTwoFiles();
    state.setActiveFolder('f1');
    renderSidebarFolders();
    const btn = primaryButtonOf(rowsOf().find((r) => r.dataset.selectFolder === 'f1'));
    btn.focus();
    expect(document.activeElement).toBe(btn);

    // The focused file is removed (deleted), then the list re-renders.
    state.setSourceFiles(new Map([['f2', { id: 'f2', name: 'Export.json', type: 'json' }]]));
    state.setBookmarks([]);
    state.setActiveFolder(FOLDER_ALL);
    renderSidebarFolders();
    const nextBtn = primaryButtonOf(rowsOf()[0]);
    expect(document.activeElement).toBe(nextBtn);
  });

  it('does not move focus when nothing in the row list was focused', () => {
    seedTwoFiles();
    document.body.focus();
    expect(document.activeElement).toBe(document.body);
    renderSidebarFolders();
    expect(document.activeElement).toBe(document.body);
  });
});
