/**
 * @fileoverview Linkage settings form markup — presentational only.
 *
 * Builds one control row per field in SETTINGS_FIELDS (range or toggle), plus
 * Apply / Reset buttons. Values and labels are interpolated from the caller;
 * user-supplied text is escaped. Behavior (reading the form, persisting,
 * re-rendering) lives in src/features/linkage/behavior/settingsController.js.
 *
 * Imported by src/features/linkage/components/panel.js (via the barrel) and
 * tested directly in tests/features/linkage/settings-form.test.js.
 */

import { escapeHtml } from '@/utils/dom';
import { SETTINGS_FIELDS } from '../behavior/settings.js';

/** @param {import('../behavior/settings.js').LinkageSettings} settings */
export function linkageSettingsFormHtml(settings) {
  const rows = SETTINGS_FIELDS.map((field) => {
    const id = `setting-${field.key}`;
    const value =
      field.key === 'weighting'
        ? settings.weighting === 'tfidf'
          ? 'TF-IDF'
          : 'TF'
        : field.control === 'toggle'
          ? Boolean(settings[field.key])
          : settings[field.key];
    const checked =
      field.key === 'weighting'
        ? settings.weighting === 'tfidf'
          ? 'checked'
          : ''
        : field.control === 'toggle' && value
          ? 'checked'
          : '';
    const attrs =
      field.control === 'range' ? `min="${field.min}" max="${field.max}" step="${field.step}"` : '';
    const inputType = field.control === 'toggle' ? 'checkbox' : 'range';
    return `\n        <div class="setting-row mb-4">
          <label class="flex justify-between text-xs text-slate-300 mb-1 cursor-pointer" for="${escapeHtml(id)}">
            <span>${escapeHtml(field.label)}</span>
            <span id="${escapeHtml(id)}-value" class="text-indigo-300 font-mono">${escapeHtml(String(value))}</span>
          </label>
          <input type="${inputType}" id="${escapeHtml(id)}" ${attrs} value="${escapeHtml(String(value))}" ${checked} class="w-full accent-indigo-500">
        </div>`;
  });
  return `\n  <div id="linkageSettingsForm" class="space-y-0">${rows.join('')}
  </div>
  <div class="flex justify-end gap-2 pt-3 border-t border-slate-700">
    <button id="resetLinkageSettingsBtn"
      class="text-xs text-slate-400 hover:text-white px-3 py-1.5 rounded-lg">重置</button>
    <button id="applyLinkageSettingsBtn"
      class="bg-indigo-600 hover:bg-indigo-500 text-white text-xs px-3 py-1.5 rounded-lg">套用</button>
  </div>`;
}
