/**
 * @fileoverview Toast barrel — stable public surface for the split.
 *
 * Markup (toastHtml) and behavior (showToast) live side by side; external
 * importers reach through this facade, not into the individual modules.
 */

export { toastHtml } from './toast.js';
export { showToast } from './toastBehavior.js';
