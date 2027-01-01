// @vitest-environment jsdom

/**
 * @fileoverview Tests for the reusable popover behavior (positioning,
 * outside-click and Escape dismissal, focus return).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openPopover, closePopover, togglePopover, isPopoverOpen } from './popoverBehavior.js';
import { popoverHtml } from './popover.js';

beforeEach(() => {
  document.body.insertAdjacentHTML('beforeend', popoverHtml());
});

afterEach(() => {
  closePopover();
  const el = document.getElementById('rllPopover');
  if (el) el.remove();
  document.removeEventListener('click', () => {});
  document.removeEventListener('keydown', () => {});
});

function anchorButton(id = 'anchor') {
  const btn = document.createElement('button');
  btn.id = id;
  btn.style.position = 'absolute';
  btn.style.left = '100px';
  btn.style.top = '100px';
  document.body.appendChild(btn);
  return btn;
}

describe('popover open / close', () => {
  it('shows the popover with injected content and title', () => {
    const anchor = anchorButton();
    const opened = openPopover({
      anchor,
      content: '<span id="pc">hello</span>',
      title: 'Settings',
    });
    expect(opened).toBe(true);
    expect(isPopoverOpen()).toBe(true);
    const el = document.getElementById('rllPopover');
    expect(el.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('pc').textContent).toBe('hello');
    expect(document.getElementById('rllPopoverTitle').textContent).toBe('Settings');
  });

  it('hides the popover and returns false when already closed', () => {
    expect(isPopoverOpen()).toBe(false);
    expect(closePopover()).toBeUndefined();
    expect(isPopoverOpen()).toBe(false);
  });

  it('is a no-op open when the shell is not mounted', () => {
    const el = document.getElementById('rllPopover');
    el.remove();
    expect(openPopover({ anchor: anchorButton() })).toBe(false);
  });
});

describe('popover dismissal', () => {
  it('closes on outside click', () => {
    const anchor = anchorButton();
    openPopover({ anchor, content: 'x' });
    document.body.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(isPopoverOpen()).toBe(false);
  });

  it('does not close on a click inside the popover', () => {
    const anchor = anchorButton();
    openPopover({ anchor, content: '<button id="in">in</button>' });
    document.getElementById('in').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(isPopoverOpen()).toBe(true);
  });

  it('does not close on a click on the anchor', () => {
    const anchor = anchorButton();
    openPopover({ anchor, content: 'x' });
    anchor.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(isPopoverOpen()).toBe(true);
  });

  it('closes on Escape', () => {
    const anchor = anchorButton();
    openPopover({ anchor, content: 'x' });
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
    expect(isPopoverOpen()).toBe(false);
  });

  it('ignores non-Escape keys', () => {
    const anchor = anchorButton();
    openPopover({ anchor, content: 'x' });
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter' }));
    expect(isPopoverOpen()).toBe(true);
  });
});

describe('togglePopover', () => {
  it('opens then closes on repeated toggles', () => {
    const anchor = anchorButton();
    expect(togglePopover({ anchor, content: 'x' })).toBe(true);
    expect(isPopoverOpen()).toBe(true);
    expect(togglePopover({ anchor })).toBe(false);
    expect(isPopoverOpen()).toBe(false);
  });
});

describe('positioning guard', () => {
  it('does not throw when the anchor has no layout (zero rect)', () => {
    const anchor = document.createElement('button');
    document.body.appendChild(anchor);
    expect(() => openPopover({ anchor, content: 'x' })).not.toThrow();
    expect(isPopoverOpen()).toBe(true);
  });
});

describe('popover aria-expanded sync', () => {
  it('sets aria-expanded="true" on the anchor when opened and "false" when closed', () => {
    const anchor = anchorButton();
    expect(anchor.getAttribute('aria-expanded')).toBeNull();

    openPopover({ anchor, content: 'x' });
    expect(isPopoverOpen()).toBe(true);
    expect(anchor.getAttribute('aria-expanded')).toBe('true');

    closePopover();
    expect(isPopoverOpen()).toBe(false);
    expect(anchor.getAttribute('aria-expanded')).toBe('false');
  });

  it('toggles aria-expanded across repeated open/close cycles', () => {
    const anchor = anchorButton();
    expect(openPopover({ anchor, content: 'x' })).toBe(true);
    expect(anchor.getAttribute('aria-expanded')).toBe('true');

    closePopover();
    expect(anchor.getAttribute('aria-expanded')).toBe('false');

    openPopover({ anchor, content: 'x' });
    expect(anchor.getAttribute('aria-expanded')).toBe('true');
  });

  it('clears aria-expanded on the previous anchor when switching anchors', () => {
    const first = anchorButton('first');
    const second = anchorButton('second');

    openPopover({ anchor: first, content: 'a' });
    expect(first.getAttribute('aria-expanded')).toBe('true');

    openPopover({ anchor: second, content: 'b' });
    expect(isPopoverOpen()).toBe(true);
    expect(first.getAttribute('aria-expanded')).toBe('false');
    expect(second.getAttribute('aria-expanded')).toBe('true');
  });

  it('does not touch attributes when open is a no-op (shell missing)', () => {
    const el = document.getElementById('rllPopover');
    el.remove();
    const anchor = anchorButton('orphan');
    expect(openPopover({ anchor, content: 'x' })).toBe(false);
    expect(anchor.getAttribute('aria-expanded')).toBeNull();
  });

  it('toggles aria-expanded via togglePopover', () => {
    const anchor = anchorButton();
    expect(togglePopover({ anchor, content: 'x' })).toBe(true);
    expect(anchor.getAttribute('aria-expanded')).toBe('true');
    expect(togglePopover({ anchor })).toBe(false);
    expect(anchor.getAttribute('aria-expanded')).toBe('false');
  });

  it('does not leave a stale expanded anchor when the shell is hidden externally', () => {
    const first = anchorButton('first');
    const second = anchorButton('second');

    openPopover({ anchor: first, content: 'a' });
    expect(first.getAttribute('aria-expanded')).toBe('true');

    // External caller hides the shell while it is still open.
    document.getElementById('rllPopover').classList.add('hidden');

    openPopover({ anchor: second, content: 'b' });
    expect(isPopoverOpen()).toBe(true);
    expect(first.getAttribute('aria-expanded')).toBe('false');
    expect(second.getAttribute('aria-expanded')).toBe('true');
  });
});
