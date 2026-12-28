/**
 * @fileoverview Reusable popover behavior — positioning, dismissal, focus.
 *
 * Feature-agnostic: any caller can anchor this popover to a button and inject
 * HTML content. It is intentionally outside the modal layer stack
 * (src/utils/dom/layerStack.js): a popover is lightweight and non-blocking,
 * dismissed by Escape or an outside click, and returns focus to its anchor on
 * close. The shell markup (`popoverHtml`) lives in ./popover.js; both are
 * re-exported by the area barrel src/components/popover/index.js.
 *
 * The caller declares `aria-haspopup="dialog"` on the trigger in markup; this
 * module owns toggling `aria-expanded` on that trigger via `openPopover` /
 * `closePopover`, so every close path (close button, Escape, outside click)
 * stays in sync without caller changes.
 *
 * All DOM lookups tolerate missing elements so importing this module before
 * the shell is mounted never throws.
 *
 * Re-exported by the public barrel src/utils/dom/index.js for back-compat.
 */

import { on } from '@/utils/dom/bind.js';
import { positionAnchored, dismissOnOutsideAndEscape } from '@/utils/dom/anchoredPanel.js';

const POPOVER_ID = 'rllPopover';
const POPOVER_BOX_ID = 'rllPopoverBox';
const POPOVER_CONTENT_ID = 'rllPopoverContent';
const POPOVER_TITLE_ID = 'rllPopoverTitle';
const CLOSE_ID = 'closeRllPopover';

const POPUP_PADDING = 8;
const GAP = 6;

let anchorEl = null;
let listenersBound = false;
let dismissDisposer = null;

/** Reflect the open/closed state on the popover's trigger anchor.
 *
 * Guards with optional chaining so a partial anchor (missing `setAttribute`)
 * can never throw mid-close and skip the disposer or focus return.
 * @param {HTMLElement | null} anchor the trigger button, or null
 * @param {'true' | 'false'} value the ARIA expanded state to reflect
 */
function setAnchorExpanded(anchor, value) {
  anchor?.setAttribute?.('aria-expanded', value);
}

function popover() {
  return document.getElementById(POPOVER_ID);
}
function boxEl() {
  return document.getElementById(POPOVER_BOX_ID);
}
function contentEl() {
  return document.getElementById(POPOVER_CONTENT_ID);
}
function titleEl() {
  return document.getElementById(POPOVER_TITLE_ID);
}

/** Bind the shell's close button exactly once (lazy, after mount). */
function bindClose() {
  if (listenersBound) return;
  on(CLOSE_ID, 'click', closePopover);
  listenersBound = true;
}

/** Remove the popover from view and release dismissal listeners. */
export function closePopover() {
  const el = popover();
  // Capture the trigger before any early return so its `aria-expanded` is
  // always reflected, even when the shell is already hidden (stale anchor).
  const anchor = anchorEl;
  anchorEl = null;
  if (!el || el.classList.contains('hidden')) {
    setAnchorExpanded(anchor, 'false');
    return;
  }
  el.classList.add('hidden');
  setAnchorExpanded(anchor, 'false');
  // Release dismissal listeners while the popover is closed.
  if (dismissDisposer) {
    dismissDisposer();
    dismissDisposer = null;
  }
  if (anchor && typeof anchor.focus === 'function') {
    anchor.focus();
  }
}

/**
 * Open the popover anchored to `anchor`, injecting `content` HTML.
 * @param {{ anchor: HTMLElement, content?: string, title?: string, align?: 'start'|'end' }} opts
 * @returns {boolean} Whether the popover was opened.
 */
export function openPopover({ anchor, content = '', title = '', align = 'start' } = {}) {
  const el = popover();
  if (!anchor || !el) return false;

  closePopover(); // ensure a clean shell before showing new content
  bindClose();

  const contentNode = contentEl();
  const titleNode = titleEl();
  if (contentNode) contentNode.innerHTML = content;
  if (titleNode) titleNode.textContent = title;

  // Make the shell measurable, position it via the shared anchored-panel core,
  // then reveal it.
  el.classList.remove('hidden');
  positionAnchored({
    element: el,
    measureElement: boxEl(),
    anchor,
    align,
    padding: POPUP_PADDING,
    gap: GAP,
  });

  // Arm dismissal gestures while open.
  dismissDisposer = dismissOnOutsideAndEscape({ panel: popover, anchor, onDismiss: closePopover });

  anchorEl = anchor;
  // Reflect the open state on the trigger so screen readers announce it as
  // expanded once the popover (dialog) is shown.
  setAnchorExpanded(anchor, 'true');
  if (typeof titleNode?.focus === 'function') {
    titleNode.focus();
  } else if (typeof el.focus === 'function') {
    el.focus();
  }
  return true;
}

/**
 * Toggle the popover: close it when open, otherwise open it with `opts`.
 * @param {{ anchor: HTMLElement, content?: string, title?: string, align?: 'start'|'end' }} opts
 * @returns {boolean} Whether the popover is open after the toggle.
 */
export function togglePopover(opts = {}) {
  if (isPopoverOpen()) {
    closePopover();
    return false;
  }
  return openPopover(opts);
}

/** @returns {boolean} Whether the popover is currently visible. */
export function isPopoverOpen() {
  const el = popover();
  return Boolean(el && !el.classList.contains('hidden'));
}
