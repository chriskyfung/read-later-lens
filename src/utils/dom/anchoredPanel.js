/** @fileoverview Shared anchored-panel core — positioning + dismissal lifecycle.
 *
 * Extracted so both the reusable popover (src/components/popover) and the
 * tooltip module (src/components/tooltip) can clamp/flip a floating panel into
 * the viewport and wire up Escape + outside-click dismissal without duplicating
 * the math. Callers own visibility and focus; this module is pure geometry and
 * event wiring.
 */

const DEFAULT_PADDING = 8;
const DEFAULT_GAP = 6;

/** Position `element` near `anchor`, clamped into the viewport.
 *
 * `element` is the node whose inline left/top are set. `measureElement`
 * (defaults to `element`) is the node whose bounding box is used for sizing —
 * useful when a panel's inner content box differs from its outer wrapper.
 * Callers must ensure the element is laid out (visible) before calling so it
 * can be measured.
 *
 * @param {{ element: HTMLElement, measureElement?: HTMLElement, anchor: HTMLElement, placement?: 'below'|'above', align?: 'start'|'center'|'end', padding?: number, gap?: number }} opts
 * @returns {{ left: number, top: number }} The applied position.
 */
export function positionAnchored({
  element,
  measureElement = element,
  anchor,
  placement = 'below',
  align = 'start',
  padding = DEFAULT_PADDING,
  gap = DEFAULT_GAP,
} = {}) {
  if (!element || !measureElement || !anchor) return { left: 0, top: 0 };

  // Drop any inline width cap left over from a previous open so the natural
  // width is measured before deciding whether the viewport needs a cap.
  element.style.maxWidth = '';

  const anchorRect = anchor.getBoundingClientRect();
  let boxRect = measureElement.getBoundingClientRect();

  let left;
  if (align === 'end') {
    left = anchorRect.right - boxRect.width;
  } else if (align === 'center') {
    left = anchorRect.left + anchorRect.width / 2 - boxRect.width / 2;
  } else {
    left = anchorRect.left; // 'start'
  }

  const viewportWidth = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0);
  const viewportHeight = Math.max(
    document.documentElement.clientHeight || 0,
    window.innerHeight || 0,
  );

  // Cap the panel width so it never exceeds the padded viewport, then
  // re-measure: a wrapped panel is taller, which the vertical math needs.
  // Reassign the DOMRect (its properties are read-only in browsers).
  const availableWidth = Math.max(viewportWidth - 2 * padding, 0);
  if (boxRect.width > availableWidth) {
    element.style.maxWidth = `${availableWidth}px`;
    boxRect = measureElement.getBoundingClientRect();
    // Re-derive left from the wrapped width.
    if (align === 'end') {
      left = anchorRect.right - boxRect.width;
    } else if (align === 'center') {
      left = anchorRect.left + anchorRect.width / 2 - boxRect.width / 2;
    } else {
      left = anchorRect.left; // 'start'
    }
  }

  // Clamp horizontally into the padded viewport so neither edge overflows.
  const maxLeft = viewportWidth - boxRect.width - padding;
  left = Math.min(Math.max(left, padding), maxLeft);

  // Pick the vertical side that actually fits; if neither does, fall back to
  // the side with more room, then clamp into the padded vertical band.
  const belowTop = anchorRect.bottom + gap;
  const aboveTop = anchorRect.top - boxRect.height - gap;

  const fitsBelow = belowTop + boxRect.height <= viewportHeight - padding;
  const fitsAbove = aboveTop >= padding;

  const roomBelow = viewportHeight - padding - belowTop;
  const roomAbove = anchorRect.top - gap - padding;
  const fallbackTop = roomBelow >= roomAbove ? belowTop : aboveTop;

  let top;
  if (placement === 'below') {
    top = fitsBelow ? belowTop : fitsAbove ? aboveTop : fallbackTop;
  } else {
    top = fitsAbove ? aboveTop : fitsBelow ? belowTop : fallbackTop;
  }

  const maxTop = Math.max(padding, viewportHeight - boxRect.height - padding);
  if (top < padding) top = padding;
  if (top > maxTop) top = maxTop;

  element.style.left = `${Math.round(left)}px`;
  element.style.top = `${Math.round(top)}px`;
  element.style.width = 'auto';

  return { left: Math.round(left), top: Math.round(top) };
}

/** Wire Escape + outside-click dismissal for a floating panel.
 *
 * Arms document-level `click` and `keydown` listeners; `onDismiss` runs when
 * the user clicks outside `panel` and `anchor`, or presses Escape while the
 * panel is not hidden. Returns a disposer that removes both listeners.
 *
 * @param {{ panel: HTMLElement | () => HTMLElement, anchor?: HTMLElement, onDismiss: () => void }} opts
 * @returns {function()} Disposer that removes the dismissal listeners.
 */
export function dismissOnOutsideAndEscape({ panel, anchor, onDismiss }) {
  const resolvePanel = () => (typeof panel === 'function' ? panel() : panel);

  function onDocumentClick(event) {
    const el = resolvePanel();
    if (!el || el.classList.contains('hidden')) return;
    const target = event.target;
    if (el.contains(target)) return;
    if (anchor && anchor.contains(target)) return;
    onDismiss();
  }

  function onDocumentKeydown(event) {
    if (event.key !== 'Escape') return;
    const el = resolvePanel();
    if (!el || el.classList.contains('hidden')) return;
    onDismiss();
    event.preventDefault();
  }

  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onDocumentKeydown);

  function remove() {
    document.removeEventListener('click', onDocumentClick);
    document.removeEventListener('keydown', onDocumentKeydown);
  }
  return remove;
}
