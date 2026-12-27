/**
 * @fileoverview SVG scene construction and per-node DOM mechanics.
 *
 * Owns the parts of a render that are about *where things go on screen*
 * rather than *what the graph is*: the zoomable `<svg>` scaffold, the
 * per-node `<g>` layer factory (drag + circle + label + hover), the tooltip
 * element lookup, and the frame deferral that schedules Frame B after paint.
 * The graph's data shaping is in ./topology.js, the forces in
 * ./simulation.js, and the camera in ./focus.js.
 *
 * Kept separate from ./nodes.js on purpose: nodes.js holds the pure sizing
 * rules whose unit tests need no DOM; this module is DOM/d3-heavy.
 */

import * as d3 from 'd3';
import { openReaderModal } from '@/features/reader';

import { linkageTooltipTagsHtml, graphTooltipHtml } from '../components/graph.js';
import { nodeLabelOffsetX, nodeRadius, truncateNodeLabel } from './nodes.js';
import { linkStrokeWidth } from './simulation.js';

/**
 * Run `fn` after the browser has had a chance to paint.
 *
 * Frame A of a focused render must be on screen before Frame B's topology pass
 * blocks the main thread, so this is `requestAnimationFrame` followed by a
 * macrotask (a rAF callback runs *before* paint, so deferring inside it is what
 * actually yields). Falls back to a plain macrotask where rAF is unavailable
 * (jsdom without `pretendToBeVisual`), which still lets the microtask queue
 * drain — enough for the tests, which never assert on paint.
 *
 * Returns a handle whose `cancel()` stops both stages: it drops the pending
 * rAF (when one is still outstanding) and clears the inner timeout, and a
 * `cancelled` flag guards the window between the two so a late-firing rAF
 * cannot arm the timeout after a cancel. `state.pendingTopologyTimer`
 * stores this handle, which is what makes `cancelPendingTopology()` real
 * rather than a no-op (the previous version returned `undefined`, so the
 * caller's `clearTimeout(undefined)` never cleared anything).
 *
 * @param {() => void} fn
 * @returns {{ cancel: () => void }} cancellable handle for this deferred call
 */
export function afterPaint(fn) {
  const handle = {
    cancelled: false,
    rafId: null,
    timeoutId: null,
    cancel() {
      handle.cancelled = true;
      if (handle.rafId != null && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(handle.rafId);
        handle.rafId = null;
      }
      if (handle.timeoutId != null) {
        clearTimeout(handle.timeoutId);
        handle.timeoutId = null;
      }
    },
  };

  if (typeof window === 'object' && typeof window.requestAnimationFrame === 'function') {
    handle.rafId = window.requestAnimationFrame(() => {
      // A cancel that raced the rAF must not arm the macrotask stage.
      if (handle.cancelled) return;
      handle.timeoutId = setTimeout(fn, 0);
    });
  } else {
    handle.timeoutId = setTimeout(fn, 0);
  }

  return handle;
}

/**
 * Look up the tooltip elements the hover handlers write into.
 *
 * @returns {{ tooltip: HTMLElement|null, ttTitle: HTMLElement|null,
 *   ttDomain: HTMLElement|null, ttTags: HTMLElement|null }}
 */
export function gatherTooltipRefs() {
  return {
    tooltip: document.getElementById('graphTooltip'),
    ttTitle: document.getElementById('ttTitle'),
    ttDomain: document.getElementById('ttDomain'),
    ttTags: document.getElementById('ttTags'),
  };
}

/**
 * Ensure the D3 tooltip is portaled to `document.body`.
 *
 * The tooltip uses `fixed` positioning with viewport coordinates from D3
 * events. It must not live inside #panelLinkage because `relative` on that
 * panel (or any future `transform`/`filter`/`perspective` on an ancestor)
 * creates a containing block that silently offsets `fixed` descendants.
 * Portal it to `body` so it always positions against the viewport.
 *
 * Idempotent: returns the existing complete tooltip if already mounted in
 * body. If a `#graphTooltip` exists elsewhere in the document (stale markup
 * left by a partial tear-down), it is moved to body rather than duplicated;
 * incomplete lookalikes are discarded so `getElementById` stays unambiguous
 * and `ttTitle`/`ttDomain`/`ttTags` are never lost.
 *
 * @returns {HTMLElement|null} The tooltip element (a direct child of
 *   document.body), or null when there is no document.body.
 */
