// @vitest-environment jsdom
/* global MouseEvent, KeyboardEvent */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  ACTION_MENU_ATTRS,
  actionMenuTriggerClass,
  actionMenuPanelClass,
  actionMenuItemClass,
  registerActionMenuDelegation,
  closeActionMenus,
  isActionMenuOpen,
} from './index.js';

const ROOT = ACTION_MENU_ATTRS.root;
const TRIGGER = ACTION_MENU_ATTRS.trigger;
const PANEL = ACTION_MENU_ATTRS.panel;
const ITEM = ACTION_MENU_ATTRS.item;

function buildMenu({ id = 'm1', items = 1 } = {}) {
  const root = document.createElement('div');
  root.setAttribute(ROOT, id);

  const trigger = document.createElement('button');
  trigger.setAttribute(TRIGGER, '');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.id = `${id}-trigger`;

  const panel = document.createElement('div');
  panel.setAttribute(PANEL, '');
  panel.classList.add('hidden');
  panel.id = `${id}-panel`;

  for (let i = 0; i < items; i++) {
    const item = document.createElement('button');
    item.setAttribute(ITEM, '');
    item.type = 'button';
    item.id = `${id}-item-${i}`;
    item.textContent = `項目 ${i + 1}`;
    panel.appendChild(item);
  }

  root.appendChild(trigger);
  root.appendChild(panel);
  document.body.appendChild(root);
  return { root, trigger, panel, items: Array.from(panel.children) };
}

function click(el) {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
}

function keydown(el, key) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

let dispose;

beforeEach(() => {
  document.body.innerHTML = '';
  dispose = registerActionMenuDelegation();
});

afterEach(() => {
  dispose();
  document.body.innerHTML = '';
});

describe('actionMenu markup helpers', () => {
  it('emits touch-first trigger class with coarse min-height and fine-pointer hide', () => {
    const cls = actionMenuTriggerClass();
    expect(cls).toContain('pointer-coarse:min-h-11');
    expect(cls).not.toContain('pointer-coarse:min-w-11');
    expect(cls).toContain('pointer-fine:hidden');
    expect(cls).toContain('rounded-lg');
  });

  it('emits hidden panel class and destructive item variant', () => {
    expect(actionMenuPanelClass()).toContain('hidden');
    expect(actionMenuItemClass(true)).toContain(
      'flex w-full items-center gap-2 text-left px-3 py-2 text-xs rounded-md hover:bg-rose-900/30 text-rose-300',
    );
    expect(actionMenuItemClass(false)).toContain(
      'flex w-full items-center gap-2 text-left px-3 py-2 text-xs rounded-md hover:bg-slate-700 text-slate-200',
    );
  });
});

