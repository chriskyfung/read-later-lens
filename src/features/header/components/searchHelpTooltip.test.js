import { describe, it, expect } from 'vitest';
import { searchHelpTooltipHtml } from './searchHelpTooltip.js';

describe('searchHelpTooltipHtml — search help tooltip markup', () => {
  it('renders the search help tooltip with tooltip role and content', () => {
    const html = searchHelpTooltipHtml();
    expect(html).toContain('id="rllTooltip"');
    expect(html).toContain('role="tooltip"');
    expect(html).toContain('搜尋語法說明');
    expect(html).toContain('關鍵字');
    expect(html).toContain('"精確詞組"');
    expect(html).toContain('link:網址');
    expect(html).toContain('is:♥ / is:fav');
    expect(html).toContain('is:q / is:queue');
  });
});
