/**
 * @fileoverview Popover barrel — stable public surface for the split.
 *
 * Markup (popoverHtml) and behavior (openPopover/closePopover/togglePopover/
 * isPopoverOpen) live side by side; external importers reach through this
 * facade, not into the individual modules.
 */

export { popoverHtml } from './popover.js';
export { openPopover, closePopover, togglePopover, isPopoverOpen } from './popoverBehavior.js';
