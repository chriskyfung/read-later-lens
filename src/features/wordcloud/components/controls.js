/** @fileoverview Word-cloud controls markup — presentational only.
 *
 * Renders the weighting selector and an empty mode-label span that the
 * behavior layer fills in after each render. Imported by panel.js.
 */

import { WEIGHTING_OPTIONS } from '../behavior/settings.js';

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
    <div class="word-cloud-controls mb-3 flex flex-wrap items-center justify-between gap-3 text-xs border-b border-slate-700/60 pb-2">
      <div class="flex items-center gap-2">
        <label class="text-slate-300" for="wordCloudWeighting">排序依據</label>
        <select
          id="wordCloudWeighting"
          class="text-xs bg-slate-700 border border-slate-600 rounded px-2 py-1 text-slate-200 focus:ring-2 focus:ring-indigo-500"
        >
          ${options}
        </select>
      </div>
      <span id="wordCloudModeLabel" class="text-slate-400"></span>
    </div>`;
}
