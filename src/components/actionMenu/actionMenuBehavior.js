/** @fileoverview Reusable row action menu — delegated open/close/Escape controller.
 *
 *  Implements the WAI-ARIA APG "Menu Button" pattern:
 *  * one document-level click handler drives every menu (delegated, so dynamic
 *    rows are covered without re-binding),
 *  * ArrowDown/ArrowUp open a closed menu and focus the first/last item,
 *  * ArrowDown/ArrowUp/Home/End cycle focus inside an open menu,
 *  * Escape closes the menu and returns focus to its trigger,
 *  * Tab closes the menu and lets focus leave naturally,
 *  * clicking outside or on a menuitem closes all menus (the feature owning the
 *    menuitem performs the action through its own delegated handler).
 *
 *  At most one menu is open at a time; opening one closes the other. Listeners
 *  are bound to document exactly once and refcounted across registrations, so
 *  repeated register/dispose cycles (tests, re-boots) never stack listeners.
 *
 *  The shell markup and classes live in ./actionMenu.js; both modules are
 *  re-exported by ./index.js.
 *
 *  All DOM lookups tolerate missing elements so importing before mount never
 *  throws, and the disposer removes exactly the listeners this call added.
 */

import { ACTION_MENU_ATTRS } from './actionMenu.js';

/** Currently open menu, or null. At most one menu is open at a time. */
let active = null;

/** Number of live registration handles; binds once, unbinds at zero. */
let registrationCount = 0;

/** Click / keydown handlers bound to document exactly once. */
let onDocumentClick = null;
let onDocumentKeydown = null;

/**
 * Close the open menu (if any) and release its ARIA state.
 * @param {{ restoreFocus?: boolean }} opts
 */
function closeAll({ restoreFocus = false } = {}) {
  if (!active) return;
  active.panel.classList.add('hidden');
  active.trigger.setAttribute('aria-expanded', 'false');
  if (restoreFocus && typeof active.trigger.focus === 'function') {
    active.trigger.focus();
  }
  active = null;
}

function bindDelegation() {
  onDocumentClick = (event) => {
    const trigger = event.target.closest(`[${ACTION_MENU_ATTRS.trigger}]`);
    if (trigger) {
      const menuRoot = trigger.closest(`[${ACTION_MENU_ATTRS.root}]`);
      const panel = menuRoot?.querySelector(`[${ACTION_MENU_ATTRS.panel}]`);
      if (!menuRoot || !panel) return;
      const isOpen = !panel.classList.contains('hidden');
      closeAll();
      if (!isOpen) {
        panel.classList.remove('hidden');
        trigger.setAttribute('aria-expanded', 'true');
        active = { root: menuRoot, trigger, panel };
        // Move focus into the menu so keyboard users land on an actionable item.
        const firstItem = panel.querySelector(`[${ACTION_MENU_ATTRS.item}]`);
        if (firstItem && typeof firstItem.focus === 'function') firstItem.focus();
      }
      return;
    }

    const item = event.target.closest(`[${ACTION_MENU_ATTRS.item}]`);
    if (item) {
      closeAll({ restoreFocus: true });
      return; // the feature performs the action on its own delegated handler
    }

    // Click outside an open menu: close it unless the click landed inside.
    if (active && !active.root.contains(event.target)) closeAll();
  };

  onDocumentKeydown = (event) => {
    if (!active) {
      // Closed menu: ArrowDown/ArrowUp on a trigger opens it and focuses the
      // first / last item (menu button pattern).
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const trigger = event.target.closest(`[${ACTION_MENU_ATTRS.trigger}]`);
        if (!trigger) return;
        const menuRoot = trigger.closest(`[${ACTION_MENU_ATTRS.root}]`);
        const panel = menuRoot?.querySelector(`[${ACTION_MENU_ATTRS.panel}]`);
        if (!menuRoot || !panel) return;
        event.preventDefault();
        panel.classList.remove('hidden');
        trigger.setAttribute('aria-expanded', 'true');
        active = { root: menuRoot, trigger, panel };
        const items = Array.from(panel.querySelectorAll(`[${ACTION_MENU_ATTRS.item}]`));
        const target = items[event.key === 'ArrowDown' ? 0 : items.length - 1];
        if (target && typeof target.focus === 'function') target.focus();
      }
      return;
    }

    const panel = active.panel;
    const items = Array.from(panel.querySelectorAll(`[${ACTION_MENU_ATTRS.item}]`));
    const idx = items.indexOf(document.activeElement);

    if (event.key === 'Escape') {
      if (event.defaultPrevented) return;
      closeAll({ restoreFocus: true });
      event.preventDefault();
      return;
    }

    if (event.key === 'Tab') {
      closeAll();
      return; // let focus leave naturally to the next element
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!items.length) return;
      const next = items[(idx + 1) % items.length];
      if (next && typeof next.focus === 'function') next.focus();
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!items.length) return;
      const prev = items[(idx - 1 + items.length) % items.length];
      if (prev && typeof prev.focus === 'function') prev.focus();
      return;
    }

    if (event.key === 'Home') {
      event.preventDefault();
      if (items[0] && typeof items[0].focus === 'function') items[0].focus();
      return;
    }

    if (event.key === 'End') {
      event.preventDefault();
      const last = items[items.length - 1];
      if (last && typeof last.focus === 'function') last.focus();
      return;
    }
  };

  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onDocumentKeydown);
}

/**
 * Attach delegated action-menu handling.
 *
 * `root` is accepted for API compatibility; delegation is document-level so
 * outside-click closes menus no matter where they live in the DOM.
 * @param {Element} [_root=document] accepted for API compatibility; delegation
 * is document-level so outside-click closes menus wherever they live.
 * @returns {function()} Disposer removing exactly the listeners this call added.
 */
export function registerActionMenuDelegation(_root = document) {
  registrationCount++;
  if (!onDocumentClick) bindDelegation();
  return () => {
    if (registrationCount > 0) registrationCount--;
    closeAll({ restoreFocus: false });
    if (registrationCount <= 0 && onDocumentClick) {
      registrationCount = 0;
      document.removeEventListener('click', onDocumentClick);
      document.removeEventListener('keydown', onDocumentKeydown);
      onDocumentClick = null;
      onDocumentKeydown = null;
    }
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
