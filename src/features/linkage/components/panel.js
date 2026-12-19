/**
 * @fileoverview Concept-linkage graph panel — presentational markup only.
 *
 * The core markup structure (zoom controls, D3 tooltip, tab-panel wrapper)
 * is preserved from the monolith; Tailwind classes and DOM hooks match the
 * original byte-for-byte. Graph rendering + zoom state live in ../behavior/;
 * the zoom buttons are wired by src/features/workspace/.
 */

/** @returns {string} The linkage panel markup. */
export function panelLinkageHtml() {
  return `
        <!-- Panel 4: Concept Linkage Graph View -->
        <div id="panelLinkage" class="tab-panel hidden h-full flex flex-col relative">
          <div
            class="bg-slate-800/60 border border-slate-700/70 rounded-xl p-4 mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4 z-10">
            <div class="min-w-0 flex-1">
              <h3 class="text-sm font-semibold text-indigo-300 mb-1 flex items-center gap-1"><i class="size-4 shrink-0" data-lucide="graph-star"></i> 書籤概念關聯圖 (D3 Force Graph)</h3>
              <p class="text-xs text-slate-400">依據共用關鍵字與域名建立拓撲。節點大小代表關聯度，顏色代表域名。支援滾輪縮放與拖曳。</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button id="zoomInBtn" type="button" aria-label="放大"
                class="inline-flex items-center justify-center bg-slate-700 hover:bg-slate-600 text-slate-200 p-1.5 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 pointer-coarse:min-h-11 pointer-coarse:min-w-11" title="放大">
                <i class="size-4" data-lucide="zoom-in"></i>
              </button>
              <button id="zoomOutBtn" type="button" aria-label="縮小"
                class="inline-flex items-center justify-center bg-slate-700 hover:bg-slate-600 text-slate-200 p-1.5 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 pointer-coarse:min-h-11 pointer-coarse:min-w-11" title="縮小">
                <i class="size-4" data-lucide="zoom-out"></i>
              </button>
              <button id="fitAllNodesBtn" type="button" aria-label="顯示全部節點"
                class="inline-flex items-center justify-center bg-slate-700 hover:bg-slate-600 text-slate-200 p-1.5 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 pointer-coarse:min-h-11 pointer-coarse:min-w-11" title="顯示全部節點">
                <i class="size-4" data-lucide="maximize"></i>
              </button>
              <button id="resetGraphBtn" type="button"
                class="bg-slate-700 hover:bg-slate-600 text-xs text-slate-200 px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 pointer-coarse:min-h-11">重置視圖</button>
              <button id="linkageSettingsBtn" type="button" aria-label="關聯圖設定"
                class="inline-flex items-center justify-center bg-slate-700 hover:bg-slate-600 text-slate-200 p-1.5 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 pointer-coarse:min-h-11 pointer-coarse:min-w-11" title="關聯圖設定">
                <i class="size-4" data-lucide="sliders-horizontal"></i>
              </button>
            </div>
          </div>
          <div id="d3GraphCanvas"
            class="flex-1 bg-slate-950 border border-slate-800 rounded-xl relative overflow-hidden min-h-112.5">
            <!-- D3 SVG injected here -->
          </div>

          <!-- D3 Tooltip -->
          <div id="graphTooltip"
            class="fixed opacity-0 pointer-events-none z-50 bg-slate-800 border border-indigo-500/50 p-3 rounded-lg shadow-2xl transition-opacity duration-200 max-w-xs -translate-x-1/2 -translate-y-full -mt-2.5">
            <div id="ttTitle" class="text-sm font-bold text-white mb-1 leading-snug line-clamp-2"></div>
            <div class="text-[10px] text-indigo-300 font-mono mb-1 truncate" id="ttDomain"></div>
            <div class="flex flex-wrap gap-1" id="ttTags"></div>
          </div>
        </div>
`;
}
