/** @fileoverview Header search bar — input, magnifier icon, help button, and quick-reset button markup.
 *
 * Pure string builder: no imports, no state, no user data interpolated.
 *
 * The quick-reset button ships `hidden`; registerHeaderListeners() (in
 * ../behavior/listeners.js) toggles it once the input has text.
 *
 * A help (?) button with accessible tooltip shows search operators and syntax tips.
 * The tooltip panel itself is mounted by src/components/tooltip (modals.js) and
 * referenced via aria-describedby="rllTooltip".
 */
/** Search input + magnifier icon + help button + hidden-by-default clear-reset button. */

export function headerSearchBarHtml() {
  return `
    <div class="relative w-full max-w-xl">
      <input type="text" id="searchInput" aria-describedby="rllTooltip" title="輸入搜尋；Enter 立即搜尋；點擊 ❔ 看完整語法" placeholder="搜尋標題、網址、預覽或標籤..."
        class="w-full bg-slate-900/90 border border-slate-700 focus:border-indigo-500 text-sm text-slate-100 rounded-xl pl-10 pr-14 py-2 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 transition">
      <i class="size-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" data-lucide="search"></i>
      <!-- Quick reset: clears the search input (shown only when non-empty) -->
      <button id="clearSearchBtn" type="button" title="清除搜尋條件"
        class="hidden absolute right-10 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 transition-colors">
        <i class="size-4" data-lucide="x"></i>
      </button>
      <!-- Search help button: shows operators + tips on hover/focus/click -->
      <button id="searchHelpBtn" type="button" aria-haspopup="tooltip" aria-label="搜尋語法說明"
        class="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 transition-colors">
        <i class="size-4" data-lucide="circle-question-mark"></i>
      </button>
    </div>
  `.trim();
}
