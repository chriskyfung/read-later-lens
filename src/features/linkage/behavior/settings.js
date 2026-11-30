/**
 * @fileoverview Pure linkage view settings — defaults, ranges and clamping.
 *
 * Centralizes the linkage constants that were previously scattered across
 * src/analytics/linkage.js, src/features/linkage/behavior/{simulation,nodes}.js
 * and (duplicated) src/features/linkage/behavior/graph.js. No DOM, no d3, no
 * state: pure data rules that are unit-testable without a canvas. Every value
 * here is a default; the live settings live on LinkageGraph.#state and are
 * persisted by ./settingsStorage.js.
 *
 * Imported only by settingsStorage.js, settingsController.js and graph.js.
 * Pure: importing it never touches the DOM or localStorage.
 */

import { LINKAGE_LIMIT, LINKAGE_THRESHOLD } from '@/analytics';
import { LINK_STROKE_MAX } from './simulation.js';
import { NODE_RADIUS_MIN } from './nodes.js';

/** Upper cap for maxNodes — keeps the O(n^2) link pass bounded. */
const MAX_NODES_CAP = 1000;
/** Max link stroke width ceiling: twice the smallest node radius. */
const MAX_LINK_STROKE_CAP = NODE_RADIUS_MIN * 2; // 16
/** Max label characters before ellipsis. */
const NODE_LABEL_CHARS_CAP = 100;

/**
 * @typedef {object} LinkageSettings
 * @property {number} maxNodes        1..MAX_NODES_CAP   (default LINKAGE_LIMIT)
 * @property {number} maxLinkStroke   1..MAX_LINK_STROKE_CAP (default LINK_STROKE_MAX)
 * @property {number} nodeLabelChars  10..NODE_LABEL_CHARS_CAP (default 10)
 * @property {number} linkThreshold   0.05..0.50 (default LINKAGE_THRESHOLD)
 * @property {'tf'|'tfidf'} weighting Link scoring mode (panel checkbox; default 'tf')
 * @property {boolean} showNodeLabels (default true)
 */

/**
 * @typedef {object} SettingField
 * @property {keyof LinkageSettings} key
 * @property {string} label zh-Hant label shown beside the control.
 * @property {'range'|'toggle'} control
 * @property {number} [min] @property {number} [max] @property {number} [step]
 */

/** Frozen defaults — never mutated directly; createDefaultSettings() copies. */
export const DEFAULT_LINKAGE_SETTINGS = /** @type {Readonly<LinkageSettings>} */ (
  Object.freeze({
    maxNodes: LINKAGE_LIMIT,
    maxLinkStroke: LINK_STROKE_MAX,
    nodeLabelChars: 10,
    linkThreshold: LINKAGE_THRESHOLD,
    weighting: 'tf',
    showNodeLabels: true,
  })
);

/** Field metadata driving the settings form (one row per field). */
export const SETTINGS_FIELDS = /** @type {SettingField[]} */ ([
  {
    key: 'maxNodes',
    label: '最多節點數',
    control: 'range',
    min: 1,
    max: MAX_NODES_CAP,
    step: 1,
  },
  {
    key: 'maxLinkStroke',
    label: '最大連線粗細',
    control: 'range',
    min: 1,
    max: MAX_LINK_STROKE_CAP,
    step: 1,
  },
  {
    key: 'nodeLabelChars',
    label: '節點標題最大字元',
    control: 'range',
    min: 10,
    max: NODE_LABEL_CHARS_CAP,
    step: 1,
  },
  {
    key: 'linkThreshold',
    label: '關聯門檻 (相似度)',
    control: 'range',
    min: 0.05,
    max: 0.5,
    step: 0.01,
  },
  {
    key: 'weighting',
    label: 'TF-IDF 權重',
    control: 'toggle',
  },
  {
    key: 'showNodeLabels',
    label: '顯示節點標題',
    control: 'toggle',
  },
]);

/** @returns {LinkageSettings} A mutable copy of the frozen defaults. */
export function createDefaultSettings() {
  return { ...DEFAULT_LINKAGE_SETTINGS };
}

/**
 * Coerce a partial settings object into a complete, in-range LinkageSettings.
 *
 * Unknown keys are dropped. Out-of-range numbers are clamped to [min, max];
 * booleans are coerced; missing keys fall back to the default. Never throws
 * on malformed input — callers treat any exception as "use defaults".
 *
 * @param {object} [partial]
 * @returns {LinkageSettings}
 */
export function clampSettings(partial = {}) {
  if (partial === null || typeof partial !== 'object') {
    return createDefaultSettings();
  }

  /** @type {LinkageSettings} */
  const out = { ...DEFAULT_LINKAGE_SETTINGS };

  const clamp = (value, min, max) => Math.min(Math.max(Number(value), min), max);

  if (Reflect.has(partial, 'maxNodes')) {
    out.maxNodes = clamp(
      Number.isFinite(partial.maxNodes) ? partial.maxNodes : DEFAULT_LINKAGE_SETTINGS.maxNodes,
      1,
      MAX_NODES_CAP,
    );
  }
  if (Reflect.has(partial, 'maxLinkStroke')) {
    out.maxLinkStroke = clamp(
      Number.isFinite(partial.maxLinkStroke)
        ? partial.maxLinkStroke
        : DEFAULT_LINKAGE_SETTINGS.maxLinkStroke,
      1,
      MAX_LINK_STROKE_CAP,
    );
  }
  if (Reflect.has(partial, 'nodeLabelChars')) {
    out.nodeLabelChars = clamp(
      Number.isFinite(partial.nodeLabelChars)
        ? partial.nodeLabelChars
        : DEFAULT_LINKAGE_SETTINGS.nodeLabelChars,
      10,
      NODE_LABEL_CHARS_CAP,
    );
  }
  if (Reflect.has(partial, 'linkThreshold')) {
    out.linkThreshold = clamp(
      Number.isFinite(partial.linkThreshold)
        ? partial.linkThreshold
        : DEFAULT_LINKAGE_SETTINGS.linkThreshold,
      0.05,
      0.5,
    );
  }
  if (Reflect.has(partial, 'weighting')) {
    out.weighting = partial.weighting === 'tfidf' ? 'tfidf' : 'tf';
  }
  if (Reflect.has(partial, 'showNodeLabels')) {
    out.showNodeLabels = Boolean(partial.showNodeLabels);
  }

  return out;
}
