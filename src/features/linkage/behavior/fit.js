/** @fileoverview Pure geometry: the zoom transform that fits every node
 * into the viewport, centred with padding and clamped to the zoom extent.
 *
 * Kept separate from graph.js so the geometry rule is unit-testable without
 * D3 or the DOM, following the same split as focusCameraTransform (./focus.js)
 * and nodeRadius (./nodes.js).
 */

import { nodeRadius } from './nodes.js';

/** Minimum padding (CSS px) between an extreme node and the viewport edge.
 * The effective padding is Math.max(FIT_PADDING, max node radius) so circles
 * never clip the viewport edge (at the 50-node cap the largest radius is
 * nodeRadius(49) = 32). */
export const FIT_PADDING = 40;

/** Default zoom scale-extent bounds. Mirrors the d3 zoom scaleExtent
 * [0.2, 5] configured in ./scene.js. */
export const FIT_SCALE_MIN = 0.2;
export const FIT_SCALE_MAX = 5;

/**
 * Compute the zoom transform that fits every rendered node into the
 * viewport, centred with padding (at least as large as the largest node
 * radius) and clamped to the zoom extent.
 *
 * @param {object[]} nodes
 * @param {number} width
 * @param {number} height
 * @param {{ padding?: number, kMin?: number, kMax?: number }} [options]
 * @returns {{ x: number, y: number, k: number } | null}
 */
export function computeFitTransform(nodes, width, height, options = {}) {
  const { padding = FIT_PADDING, kMin = FIT_SCALE_MIN, kMax = FIT_SCALE_MAX } = options;

  if (!nodes || nodes.length === 0) return null;

  let minX = Infinity,
    maxX = -Infinity;
  let minY = Infinity,
    maxY = -Infinity;
  let maxRadius = 0;
  for (const d of nodes) {
    if (d.x == null || d.y == null) continue;
    if (d.x < minX) minX = d.x;
    if (d.x > maxX) maxX = d.x;
    if (d.y < minY) minY = d.y;
    if (d.y > maxY) maxY = d.y;
    const r = nodeRadius(d.degree ?? 0);
    if (r > maxRadius) maxRadius = r;
  }
  if (!isFinite(minX) || !isFinite(maxX)) return null;

  const effectivePadding = Math.max(padding, maxRadius);

  const contentW = maxX - minX;
  const contentH = maxY - minY;
  const scaleX = contentW > 0 ? (width - 2 * effectivePadding) / contentW : Infinity;
  const scaleY = contentH > 0 ? (height - 2 * effectivePadding) / contentH : Infinity;
  let k = Math.min(scaleX, scaleY);
  if (!isFinite(k)) k = 1; // single node or zero-size content
  k = Math.min(Math.max(k, kMin), kMax);

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  return {
    x: width / 2 - k * cx,
    y: height / 2 - k * cy,
    k,
  };
}
