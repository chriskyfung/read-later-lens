// @vitest-environment jsdom

/** @fileoverview Tests for the linkage settings popover wiring: open/close,
 * apply, and reset through the settings controller. */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { initLinkageSettingsController } from '@/features/linkage/behavior/settingsController.js';
import { panelLinkageHtml } from '@/features/linkage/components/panel.js';
import { popoverHtml } from '@/components/popover';
import { closePopover, isPopoverOpen } from '@/utils/dom';

const mount = () => {
  document.body.insertAdjacentHTML('beforeend', panelLinkageHtml());
  document.body.insertAdjacentHTML('beforeend', popoverHtml());
};

const unmount = () => {
  const panel = document.getElementById('panelLinkage');
  if (panel) panel.remove();
  const popover = document.getElementById('rllPopover');
  if (popover) popover.remove();
};

const defaults = {
  maxNodes: 50,
  maxLinkStroke: 8,
  nodeLabelChars: 10,
  linkThreshold: 0.15,
  showNodeLabels: true,
};

beforeEach(() => {
  mount();
  closePopover();
});

afterEach(() => {
  closePopover();
  unmount();
});

function click(id) {
  document.getElementById(id).click();
}

describe('settings popover', () => {
  it('opens the form popover when the settings button is clicked', () => {
    initLinkageSettingsController({
      getSettings: () => defaults,
      onApply: vi.fn(),
    });
    expect(isPopoverOpen()).toBe(false);

    click('linkageSettingsBtn');
    expect(isPopoverOpen()).toBe(true);
    const popover = document.getElementById('rllPopover');
    expect(popover.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('setting-maxNodes')).not.toBeNull();
    expect(document.getElementById('setting-showNodeLabels')).not.toBeNull();
    expect(document.getElementById('applyLinkageSettingsBtn')).not.toBeNull();
    expect(document.getElementById('resetLinkageSettingsBtn')).not.toBeNull();
  });

  it('toggles closed when the settings button is clicked again', () => {
    initLinkageSettingsController({
      getSettings: () => defaults,
      onApply: vi.fn(),
    });
    click('linkageSettingsBtn');
    expect(isPopoverOpen()).toBe(true);
    click('linkageSettingsBtn');
    expect(isPopoverOpen()).toBe(false);
  });

  it('calls onApply with the form values and closes on Apply', () => {
    const onApply = vi.fn();
    initLinkageSettingsController({ getSettings: () => defaults, onApply });
    click('linkageSettingsBtn');

    const maxNodes = document.getElementById('setting-maxNodes');
    maxNodes.value = '500';
    maxNodes.dispatchEvent(new window.Event('input', { bubbles: true }));

    click('applyLinkageSettingsBtn');
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply.mock.calls[0][0]).toMatchObject({ maxNodes: 500 });
    expect(isPopoverOpen()).toBe(false);
  });

  it('calls onApply with defaults and closes on Reset', () => {
    const onApply = vi.fn();
    initLinkageSettingsController({ getSettings: () => defaults, onApply });
    click('linkageSettingsBtn');

    const maxNodes = document.getElementById('setting-maxNodes');
    maxNodes.value = '999';
    maxNodes.dispatchEvent(new window.Event('input', { bubbles: true }));

    click('resetLinkageSettingsBtn');
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply.mock.calls[0][0]).toMatchObject({ maxNodes: 50 });
    expect(isPopoverOpen()).toBe(false);
    expect(document.getElementById('linkageSettingsBtn').getAttribute('aria-expanded')).toBe(
      'false',
    );
  });

  it('applies weighting from the popover form', () => {
    const onApply = vi.fn();
    initLinkageSettingsController({ getSettings: () => defaults, onApply });
    click('linkageSettingsBtn');

    const weighting = document.getElementById('setting-weighting');
    expect(weighting.checked).toBe(false); // defaults: weighting 'tf'
    weighting.click();

    click('applyLinkageSettingsBtn');
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply.mock.calls[0][0]).toMatchObject({ weighting: 'tfidf' });
    expect(isPopoverOpen()).toBe(false);
  });

  it('does not throw when the settings button is not mounted', () => {
    expect(() =>
      initLinkageSettingsController({
        getSettings: () => defaults,
        onApply: vi.fn(),
      }),
    ).not.toThrow();
  });

  it("anchors the settings popover to the trigger's right edge on a narrow viewport", () => {
    const origWidth = window.innerWidth;
    window.innerWidth = 400;
    try {
      const anchor = document.getElementById('linkageSettingsBtn');
      const box = document.getElementById('rllPopoverBox');
      vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue({
        left: 320,
        top: 100,
        width: 40,
        height: 24,
        right: 360,
        bottom: 124,
        x: 320,
        y: 100,
      });
      vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        width: 320,
        height: 200,
        right: 320,
        bottom: 200,
        x: 0,
        y: 0,
      });

      initLinkageSettingsController({
        getSettings: () => defaults,
        onApply: vi.fn(),
      });
      click('linkageSettingsBtn');

      const popover = document.getElementById('rllPopover');
      // align end: left = anchor.right - box.width = 360 - 320 = 40; no clamp needed.
      expect(popover.style.left).toBe('40px');
      expect(parseFloat(popover.style.left) + 320).toBe(360);
    } finally {
      window.innerWidth = origWidth;
    }
  });

  it('declares the settings button as a dialog trigger', () => {
    const btn = document.getElementById('linkageSettingsBtn');
    expect(btn.getAttribute('aria-haspopup')).toBe('dialog');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(btn.getAttribute('aria-controls')).toBe('rllPopover');
  });

  it('sets aria-expanded="true" when opened and "false" when re-clicked closed', () => {
    initLinkageSettingsController({
      getSettings: () => defaults,
      onApply: vi.fn(),
    });
    const btn = document.getElementById('linkageSettingsBtn');
    expect(btn.getAttribute('aria-expanded')).toBe('false');

    click('linkageSettingsBtn');
    expect(isPopoverOpen()).toBe(true);
    expect(btn.getAttribute('aria-expanded')).toBe('true');

    click('linkageSettingsBtn');
    expect(isPopoverOpen()).toBe(false);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
  });

  it('sets aria-expanded="false" when the popover closes on Apply', () => {
    const onApply = vi.fn();
    initLinkageSettingsController({ getSettings: () => defaults, onApply });
    const btn = document.getElementById('linkageSettingsBtn');
    click('linkageSettingsBtn');
    expect(btn.getAttribute('aria-expanded')).toBe('true');

    click('applyLinkageSettingsBtn');
    expect(isPopoverOpen()).toBe(false);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
  });

  it('sets aria-expanded="false" when the popover closes on Escape', () => {
    initLinkageSettingsController({
      getSettings: () => defaults,
      onApply: vi.fn(),
    });
    const btn = document.getElementById('linkageSettingsBtn');
    click('linkageSettingsBtn');
    expect(btn.getAttribute('aria-expanded')).toBe('true');

    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
    expect(isPopoverOpen()).toBe(false);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
  });

  it('sets aria-expanded="false" when the popover closes on outside click', () => {
    initLinkageSettingsController({
      getSettings: () => defaults,
      onApply: vi.fn(),
    });
    const btn = document.getElementById('linkageSettingsBtn');
    click('linkageSettingsBtn');
    expect(btn.getAttribute('aria-expanded')).toBe('true');

    document.body.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(isPopoverOpen()).toBe(false);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
  });
});
