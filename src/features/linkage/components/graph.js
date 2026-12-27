/**
 * @fileoverview Concept-linkage graph presentational helpers.
 *
 * Pure string builders for the graph's empty-state div and tooltip tag pills.
 * The empty-state copy reflects the current view (single-node scaffold); the
 * host view owns all D3 rendering, DOM element creation, event wiring and
 * interactions.
 */
import { escapeHtml } from '@/utils/dom';

/**
 * Returns the empty-state markup shown when the graph has no bookmarks to render.
 */
export function linkageEmptyStateHtml() {
  return '<div class="text-slate-500 text-xs flex items-center justify-center h-full">尚無書籤可構建關聯網絡拓撲圖</div>';
}

/**
 * Builds the joined tag-pill markup for the graph tooltip (`#ttTags`).
 *
 * Tags come straight from imported records (CSV/JSON cells are split, never
 * sanitized), so each one is escaped before it reaches `innerHTML` — otherwise a
 * crafted tag would run the moment the user hovers a graph node.
 *
 * @param {string[]|undefined} tags
 * @returns {string}
 */
export function linkageTooltipTagsHtml(tags) {
  return (tags || [])
    .map(
      (t) =>
        `<span class="bg-indigo-950 text-indigo-300 px-1.5 py-0.5 rounded-sm text-[10px]">${escapeHtml(t)}</span>`,
    )
    .join('');
}

/**
 * Builds the D3 tooltip markup portaled to `document.body`.
 *
 * The tooltip uses `fixed` positioning with viewport coordinates from D3
 * events. It must not live inside #panelLinkage: `relative` on that panel,
 * or any future `transform`/`filter`/`perspective` on an ancestor, creates
 * a containing block that silently offsets `fixed` descendants.
 *
 * @returns {string}
 */
export function graphTooltipHtml() {
  return `
    <div id="graphTooltip"
      class="fixed opacity-0 pointer-events-none z-50 bg-slate-800 border border-indigo-500/50 p-3 rounded-lg shadow-2xl transition-opacity duration-200 max-w-xs -translate-x-1/2 -translate-y-full -mt-2.5">
      <div id="ttTitle" class="text-sm font-bold text-white mb-1 leading-snug line-clamp-2"></div>
      <div class="text-[10px] text-indigo-300 font-mono mb-1 truncate" id="ttDomain"></div>
      <div class="flex flex-wrap gap-1" id="ttTags"></div>
    </div>
  `;
}
