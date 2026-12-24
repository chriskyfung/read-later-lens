/**
 * @fileoverview Linkage settings popover controller — DOM wiring only.
 *
 * Opens the reusable popover (src/components/popover/popoverBehavior.js) anchored to the
 * settings button in the linkage toolbar, fills it with the settings form
 * (src/features/linkage/components/settingsForm.js), and applies or resets the
 * settings through callbacks supplied by the workspace wiring layer. Never
 * touches graph state directly: it receives `getSettings`/`onApply` callbacks
 * so the ownership of settings stays on LinkageGraph.#state.
 */

import { openPopover, closePopover, isPopoverOpen } from '@/utils/dom';
import { linkageSettingsFormHtml } from '../components/settingsForm.js';
import { SETTINGS_FIELDS, clampSettings } from '../behavior/settings.js';

const BTN_ID = 'linkageSettingsBtn';
const BOUND = '_settingsControllerBound';

/** Read the current form values into a clamped LinkageSettings object. */
export function linkageSettingsFormValues(form) {
  const partial = {};
  for (const field of SETTINGS_FIELDS) {
    const input = form.querySelector(`#setting-${field.key}`);
    if (!input) continue;
    if (field.key === 'weighting') {
      partial[field.key] = input.checked ? 'tfidf' : 'tf';
    } else {
      partial[field.key] = field.control === 'toggle' ? input.checked : Number(input.value);
    }
  }
  return clampSettings(partial);
}

/** Reflect `settings` onto the form inputs and value labels. */
export function populateSettingsForm(form, settings) {
  for (const field of SETTINGS_FIELDS) {
    const input = form.querySelector(`#setting-${field.key}`);
    const valueSpan = form.querySelector(`#setting-${field.key}-value`);
    if (!input) continue;
    if (field.key === 'weighting') {
      input.checked = settings.weighting === 'tfidf';
    } else if (field.control === 'toggle') {
      input.checked = Boolean(settings[field.key]);
    } else {
      input.value = settings[field.key];
    }
    if (valueSpan) valueSpan.textContent = String(settings[field.key]);
  }
  // Live-update the value label as the user drags a range input or toggles
  // the weighting checkbox.
  form.addEventListener('input', (event) => {
    const target = event.target;
    if (!target.id || !target.id.startsWith('setting-')) return;
    let spanValue = target.value;
    if (target.type === 'checkbox') {
      spanValue = target.checked ? 'TF-IDF' : 'TF';
    }
    const span = form.querySelector(`#${target.id}-value`);
    if (span) span.textContent = spanValue;
  });
}

/** Open the settings popover anchored to `anchor`, or close it if open. */
function openSettingsPopover({ getSettings, onApply, anchor }) {
  if (isPopoverOpen()) {
    closePopover();
    return;
  }
  // The settings button sits at the trailing end of the linkage toolbar.
  // Anchor the popover's right edge to it so it does not drift past the
  // right viewport edge on narrow screens.
  const settings = getSettings();
  const content = linkageSettingsFormHtml(settings);
  openPopover({ anchor, content, title: '關聯圖設定', align: 'end' });

  const form = document.getElementById('linkageSettingsForm');
  const apply = document.getElementById('applyLinkageSettingsBtn');
  const reset = document.getElementById('resetLinkageSettingsBtn');
  if (form) populateSettingsForm(form, settings);
  if (apply) {
    apply.addEventListener('click', () => {
      if (!form) return;
      onApply(linkageSettingsFormValues(form));
      closePopover();
    });
  }
  if (reset) {
    reset.addEventListener('click', () => {
      if (!form) return;
      const defaults = clampSettings({});
      populateSettingsForm(form, defaults);
      onApply(defaults);
      closePopover();
    });
  }
}

/**
 * Wire the settings toggle button to open/close the settings popover.
 * @param {{ getSettings: () => import('../behavior/settings.js').LinkageSettings, onApply: (settings: object) => void }} deps
 */
export function initLinkageSettingsController({ getSettings, onApply }) {
  const btn = document.getElementById(BTN_ID);
  if (!btn || btn[BOUND]) return;
  btn[BOUND] = true;
  btn.addEventListener('click', () => openSettingsPopover({ getSettings, onApply, anchor: btn }));
}
