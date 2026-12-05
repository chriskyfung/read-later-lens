/**
 * @fileoverview Bookmarks grid panel — presentational markup only.
 *
 * The layout, ids and DOM hooks are preserved from the monolith; Tailwind v4
 * idioms are used. Card rendering lives in ../behavior/.
 */

/** @returns {string} The bookmarks panel markup. */
export function panelBookmarksHtml() {
  return `
        <!-- Panel 1: Bookmarks Grid View -->
        <div id="panelBookmarks" class="tab-panel @container">

          <!-- Select All Header Row -->
          <div class="flex items-center justify-between mb-4 pb-2 border-b border-slate-800 text-xs text-slate-400">
            <label class="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" id="selectAllCheckbox"
                class="rounded-sm border-slate-700 text-indigo-600 focus:ring-0 bg-slate-800">
              <span>全選本頁書籤</span>
            </label>
            <span id="activeFilterSummary" class="text-slate-500">顯示全部資料</span>
          </div>

          <!-- Bookmark Cards Container -->
          <div id="bookmarkCardsGrid" class="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,max(15rem,32%)),1fr))] @2xl:grid-cols-[repeat(auto-fill,minmax(min(100%,max(18rem,32%)),1fr))] @7xl:grid-cols-[repeat(auto-fill,minmax(min(100%,max(24rem,24%)),1fr))]">
            <!-- Dynamic bookmark cards inserted here -->
          </div>

          <!-- Empty State -->
          <div id="emptyState" class="hidden flex flex-col items-center justify-center py-20 text-center">
            <div class="bg-slate-800/80 p-4 rounded-full text-slate-500 mb-4">
              <i class="size-10" data-lucide="book-open"></i>
            </div>
            <h3 class="text-slate-300 font-semibold mb-1">尚未載入書籤或未找到符合的資料</h3>
            <p class="text-slate-500 text-xs max-w-sm mb-4">點擊右上角的「匯入」載入 Instapaper 的 CSV, JSON 或 SQLite (.db) 檔案。</p>
          </div>

        </div>
`;
}
