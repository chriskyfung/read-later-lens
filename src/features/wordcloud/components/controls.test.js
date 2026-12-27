/** Tests for `wordCloudControlsHtml` markup. */

import { describe, it, expect } from 'vitest';
import { wordCloudControlsHtml } from './controls.js';

describe('wordCloudControlsHtml', () => {
  it('renders the weighting select with all three options', () => {
    const html = wordCloudControlsHtml({ weighting: 'auto' });
    expect(html).toContain('id="wordCloudWeighting"');
    expect(html).toContain('id="wordCloudModeLabel"');
    for (const [value, label] of [
      ['auto', '自動'],
      ['tf', '純次數'],
      ['tfidf', 'TF-IDF'],
    ]) {
      expect(html).toContain(`value="${value}"`);
      expect(html).toContain(label);
    }
  });

  it('marks the current weighting as selected', () => {
    const autoHtml = wordCloudControlsHtml({ weighting: 'auto' });
    expect(autoHtml).toContain('value="auto" selected');
    expect(autoHtml).not.toContain('value="tfidf" selected');

    const tfidfHtml = wordCloudControlsHtml({ weighting: 'tfidf' });
    expect(tfidfHtml).toContain('value="tfidf" selected');
    expect(tfidfHtml).not.toContain('value="auto" selected');
  });

  it('includes an accessible label for the select', () => {
    const html = wordCloudControlsHtml({ weighting: 'tf' });
    expect(html).toContain('for="wordCloudWeighting"');
    expect(html).toContain('排序依據');
  });

  it('stacks the controls row below md and centers the stack at md and up', () => {
    const html = wordCloudControlsHtml({ weighting: 'auto' });
    expect(html).toContain(
      'class="word-cloud-controls flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 md:flex-col md:items-center md:justify-center"',
    );
  });

  it('keeps label and mode label on one line and prefills the pending mode label', () => {
    const autoHtml = wordCloudControlsHtml({ weighting: 'auto' });
    expect(autoHtml).toContain(
      '<label class="text-slate-300 whitespace-nowrap" for="wordCloudWeighting">排序依據</label>',
    );
    expect(autoHtml).toContain(
      '<span id="wordCloudModeLabel" class="text-slate-400 whitespace-nowrap empty:hidden">自動判斷中…</span>',
    );

    const tfHtml = wordCloudControlsHtml({ weighting: 'tf' });
    expect(tfHtml).toContain(
      '<span id="wordCloudModeLabel" class="text-slate-400 whitespace-nowrap empty:hidden">依出現次數排序</span>',
    );

    const tfidfHtml = wordCloudControlsHtml({ weighting: 'tfidf' });
    expect(tfidfHtml).toContain(
      '<span id="wordCloudModeLabel" class="text-slate-400 whitespace-nowrap empty:hidden">已降低常見詞權重</span>',
    );
  });

  it('gives the weighting select a coarse-pointer touch target and focus-visible ring', () => {
    const html = wordCloudControlsHtml({ weighting: 'auto' });
    expect(html).toContain(
      'class="text-xs bg-slate-700 border border-slate-600 rounded px-2 py-1 text-slate-200 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-500 pointer-coarse:min-h-11"',
    );
  });
});
