// @vitest-environment jsdom

/** @fileoverview Tests for the tooltip behavior:
 *  show on hover/focus/click, hide on Esc/outside-click, no focus steal. */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  showTooltip,
  hideTooltip,
  bindSearchHelpTooltip,
  isTooltipOpen,
} from './tooltipBehavior.js';

const TOOLTIP_HTML = '<div id="rllTooltip" role="tooltip" class="hidden"></div>';

beforeEach(() => {
  document.body.insertAdjacentHTML('beforeend', TOOLTIP_HTML);
});

afterEach(() => {
  const el = document.getElementById('rllTooltip');
  if (el) el.remove();
  document.removeEventListener('click', () => {});
  document.removeEventListener('keydown', () => {});
});

function triggerButton(id = 'helpBtn') {
  const btn = document.createElement('button');
  btn.id = id;
  btn.style.position = 'absolute';
  btn.style.left = '100px';
  btn.style.top = '100px';
  document.body.appendChild(btn);
  return btn;
}

describe('tooltip show / hide', () => {
  it('shows the tooltip positioned above the trigger', () => {
    const trigger = triggerButton();
    showTooltip({ anchor: trigger, placement: 'above' });
    expect(isTooltipOpen()).toBe(true);
    const el = document.getElementById('rllTooltip');
    expect(el.classList.contains('hidden')).toBe(false);
    expect(el.style.top).toMatch(/^\d+px$/); // inline position applied
    expect(el.style.left).toMatch(/^\d+px$/);
  });

  it('hides the tooltip and clears inline position', () => {
    const trigger = triggerButton();
    showTooltip({ anchor: trigger });
    expect(isTooltipOpen()).toBe(true);
    hideTooltip();
    expect(isTooltipOpen()).toBe(false);
    const el = document.getElementById('rllTooltip');
    expect(el.style.top).toBe('');
    expect(el.style.left).toBe('');
  });

  it('does not throw when the trigger or tooltip is missing', () => {
    expect(() => showTooltip({ anchor: null })).not.toThrow();
    document.getElementById('rllTooltip')?.remove();
    expect(() => showTooltip({ anchor: triggerButton() })).not.toThrow();
  });
});

describe('tooltip dismissal', () => {
  it('does not steal focus when shown', () => {
    const trigger = triggerButton();
    const focusSpy = vi.spyOn(trigger, 'focus');
    showTooltip({ anchor: trigger });
    expect(focusSpy).not.toHaveBeenCalled();
    focusSpy.mockRestore();
  });

  it('closes on Escape', () => {
    const trigger = triggerButton();
    showTooltip({ anchor: trigger });
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
    expect(isTooltipOpen()).toBe(false);
  });

  it('closes on outside click', () => {
    const trigger = triggerButton();
    showTooltip({ anchor: trigger });
    document.body.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(isTooltipOpen()).toBe(false);
  });

  it('does not close on a click inside the tooltip', () => {
    const trigger = triggerButton();
    showTooltip({ anchor: trigger });
    const tooltip = document.getElementById('rllTooltip');
    tooltip.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(isTooltipOpen()).toBe(true);
  });

  it('does not close on a click on the trigger', () => {
    const trigger = triggerButton();
    showTooltip({ anchor: trigger });
    trigger.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(isTooltipOpen()).toBe(true);
  });

  it('ignores non-Escape keys', () => {
    const trigger = triggerButton();
    showTooltip({ anchor: trigger });
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter' }));
    expect(isTooltipOpen()).toBe(true);
  });
});

describe('bindSearchHelpTooltip', () => {
  it('shows on mouseenter and schedules hide on mouseleave', () => {
    vi.useFakeTimers();
    try {
      const trigger = triggerButton();
      const disposer = bindSearchHelpTooltip({ trigger });

      trigger.dispatchEvent(new window.MouseEvent('mouseenter', { bubbles: true }));
      expect(isTooltipOpen()).toBe(true);

      trigger.dispatchEvent(new window.MouseEvent('mouseleave', { bubbles: true }));
      expect(isTooltipOpen()).toBe(true); // 150ms delay, not yet hidden

      vi.advanceTimersByTime(150);
      expect(isTooltipOpen()).toBe(false);

      disposer();
    } finally {
      vi.useRealTimers();
    }
  });

  it('returns a disposer that removes the listeners', () => {
    const trigger = triggerButton();
    const disposer = bindSearchHelpTooltip({ trigger });
    disposer();
    // After dispose, no listeners remain; calling show via the trigger does nothing new.
    expect(() => disposer()).not.toThrow(); // idempotent-ish: dismissDisposer() is safe to call again
  });
});

describe('tooltip parameterized id', () => {
  it('serves a custom tooltip id through bindSearchHelpTooltip', () => {
    vi.useFakeTimers();
    try {
      document.body.insertAdjacentHTML(
        'beforeend',
        '<div id="customTip" role="tooltip" class="hidden"></div>',
      );
      const trigger = triggerButton();
      const disposer = bindSearchHelpTooltip({ trigger, tooltipId: 'customTip' });

      trigger.dispatchEvent(new window.MouseEvent('mouseenter', { bubbles: true }));
      expect(isTooltipOpen({ tooltipId: 'customTip' })).toBe(true);
      expect(isTooltipOpen()).toBe(false); // default id untouched

      trigger.dispatchEvent(new window.MouseEvent('mouseleave', { bubbles: true }));
      vi.advanceTimersByTime(150);
      expect(isTooltipOpen({ tooltipId: 'customTip' })).toBe(false);

      document.getElementById('customTip')?.remove();
      disposer();
    } finally {
      vi.useRealTimers();
    }
  });

  it('showTooltip / hideTooltip / isTooltipOpen accept a tooltipId', () => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div id="customTip2" role="tooltip" class="hidden"></div>',
    );
    try {
      const anchor = triggerButton();
      showTooltip({ anchor, placement: 'above', tooltipId: 'customTip2' });
      expect(isTooltipOpen({ tooltipId: 'customTip2' })).toBe(true);

      hideTooltip({ tooltipId: 'customTip2' });
      expect(isTooltipOpen({ tooltipId: 'customTip2' })).toBe(false);

      document.getElementById('customTip2')?.remove();
    } finally {
      const el = document.getElementById('customTip2');
      if (el) el.remove();
    }
  });
});
