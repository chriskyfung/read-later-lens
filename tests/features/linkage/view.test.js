// @vitest-environment jsdom

/** @fileoverview Tests for the linkage graph view's guards and D3 render path.

 * The graph topology rules are covered by tests/linkage.test.js, and the pure
 * sizing/focus rules extracted from the view by
 * tests/views-linkage-helpers.test.js. This file exercises the view's
 * DOM-facing guards and the D3 render path against a REAL DOM (jsdom) so that
 * "renders a single node" is a meaningful claim - the old file deliberately
 * stubbed the document.
 *
 * The focus & camera API has its own suite in
 * tests/views-linkage-focus.test.js. Shared DOM fixtures and wait helpers live
 * in tests/helpers/linkage.js.
 */

import * as d3 from 'd3';
import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import {
  renderConceptLinkageGraph,
  zoomGraphBy,
  resetGraphZoom,
  focusLinkageNode,
  linkageGraph,
  openLinkageForBookmark,
  setLinkageSettings,
  resetLinkageSettings,
} from '@/features/linkage';
import { setBookmarks } from '@/core/state';
import {
  BM,
  createCanvas,
  createTabShell,
  resetModuleState,
  nodesByLabel,
} from './helpers/linkage.js';

afterEach(() => {
  resetModuleState();
});

describe('zoom helpers', () => {
  it('are safe no-ops before any render', () => {
    expect(() => zoomGraphBy(1.3)).not.toThrow();
    expect(() => zoomGraphBy(1 / 1.3)).not.toThrow();
  });

  it('resetGraphZoom without a container does not throw', () => {
    expect(() => resetGraphZoom()).not.toThrow();
  });
});

describe('tooltip guard', () => {
  it('auto-mounts the portal tooltip into document.body on render', () => {
    createCanvas();
    setBookmarks([BM(1, 'alpha beta gamma')]);
    renderConceptLinkageGraph();

    const tooltip = document.getElementById('graphTooltip');
    expect(tooltip).not.toBeNull();
    expect(tooltip.parentElement).toBe(document.body);
  });

  it('hovering a node populates the tooltip without throwing', () => {
    const canvas = createCanvas();
    setBookmarks([BM(1, 'alpha beta gamma')]);
    renderConceptLinkageGraph();

    const circle = canvas.querySelector('circle');
    expect(circle).not.toBeNull();
    // d3 attaches the mouseover/mouseout listeners to the node <g> (the
    // circle's parent), so dispatch there with bubbling enabled.
    const group = circle.parentElement;
    expect(group).not.toBeNull();
    expect(() =>
      group.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true })),
    ).not.toThrow();
    const tooltip = document.getElementById('graphTooltip');
    expect(tooltip).not.toBeNull();
    expect(tooltip.style.opacity).toBe('1');
    expect(document.getElementById('ttTitle')).not.toBeNull();

    expect(() =>
      group.dispatchEvent(new window.MouseEvent('mouseout', { bubbles: true })),
    ).not.toThrow();
    expect(document.getElementById('graphTooltip')?.style.opacity).toBe('0');
  });

  it('disposing the graph hides the portal tooltip', () => {
    const canvas = createCanvas();
    setBookmarks([BM(1, 'alpha beta gamma')]);
    renderConceptLinkageGraph();

    const circle = canvas.querySelector('circle');
    expect(circle).not.toBeNull();
    const group = circle.parentElement;
    expect(group).not.toBeNull();
    expect(() =>
      group.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true })),
    ).not.toThrow();
    expect(document.getElementById('graphTooltip')?.style.opacity).toBe('1');

    linkageGraph.dispose();

    expect(document.getElementById('graphTooltip')?.style.opacity).toBe('0');
  });

  it('clicking dismisses the tooltip and mousemove restores it', () => {
    const canvas = createCanvas();
    setBookmarks([BM(1, 'alpha beta gamma')]);
    renderConceptLinkageGraph();

    const circle = canvas.querySelector('circle');
    expect(circle).not.toBeNull();
    const group = circle.parentElement;
    expect(group).not.toBeNull();
    expect(() =>
      group.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true })),
    ).not.toThrow();
    expect(document.getElementById('graphTooltip')?.style.opacity).toBe('1');

    // Clicking opens a reader modal — no #readerModal exists in jsdom, so
    // openReaderModal() safely returns early; the hide runs before it.
    expect(() =>
      group.dispatchEvent(new window.MouseEvent('click', { bubbles: true })),
    ).not.toThrow();
    expect(document.getElementById('graphTooltip')?.style.opacity).toBe('0');

    // Moving the mouse again reopens the tooltip with the hovered content.
    expect(() =>
      group.dispatchEvent(new window.MouseEvent('mousemove', { bubbles: true })),
    ).not.toThrow();
    expect(document.getElementById('graphTooltip')?.style.opacity).toBe('1');
  });
});

