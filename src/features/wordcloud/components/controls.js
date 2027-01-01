/** @fileoverview Word-cloud controls markup — presentational only.
 *
 * Renders the weighting selector and a mode-label span prefilled with the
 * pending state so it is never empty before the behavior layer refills it.
 * Imported by panel.js.
 */

import { WEIGHTING_OPTIONS, pendingModeLabel } from '../behavior/settings.js';

/**
 * @param {{ weighting: 'auto'|'tf'|'tfidf' }} settings
 * @returns {string}
 */
export function wordCloudControlsHtml(settings) {
  const options = WEIGHTING_OPTIONS.map(
    (opt) =>
      `<option value="${opt.value}" ${
        opt.value === settings.weighting ? 'selected' : ''
      }>${opt.label}</option>`,
  ).join('');
  return `
    <div class="word-cloud-controls flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 md:flex-col md:items-center md:justify-center">
      <div class="flex items-center gap-2 shrink-0">
        <label class="text-slate-300 whitespace-nowrap" for="wordCloudWeighting">排序依據</label>
        <select
          id="wordCloudWeighting"
          class="text-xs bg-slate-700 border border-slate-600 rounded px-2 py-1 text-slate-200 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 pointer-coarse:min-h-11"
        >
          ${options}
        </select>
      </div>
      <span id="wordCloudModeLabel" class="text-slate-400 whitespace-nowrap empty:hidden">${pendingModeLabel(settings.weighting)}</span>
    </div>`;
}
