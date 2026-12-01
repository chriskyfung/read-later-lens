/** Tests for `aggregateEntries` — shared word-cloud ranking. */

import { describe, it, expect } from 'vitest';
import { aggregateEntries, resolveWeighting } from './ranking.js';

const plain = (terms) => ({ mode: 'plain', terms });

describe('aggregateEntries tf (default behaviour)', () => {
  it('sorts desc by count and sets score === count', () => {
    const { entries, mode } = aggregateEntries(
      [
        plain([
          ['apple', 3],
          ['banana', 1],
        ]),
        plain([
          ['apple', 2],
          ['cherry', 5],
        ]),
      ],
      'tf',
    );
    expect(mode).toBe('tf');
    expect(entries[0].word).toBe('apple');
    expect(entries[0].count).toBe(5);
    expect(entries[0].score).toBe(5);
    expect(entries[1].word).toBe('cherry');
    expect(entries[1].count).toBe(5);
    for (const e of entries) expect(e.score).toBe(e.count);
  });

  it('caps at 60 entries', () => {
    const docs = Array.from({ length: 70 }, (_, i) =>
      plain([
        [`word${i}`, 1],
        ['common', 1],
      ]),
    );
    const { entries } = aggregateEntries(docs, 'tf');
    expect(entries.length).toBeLessThanOrEqual(60);
    expect(entries.some((e) => e.word === 'common')).toBe(true);
  });
});

describe('aggregateEntries tfidf', () => {
  it('promotes a rare distinctive term above a frequent generic one', () => {
    // 'blockchain' in 2 of 10 docs (high IDF, df>=MIN_DF); 'data' in all 10.
    const docs = [];
    for (let i = 0; i < 8; i++) docs.push(plain([['data', 1]]));
    docs.push(
      plain([
        ['blockchain', 5],
        ['data', 1],
      ]),
    );
    docs.push(
      plain([
        ['blockchain', 5],
        ['data', 1],
      ]),
    );
    const { entries, mode } = aggregateEntries(docs, 'tfidf');
    expect(mode).toBe('tfidf');
    const data = entries.find((e) => e.word === 'data');
    const chain = entries.find((e) => e.word === 'blockchain');
    expect(chain).toBeDefined();
    expect(data).toBeDefined();
    // blockchain: count 10 * idf(log(1+10/3)~1.47) ~ 14.7
    // data:     count 10 * idf(log(1+10/11)~0.65) ~ 6.5
    expect(chain.score).toBeGreaterThan(data.score);
    expect(entries[0].word).toBe('blockchain');
  });

  it('drops terms below MIN_DF under tfidf', () => {
    const docs = [
      plain([
        ['hapax', 100],
        ['common', 1],
      ]),
    ];
    const { entries } = aggregateEntries(docs, 'tfidf');
    expect(entries.find((e) => e.word === 'hapax')).toBeUndefined();
    expect(entries.find((e) => e.word === 'common')).toBeUndefined();
  });

  it('keeps terms meeting MIN_DF under tfidf', () => {
    const docs = [
      plain([
        ['niche', 1],
        ['common', 1],
      ]),
      plain([
        ['niche', 1],
        ['common', 1],
      ]),
    ];
    const { entries } = aggregateEntries(docs, 'tfidf');
    expect(entries.find((e) => e.word === 'niche')).toBeDefined();
  });
});

describe('aggregateEntries auto', () => {
  it('falls back to tf on a tiny corpus', () => {
    const docs = Array.from({ length: 5 }, () => plain([['apple', 1]]));
    const { mode } = aggregateEntries(docs, 'auto');
    expect(mode).toBe('tf');
  });

  it('falls back to tf on a flat vocabulary', () => {
    // Every term in every doc -> idf spread near 0.
    const docs = Array.from({ length: 25 }, () =>
      plain([
        ['apple', 1],
        ['banana', 1],
      ]),
    );
    const { mode } = aggregateEntries(docs, 'auto');
    expect(mode).toBe('tf');
  });

  it('engages tfidf on a large, varied corpus', () => {
    const docs = [];
    for (let i = 0; i < 25; i++) docs.push(plain([['data', 5]]));
    docs.push(plain([['blockchain', 3]]));
    const { mode } = aggregateEntries(docs, 'auto');
    expect(mode).toBe('tfidf');
  });
});

describe('resolveWeighting', () => {
  it('passes tf and tfidf through', () => {
    expect(resolveWeighting('tf', 100, 5)).toBe('tf');
    expect(resolveWeighting('tfidf', 100, 5)).toBe('tfidf');
  });
  it('auto is tf below MIN_AUTO_N regardless of spread', () => {
    expect(resolveWeighting('auto', 5, 5)).toBe('tf');
  });
});
