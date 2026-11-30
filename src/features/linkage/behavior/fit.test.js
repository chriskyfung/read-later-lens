/** @fileoverview Tests for computeFitTransform — pure geometry, no DOM. */

import { describe, it, expect } from 'vitest';
import { computeFitTransform, FIT_PADDING, FIT_SCALE_MIN, FIT_SCALE_MAX } from './fit.js';

describe('computeFitTransform', () => {
  const width = 800;
  const height = 500;

  it('returns null for no nodes', () => {
    expect(computeFitTransform([], width, height)).toBeNull();
    expect(computeFitTransform(null, width, height)).toBeNull();
    expect(computeFitTransform([{ x: null, y: null }], width, height)).toBeNull();
  });

  it('centres a single node at scale 1', () => {
    const t = computeFitTransform([{ id: 'a', x: 400, y: 250 }], width, height);
    expect(t).not.toBeNull();
    expect(t.k).toBe(1);
    // transform applied: x' = k*x + t.x; a node at the canvas centre maps to
    // the viewport centre.
    expect(1 * 400 + t.x).toBeCloseTo(width / 2, 8);
    expect(1 * 250 + t.y).toBeCloseTo(height / 2, 8);
  });

  it('clamps scale to the zoom extent [0.2, 5]', () => {
    // content wider than the canvas forces the min scale
    const t = computeFitTransform(
      [
        { x: 0, y: 0 },
        { x: 10000, y: 0 },
      ],
      width,
      height,
    );
    expect(t.k).toBe(FIT_SCALE_MIN);
    // a tiny cluster forces the max scale
    const t2 = computeFitTransform(
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
      width,
      height,
    );
    expect(t2.k).toBe(FIT_SCALE_MAX);
  });

  it('keeps every node inside the padded viewport', () => {
    const nodes = [
      { id: 'a', x: 100, y: 100, degree: 0 },
      { id: 'b', x: 700, y: 400, degree: 9 }, // radius 4 + sqrt(9)*4 = 16
      { id: 'c', x: 400, y: 250, degree: 49 }, // radius 4 + sqrt(49)*4 = 32
    ];
    const t = computeFitTransform(nodes, width, height);
    expect(t).not.toBeNull();
    const p = FIT_PADDING;
    for (const d of nodes) {
      const rx = t.k * d.x + t.x;
      const ry = t.k * d.y + t.y;
      expect(rx).toBeGreaterThanOrEqual(p);
      expect(rx).toBeLessThanOrEqual(width - p);
      expect(ry).toBeGreaterThanOrEqual(p);
      expect(ry).toBeLessThanOrEqual(height - p);
    }
  });

  it('honours custom padding and scale extent', () => {
    const t = computeFitTransform(
      [
        { x: 0, y: 0 },
        { x: 100, y: 100 },
      ],
      width,
      height,
      { padding: 200, kMin: 1, kMax: 2 },
    );
    expect(t.k).toBeGreaterThanOrEqual(1);
    expect(t.k).toBeLessThanOrEqual(2);
    // the padding floor applies (no node radius exceeds 200 here)
    expect(t.k * 0 + t.x).toBeGreaterThanOrEqual(200);
    expect(t.k * 100 + t.x).toBeLessThanOrEqual(width - 200);
  });
});
