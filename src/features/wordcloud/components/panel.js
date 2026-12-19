/**
 * @fileoverview Word-cloud panel — presentational markup only.
 *
 * Extracted byte-for-byte from the original monolith (index.html
 * "Panel 2: Word Cloud View"). Rendering lives in ../behavior/wordcloud.js;
 * the weighting controls live in ../components/controls.js and are wired by
 * the behavior layer, which also persists the user's choice to localStorage.
 */

import { wordCloudControlsHtml } from './controls.js';

/** @returns {string} The word-cloud panel markup. */
export function panelWordcloudHtml() {
  return `
        <!-- Panel 2: Word Cloud View -->
        <div id="panelWordcloud" class="tab-panel hidden h-full flex flex-col">
          <div class="bg-slate-800/60 border border-slate-700/70 rounded-xl p-4 sm:p-5 mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4 z-10">
            <div class="min-w-0 flex-1">
              <h3 class="text-sm font-semibold text-indigo-300 mb-1 flex items-center gap-1">
                <i class="size-4 shrink-0" data-lucide="letters"></i> 關鍵字文字雲 (Word Cloud Analytics)
  </h3>
              <p class="text-xs text-slate-400">系統以詞性標記擷取英文名詞與名詞片語主題（如 "machine learning"），依詞形（lemma）歸納同義變化，並以原始字面顯示；中日文內文則維持 N-Gram 斷詞分析。點擊任意關鍵字可立即進行全局搜尋。
              </p>
            </div>
            ${wordCloudControlsHtml({ weighting: 'auto' })}
          </div>
          <div id="wordCloudContainer"
            class="flex-1 bg-slate-800/30 border border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-center gap-3 overflow-y-auto">
            <!-- Word Cloud dynamic elements -->
          </div>
        </div>
`;
}
