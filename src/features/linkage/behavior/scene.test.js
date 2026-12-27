// @vitest-environment jsdom

import { describe, it, expect, beforeEach } from 'vitest';
import { ensureGraphTooltipMounted, gatherTooltipRefs } from './scene.js';
import { graphTooltipHtml } from '../components/graph.js';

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

  it('graphTooltipHtml emits the tooltip with all expected field ids', () => {
    const html = graphTooltipHtml();

    expect(html).toContain('id="graphTooltip"');
    expect(html).toContain('id="ttTitle"');
    expect(html).toContain('id="ttDomain"');
    expect(html).toContain('id="ttTags"');
    expect(html).toContain('fixed');
  });
});
