/** @fileoverview Tooltip barrel — stable public surface for the split.

Markup (searchHelpTooltipHtml) and behavior (showTooltip/hideTooltip/
bindSearchHelpTooltip/isTooltipOpen) live side by side; external importers
reach through this facade, not into the individual modules.
*/

export { searchHelpTooltipHtml } from './tooltip.js';
export {
  showTooltip,
  hideTooltip,
  bindSearchHelpTooltip,
  isTooltipOpen,
} from './tooltipBehavior.js';
