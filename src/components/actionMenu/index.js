/** @fileoverview Action menu barrel — stable public surface for the split.
 *
 * Markup-side constants and class builders (actionMenu.js) and the delegated
 * open/close/Escape controller (actionMenuBehavior.js) live side by side;
 * external importers (currently the sidebar) reach through this facade.
 */

export {
  ACTION_MENU_ATTRS,
  actionMenuTriggerClass,
  actionMenuPanelClass,
  actionMenuItemClass,
} from './actionMenu.js';
export {
  registerActionMenuDelegation,
  closeActionMenus,
  isActionMenuOpen,
} from './actionMenuBehavior.js';