describe('registerActionMenuDelegation', () => {
  it('toggles the panel and aria-expanded on trigger click', () => {
    const { trigger, panel } = buildMenu();
    click(trigger);
    expect(panel.classList.contains('hidden')).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(isActionMenuOpen()).toBe(true);

    click(trigger);
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(isActionMenuOpen()).toBe(false);
  });

  it('closes the previous menu when another trigger is opened', () => {
    const { trigger: t1, panel: p1 } = buildMenu({ id: 'm1' });
    const { trigger: t2, panel: p2 } = buildMenu({ id: 'm2' });
    click(t1);
    expect(isActionMenuOpen()).toBe(true);
    click(t2);
    expect(p1.classList.contains('hidden')).toBe(true);
    expect(t1.getAttribute('aria-expanded')).toBe('false');
    expect(p2.classList.contains('hidden')).toBe(false);
    expect(t2.getAttribute('aria-expanded')).toBe('true');
  });

  it('clicking a menuitem closes the menu and restores focus to the trigger', () => {
    const { trigger, panel, items } = buildMenu({ items: 2 });
    click(trigger);
    const focusSpy = vi.spyOn(trigger, 'focus');
    click(items[0]);
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(isActionMenuOpen()).toBe(false);
    expect(focusSpy).toHaveBeenCalled();
    focusSpy.mockRestore();
  });

  it('clicking outside an open menu closes it', () => {
    const { trigger, panel } = buildMenu();
    const outside = document.createElement('button');
    outside.textContent = 'outside';
    document.body.appendChild(outside);
    click(trigger);
    click(outside);
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(isActionMenuOpen()).toBe(false);
  });

  it('clicking outside a subtree-rooted menu closes it', () => {
    dispose();
    const root = document.createElement('div');
    document.body.appendChild(root);
    const { trigger, panel } = buildMenu({ id: 'sub' });
    root.appendChild(trigger);
    root.appendChild(panel);
    registerActionMenuDelegation(root);

    const outside = document.createElement('button');
    outside.textContent = 'outside';
    document.body.appendChild(outside);
    click(trigger);
    click(outside);
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(isActionMenuOpen()).toBe(false);
  });

  it('clicking outside an open menu closes it', () => {
    const { trigger, panel } = buildMenu();
    const outside = document.createElement('button');
    outside.textContent = 'outside';
    document.body.appendChild(outside);
    click(trigger);
    click(outside);
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(isActionMenuOpen()).toBe(false);
  });

  it('clicking the panel surface itself keeps it open', () => {
    const { trigger, panel } = buildMenu();
    click(trigger);
    panel.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(panel.classList.contains('hidden')).toBe(false);
  });

  it('Escape closes the open menu, restores focus, and prevents default', () => {
    const { trigger, panel } = buildMenu();
    click(trigger);
    expect(isActionMenuOpen()).toBe(true);

    const focusSpy = vi.spyOn(trigger, 'focus');
    const preventSpy = vi.fn();
    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    event.preventDefault = preventSpy;
    document.dispatchEvent(event);

    expect(panel.classList.contains('hidden')).toBe(true);
    expect(focusSpy).toHaveBeenCalled();
    expect(preventSpy).toHaveBeenCalled();
    expect(isActionMenuOpen()).toBe(false);
    focusSpy.mockRestore();
  });

  it('Escape does nothing when its default was already prevented', () => {
    const { trigger, panel } = buildMenu();
    click(trigger);
    const preventSpy = vi.fn();
    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    event.preventDefault = preventSpy;
    Object.defineProperty(event, 'defaultPrevented', { value: true, configurable: true });
    document.dispatchEvent(event);

    expect(panel.classList.contains('hidden')).toBe(false);
    expect(isActionMenuOpen()).toBe(true);
  });

  it('Escape does nothing when no menu is open', () => {
    expect(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    }).not.toThrow();
    expect(isActionMenuOpen()).toBe(false);
  });

  it('ArrowDown on a closed trigger opens the menu and focuses the first item', () => {
    const { trigger, panel, items } = buildMenu({ items: 2 });
    keydown(trigger, 'ArrowDown');
    expect(panel.classList.contains('hidden')).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(items[0]);
  });

  it('ArrowUp on a closed trigger opens the menu and focuses the last item', () => {
    const { trigger, panel, items } = buildMenu({ items: 2 });
    keydown(trigger, 'ArrowUp');
    expect(panel.classList.contains('hidden')).toBe(false);
    expect(document.activeElement).toBe(items[items.length - 1]);
  });

  it('ArrowDown cycles focus inside an open menu', () => {
    const { trigger, items } = buildMenu({ items: 2 });
    click(trigger);
    items[0].focus();
    keydown(items[0], 'ArrowDown');
    expect(document.activeElement).toBe(items[1]);

    keydown(items[1], 'ArrowDown');
    expect(document.activeElement).toBe(items[0]); // wraps
  });

  it('ArrowUp cycles focus inside an open menu in reverse', () => {
    const { trigger, items } = buildMenu({ items: 2 });
    click(trigger);
    items[0].focus();
    keydown(items[0], 'ArrowUp');
    expect(document.activeElement).toBe(items[1]); // wraps
  });

  it('Home focuses the first item and End focuses the last item', () => {
    const { trigger, items } = buildMenu({ items: 2 });
    click(trigger);
    items[1].focus();
    keydown(items[1], 'Home');
    expect(document.activeElement).toBe(items[0]);

    keydown(items[0], 'End');
    expect(document.activeElement).toBe(items[1]);
  });

  it('Tab closes the menu without preventing default', () => {
    const { trigger, panel } = buildMenu();
    click(trigger);
    const preventSpy = vi.fn();
    const event = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    event.preventDefault = preventSpy;
    document.dispatchEvent(event);
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(preventSpy).not.toHaveBeenCalled();
  });

  it('clicking the trigger when open does not stop propagation', () => {
    const { trigger } = buildMenu();
    const docListener = vi.fn();
    document.addEventListener('click', docListener);
    click(trigger);
    expect(docListener).toHaveBeenCalled();
    document.removeEventListener('click', docListener);
  });

  it('closeActionMenus closes an open menu', () => {
    const { trigger, panel } = buildMenu();
    click(trigger);
    closeActionMenus();
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(isActionMenuOpen()).toBe(false);
  });

  it('disposer closes any open menu and removes listeners', () => {
    const { trigger, panel } = buildMenu();
    click(trigger);
    expect(isActionMenuOpen()).toBe(true);

    dispose();
    expect(isActionMenuOpen()).toBe(false);
    click(trigger);
    expect(panel.classList.contains('hidden')).toBe(true);
  });

  it('stacked disposers keep menus working until the last one runs', () => {
    const dispose2 = registerActionMenuDelegation(); // count 2
    const dispose3 = registerActionMenuDelegation(); // count 3
    const { trigger, panel } = buildMenu({ id: 'm2' });
    click(trigger);
    expect(isActionMenuOpen()).toBe(true);

    dispose2(); // count 2 — listeners still bound
    click(trigger);
    expect(panel.classList.contains('hidden')).toBe(false);
    expect(isActionMenuOpen()).toBe(true);

    dispose3(); // count 1 — still bound
    click(trigger);
    expect(panel.classList.contains('hidden')).toBe(false);
    expect(isActionMenuOpen()).toBe(true);

    // afterEach's dispose() is the last registration — listeners are unbound.
    click(trigger);
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(isActionMenuOpen()).toBe(false);
  });
});
