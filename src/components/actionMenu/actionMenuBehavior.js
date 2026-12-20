/** @fileoverview Reusable row action menu — delegated open/close/Escape controller.
 *
 *  One document-level click handler drives every menu: opening a trigger closes
 *  any other open menu, clicking a menuitem closes all menus (the feature owns
 *  the action), clicking outside closes all menus, and Escape closes the open
 *  menu and returns focus to its trigger. The shell markup and classes live in
 *  ./actionMenu.js; both modules are re-exported by ./index.js.
 *
 *  All DOM lookups tolerate missing elements so importing before mount never
 *  throws, and the disposer removes exactly the listeners this call added.
 */

import { ACTION_MENU_ATTRS } from './actionMenu.js';

/** Currently open menu, or null. At most one menu is open at a time. */
let active = null;

/** Close the open menu (if any) and release its ARIA state. */
function closeAll() {
  if (!active) return;
  active.panel.classList.add('hidden');
  active.trigger.setAttribute('aria-expanded', 'false');
  active = null;
}

/** Click handler bound to the delegate root. */
let onDocumentClick = null;

/** Escape handler bound to document. */
let onDocumentKeydown = null;

function bindDelegation(root) {
  onDocumentClick = (event) => {
    const trigger = event.target.closest(`[${ACTION_MENU_ATTRS.trigger}]`);
    if (trigger) {
      event.stopPropagation();
      const menuRoot = trigger.closest(`[${ACTION_MENU_ATTRS.root}]`);
      const panel = menuRoot?.querySelector(`[${ACTION_MENU_ATTRS.panel}]`);
      if (!menuRoot || !panel) return;
      const isOpen = !panel.classList.contains('hidden');
      closeAll();
      if (!isOpen) {
        panel.classList.remove('hidden');
        trigger.setAttribute('aria-expanded', 'true');
        active = { root: menuRoot, trigger, panel };
      }
      return;
    }

    const item = event.target.closest(`[${ACTION_MENU_ATTRS.item}]`);
    if (item) {
      closeAll();
      return; // the feature performs the action on its own delegated handler
    }

    // Click outside an open menu: close it unless the click landed inside.
    if (active && !active.root.contains(event.target)) closeAll();
  };

  onDocumentKeydown = (event) => {
    if (event.key !== 'Escape' || !active) return;
    // At most one menu is open at a time, opened through a trigger in this
    // document, so Escape always closes it and returns focus to its trigger.
    const trigger = active.trigger;
    closeAll();
    trigger.focus();
    event.preventDefault();
  };

  root.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onDocumentKeydown);
}

/**
 * Attach delegated action-menu handling to `root` (default document).
 * @param {Element} [root=document]
 * @returns {function()} Disposer removing all listeners this call added.
 */
export function registerActionMenuDelegation(root = document) {
  bindDelegation(root);
  return () => {
    root.removeEventListener('click', onDocumentClick);
    document.removeEventListener('keydown', onDocumentKeydown);
    closeAll();
  };
}

/** Close every open action menu. Safe to call when none are open. */
export function closeActionMenus() {
  closeAll();
}

/** @returns {boolean} Whether an action menu is currently open. */
export function isActionMenuOpen() {
  return Boolean(active);
}
