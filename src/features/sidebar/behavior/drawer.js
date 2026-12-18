/** @fileoverview Off-canvas sidebar drawer controller for viewports below lg.
 *
 *  Below lg the sidebar is an off-canvas drawer that covers the header; at lg
 *  it is the static monolith sidebar. The controller toggles base state
 *  classes only (`invisible -translate-x-full` <=> `visible translate-x-0`);
 *  the `lg:` layer in the markup neutralizes runtime state at and above the
 *  breakpoint, so desktop layout is unaffected.
 *
 *  The drawer is deliberately *not* part of the modal layer stack
 *  (src/utils/dom/layerStack.js): it is closed before any modal opens, and
 *  Escape yields to an open modal layer via stackDepth() === 0 and to an open
 *  action menu via its defaultPrevented guard. Focus is trapped inside the
 *  drawer with the shared trapFocus helper.
 */

import { setElementsInert, stackDepth, trapFocus } from '@/utils/dom';
import { HEADER_IDS } from '@/features/header';
import { SIDEBAR_IDS } from './constants.js';
import { closeActionMenus, isActionMenuOpen } from '@/components/actionMenu';

/** Inert targets while the drawer is open: header and workspace root. */
const BG_IDS = [HEADER_IDS.appHeader, 'appWorkspace']; // appWorkspace = WORKSPACE_IDS.WORKSPACE
const MEDIA = '(min-width: 64rem)'; // lg

let open = false;
let opener = null;
let keydownBound = false;
let mediaMatcher = null;

function aside() {
  return document.getElementById(SIDEBAR_IDS.sidebar);
}
function backdropEl() {
  return document.getElementById(SIDEBAR_IDS.sidebarBackdrop);
}
function toggleBtn() {
  return document.getElementById(HEADER_IDS.sidebarToggleBtn);
}
function closeBtn() {
  return document.getElementById(SIDEBAR_IDS.sidebarCloseBtn);
}

const CLOSED = ['invisible', '-translate-x-full'];
const OPENED = ['visible', 'translate-x-0'];

export function isSidebarDrawerOpen() {
  return open;
}

export function openSidebarDrawer() {
  if (open) return;
  const el = aside();
  if (!el) return;

  opener = document.activeElement || null;
  el.classList.remove(...CLOSED);
  el.classList.add(...OPENED);
  el.removeAttribute('aria-hidden');

  const b = backdropEl();
  if (b) b.classList.remove('hidden');

  const t = toggleBtn();
  if (t) t.setAttribute('aria-expanded', 'true');

  setElementsInert(BG_IDS, true);
  closeBtn()?.focus();
  open = true;
  closeActionMenus();
}

export function closeSidebarDrawer({ restoreFocus = true } = {}) {
  if (!open) return;
  closeActionMenus();
  const el = aside();
  if (el) {
    el.classList.remove(...OPENED);
    el.classList.add(...CLOSED);
    el.setAttribute('aria-hidden', 'true');
  }
  const b = backdropEl();
  if (b) b.classList.add('hidden');

  const t = toggleBtn();
  if (t) t.setAttribute('aria-expanded', 'false');

  setElementsInert(BG_IDS, false);
  const restoreTarget = opener;
  open = false;
  opener = null;
  if (restoreFocus && restoreTarget && typeof restoreTarget.focus === 'function') {
    restoreTarget.focus();
  }
}

export function toggleSidebarDrawer() {
  if (isSidebarDrawerOpen()) closeSidebarDrawer();
  else openSidebarDrawer();
}

function onKeydown(event) {
  if (event.defaultPrevented || isActionMenuOpen()) return;
  if (!open) return;
  if (event.key === 'Escape') {
    // An open modal layer owns Escape; the drawer stays closed underneath it.
    if (stackDepth() > 0) return;
    closeSidebarDrawer();
    event.preventDefault();
  } else if (event.key === 'Tab' && stackDepth() === 0) {
    const el = aside();
    if (el) trapFocus(el, event);
  }
}

function onMediaChange() {
  if (typeof window.matchMedia !== 'function') return;
  if (!window.matchMedia(MEDIA).matches) return;
  closeSidebarDrawer({ restoreFocus: false });
  const el = aside();
  if (el) el.removeAttribute('aria-hidden');
}

/**
 * Attach toggle/close/backdrop clicks, the document keydown handler and the
 * lg breakpoint reset. Tolerates missing markup (the toggle button is mounted
 * by the header in a later step).
 * @returns {function()} Disposer removing exactly the listeners this call added.
 */
export function registerSidebarDrawerListeners() {
  const t = toggleBtn();
  if (t) t.addEventListener('click', toggleSidebarDrawer);
  const c = closeBtn();
  if (c) c.addEventListener('click', closeSidebarDrawer);
  const b = backdropEl();
  if (b) b.addEventListener('click', closeSidebarDrawer);

  if (!keydownBound) {
    document.addEventListener('keydown', onKeydown);
    keydownBound = true;
  }

  if (typeof window.matchMedia === 'function') {
    mediaMatcher = window.matchMedia(MEDIA);
    mediaMatcher.addEventListener('change', onMediaChange);
  }

  return () => {
    t?.removeEventListener('click', toggleSidebarDrawer);
    c?.removeEventListener('click', closeSidebarDrawer);
    b?.removeEventListener('click', closeSidebarDrawer);
    if (keydownBound) {
      document.removeEventListener('keydown', onKeydown);
      keydownBound = false;
    }
    if (mediaMatcher) {
      mediaMatcher.removeEventListener('change', onMediaChange);
      mediaMatcher = null;
    }
    closeSidebarDrawer({ restoreFocus: false });
  };
}
