/** @fileoverview Tooltip behavior — hover/focus/click triggers, no focus steal.
 *
 * Reusable primitive: positions and reveals a mounted tooltip panel near its
 * trigger, with the small mouse-travel delay and Escape / outside-click
 * dismissal from the shared anchored-panel core. Dismissal is armed on show
 * and released on hide, mirroring the popover's open/close lifecycle. Unlike
 * the popover, this never steals focus: a tooltip is a description, not a
 * dialog. The tooltip element id defaults to 'rllTooltip' but can be
 * parameterized so one behavior module can serve any tooltip panel.
 */

import { positionAnchored, dismissOnOutsideAndEscape } from '@/utils/dom/anchoredPanel.js';

const DEFAULT_TOOLTIP_ID = 'rllTooltip';
const HIDE_DELAY_MS = 150;

let dismissDisposer = null;

function tooltipEl(tooltipId = DEFAULT_TOOLTIP_ID) {
  return document.getElementById(tooltipId);
}

function releaseDismissal() {
  if (dismissDisposer) {
    dismissDisposer();
    dismissDisposer = null;
  }
}

/** Show the tooltip anchored to `anchor`, placed `placement` relative to it and aligned per `align`. */
export function showTooltip({
  anchor,
  placement = 'above',
  align = 'center',
  tooltipId = DEFAULT_TOOLTIP_ID,
} = {}) {
  const el = tooltipEl(tooltipId);
  if (!anchor || !el) return;

  releaseDismissal();
  // Reveal before measuring: a hidden panel reports a 0x0 box, which would
  // position it off-screen. Measuring after reveal keeps it clamped in-view.
  el.classList.remove('hidden');
  positionAnchored({ element: el, anchor, placement, align, gap: 8 });

  // Arm Escape + outside-click dismissal while open.
  dismissDisposer = dismissOnOutsideAndEscape({
    panel: () => tooltipEl(tooltipId),
    anchor,
    onDismiss: () => hideTooltip({ tooltipId }),
  });
}

/** Hide the tooltip, clear its inline position, and release dismissal. */
export function hideTooltip({ tooltipId = DEFAULT_TOOLTIP_ID } = {}) {
  releaseDismissal();
  const el = tooltipEl(tooltipId);
  if (!el) return;
  el.classList.add('hidden');
  el.style.left = '';
  el.style.top = '';
}

/** @returns {boolean} Whether the tooltip is currently visible. */
export function isTooltipOpen({ tooltipId = DEFAULT_TOOLTIP_ID } = {}) {
  const el = tooltipEl(tooltipId);
  return Boolean(el && !el.classList.contains('hidden'));
}

/**
 * Wire hover/focus/click triggers plus Escape/outside-click dismissal.
 * Returns a disposer that removes exactly the handlers this call added.
 *
 * @param {{ trigger: HTMLElement, tooltipId?: string }} opts
 * @returns {function()} Disposer that removes the tooltip's listeners.
 */
export function bindSearchHelpTooltip({ trigger, tooltipId = DEFAULT_TOOLTIP_ID }) {
  const tooltip = tooltipEl(tooltipId);
  let hideTimeout = null;

  const show = () => {
    clearTimeout(hideTimeout);
    // The help button sits at the top-right of the search row: show below it
    // and anchor the tooltip's right edge to the button's right edge.
    showTooltip({ anchor: trigger, placement: 'below', align: 'end', tooltipId });
  };

  const hide = () => {
    hideTimeout = setTimeout(() => hideTooltip({ tooltipId }), HIDE_DELAY_MS);
  };

  const handleClick = (e) => {
    e.preventDefault();
    if (tooltip?.classList.contains('hidden')) show();
    else hide();
  };

  // Trigger: hover + focus show, blur hide, click toggles.
  trigger?.addEventListener('mouseenter', show);
  trigger?.addEventListener('mouseleave', hide);
  trigger?.addEventListener('focus', show);
  trigger?.addEventListener('blur', hide);
  trigger?.addEventListener('click', handleClick);

  // Tooltip: stay open while mousing over it.
  tooltip?.addEventListener('mouseenter', show);
  tooltip?.addEventListener('mouseleave', hide);

  return () => {
    trigger?.removeEventListener('mouseenter', show);
    trigger?.removeEventListener('mouseleave', hide);
    trigger?.removeEventListener('focus', show);
    trigger?.removeEventListener('blur', hide);
    trigger?.removeEventListener('click', handleClick);
    tooltip?.removeEventListener('mouseenter', show);
    tooltip?.removeEventListener('mouseleave', hide);
    releaseDismissal();
    clearTimeout(hideTimeout);
  };
}
