/**
 * @fileoverview Workspace tab switching — activate a tab and lazily render
 * its heavy panel content.
 */
import { activateTab } from '@/behavior/tabs.js';
import { activeTab } from '@/core/state';
import { renderWordCloud } from '@/features/wordcloud';
import { renderDomainChart } from '@/features/domains';
import { renderConceptLinkageGraph, linkageGraph, resize } from '@/features/linkage';

let previousTab = null;

/**
 * Re-measure the linkage canvas when the window is resized, but only while
 * the linkage tab is active. No-op on other tabs.
 */
if (typeof window === 'object' && typeof window.addEventListener === 'function') {
  window.addEventListener('resize', () => {
    if (activeTab === 'linkage') resize();
  });
}

/**
 * Activate a tab and lazily render heavy panel content.
 * Called by the registered tab-button listeners.
 * Disposes the linkage graph (stops its D3 simulation) when leaving the
 * linkage tab so no stray timers or selections outlive the view.
 * @param {string} tabId
 */
export function switchTab(tabId) {
  const wasLinkage = previousTab === 'linkage';
  activateTab(tabId);
  previousTab = tabId;
  if (wasLinkage && tabId !== 'linkage') {
    linkageGraph.dispose();
  }
  if (tabId === 'wordcloud') renderWordCloud();
  if (tabId === 'domains') renderDomainChart();
  if (tabId === 'linkage') renderConceptLinkageGraph();
}
