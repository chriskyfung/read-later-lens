/**
 * @fileoverview Reader modal markup — presentational, behind the reader barrel.
 *
 * The 🗑️ 刪除 and ⚡ 相似 action buttons are a Phase 2 enhancement layered onto
 * the footer; their behaviour lives in src/app/modalListeners.js (the acyclic
 * leaf that owns modal wiring) so this component stays free of
 * destructive-action imports. Behavior lives in ../behavior/;
 * listeners are registered by src/app/modalListeners.js after mounting.
 *
 * Re-exported through ./index.js (the public surface); do not import this file directly.
 */

/** @returns {string} The reader modal markup. */
export function readerModalHtml() {
  return `
  <!-- MODAL 1: Reader View Modal -->
  <div id="readerModal"
    class="hidden fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    role="dialog" aria-modal="true" aria-labelledby="readerTitle" tabindex="-1">
    <div
      class="bg-slate-800 border border-slate-700 w-full max-w-3xl rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
      <!-- Modal Header -->
      <div class="px-6 py-4 border-b border-slate-700 flex items-center justify-between bg-slate-800/80">
        <div class="flex items-center gap-2 min-w-0">
          <span class="bg-indigo-600/30 text-indigo-300 text-xs px-2.5 py-1 rounded-full font-semibold"
            id="readerLangBadge">EN</span>
          <h3 id="readerTitle" class="font-bold text-base text-white truncate max-w-lg min-w-0">文章內文預覽</h3>
        </div>
        <div class="flex items-center gap-2">
          <button id="closeReaderBtn" class="text-slate-400 hover:text-white p-1 rounded-lg shrink-0">
          <i class="size-5" data-lucide="x"></i>
        </button>
        </div>
      </div>
      <!-- Modal Body -->
      <div class="p-6 overflow-y-auto space-y-4 text-slate-300 leading-relaxed text-sm" id="readerBody">
        <div class="p-4 bg-slate-900/60 rounded-xl border border-slate-700/50">
          <div class="text-xs text-slate-400 mb-1">原始連結 URL:</div>
          <a id="readerOriginalUrl" href="#" target="_blank"
            class="text-indigo-400 hover:underline break-all text-xs"></a>
        </div>
        <div id="readerPreviewContent" class="whitespace-pre-wrap font-serif text-base text-slate-200"></div>
      </div>
      <!-- Modal Footer -->
      <div class="px-6 py-3 border-t border-slate-700 bg-slate-900/50 flex flex-wrap justify-between items-center gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <button id="readerSimilarityBtn" title="查看相似文章"
            class="bg-indigo-600/20 hover:bg-indigo-500 text-indigo-200 hover:text-white text-xs px-4 py-2 rounded-lg border border-indigo-700/50 shrink-0 whitespace-nowrap flex items-center gap-1">
            <i class="size-3.5" data-lucide="orbit"></i> 相似
          </button>
          <button id="readerLinkageBtn" title="在概念關聯圖中檢視"
            class="bg-indigo-600/20 hover:bg-indigo-500 text-indigo-200 hover:text-white text-xs px-4 py-2 rounded-lg border border-indigo-700/50 shrink-0 whitespace-nowrap flex items-center gap-1">
            <i class="size-3.5" data-lucide="graph-star"></i> 關聯
          </button>
          <button id="readerFavoriteBtn" title="加星收藏" aria-label="收藏"
            class="bg-slate-800 hover:bg-pink-100 text-pink-400 hover:text-slate-900 text-xs px-4 py-2 rounded-lg border border-pink-400/60 hover:border-pink-400 shrink-0 whitespace-nowrap flex items-center gap-1">
            <i class="size-3.5" data-lucide="heart"></i>
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
            </svg>
          </button>
          <button id="readerQueueBtn" title="加入/移出閱讀佇列" aria-label="閱讀佇列"
            class="bg-slate-800 hover:bg-amber-100 text-amber-400 hover:text-slate-900 text-xs px-4 py-2 rounded-lg border border-amber-400/60 hover:border-amber-400 shrink-0 whitespace-nowrap flex items-center gap-1">
            <i class="size-3.5" data-lucide="list-clock"></i>
            <span>佇列</span>
          </button>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <a id="readerInstapaperBtn" href="#" target="_blank"
            class="bg-amber-600 hover:bg-amber-500 text-white text-xs px-4 py-2 rounded-lg font-medium shrink-0 whitespace-nowrap flex items-center gap-1">
            <span>開啟 Instapaper 閱讀器</span>
            <i class="size-3.5" data-lucide="external-link"></i>
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
            </svg>
          </a>
          <button id="readerDeleteBtn" title="刪除此書籤"
            class="bg-rose-600/20 hover:bg-rose-500 text-rose-200 hover:text-white text-xs px-4 py-2 rounded-lg border border-rose-700/50 shrink-0 whitespace-nowrap flex items-center gap-1">
            <i class="size-3.5" data-lucide="trash"></i>
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
            </svg>
            <span>刪除</span>
          </button>
        </div>
      </div>
    </div>
  </div>
`;
}
