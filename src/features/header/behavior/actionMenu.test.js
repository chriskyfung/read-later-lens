// @vitest-environment jsdom
/* global MouseEvent */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { registerActionMenuDelegation } from '@/components/actionMenu';
import { registerHeaderActionMenuListeners } from './actionMenu.js';
import { HEADER_IDS } from '../components/constants.js';

let dispose;
let menuDispose;
let importBtn, saveBackBtn, clearCacheBtn;

function mountMenu() {
  document.body.innerHTML = '';

  const menuRoot = document.createElement('div');
  menuRoot.setAttribute('data-action-menu', '');
  menuRoot.className = 'relative sm:hidden';

  const trigger = document.createElement('button');
  trigger.id = HEADER_IDS.actionsMenuBtn;
  trigger.setAttribute('data-action-menu-trigger', '');
  trigger.setAttribute('aria-expanded', 'false');

  const panel = document.createElement('div');
  panel.setAttribute('data-action-menu-panel', '');
  panel.setAttribute('role', 'menu');
  panel.className = 'hidden';

  for (const action of ['import', 'export', 'clear-cache']) {
    const item = document.createElement('button');
    item.setAttribute('role', 'menuitem');
    item.setAttribute('data-action-menu-item', '');
    item.setAttribute('data-header-action', action);
    item.type = 'button';
    item.textContent = action;
    panel.appendChild(item);
  }

  menuRoot.appendChild(trigger);
  menuRoot.appendChild(panel);
  document.body.appendChild(menuRoot);

  importBtn = document.createElement('button');
  importBtn.id = HEADER_IDS.importBtn;
  document.body.appendChild(importBtn);

  saveBackBtn = document.createElement('button');
  saveBackBtn.id = HEADER_IDS.saveBackBtn;
  document.body.appendChild(saveBackBtn);

  clearCacheBtn = document.createElement('button');
  clearCacheBtn.id = HEADER_IDS.clearCacheBtn;
  document.body.appendChild(clearCacheBtn);
}

function click(el) {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

beforeEach(() => {
  mountMenu();
  dispose = registerHeaderActionMenuListeners();
  menuDispose = registerActionMenuDelegation();
});

afterEach(() => {
  dispose();
  menuDispose();
  document.body.innerHTML = '';
});

describe('registerHeaderActionMenuListeners', () => {
  it('forwards the import menu item click to #importBtn', () => {
    const spy = vi.fn();
    importBtn.addEventListener('click', spy);
    const item = document.querySelector('[data-header-action="import"]');
    click(item);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('forwards the export menu item click to #saveBackBtn', () => {
    const spy = vi.fn();
    saveBackBtn.addEventListener('click', spy);
    const item = document.querySelector('[data-header-action="export"]');
    click(item);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('forwards the clear-cache menu item click to #clearCacheBtn', () => {
    const spy = vi.fn();
    clearCacheBtn.addEventListener('click', spy);
    const item = document.querySelector('[data-header-action="clear-cache"]');
    click(item);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('ignores clicks without data-header-action', () => {
    const spy = vi.fn();
    importBtn.addEventListener('click', spy);
    const trigger = document.getElementById(HEADER_IDS.actionsMenuBtn);
    click(trigger);
    expect(spy).not.toHaveBeenCalled();
  });

  it('closes the menu on item click (closeActionMenus)', () => {
    const panel = document.querySelector('[data-action-menu-panel]');
    const trigger = document.getElementById(HEADER_IDS.actionsMenuBtn);
    click(trigger);
    expect(panel.classList.contains('hidden')).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    const item = document.querySelector('[data-header-action="import"]');
    click(item);
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('disposer removes the listener', () => {
    const spy = vi.fn();
    importBtn.addEventListener('click', spy);
    dispose();
    const item = document.querySelector('[data-header-action="import"]');
    click(item);
    expect(spy).not.toHaveBeenCalled();
  });
});
