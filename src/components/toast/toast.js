/**
 * @fileoverview Notification toast — presentational markup only.
 *
 * Extracted byte-for-byte from the original monolith (index.html toast block).
 * Behavior lives in ./toastBehavior.js (showToast); both are re-exported by
 * the area barrel src/components/toast/index.js.
 */

/** @returns {string} The toast markup. */
export function toastHtml() {
  return `
  <!-- Notification Toast Modal -->
  <div id="toastNotification"
    class="fixed bottom-5 right-5 z-60 translate-y-20 opacity-0 transition duration-300 pointer-events-none bg-indigo-600 text-white text-xs px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2">
    <span id="toastMsg">通知訊息</span>
  </div>
`;
}
