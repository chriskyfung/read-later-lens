/** @fileoverview Reusable row action menu — markup-side constants and class builders.
 *
 *  A lightweight, pointer-capability-aware dropdown menu anchored inside a row
 *  (e.g. a sidebar folder row). Visibility and ARIA state are owned by
 *  src/components/actionMenu/actionMenuBehavior.js; this module is pure data
 *  so markup and behavior cannot drift apart.
 *
 *  Data attributes are the single source of truth between the two modules.
 */

/** Data attributes carried by menu roots, triggers, panels and items. */
export const ACTION_MENU_ATTRS = {
  root: 'data-action-menu', // relative wrapper around trigger + panel
  trigger: 'data-action-menu-trigger', // button that opens/closes the panel
  panel: 'data-action-menu-panel', // the dropdown panel (role="menu")
  item: 'data-action-menu-item', // menuitem button inside the panel
};

/** Trigger button classes: always-visible touch baseline, hidden on fine pointers. */
export function actionMenuTriggerClass() {
  return 'inline-flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors pointer-coarse:min-h-11 pointer-fine:hidden';
}

/** Menu panel classes: hidden by default, revealed at runtime by the behavior layer. */
export function actionMenuPanelClass() {
  return 'hidden absolute right-0 top-full mt-1 min-w-35 max-w-50 bg-slate-800 border border-slate-700 rounded-lg shadow-lg z-20 p-1';
}

/** Menu item classes: flex row so icon and text stay on one line. @param {boolean} destructive — rose emphasis for destructive actions. */
export function actionMenuItemClass(destructive = false) {
  return `flex w-full items-center gap-2 text-left px-3 py-2 text-xs rounded-md ${destructive ? 'hover:bg-rose-900/30 text-rose-300' : 'hover:bg-slate-700 text-slate-200'}`;
}
