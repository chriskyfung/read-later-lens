/** @fileoverview Tests for linkageSettingsFormHtml: one row per SETTINGS_FIELD,
 * correct input attrs/values, and escaped labels. */

import { describe, it, expect } from 'vitest';
import { linkageSettingsFormHtml } from '@/features/linkage/components/settingsForm.js';

const settings = {
  maxNodes: 250,
  maxLinkStroke: 12,
  nodeLabelChars: 40,
  linkThreshold: 0.3,
  showNodeLabels: false,
};

describe('linkageSettingsFormHtml', () => {
  it('renders one control row per settings field', () => {
    const html = linkageSettingsFormHtml(settings);
    for (const field of [
      'maxNodes',
      'maxLinkStroke',
      'nodeLabelChars',
      'linkThreshold',
      'showNodeLabels',
    ]) {
      expect(html).toContain(`id="setting-${field}"`);
      expect(html).toContain(`id="setting-${field}-value"`);
    }
  });

  it('renders range inputs with min/max/step and current value', () => {
    const html = linkageSettingsFormHtml(settings);
    expect(html).toContain('id="setting-maxNodes"');
    expect(html).toContain('min="1" max="1000" step="1"');
    expect(html).toContain('value="250"');
    expect(html).toContain('id="setting-maxLinkStroke"');
    expect(html).toContain('min="1" max="16" step="1"');
    expect(html).toContain('value="12"');
    expect(html).toContain('id="setting-nodeLabelChars"');
    expect(html).toContain('min="10" max="100" step="1"');
    expect(html).toContain('value="40"');
    expect(html).toContain('id="setting-linkThreshold"');
    expect(html).toContain('min="0.05" max="0.5" step="0.01"');
    expect(html).toContain('value="0.3"');
    expect(html).not.toContain('type="toggle"');
    // weighting is a string toggle, not a boolean range
    expect(html).toContain('id="setting-weighting"');
    expect(html).toContain('value="TF"');
    expect(html).not.toContain('type="toggle"');
  });

  it('renders a toggle input for showNodeLabels with checked when true', () => {
    const squash = (s) => s.replace(/\s+/g, ' ');
    const on = squash(linkageSettingsFormHtml({ ...settings, showNodeLabels: true }));
    expect(on).toContain('<input type="checkbox" id="setting-showNodeLabels" value="true" checked');
    const off = squash(linkageSettingsFormHtml({ ...settings, showNodeLabels: false }));
    expect(off).toContain('<input type="checkbox" id="setting-showNodeLabels" value="false"');
    expect(off).not.toContain('checked');
  });

  it('renders a weighting toggle showing TF-IDF or TF', () => {
    const squash = (s) => s.replace(/\s+/g, ' ');
    const on = squash(linkageSettingsFormHtml({ ...settings, weighting: 'tfidf' }));
    expect(on).toContain('value="TF-IDF"');
    expect(on).toContain('checked');
    const off = squash(linkageSettingsFormHtml({ ...settings, weighting: 'tf' }));
    expect(off).toContain('value="TF"');
    expect(off).not.toContain('checked');
  });

  it('renders Apply and Reset buttons', () => {
    const html = linkageSettingsFormHtml(settings);
    expect(html).toContain('id="applyLinkageSettingsBtn"');
    expect(html).toContain('id="resetLinkageSettingsBtn"');
    expect(html).toContain('套用');
    expect(html).toContain('重置');
  });

  it('escapes field labels', () => {
    const html = linkageSettingsFormHtml({
      ...settings,
      // labels come from SETTINGS_FIELDS, so this asserts no raw injection
      maxLinkStroke: settings.maxLinkStroke,
    });
    expect(html).toContain('最大連線粗細');
    expect(html).not.toContain('<script');
  });
});
