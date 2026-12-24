// @vitest-environment jsdom

/** @fileoverview Tests for the shared anchored-panel core:
 *  positionAnchored (clamp + flip positioning) and
 *  dismissOnOutsideAndEscape (Esc / outside-click dismissal lifecycle). */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { positionAnchored, dismissOnOutsideAndEscape } from './anchoredPanel.js';

function rect({ left = 100, top = 100, width = 40, height = 24 } = {}) {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
  };
}

function makePanel(panelRect = rect()) {
  const el = document.createElement('div');
  el.getBoundingClientRect = vi.fn(() => panelRect);
  el.style = {};
  el.classList = { contains: vi.fn(() => false) };
  return el;
}

function makeAnchor(anchorRect = rect()) {
  const el = document.createElement('button');
  el.getBoundingClientRect = vi.fn(() => anchorRect);
  el.classList = { contains: vi.fn(() => false) };
  return el;
}

describe('positionAnchored', () => {
  it('positions below the anchor, start-aligned', () => {
    const panel = makePanel(rect({ left: 0, top: 0, width: 60, height: 30 }));
    const anchor = makeAnchor(rect({ left: 100, top: 100, width: 40, height: 24 }));

    positionAnchored({ element: panel, anchor });

    expect(panel.style.left).toBe('100px');
    expect(panel.style.top).toBe('130px'); // 100 + 24 + gap(6)
  });

  it('supports end and center alignment', () => {
    const endPanel = makePanel(rect({ left: 0, top: 0, width: 60, height: 30 }));
    const centerPanel = makePanel(rect({ left: 0, top: 0, width: 60, height: 30 }));
    const anchor = makeAnchor(rect({ left: 100, top: 100, width: 40, height: 24 }));

    positionAnchored({ element: endPanel, anchor, align: 'end' });
    expect(endPanel.style.left).toBe('80px'); // 100 + 40 - 60

    positionAnchored({ element: centerPanel, anchor, align: 'center' });
    expect(centerPanel.style.left).toBe('90px'); // 100 + 40/2 - 60/2
  });

  it('supports placement above the anchor', () => {
    const panel = makePanel(rect({ left: 0, top: 0, width: 60, height: 30 }));
    const anchor = makeAnchor(rect({ left: 100, top: 100, width: 40, height: 24 }));

    positionAnchored({ element: panel, anchor, placement: 'above' });
    expect(panel.style.top).toBe('64px'); // 100 - 30 - gap(6)
  });

  it('clamps horizontally into the viewport', () => {
    const panel = makePanel(rect({ left: 0, top: 0, width: 200, height: 30 }));
    const anchor = makeAnchor(rect({ left: 900, top: 100, width: 40, height: 24 }));
    const origWidth = window.innerWidth;
    window.innerWidth = 1000;

    try {
      positionAnchored({ element: panel, anchor });
      // 900 + 40 - 200 = 740, but 740 + 200 > 1000 -> clamp to 1000 - 200 - 8 = 792
      expect(panel.style.left).toBe('792px');
    } finally {
      window.innerWidth = origWidth;
    }
  });

  it('flips above when there is no room below', () => {
    const panel = makePanel(rect({ left: 0, top: 0, width: 60, height: 300 }));
    const anchor = makeAnchor(rect({ left: 100, top: 100, width: 40, height: 24 }));
    const origHeight = window.innerHeight;
    window.innerHeight = 150;

    try {
      positionAnchored({ element: panel, anchor });
      expect(panel.style.top).toBe('8px'); // flipped above, clamped to padding
    } finally {
      window.innerHeight = origHeight;
    }
  });

  it('does not throw when the anchor has no layout (zero rect)', () => {
    const panel = makePanel(rect({ left: 0, top: 0, width: 60, height: 30 }));
    const anchor = makeAnchor(rect({ left: 0, top: 0, width: 0, height: 0 }));
    expect(() => positionAnchored({ element: panel, anchor })).not.toThrow();
  });

  it('returns the computed left and top', () => {
    const panel = makePanel(rect({ left: 0, top: 0, width: 60, height: 30 }));
    const anchor = makeAnchor(rect({ left: 100, top: 100, width: 40, height: 24 }));

    const result = positionAnchored({ element: panel, anchor });
    expect(result).toEqual({ left: 100, top: 130 }); // 100 + 24 + 6
  });

  it('flips above-placed panel below when there is no room above', () => {
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    window.innerWidth = 375;
    window.innerHeight = 667;
    try {
      const panel = makePanel(rect({ left: 0, top: 0, width: 180, height: 200 }));
      const anchor = makeAnchor(rect({ left: 100, top: 60, width: 40, height: 24 }));

      positionAnchored({ element: panel, anchor, placement: 'above' });

      // aboveTop = 60 - 200 - 6 = -146 (doesn't fit), so flip below:
      // belowTop = 84 + 6 = 90, which fits within the viewport (default gap 6).
      expect(panel.style.top).toBe('90px');
      expect(panel.style.left).toBe('100px');
    } finally {
      window.innerWidth = origWidth;
      window.innerHeight = origHeight;
    }
  });

  it('clamps a panel taller than the viewport into the padded band', () => {
    const origHeight = window.innerHeight;
    window.innerHeight = 300;
    try {
      const panel = makePanel(rect({ left: 0, top: 0, width: 100, height: 400 }));
      const anchor = makeAnchor(rect({ left: 100, top: 100, width: 40, height: 24 }));

      positionAnchored({ element: panel, anchor });

      // Neither side fits; fall back to below, then clamp top to padding.
      expect(panel.style.top).toBe('8px');
    } finally {
      window.innerHeight = origHeight;
    }
  });

  it('caps width and keeps the right edge inside a narrow viewport', () => {
    const origWidth = window.innerWidth;
    window.innerWidth = 320;
    try {
      const panel = makePanel(rect({ left: 0, top: 0, width: 400, height: 150 }));
      const anchor = makeAnchor(rect({ left: 280, top: 100, width: 40, height: 24 }));
      // Freeze the rects: real DOMRect properties are read-only, so mutating
      // one must throw. Initial measure is wide; after the cap the panel wraps.
      const wide = Object.freeze(rect({ left: 0, top: 0, width: 400, height: 150 }));
      const wrapped = Object.freeze(rect({ left: 0, top: 0, width: 304, height: 180 }));
      vi.spyOn(panel, 'getBoundingClientRect').mockReturnValueOnce(wide).mockReturnValue(wrapped);

      positionAnchored({ element: panel, anchor, align: 'end' });

      expect(panel.style.maxWidth).toBe('304px'); // viewportWidth - 2 * padding
      // align end: left = anchor.right - wrappedWidth = 320 - 304 = 16; right clamp → 8.
      expect(panel.style.left).toBe('8px');
      // Right edge = 8 + 304 = 312 = viewportWidth - padding.
      expect(parseFloat(panel.style.left) + 304).toBe(312);
    } finally {
      window.innerWidth = origWidth;
    }
  });

  it('clears a stale inline width cap before measuring on a wider viewport', () => {
    const origWidth = window.innerWidth;
    window.innerWidth = 800;
    try {
      const panel = makePanel(rect({ left: 0, top: 0, width: 320, height: 120 }));
      panel.style.maxWidth = '304px'; // leftover from a previous narrow open
      vi.spyOn(panel, 'getBoundingClientRect').mockImplementation(() =>
        panel.style.maxWidth === '304px'
          ? rect({ left: 0, top: 0, width: 304, height: 150 })
          : rect({ left: 0, top: 0, width: 320, height: 120 }),
      );
      const anchor = makeAnchor(rect({ left: 460, top: 100, width: 40, height: 24 }));

      positionAnchored({ element: panel, anchor, align: 'end' });

      expect(panel.style.maxWidth).toBe(''); // stale cap cleared, panel fits
      // Measured at natural 320 after clearing: left = anchor.right(500) - 320 = 180.
      expect(panel.style.left).toBe('180px');
    } finally {
      window.innerWidth = origWidth;
    }
  });

  it('falls back to the side with more room when neither side fits', () => {
    const origHeight = window.innerHeight;
    window.innerHeight = 300;
    try {
      const panel = makePanel(rect({ left: 0, top: 0, width: 100, height: 180 }));
      const anchor = makeAnchor(rect({ left: 100, top: 100, width: 40, height: 24 }));

      positionAnchored({ element: panel, anchor, placement: 'above' });

      // Neither fits: belowTop = 130 (+180 > 292), aboveTop = -86 (< 8).
      // Requested above, but below has more room (292 - 130 = 162 vs
      // 100 - 6 - 8 = 86), so below wins, then clamps to maxTop 112.
      expect(panel.style.top).toBe('112px');
    } finally {
      window.innerHeight = origHeight;
    }
  });
});