describe('openLinkageForBookmark toast', () => {
  it('shows a panel-not-loaded toast when the canvas is not mounted', () => {
    // createTabShell() mounts the tab bar, panels and toast, but NOT
    // #d3GraphCanvas. openLinkageForBookmark must distinguish "no panel" from
    // "bookmark not in graph".
    createTabShell();
    const ok = openLinkageForBookmark('1');

    expect(ok).toBe(false);
    const msg = document.getElementById('toastMsg').innerText;
    expect(msg).toContain('關聯圖面板未載入');
    expect(msg).not.toContain('不在目前的關聯圖中');
  });
});

describe('resize', () => {
  it('re-measures the container and updates the SVG viewBox and state dimensions', () => {
    const canvas = createCanvas();
    // jsdom has no layout, so stub the client dimensions a real browser would report.
    Object.defineProperty(canvas, 'clientWidth', { value: 640, configurable: true });
    Object.defineProperty(canvas, 'clientHeight', { value: 480, configurable: true });
    setBookmarks([BM(1, 'alpha beta gamma'), BM(2, 'alpha beta gamma')]);
    renderConceptLinkageGraph();

    const svg = linkageGraph.state.svg;
    expect(svg).not.toBeNull();
    expect(svg.attr('viewBox')).toBe('0 0 640 480');
    expect(linkageGraph.state.width).toBe(640);
    expect(linkageGraph.state.height).toBe(480);

    // Resize to a different size.
    Object.defineProperty(canvas, 'clientWidth', { value: 320, configurable: true });
    Object.defineProperty(canvas, 'clientHeight', { value: 240, configurable: true });
    linkageGraph.resize();
    expect(svg.attr('viewBox')).toBe('0 0 320 240');
    expect(linkageGraph.state.width).toBe(320);
    expect(linkageGraph.state.height).toBe(240);
  });

  it('is a safe no-op when no container is mounted', () => {
    expect(() => linkageGraph.resize()).not.toThrow();
  });
});

describe('resetGraphZoom', () => {
  it('re-renders and re-wires the graph', () => {
    const canvas = createCanvas();
    setBookmarks([BM(1)]);
    renderConceptLinkageGraph();

    resetGraphZoom();

    expect(canvas.querySelector('svg')).not.toBeNull();
  });

  it('flushes focus and rebuilds the graph entirely', () => {
    const canvas = createCanvas();
    setBookmarks([BM(10, 'alpha zeta'), BM(20, 'gamma beta')]);

    // Focus a node first so there is something to flush.
    renderConceptLinkageGraph();
    focusLinkageNode('10');

    // Confirm focus is established before reset.
    const nodesBefore = nodesByLabel(canvas);
    expect(nodesBefore.get('alpha zeta')).toEqual({ stroke: '#6366f1', opacity: '1' });

    resetGraphZoom();

    // After reset, no focus highlight remains — the graph is rebuilt fresh.
    const nodesAfter = nodesByLabel(canvas);
    expect(nodesAfter.get('alpha zeta')).toEqual({ stroke: '#0f172a', opacity: null });
    expect(linkageGraph.state.focusedNodeId).toBeNull();
  });

  it('resets to an empty state for an empty library', () => {
    const canvas = createCanvas();
    setBookmarks([BM(1)]);
    renderConceptLinkageGraph();

    setBookmarks([]);
    resetGraphZoom();

    expect(canvas.querySelector('svg')).toBeNull();
    expect(canvas.textContent).toContain('尚無書籤可構建關聯網絡拓撲圖');
  });
});

