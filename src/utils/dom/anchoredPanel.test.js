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
