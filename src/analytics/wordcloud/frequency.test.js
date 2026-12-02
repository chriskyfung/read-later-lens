/**
 * Tests for word-cloud computation — aggregation, sorting, and sizing.
 *
 * Colocated beside src/analytics/wordcloud.js per the project's hybrid
 * test arrangement (AGENTS.md).
 *
 * Original location: tests/analytics.test.js (wordcloud).
 */
import { describe, it, expect } from 'vitest';
import { wordCloudFrequencies, wordCloudItems } from './frequency.js';

describe('wordCloudFrequencies', () => {
  it('aggregates and sorts desc by score, capped at 60 (default auto)', () => {
    const bms = Array.from({ length: 70 }, (_, i) => ({
      id: String(i),
      title: 'common shared',
      article_preview: 'common',
    }));
    const { entries, mode } = wordCloudFrequencies(bms);
    expect(entries.length).toBeLessThanOrEqual(60);
    expect(entries[0].word).toBe('common');
    // Flat vocabulary => auto resolves to tf, score === count.
    expect(mode).toBe('tf');
    for (const e of entries) expect(e.score).toBe(e.count);
    for (let i = 1; i < entries.length; i++) {
      expect(entries[i - 1].score).toBeGreaterThanOrEqual(entries[i].score);
    }
  });

  it('auto resolves to tfidf on a large varied corpus', () => {
    const bms = Array.from({ length: 25 }, (_, i) => ({
      id: String(i),
      title: `unique${i}`,
      article_preview: 'data',
    }));
    const { mode } = wordCloudFrequencies(bms);
    expect(mode).toBe('tfidf');
  });

  it('returns [] for empty input', () => {
    expect(wordCloudFrequencies([{ id: 'x', title: '  the ', article_preview: '' }])).toEqual({
      entries: [],
      mode: 'tf',
    });
  });

  it('tfidf promotes a distinctive term above a ubiquitous one', () => {
    // 'blockchain' in 2 of 10 docs (df>=MIN_DF, high IDF); 'data' in all 10.
    const bms = [];
    for (let i = 0; i < 8; i++) {
      bms.push({ id: String(i), title: 'data', article_preview: '' });
    }
    bms.push({ id: '8', title: 'blockchain blockchain blockchain data', article_preview: '' });
    bms.push({ id: '9', title: 'blockchain blockchain blockchain data', article_preview: '' });
    const { entries, mode } = wordCloudFrequencies(bms, { weighting: 'tfidf' });
    expect(mode).toBe('tfidf');
    const data = entries.find((e) => e.word === 'data');
    const chain = entries.find((e) => e.word === 'blockchain');
    expect(chain).toBeDefined();
    expect(data).toBeDefined();
    // blockchain: count 6 * idf(log(1+10/3)~1.47) ~ 8.8
    // data:     count 10 * idf(log(1+10/11)~0.65) ~ 6.5
    expect(chain.score).toBeGreaterThan(data.score);
    expect(entries[0].word).toBe('blockchain');
  });

  it('tfidf drops terms below MIN_DF', () => {
    const bms = [{ id: '1', title: 'hapax common', article_preview: '' }];
    const { entries } = wordCloudFrequencies(bms, { weighting: 'tfidf' });
    expect(entries.find((e) => e.word === 'hapax')).toBeUndefined();
    expect(entries.find((e) => e.word === 'common')).toBeUndefined();
  });
});

describe('wordCloudItems', () => {
  it('computes sizeRatio 0.75..2.25 from score', () => {
    const items = wordCloudItems([
      { word: 'hi', count: 10, score: 10 },
      { word: 'lo', count: 0, score: 0 },
    ]);
    expect(items[0].sizeRatio).toBeCloseTo(2.25);
    expect(items[1].sizeRatio).toBeCloseTo(0.75);
  });
});
