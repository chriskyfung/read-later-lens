import { describe, it, expect, beforeEach } from 'vitest';
import { setElementsInert } from './inert.js';

function makeLayer(id) {
  const el = {
    id,
    className: '',
    setAttribute() {},
    removeAttribute() {},
    classList: { add() {}, remove() {}, contains() {} },
  };
  Object.defineProperty(el, 'inert', { value: false, writable: true });
  return el;
}

describe('setElementsInert', () => {
  beforeEach(() => {
    globalThis.document = {
      getElementById: (id) => makeLayer(id),
    };
  });

  it('sets inert=true on every listed element', () => {
    const els = ['a', 'b', 'c'].map((id) => makeLayer(id));
    globalThis.document.getElementById = (id) => els.find((e) => e.id === id) || null;
    setElementsInert(['a', 'b'], true);
    expect(els[0].inert).toBe(true);
    expect(els[1].inert).toBe(true);
    expect(els[2].inert).toBe(false);
  });

  it('sets inert=false on every listed element', () => {
    const els = ['a', 'b'].map((id) => makeLayer(id));
    els.forEach((e) => {
      e.inert = true;
    });
    globalThis.document.getElementById = (id) => els.find((e) => e.id === id) || null;
    setElementsInert(['a', 'b'], false);
    expect(els[0].inert).toBe(false);
    expect(els[1].inert).toBe(false);
  });

  it('skips elements missing from the DOM', () => {
    globalThis.document.getElementById = () => null;
    expect(() => setElementsInert(['missing'], true)).not.toThrow();
  });

  it('skips elements without an inert setter', () => {
    const plain = { id: 'plain' };
    globalThis.document.getElementById = () => plain;
    expect(() => setElementsInert(['plain'], true)).not.toThrow();
  });
});
