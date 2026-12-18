/** @fileoverview Header More actions menu — click forwarding for mobile.
 *
 *  Below sm the header actions live inside a More menu; menu items forward
 *  their click to the canonical button (importBtn / saveBackBtn /
 *  clearCacheBtn) so all existing listener ownership (src/io/import,
 *  src/io/export, ../behavior/listeners) is untouched. Above sm the buttons
 *  are separate chrome and this module is a no-op (its elements are absent
 *  below sm only; the menu itself is hidden at sm+).
 *
 *  Returns a disposer that removes the listener this call added.
 */

import { closeActionMenus } from '@/components/actionMenu';
import { HEADER_IDS } from '../components/constants.js';

/** Menu item data-header-action value → canonical button id. */
const ACTION_TO_BTN = {
  import: HEADER_IDS.importBtn,
  export: HEADER_IDS.saveBackBtn,
  'clear-cache': HEADER_IDS.clearCacheBtn,
};

/**
 * Wire the More menu items to click their canonical buttons.
 * @returns {function()} Disposer removing the listener this call added.
 */
export function registerHeaderActionMenuListeners() {
  const handler = (e) => {
    const item = e.target.closest('[data-header-action]');
    if (!item) return;
    const btnId = ACTION_TO_BTN[item.dataset.headerAction];
    if (!btnId) return;
    closeActionMenus();
    document.getElementById(btnId)?.click();
  };

  document.addEventListener('click', handler);
  return () => document.removeEventListener('click', handler);
}
