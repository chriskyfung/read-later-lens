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
});