describe('dismissOnOutsideAndEscape', () => {
  let panel, anchor, onDismiss, disposer;

  beforeEach(() => {
    panel = makePanel();
    anchor = makeAnchor();
    onDismiss = vi.fn();
  });

  afterEach(() => {
    if (disposer) disposer();
    document.removeEventListener('click', () => {});
    document.removeEventListener('keydown', () => {});
  });

  it('calls onDismiss on a click outside panel and anchor', () => {
    disposer = dismissOnOutsideAndEscape({ panel, anchor, onDismiss });
    document.body.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('does not call onDismiss on a click inside the panel', () => {
    disposer = dismissOnOutsideAndEscape({ panel, anchor, onDismiss });
    panel.contains = vi.fn(() => true); // click target treated as inside
    document.body.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('does not call onDismiss on a click on the anchor', () => {
    disposer = dismissOnOutsideAndEscape({ panel, anchor, onDismiss });
    anchor.contains = vi.fn(() => true); // click target treated as on the anchor
    document.body.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('calls onDismiss on Escape', () => {
    disposer = dismissOnOutsideAndEscape({ panel, anchor, onDismiss });
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('ignores non-Escape keys', () => {
    disposer = dismissOnOutsideAndEscape({ panel, anchor, onDismiss });
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter' }));
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('returns a disposer that removes the listeners', () => {
    disposer = dismissOnOutsideAndEscape({ panel, anchor, onDismiss });
    disposer();
    document.body.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
