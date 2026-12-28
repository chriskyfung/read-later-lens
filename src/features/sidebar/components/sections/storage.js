/**
 * @fileoverview Sidebar IndexedDB storage-usage section markup.
 *
 * Mostly preserved from the monolith; Tailwind classes and DOM hooks match the
 * original byte-for-byte except bottom clearance, which this slice intentionally
 * moves from scroller padding into this section (see panel.js). The values are
 * refreshed by ../behavior/storage.js (updateStorageUsageUI).
 */

/** @returns {string} The storage usage section markup. */
export function sidebarStorageSectionHtml() {
  return `      <!-- IndexedDB Storage Info -->
      <!-- Bottom clearance belongs to the last section, not scroller padding: the aside
         carries px-4 pt-4 only. pb-[max(...)] lives inside storage so it always
         enlarges its own box and contributes to scrollable overflow at scroll end,
         even on engines that truncate scroller padding. With no viewport-fit=cover
         today env() resolves to 0 => 1rem padding; add viewport-fit=cover to
         index.html to activate safe-area clearance on notch devices. -->
      <div class="pt-4 border-t border-slate-700/60 mt-auto pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div class="text-[11px] text-slate-400 flex justify-between mb-1">
          <span>快取儲存空間</span>
          <span id="storageUsageText">0 KB / 50MB</span>
        </div>
        <div class="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden">
          <div id="storageProgressBar" class="bg-indigo-500 h-full w-0 transition-all duration-300"></div>
        </div>
      </div>`;
}
