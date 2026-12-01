/** @fileoverview Tooltip barrel — stable public surface for the split.

Behavior-only primitive (showTooltip/hideTooltip/bindSearchHelpTooltip/
isTooltipOpen). The tooltip element id defaults to 'rllTooltip' but can be
parameterized. Markup for the header's search-help tooltip lives in
src/features/header/components/searchHelpTooltip.js and is mounted by
src/components/modals.
*/

export {
  showTooltip,
  hideTooltip,
  bindSearchHelpTooltip,
  isTooltipOpen,
} from './tooltipBehavior.js';