describe('fitAllNodes', () => {
  it('is a safe no-op before any render', () => {
    expect(() => linkageGraph.fitAllNodes()).not.toThrow();
  });

  it('fits every node inside the viewport and clamps the scale to the extent', () => {
    createCanvas();
    setBookmarks([BM(1), BM(2), BM(3)]);
    renderConceptLinkageGraph();

    const svg = linkageGraph.state.svg;
    expect(svg).not.toBeNull();

    linkageGraph.fitAllNodes();

    const t = d3.zoomTransform(svg.node());
    const { width, height } = linkageGraph.state;
    const nodes = linkageGraph.state.nodes;
    expect(nodes).not.toBeNull();

    // The computed scale stays within the zoom extent [0.2, 5].
    expect(t.k).toBeGreaterThanOrEqual(0.2);
    expect(t.k).toBeLessThanOrEqual(5);

    // Every node's rendered centre falls inside the viewport (with the 40px
    // padding that fitAllNodes reserves at each edge). A 1px tolerance absorbs
    // float rounding on nodes that land exactly on the padding boundary.
    const padding = 40;
    const tol = 1;
    for (const d of nodes) {
      const rx = t.k * d.x + t.x;
      const ry = t.k * d.y + t.y;
      expect(rx).toBeGreaterThanOrEqual(padding - tol);
      expect(rx).toBeLessThanOrEqual(width - padding + tol);
      expect(ry).toBeGreaterThanOrEqual(padding - tol);
      expect(ry).toBeLessThanOrEqual(height - padding + tol);
    }
  });
});