export function ensureGraphTooltipMounted() {
  if (typeof document === 'undefined' || !document.body) return null;

  // Reuse the first *complete* tooltip anywhere in the document. A bare
  // lookalike (e.g. a leftover shell with no ttTitle/ttDomain/ttTags) is
  // incomplete and would break the hover handlers below, so it is replaced.
  const existing = [...document.querySelectorAll('#graphTooltip')].find(
    (n) =>
      n.querySelector('#ttTitle') && n.querySelector('#ttDomain') && n.querySelector('#ttTags'),
  );
  let el = existing;
  if (!el) {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = graphTooltipHtml();
    el = wrapper.firstElementChild;
    el.id = 'graphTooltip';
  }

  // appendChild reparents automatically — moving the kept node to body does
  // not reorder it on every render unless it is already somewhere else.
  if (el.parentElement !== document.body) {
    document.body.appendChild(el);
  }

  // Drop any other duplicate ids by identity, never by index — we never
  // remove the node we just committed to body.
  document.querySelectorAll('#graphTooltip').forEach((n) => {
    if (n !== el) n.remove();
  });
  return el;
}

/** Hide the portal tooltip by fading its opacity to zero. No-op when there
 * is no document (e.g. non-DOM stubs), so it never gates dispose() cleanup. */
export function hideGraphTooltip() {
  if (typeof document === 'undefined' || !document.body) return;
  const el = document.getElementById('graphTooltip');
  if (el) el.style.opacity = '0';
}

/**
 * Create the zoomable `<svg>` scene for one render and store it on `state`
 * (the toolbar zoom helpers and the focus camera both read it from there).
 *
 * The zoomable `<g>` is the single transform root: the zoom behaviour rewrites
 * its `transform`, and everything drawn — links, nodes — lives underneath.
 *
 * @param {number} width
 * @param {number} height
 * @param {import('./state.js').GraphState} state
 * @returns {{ svg: import('d3').Selection, g: import('d3').Selection,
 *   zoom: import('d3').ZoomBehavior, linkWrapper: import('d3').Selection,
 *   nodeWrapper: import('d3').Selection }}
 */
export function createScene(width, height, state) {
  const svg = d3
    .select('#d3GraphCanvas')
    .append('svg')
    .attr('width', '100%')
    .attr('height', '100%')
    .attr('viewBox', `0 0 ${width} ${height}`);

  const g = svg.append('g');

  const zoom = d3
    .zoom()
    .scaleExtent([0.2, 5])
    .on('zoom', (event) => g.attr('transform', event.transform));

  svg.call(zoom);

  state.svg = svg;
  state.zoom = zoom;

  /**
   * Layer wrappers for one render, in PAINT ORDER: SVG stacks siblings in
   * document order, so the links group comes first (underneath) and the node
   * group second (on top) — the pre-fa6439a visual contract where node
   * circles cover link strokes at intersections. Both render paths append
   * into these pre-ordered wrappers; neither may append content directly to
   * `g`, or the stacking order silently reverts.
   */
  const linkWrapper = g.append('g').attr('class', 'links');
  const nodeWrapper = g.append('g').attr('class', 'nodes');

  return { svg, g, zoom, linkWrapper, nodeWrapper };
}

/**
 * Build the node layer for one render: append a drag-enabled `<g>` per node
 * and decorate them with circle, label and interactions.
 *
 * `linkRef` and `simRef` are mutable holders shared with the orchestrator:
 * Frame A's handlers must reach the link selection and the simulation, which
 * only exist once Frame B has built them.
 *
 * @param {{
 *   nodeWrapper: import('d3').Selection,
 *   colorScale: any,
 *   linkRef: { current: any },
 *   simRef: { current: any },
 *   tooltipRefs: { tooltip: any, ttTitle: any, ttDomain: any, ttTags: any },
 * }} deps
 * @returns {{ appendNodeGroups: (data: object[]) => any,
 *   decorateNodes: (node: any) => void }}
 */
