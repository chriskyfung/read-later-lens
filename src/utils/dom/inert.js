/** @fileoverview Shared inert helper — marks DOM roots inert so focus cannot escape
 *  into them while an overlay (modal layer stack or off-canvas drawer) is open.
 *
 *  layerStack.js owns this for its modal backgrounds; the drawer controller uses
 *  it for the header and workspace behind an open drawer. Stateless: no module-
 *  level mutable state, safe for jsdom stubs and for repeated calls.
 */

/** Set/unset the `inert` attribute on every element whose id is listed.
 *
 *  @param {string[]} ids   Element ids to toggle.
 *  @param {boolean} inert  true => inert, false => interactive.
 *  @returns {void}
 */
export function setElementsInert(ids, inert) {
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (el && 'inert' in el) el.inert = inert;
  });
}
