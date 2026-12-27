// @vitest-environment jsdom

import { describe, it, expect, beforeEach } from 'vitest';
import {
  ensureGraphTooltipMounted,
  hideGraphTooltip,
  gatherTooltipRefs,
  createNodeLayer,
} from './scene.js';
import { graphTooltipHtml } from '../components/graph.js';
import * as d3 from 'd3';

/**
 * Tests for ensureGraphTooltipMounted — the D3 tooltip must be portaled to
 * document.body so its fixed positioning resolves against the viewport,
 * never against a containing block created by #panelLinkage's `relative`
 * or any ancestor transform/filter/perspective.
 */

describe('ensureGraphTooltipMounted', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('creates #graphTooltip as a direct child of document.body', () => {
    const tooltip = ensureGraphTooltipMounted();

    expect(tooltip.id).toBe('graphTooltip');
    expect(tooltip.parentElement).toBe(document.body);
    expect(document.body.querySelector('#graphTooltip')).toBe(tooltip);
  });

  it('is idempotent — mounting twice does not duplicate the tooltip', () => {
    const first = ensureGraphTooltipMounted();
    const second = ensureGraphTooltipMounted();

    expect(second).toBe(first);
    expect(document.querySelectorAll('#graphTooltip')).toHaveLength(1);
  });

  it('gathers refs to the mounted tooltip and its field ids', () => {
    ensureGraphTooltipMounted();
    const refs = gatherTooltipRefs();

    expect(refs.tooltip).toBe(document.getElementById('graphTooltip'));
    expect(refs.ttTitle.id).toBe('ttTitle');
    expect(refs.ttDomain.id).toBe('ttDomain');
    expect(refs.ttTags.id).toBe('ttTags');
  });

  it('graphTooltipHtml emits the tooltip with all expected field ids and utilities', () => {
    const html = graphTooltipHtml();

    expect(html).toContain('id="graphTooltip"');
    expect(html).toContain('id="ttTitle"');
    expect(html).toContain('id="ttDomain"');
    expect(html).toContain('id="ttTags"');
    expect(html).toContain('fixed');
    expect(html).toContain('-translate-x-1/2');
    expect(html).toContain('-translate-y-full');
    expect(html).toContain('-mt-2.5');
    expect(html).toContain('line-clamp-2');
    expect(html).toContain('pointer-events-none');
    expect(html).toContain('z-50');
    expect(html).toContain('opacity-0');
  });

  it('moves an existing tooltip into document.body instead of duplicating it', () => {
    const panel = document.createElement('div');
    panel.id = 'panelLinkage';
    panel.className = 'relative';
    document.body.appendChild(panel);
    panel.insertAdjacentHTML('beforeend', graphTooltipHtml());

    const tooltip = ensureGraphTooltipMounted();

    expect(tooltip.parentElement).toBe(document.body);
    expect(document.querySelectorAll('#graphTooltip')).toHaveLength(1);
    expect(panel.querySelector('#graphTooltip')).toBeNull();
  });

  it('keeps the complete tooltip and drops duplicates by identity, never the kept node', () => {
    const panel = document.createElement('div');
    panel.id = 'panelLinkage';
    panel.className = 'relative';
    document.body.appendChild(panel);
    panel.insertAdjacentHTML('beforeend', graphTooltipHtml());
    document.body.insertAdjacentHTML('beforeend', '<div id="graphTooltip"></div>');

    const tooltip = ensureGraphTooltipMounted();

    expect(tooltip.parentElement).toBe(document.body);
    expect(tooltip.querySelector('#ttTitle')).not.toBeNull();
    expect(document.querySelectorAll('#graphTooltip')).toHaveLength(1);
    expect(tooltip.isConnected).toBe(true);
  });

  it('replaces an incomplete tooltip lookalike with a complete one', () => {
    const panel = document.createElement('div');
    panel.id = 'panelLinkage';
    document.body.appendChild(panel);
    panel.insertAdjacentHTML('beforeend', '<div id="graphTooltip"></div>');

    const tooltip = ensureGraphTooltipMounted();

    expect(tooltip.parentElement).toBe(document.body);
    expect(document.querySelectorAll('#graphTooltip')).toHaveLength(1);
    expect(tooltip.querySelector('#ttTitle')).not.toBeNull();
    expect(panel.querySelector('#graphTooltip')).toBeNull();
  });

  it('hideGraphTooltip fades the tooltip opacity to zero', () => {
    const tooltip = ensureGraphTooltipMounted();
    tooltip.style.opacity = '1';

    hideGraphTooltip();

    expect(tooltip.style.opacity).toBe('0');
  });

  it('decorateNodes does not throw when the tooltip refs are all null (guard coverage)', () => {
    const container = document.createElement('div');
    container.innerHTML = '<svg><g class="nodes"></g></svg>';
    const nodeWrapper = d3.select(container.querySelector('.nodes'));
    const colorScale = d3.scaleOrdinal(d3.schemeCategory10).domain(['a']);
    const linkRef = { current: null };
    const simRef = { current: null };

    const { decorateNodes } = createNodeLayer({
      nodeWrapper,
      colorScale,
      linkRef,
      simRef,
      tooltipRefs: { tooltip: null, ttTitle: null, ttDomain: null, ttTags: null },
      settings: { maxLinkStroke: 8, nodeLabelChars: 10, showNodeLabels: true },
    });

    const node = nodeWrapper
      .append('g')
      .datum({ id: '1', title: 't', domain: 'd', degree: 1, tags: [] });
    decorateNodes(node);
    expect(() =>
      node.dispatch(new window.MouseEvent('mouseover', { bubbles: true })),
    ).not.toThrow();
    expect(() =>
      node.dispatch(new window.MouseEvent('mousemove', { bubbles: true })),
    ).not.toThrow();
    expect(() => node.dispatch(new window.MouseEvent('mouseout', { bubbles: true }))).not.toThrow();
  });
});