export function createNodeLayer({
  nodeWrapper,
  colorScale,
  linkRef,
  simRef,
  tooltipRefs,
  settings,
}) {
  const { tooltip, ttTitle, ttDomain, ttTags } = tooltipRefs;
  const { maxLinkStroke, nodeLabelChars, showNodeLabels } = settings;

  function dragstarted(event, d) {
    // d3-drag reports `active` as the gesture count BEFORE incrementing, so it
    // is 0 on the first drag's start — the moment to re-heat the simulation.
    // (fa6439a bailed whenever `event.active` was 0, i.e. always, so a settled
    // simulation was never reheated and dragged nodes froze.)
    // The reheat needs a simulation: Frame A of a focused render has none yet,
    // so skip only that part — the pin is still seeded, and Frame B's new
    // simulation starts hot (alpha 1), which keeps a drag in flight moving.
    if (simRef.current && !event.active) simRef.current.alphaTarget(0.3).restart();
    d.fx = d.x;
    d.fy = d.y;
  }
  function dragged(event, d) {
    d.fx = event.x;
    d.fy = event.y;
  }
  function dragended(event, d) {
    if (!event.active && simRef.current) simRef.current.alphaTarget(0);
    d.fx = null;
    d.fy = null;
  }

  /** Append one drag-enabled `<g>` per node, returning the enter selection. */
  const appendNodeGroups = (data) =>
    nodeWrapper
      .selectAll('g')
      .data(data, (d) => d.id)
      .enter()
      .append('g')
      .call(d3.drag().on('start', dragstarted).on('drag', dragged).on('end', dragended));

  /** Append the circle, label and interactions for a node selection. */
  const decorateNodes = (node) => {
    node
      .append('circle')
      .attr('r', (d) => nodeRadius(d.degree))
      .attr('fill', (d) => colorScale(d.domain))
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 2)
      .attr('class', 'cursor-pointer transition-all duration-200');

    if (showNodeLabels) {
      node
        .append('text')
        .text((d) => truncateNodeLabel(d.title, nodeLabelChars))
        .attr('x', (d) => nodeLabelOffsetX(d.degree))
        .attr('y', 4)
        .attr('fill', '#94a3b8')
        .attr('font-size', '10px')
        .attr('pointer-events', 'none');
    }

    /** Show the tooltip at `event`'s viewport coords, populated with `d`.
     * Called on both mouseover and mousemove so the tooltip reopens with the
     * hovered node's content after a click dismissed it. */
    const showTooltip = (event, d) => {
      // Bail if the tooltip markup isn't mounted (e.g. panel not rendered),
      // so hovering a node can never throw on a null element.
      if (!tooltip) return;
      tooltip.style.opacity = '1';
      tooltip.style.left = `${event.clientX}px`;
      tooltip.style.top = `${event.clientY - 15}px`;
      ttTitle.innerText = d.title;
      ttDomain.innerText = d.domain;
      ttTags.innerHTML = linkageTooltipTagsHtml(d.tags);
    };

    node
      .on('mouseover', (event, d) => {
        showTooltip(event, d);
        if (!linkRef.current) return; // Frame A: no links drawn yet
        linkRef.current
          .style('stroke', (l) =>
            l.source.id === d.id || l.target.id === d.id ? '#6366f1' : '#334155',
          )
          .style('stroke-opacity', (l) => (l.source.id === d.id || l.target.id === d.id ? 1 : 0.2))
          .style('stroke-width', (l) => (l.source.id === d.id || l.target.id === d.id ? 3 : 1));
      })
      .on('mousemove', (event, d) => {
        showTooltip(event, d);
      })
      .on('mouseout', () => {
        if (!tooltip) return;
        tooltip.style.opacity = '0';
        if (!linkRef.current) return;
        linkRef.current
          .style('stroke', '#334155')
          .style('stroke-opacity', 0.6)
          .style('stroke-width', (l) => linkStrokeWidth(l.value, maxLinkStroke));
      })
      .on('click', (event, d) => {
        hideGraphTooltip();
        openReaderModal(d.id);
      });
  };

  return { appendNodeGroups, decorateNodes };
}
