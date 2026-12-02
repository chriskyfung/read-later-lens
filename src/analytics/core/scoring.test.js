/** Tests for `idfFromDf` — the single source of the TF-IDF formula. */

import { describe, it, expect } from 'vitest';
import { idfFromDf } from './scoring.js';

describe('idfFromDf', () => {
  it('implements log(1 + N / (1 + df))', () => {
    // N=10, df=0 -> log(1 + 10/1) = log(11)
    expect(idfFromDf(0, 10)).toBeCloseTo(Math.log(11));
    // N=10, df=9 -> log(1 + 10/10) = log(2)
    expect(idfFromDf(9, 10)).toBeCloseTo(Math.log(2));
  });

  it('rises with N and falls with df', () => {
    // More documents => higher IDF for the same df.
    expect(idfFromDf(1, 100)).toBeGreaterThan(idfFromDf(1, 10));
    // More documents containing the term => lower IDF for the same N.
    expect(idfFromDf(9, 10)).toBeLessThan(idfFromDf(1, 10));
  });

  it('is strictly positive', () => {
    expect(idfFromDf(0, 1)).toBeGreaterThan(0);
    expect(idfFromDf(100, 1000)).toBeGreaterThan(0);
  });
});
