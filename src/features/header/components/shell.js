/**
 * @fileoverview Header shell — assembles the presentational blocks into the full header.
 *
 * mountHeader() still inserts the header as the FIRST child of <body>
 * (insertAdjacentHTML 'afterbegin'), preserving the monolith's DOM order.
 *
 * The shell changes rarely (layout / a11y) while the blocks churn with copy
 * and styling, so they live apart — same rationale as
 * src/features/trash vs item.js.
 */

import { HEADER_IDS } from './constants.js';
import { headerBrandingHtml } from './branding.js';
import { headerSearchBarHtml } from './searchBar.js';
import { headerActionsHtml } from './actions.js';

/** @returns {string} The header markup. */
export function headerHtml() {
  return `
  <!-- Top Navigation Header: two wrapped rows below lg, one row at lg. -->
  <header id="${HEADER_IDS.appHeader}"
    class="bg-slate-800/90 backdrop-blur-sm border-b border-slate-700 px-4 py-2.5
           flex flex-wrap items-center justify-between gap-x-3 gap-y-2 z-20 shrink-0
           lg:flex-nowrap lg:gap-x-0 lg:gap-y-0 lg:px-6 lg:py-3">
    <div class="flex items-center gap-2 sm:gap-3 min-w-0">
      <button id="${HEADER_IDS.sidebarToggleBtn}" type="button" aria-label="開啟篩選與來源"
        aria-controls="appSidebar" aria-expanded="false"
        class="lg:hidden inline-flex shrink-0 items-center justify-center p-2 -ml-2 rounded-lg
               text-slate-300 hover:bg-slate-700/60
               focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500
               pointer-coarse:min-h-11 pointer-coarse:min-w-11">
        <i class="size-5" data-lucide="menu"></i>
      </button>
${headerBrandingHtml()}
    </div>

    <div class="order-last basis-full min-w-0 flex items-center gap-2
                lg:order-none lg:basis-auto lg:flex-1 lg:max-w-xl lg:mx-8">
${headerSearchBarHtml()}
    </div>

    <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
${headerActionsHtml()}
    </div>
  </header>
`;
}

/**
 * Insert the header as the first child of <body> (monolith DOM order).
 */
export function mountHeader() {
  document.body.insertAdjacentHTML('afterbegin', headerHtml());
}
