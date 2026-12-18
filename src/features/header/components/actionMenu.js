/** @fileoverview Header More actions menu — presentational markup only.
 *
 *  Below sm the three header actions collapse into a More menu
 *  (ellipsis-vertical trigger + icon + text items). Above sm the buttons stay
 *  visible as separate chrome. Both variants share the same canonical button
 *  ids so existing listeners (src/io/import, src/io/export,
 *  src/features/header/behavior) keep working unchanged; menu items forward
 *  their click to the canonical button via
 *  src/features/header/behavior/actionMenu.js.
 *
 *  Pure string builder: imports only the shared action-menu class builders,
 *  no state, no user data interpolated.
 */

import { HEADER_IDS } from './constants.js';
import { headerActionsHtml } from './actions.js';
import { actionMenuPanelClass, actionMenuItemClass } from '@/components/actionMenu';

/** @returns {string} The mobile More-actions menu markup (trigger + panel). */
export function headerActionMenuHtml() {
  return `
    <!-- More actions menu: open below sm, hidden at sm+ -->
    <div data-action-menu class="relative shrink-0 sm:hidden">
      <button id="${HEADER_IDS.actionsMenuBtn}" type="button" data-action-menu-trigger
        aria-label="更多操作" aria-haspopup="menu" aria-expanded="false"
        class="inline-flex items-center justify-center p-2 -mr-1 rounded-lg text-slate-300 hover:bg-slate-700/60
               focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500
               pointer-coarse:min-h-11 pointer-coarse:min-w-11">
        <i class="size-5" data-lucide="ellipsis-vertical"></i>
      </button>
      <div data-action-menu-panel role="menu" class="${actionMenuPanelClass()}">
        <button type="button" role="menuitem" data-action-menu-item data-header-action="import"
          class="${actionMenuItemClass(false)} flex items-center gap-2 pointer-coarse:min-h-11">
          <i class="size-4" data-lucide="file-input"></i> 匯入
        </button>
        <button type="button" role="menuitem" data-action-menu-item data-header-action="export"
          class="${actionMenuItemClass(false)} flex items-center gap-2 pointer-coarse:min-h-11">
          <i class="size-4" data-lucide="file-output"></i> 匯出
        </button>
        <hr class="border-slate-700 my-1" role="separator">
        <button type="button" role="menuitem" data-action-menu-item data-header-action="clear-cache"
          class="${actionMenuItemClass(true)} flex items-center gap-2 pointer-coarse:min-h-11">
          <i class="size-4" data-lucide="trash"></i> 清除本地快取
        </button>
      </div>
    </div>

    <!-- Desktop actions: separate chrome buttons, visible at sm and above. -->
    <div class="hidden sm:flex items-center gap-1.5 sm:gap-2 shrink-0">
${headerActionsHtml()}
    </div>
  `.trim();
}