describe('renderConceptLinkageGraph guards and render path', () => {
  it('renders a single node graph when exactly one bookmark matches', () => {
    const canvas = createCanvas();
    setBookmarks([BM(1, 'lone node')]);
    renderConceptLinkageGraph();

    expect(canvas.querySelector('svg')).not.toBeNull();
    expect(canvas.querySelectorAll('circle')).toHaveLength(1);
    // The old "needs at least 2 bookmarks" empty-state markup must not show.
    expect(canvas.querySelector('.text-slate-500')).toBeNull();
    const label = canvas.querySelector('text');
    expect(label).not.toBeNull();
    expect(label.textContent).toBe('lone node');
  });

  it('renders an empty state when no bookmark matches', () => {
    const canvas = createCanvas();
    setBookmarks([]);
    renderConceptLinkageGraph();

    expect(canvas.querySelector('svg')).toBeNull();
    expect(canvas.textContent).toContain('尚無書籤可構建關聯網絡拓撲圖');
  });

  it('renders with degree zero when no pair exceeds the threshold', () => {
    const canvas = createCanvas();
    // Deliberately picked so no pair exceeds the threshold: the same topology
    // the builder already pins for a one-node graph.
    setBookmarks([BM(1, 'alpha beta gamma delta'), BM(2, 'deep fur fast hat')]);
    renderConceptLinkageGraph();

    expect(canvas.querySelectorAll('circle')).toHaveLength(2);
    expect(canvas.querySelectorAll('line')).toHaveLength(0);
  });

  it('paints the link layer under the node layer', async () => {
    const canvas = createCanvas();
    // Identical token sets guarantee a link above the threshold, so there is
    // at least one <line> whose stacking against the circles matters.
    setBookmarks([BM(1, 'alpha beta gamma'), BM(2, 'alpha beta gamma')]);
    renderConceptLinkageGraph();

    expect(canvas.querySelectorAll('line').length).toBeGreaterThan(0);
    // SVG stacks siblings in document order (no z-index): whichever layer is
    // appended FIRST paints underneath. Nodes must be on top — the pre-fa6439a
    // visual contract (node circles cover link strokes at intersections).
    const root = canvas.querySelector('svg > g'); // the zoom transform root
    const linkLayer = [...root.children].find((k) => k.querySelector('line'));
    const nodeLayer = canvas.querySelector('g.nodes');
    expect(linkLayer).toBeTruthy();
    expect(nodeLayer).toBeTruthy();
    // nodeLayer must FOLLOW linkLayer, i.e. paint after (on top of) it.
    expect(
      linkLayer.compareDocumentPosition(nodeLayer) & window.Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('positions the single node via the simulation tick', async () => {
    const canvas = createCanvas();
    setBookmarks([BM(1, 'ticking node')]);
    renderConceptLinkageGraph();

    // d3 timers start immediately and tick at 60 fps in the jsdom env, so the
    // first tick (and the node's translate) lands within ~16ms.
    await new Promise((resolve) => setTimeout(resolve, 100));

    // The node group is the `g` that directly contains the circle.
    const circle = canvas.querySelector('circle');
    expect(circle).not.toBeNull();
    const group = circle ? circle.parentElement : null;
    expect(group).not.toBeNull();
    expect(group?.getAttribute('transform')).toMatch(/^translate\(-?[0-9.]+,-?[0-9.]+\)$/);
  });
});

describe('link stroke-width encoding', () => {
  it('renders identical docs at the maximum stroke width', () => {
    const canvas = createCanvas();
    // Cosine of identical token sets is 1 → stroke width 8.
    setBookmarks([BM(1, 'alpha beta gamma'), BM(2, 'alpha beta gamma')]);
    renderConceptLinkageGraph();

    const line = canvas.querySelector('line');
    expect(line).not.toBeNull();
    expect(line.getAttribute('stroke-width')).toBe('8');
  });

  it('scales stroke width below the maximum for partial similarity', () => {
    const canvas = createCanvas();
    // Share only 'alpha' → cosine 0.5 → stroke width 4.5.
    setBookmarks([BM(1, 'alpha beta'), BM(2, 'alpha gamma')]);
    renderConceptLinkageGraph();

    const line = canvas.querySelector('line');
    expect(line).not.toBeNull();
    const width = Number(line.getAttribute('stroke-width'));
    expect(width).toBeCloseTo(4.5);
    expect(width).toBeGreaterThan(1);
    expect(width).toBeLessThan(8);
  });

  it('leaves dissimilar pairs unlinked', () => {
    const canvas = createCanvas();
    setBookmarks([BM(1, 'alpha beta gamma delta'), BM(2, 'deep fur fast hat')]);
    renderConceptLinkageGraph();

    expect(canvas.querySelectorAll('line')).toHaveLength(0);
  });
});

describe('settings-driven render', () => {
  beforeEach(() => {
    resetLinkageSettings();
  });

  it('caps the node count at maxNodes', () => {
    const canvas = createCanvas();
    const bookmarks = Array.from({ length: 80 }, (_, i) => BM(100 + i, `distinct title ${i}`));
    setBookmarks(bookmarks);
    renderConceptLinkageGraph(); // default maxNodes = 50
    expect(canvas.querySelectorAll('circle')).toHaveLength(50);

    setLinkageSettings({ maxNodes: 10 });
    expect(canvas.querySelectorAll('circle')).toHaveLength(10);
  });

  it('renders up to maxNodes when set above the analytics default', () => {
    const canvas = createCanvas();
    const bookmarks = Array.from({ length: 80 }, (_, i) => BM(100 + i, `distinct title ${i}`));
    setBookmarks(bookmarks);
    // Without passing limit, buildLinkageGraph re-slices to LINKAGE_LIMIT (50).
    setLinkageSettings({ maxNodes: 80 });
    renderConceptLinkageGraph();
    expect(canvas.querySelectorAll('circle')).toHaveLength(80);
  });

  it('truncates node labels to nodeLabelChars', () => {
    const canvas = createCanvas();
    setBookmarks([BM(1, 'abcdefghijklmnopqrstuvwxyz')]);
    renderConceptLinkageGraph();

    expect(canvas.querySelector('text').textContent).toBe('abcdefghij...');

    setLinkageSettings({ nodeLabelChars: 30 });
    expect(canvas.querySelector('text').textContent).toBe('abcdefghijklmnopqrstuvwxyz');
  });

  it('hides node labels when showNodeLabels is false', () => {
    const canvas = createCanvas();
    setBookmarks([BM(1, 'some title')]);
    renderConceptLinkageGraph();
    expect(canvas.querySelector('text')).not.toBeNull();

    setLinkageSettings({ showNodeLabels: false });
    expect(canvas.querySelector('text')).toBeNull();
  });

  it('links only pairs above linkThreshold', () => {
    const canvas = createCanvas();
    // Share only 'alpha' → cosine 0.5. Default threshold 0.15 links them;
    // threshold 0.5 (clamp max) excludes them because similarity is strictly
    // greater than the threshold; threshold 0.01 re-links them.
    setBookmarks([BM(1, 'alpha beta'), BM(2, 'alpha gamma')]);
    renderConceptLinkageGraph();
    expect(canvas.querySelectorAll('line')).toHaveLength(1);

    setLinkageSettings({ linkThreshold: 0.5 });
    expect(canvas.querySelectorAll('line')).toHaveLength(0);

    setLinkageSettings({ linkThreshold: 0.01 });
    expect(canvas.querySelectorAll('line')).toHaveLength(1);
  });

  it('renders identical docs at maxLinkStroke width', () => {
    const canvas = createCanvas();
    setBookmarks([BM(1, 'alpha beta gamma'), BM(2, 'alpha beta gamma')]);
    renderConceptLinkageGraph();
    expect(canvas.querySelector('line').getAttribute('stroke-width')).toBe('8');

    setLinkageSettings({ maxLinkStroke: 4 });
    expect(canvas.querySelector('line').getAttribute('stroke-width')).toBe('4');
  });
});
