/**
 * @fileoverview Workspace control bar — presentational markup only.
 *
 * Extracted byte-for-byte from the original monolith (index.html
 * "Control Bar: Sort, View Tabs & Batch Actions"). Behavior mapping:
 *  - .main-tab buttons → src/features/workspace/behavior/ (registerWorkspaceListeners)
 *  - sortSelect        → src/features/workspace/behavior/
 *  - batch actions     → src/features/workspace/behavior/
 *  - filteredCount     → src/features/bookmarks/behavior/ / tabs.js (renderers)
 */
import { WORKSPACE_IDS } from './constants.js';

/** @returns {string} The control bar markup. */
export function controlBarHtml() {
  return `
      <!-- Control Bar: Sort, View Tabs & Batch Actions -->
      <div class="bg-slate-800/40 border-b border-slate-800 px-4 py-2.5
                 flex flex-wrap items-center justify-center gap-x-2 gap-y-2 shrink-0
                 lg:flex-nowrap lg:justify-between lg:gap-x-0 lg:gap-y-0 lg:px-6 lg:py-3">
        <!-- View Mode Tabs -->
        <div class="flex items-center gap-1 bg-slate-800 p-1 pb-2 sm:pb-1 rounded-lg border border-slate-700 [scrollbar-width:thin]
                 max-w-full min-w-0 overflow-x-auto overscroll-x-contain">
          <button data-tab="bookmarks"
            class="main-tab active shrink-0 whitespace-nowrap px-3 py-1 rounded-md text-xs font-semibold text-white bg-indigo-600 shadow-sm flex items-center gap-1">
            書籤列表 (<span id="${WORKSPACE_IDS.FILTERED_COUNT}">0</span>)
          </button>
          <button data-tab="domains"
            class="main-tab shrink-0 whitespace-nowrap px-3 py-1 rounded-md text-xs font-medium text-slate-400 hover:text-slate-200 flex items-center gap-1">
            <i class="size-3" data-lucide="chart-bar-decreasing"></i> 域名統計
          </button>
          <button data-tab="wordcloud"
            class="main-tab shrink-0 whitespace-nowrap px-3 py-1 rounded-md text-xs font-medium text-slate-400 hover:text-slate-200 flex items-center gap-1">
            <i class="size-3" data-lucide="letters"></i> 文字雲
          </button>
          <button data-tab="linkage"
            class="main-tab shrink-0 whitespace-nowrap px-3 py-1 rounded-md text-xs font-medium text-slate-400 hover:text-slate-200 flex items-center gap-1">
            <i class="size-3" data-lucide="graph-star"></i> 概念關聯網
          </button>
        </div>

        <!-- Right Controls: Sort Dropdown & Batch Selection -->
        <div class="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <!-- Sort Dropdown -->
          <div class="flex items-center gap-2 text-xs text-slate-400">
            <span>排序方式:</span>
            <select id="${WORKSPACE_IDS.SORT_SELECT}"
              class="bg-slate-800 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:border-indigo-500">
              <option value="relevance">搜尋相關度 (Relevance)</option>
              <option value="newer">最新優先 (Newer First)</option>
              <option value="older">最舊優先 (Older First)</option>
              <option value="title_asc">標題 A-Z</option>
              <option value="title_desc">標題 Z-A</option>
              <option value="random">隨機順序 (Random)</option>
            </select>
          </div>

          <!-- Batch Action Toggle Bar -->
          <div id="${WORKSPACE_IDS.BATCH_ACTION_BAR}"
            class="hidden items-center gap-2 bg-indigo-900/40 border border-indigo-500/40 px-3 py-1 rounded-lg text-xs text-indigo-200">
            <span>已選擇 <strong id="${WORKSPACE_IDS.SELECTED_COUNT}">0</strong> 項</span>
            <button id="${WORKSPACE_IDS.BATCH_DELETE_BTN}"
              class="bg-rose-600 hover:bg-rose-500 px-2 py-0.5 rounded-sm text-white font-medium">批量刪除</button>
            <button id="${WORKSPACE_IDS.BATCH_CANCEL_BTN}" class="text-slate-400 hover:text-slate-200 underline">取消</button>
          </div>
        </div>
      </div>
`;
}
