/**
 * @fileoverview Toast notifications — behavior.
 *
 * Shows a transient message for 2.5s. The hide timer is stored as an expando
 * on the toast node (`_hideTimer`) so a repeat call resets it rather than
 * stacking timers; this is the only module-global side effect in the toast
 * area. The shell markup (`toastHtml`) lives in ./toast.js; both are re-exported
 * by the area barrel src/components/toast/index.js.
 *
 * Re-exported by the public barrel src/utils/dom/index.js for back-compat.
 */

const TOAST_HIDE_MS = 2500;

/**
 * Show a toast notification for 2.5s.
 *
 * @param {string} message
 */
export function showToast(message) {
  const toast = document.getElementById('toastNotification');
  const msgEl = document.getElementById('toastMsg');
  if (!toast || !msgEl) return;
  msgEl.innerText = message;
  toast.classList.remove('translate-y-20', 'opacity-0');
  toast.classList.add('translate-y-0', 'opacity-100');
  clearTimeout(toast._hideTimer);
  toast._hideTimer = setTimeout(() => {
    toast.classList.remove('translate-y-0', 'opacity-100');
    toast.classList.add('translate-y-20', 'opacity-0');
  }, TOAST_HIDE_MS);
}
