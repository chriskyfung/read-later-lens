// @vitest-environment jsdom
/* global MouseEvent, KeyboardEvent */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  openSidebarDrawer,
  closeSidebarDrawer,
  toggleSidebarDrawer,
  isSidebarDrawerOpen,
  registerSidebarDrawerListeners,
} from '.';
import * as dom from '@/utils/dom';

const HEADER = 'appHeader';
const WORKSPACE = 'appWorkspace';
const ASIDE = 'appSidebar';
const BACKDROP = 'sidebarBackdrop';
const TOGGLE = 'sidebarToggleBtn';
const CLOSE_BTN = 'sidebarCloseBtn';

function mountSidebarShell() {
  // Plain string concatenation keeps the no-interpolated-innerHTML lint rule
  // happy (id constants are literals here).
  document.body.innerHTML =
    '<button id="sidebarToggleBtn">☰</button>' +
    '<div id="appHeader">header</div>' +
    '<div id="appWorkspace">workspace</div>' +
    '<div id="sidebarBackdrop"></div>' +
    '<aside id="appSidebar" aria-label="篩選與來源">' +
    '<button id="sidebarCloseBtn">✕</button>' +
    '<div id="folderList"></div>' +
    '</aside>';
  // jsdom may not implement HTMLElement.inert; seed it so the drawer
  // controller's 'inert' in el guard can take effect.
  el('appHeader').inert = false;
  el('appWorkspace').inert = false;
}

function el(id) {
  return document.getElementById(id);
}

let dispose;

