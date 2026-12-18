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

function buildMenu({ id = 'm1' } = {}) {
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

  const item = document.createElement('button');
  item.setAttribute(ITEM, '');
  item.type = 'button';
  item.id = `${id}-item`;
  item.textContent = '刪除檔案';
  panel.appendChild(item);

  root.appendChild(trigger);
  root.appendChild(panel);
  document.body.appendChild(root);
  return { root, trigger, panel, item };
}

function click(el) {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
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
  it('emits touch-first trigger class with coarse min-size and fine-pointer hide', () => {
    const cls = actionMenuTriggerClass();
    expect(cls).toContain('pointer-coarse:min-h-11');
    expect(cls).toContain('pointer-coarse:min-w-11');
    expect(cls).toContain('pointer-fine:hidden');
    expect(cls).toContain('rounded-lg');
  });

  it('emits hidden panel class and destructive item variant', () => {
    expect(actionMenuPanelClass()).toContain('hidden');
    expect(actionMenuItemClass(true)).toContain('hover:bg-rose-900/30 text-rose-300');
    expect(actionMenuItemClass(false)).toContain('hover:bg-slate-700 text-slate-200');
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

  it('clicking a menuitem closes the menu without throwing', () => {
    const { trigger, panel, item } = buildMenu();
    click(trigger);
    click(item);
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

  it('Escape closes the open menu and returns focus to the trigger', () => {
    const { trigger, panel } = buildMenu();
    click(trigger);
    expect(isActionMenuOpen()).toBe(true);

    const spy = vi.spyOn(trigger, 'focus');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(trigger.focus).toHaveBeenCalled();
    expect(isActionMenuOpen()).toBe(false);
    spy.mockRestore();
  });

  it('Escape does nothing when no menu is open', () => {
    expect(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    }).not.toThrow();
    expect(isActionMenuOpen()).toBe(false);
  });

  it('closeActionMenus closes an open menu', () => {
    const { trigger, panel } = buildMenu();
    click(trigger);
    closeActionMenus();
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(isActionMenuOpen()).toBe(false);
  });

  it('disposer removes listeners so clicks no longer toggle', () => {
    const { trigger, panel } = buildMenu();
    dispose();
    click(trigger);
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(isActionMenuOpen()).toBe(false);
  });

  it('registering on a subtree root tolerates missing panels', () => {
    dispose();
    const root = document.createElement('div');
    document.body.appendChild(root);
    const trigger = document.createElement('button');
    trigger.setAttribute(TRIGGER, '');
    root.appendChild(trigger);
    expect(() => registerActionMenuDelegation(root)).not.toThrow();
    expect(() => click(trigger)).not.toThrow();
  });
});
