/**
 * @fileoverview Reusable popover overlay — presentational markup only.
 *
 * A single generic, absolutely-positioned dialog shell that any feature can
 * anchor to a trigger button. Content is injected at open time by
 * src/components/popover/popoverBehavior.js. Kept outside the modal layer stack: it is a
 * lightweight, non-blocking popover (Escape + outside-click dismiss it),
 * distinct from the stacked dialogs mounted by src/components/modals/.
 */

/** @returns {string} The reusable popover shell markup. */
export function popoverHtml() {
  return `\n  <!-- Reusable popover overlay (anchored to a trigger button) -->\n  <div id="rllPopover"\n    class="hidden fixed z-[60] w-full max-w-xs"\n    role="dialog" aria-modal="false" aria-labelledby="rllPopoverTitle" tabindex="-1">\n    <div id="rllPopoverBox"\n      class="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl p-4 text-sm text-slate-200">\n      <div class="flex justify-between items-start mb-2">\n        <h4 id="rllPopoverTitle" class="text-sm font-semibold text-white"></h4>\n        <button id="closeRllPopover" class="text-slate-400 hover:text-white p-1 rounded-lg">\n          <i class="size-4" data-lucide="x"></i>\n        </button>\n      </div>\n      <div id="rllPopoverContent"></div>\n    </div>\n  </div>\n`;
}
