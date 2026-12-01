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
 * All DOM lookups tolerate missing elements so importing this module before
 * the shell is mounted never throws.
 *
 * Re-exported by the public barrel src/utils/dom/index.js for back-compat.
 */

import { on } from '@/utils/dom/bind.js';

const POPOVER_ID = 'rllPopover';
const POPOVER_BOX_ID = 'rllPopoverBox';
const POPOVER_CONTENT_ID = 'rllPopoverContent';
const POPOVER_TITLE_ID = 'rllPopoverTitle';
const CLOSE_ID = 'closeRllPopover';

const POPUP_PADDING = 8;
const GAP = 6;

let anchorEl = null;
let listenersBound = false;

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
  if (!el || el.classList.contains('hidden')) return;
  el.classList.add('hidden');
  // Release global dismissal listeners while the popover is closed.
  document.removeEventListener('click', onDocumentClick);
  document.removeEventListener('keydown', onDocumentKeydown);
  if (anchorEl && typeof anchorEl.focus === 'function') {
    anchorEl.focus();
  }
  anchorEl = null;
}

/** Position the popover near its anchor, clamped into the viewport. */
function position(anchor, align) {
  const el = popover();
  const box = boxEl();
  if (!el || !box || !anchor) return;
  const rect = anchor.getBoundingClientRect();

  // Measure the box once it is visible but still off-screen / unpositioned.
  el.classList.remove('hidden');
  const boxRect = box.getBoundingClientRect();

  let left = align === 'end' ? rect.right - boxRect.width : rect.left;
  let top = rect.bottom + GAP;

  const viewportWidth = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0);
  const viewportHeight = Math.max(
    document.documentElement.clientHeight || 0,
    window.innerHeight || 0,
  );

  // Clamp horizontally.
  if (left + boxRect.width > viewportWidth) {
    left = viewportWidth - boxRect.width - POPUP_PADDING;
  }
  if (left < POPUP_PADDING) left = POPUP_PADDING;

  // Clamp vertically: fall back to above the anchor when there is no room below.
  if (top + boxRect.height > viewportHeight) {
    top = rect.top - boxRect.height - GAP;
  }
  if (top < POPUP_PADDING) top = POPUP_PADDING;

  el.style.left = `${Math.round(left)}px`;
  el.style.top = `${Math.round(top)}px`;
  el.style.width = 'auto';
}

/** Dismiss on a click outside the popover and its anchor. */
function onDocumentClick(event) {
  const el = popover();
  if (!el || el.classList.contains('hidden')) return;
  const target = event.target;
  if (el.contains(target)) return;
  if (anchorEl && anchorEl.contains(target)) return;
  closePopover();
}

/** Dismiss on Escape. */
function onDocumentKeydown(event) {
  if (event.key !== 'Escape') return;
  const el = popover();
  if (!el || el.classList.contains('hidden')) return;
  closePopover();
  event.preventDefault();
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

  position(anchor, align);
  el.classList.remove('hidden');

  // Arm dismissal gestures while open.
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onDocumentKeydown);

  anchorEl = anchor;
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