beforeEach(() => {
  document.body.innerHTML = '';
  mountSidebarShell();
  dispose = registerSidebarDrawerListeners();
  window.matchMedia = vi.fn(() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
});

afterEach(() => {
  if (isSidebarDrawerOpen()) closeSidebarDrawer();
  dispose();
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('sidebar drawer open/close', () => {
  it('opens: shows aside and backdrop, inerts header and workspace, focuses close button', () => {
    const spy = vi.spyOn(el(CLOSE_BTN), 'focus');
    openSidebarDrawer();

    const aside = el(ASIDE);
    expect(aside.classList.contains('visible')).toBe(true);
    expect(aside.classList.contains('translate-x-0')).toBe(true);
    expect(aside.classList.contains('invisible')).toBe(false);
    expect(aside.classList.contains('-translate-x-full')).toBe(false);
    expect(el(BACKDROP).classList.contains('hidden')).toBe(false);
    expect(el(TOGGLE).getAttribute('aria-expanded')).toBe('true');
    expect(el(HEADER).inert).toBe(true);
    expect(el(WORKSPACE).inert).toBe(true);
    expect(isSidebarDrawerOpen()).toBe(true);
    expect(spy).toHaveBeenCalled();
    expect(document.activeElement).toBe(el(CLOSE_BTN));
  });

  it('close: hides aside and backdrop, restores inert and focus to the opener', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    openSidebarDrawer();
    closeSidebarDrawer();

    const aside = el(ASIDE);
    expect(aside.classList.contains('visible')).toBe(false);
    expect(el(BACKDROP).classList.contains('hidden')).toBe(true);
    expect(el(TOGGLE).getAttribute('aria-expanded')).toBe('false');
    expect(el(HEADER).inert).toBe(false);
    expect(el(WORKSPACE).inert).toBe(false);
    expect(isSidebarDrawerOpen()).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it('toggle opens then closes', () => {
    expect(isSidebarDrawerOpen()).toBe(false);
    toggleSidebarDrawer();
    expect(isSidebarDrawerOpen()).toBe(true);
    toggleSidebarDrawer();
    expect(isSidebarDrawerOpen()).toBe(false);
  });

  it('opening an already open drawer is a no-op', () => {
    openSidebarDrawer();
    const focusSpy = vi.spyOn(el(CLOSE_BTN), 'focus');
    openSidebarDrawer();
    expect(focusSpy).not.toHaveBeenCalled();
    expect(isSidebarDrawerOpen()).toBe(true);
  });

  it('closing an already closed drawer is a no-op', () => {
    expect(() => closeSidebarDrawer()).not.toThrow();
    expect(isSidebarDrawerOpen()).toBe(false);
  });

  it('aria-hidden is removed on open and set on close', () => {
    const aside = el(ASIDE);
    expect(aside.hasAttribute('aria-hidden')).toBe(false);
    openSidebarDrawer();
    expect(aside.hasAttribute('aria-hidden')).toBe(false);
    closeSidebarDrawer();
    expect(aside.getAttribute('aria-hidden')).toBe('true');
  });

  describe('keyboard and backdrop', () => {
    it('Escape closes an open drawer and prevents default', () => {
      const opener = document.createElement('button');
      document.body.appendChild(opener);
      opener.focus();
      openSidebarDrawer();

      const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
      event.preventDefault = vi.fn();
      document.dispatchEvent(event);

      expect(isSidebarDrawerOpen()).toBe(false);
      expect(event.preventDefault).toHaveBeenCalled();
      expect(document.activeElement).toBe(opener);
    });

    it('Escape does nothing when a modal layer owns the keyboard', () => {
      vi.spyOn(dom, 'stackDepth').mockReturnValue(1);
      openSidebarDrawer();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(isSidebarDrawerOpen()).toBe(true);
    });

    it('Escape does nothing when no drawer is open', () => {
      expect(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      }).not.toThrow();
      expect(isSidebarDrawerOpen()).toBe(false);
    });

    it('Escape is ignored when it was already handled by an open action menu', () => {
      openSidebarDrawer();
      const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
      event.preventDefault = vi.fn();
      Object.defineProperty(event, 'defaultPrevented', { value: true, configurable: true });
      document.dispatchEvent(event);
      expect(isSidebarDrawerOpen()).toBe(true);
    });

    it('Tab traps focus inside the open drawer', () => {
      const trapSpy = vi.spyOn(dom, 'trapFocus');
      openSidebarDrawer();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
      expect(trapSpy).toHaveBeenCalledWith(el(ASIDE), expect.any(KeyboardEvent));
    });

    it('clicking the close button or backdrop closes the drawer', () => {
      openSidebarDrawer();
      el(CLOSE_BTN).dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(isSidebarDrawerOpen()).toBe(false);

      openSidebarDrawer();
      el(BACKDROP).dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(isSidebarDrawerOpen()).toBe(false);
    });

    it('clicking the toggle opens and closes the drawer', () => {
      el(TOGGLE).dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(isSidebarDrawerOpen()).toBe(true);
      el(TOGGLE).dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(isSidebarDrawerOpen()).toBe(false);
    });
  });

  describe('breakpoint reset', () => {
    it('resizing to lg closes the drawer without stealing focus', () => {
      const opener = document.createElement('button');
      document.body.appendChild(opener);
      opener.focus();
      openSidebarDrawer();
      expect(isSidebarDrawerOpen()).toBe(true);

      const handlers = [];
      const mql = {
        matches: false,
        addEventListener: (_type, handler) => handlers.push(handler),
        removeEventListener() {},
      };
      vi.spyOn(window, 'matchMedia').mockReturnValue(mql);
      dispose();
      dispose = registerSidebarDrawerListeners();
      opener.focus();
      openSidebarDrawer();
      expect(isSidebarDrawerOpen()).toBe(true);

      mql.matches = true;
      handlers[0]({ type: 'change', matches: true });
      expect(isSidebarDrawerOpen()).toBe(false);
      // restoreFocus: false means focus is not moved back to the opener.
      expect(document.activeElement).not.toBe(opener);
      expect(el(ASIDE).hasAttribute('aria-hidden')).toBe(false);
    });

    it('works without matchMedia', () => {
      const original = window.matchMedia;
      delete window.matchMedia;
      try {
        dispose();
        dispose = registerSidebarDrawerListeners();
        expect(() => openSidebarDrawer()).not.toThrow();
        expect(isSidebarDrawerOpen()).toBe(true);
      } finally {
        window.matchMedia = original;
      }
    });
  });
});
