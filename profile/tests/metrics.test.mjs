import assert from 'node:assert/strict';
import test from 'node:test';
import { computeLanguageShares, computeStreaks } from '../src/metrics.mjs';

test('computeStreaks calculates total, current, and longest runs', () => {
  const days = [
    { date: '2026-12-18', count: 2, level: 1 },
    { date: '2026-12-19', count: 5, level: 3 },
    { date: '2026-12-20', count: 1, level: 1 },
    { date: '2026-12-21', count: 0, level: 0 },
    { date: '2026-12-22', count: 3, level: 2 },
    { date: '2026-12-23', count: 4, level: 3 },
  ];
  const result = computeStreaks(days);
  assert.equal(result.total, 15);
  assert.deepEqual(result.longest, { count: 3, start: '2026-12-18', end: '2026-12-20' });
  assert.deepEqual(result.current, { count: 2, start: '2026-12-22', end: '2026-12-23' });
});

test('computeLanguageShares always sums to 100 and groups overflow into Other', () => {
  const shares = computeLanguageShares({
    TypeScript: 500,
    Python: 333,
    Rust: 167,
    Go: 100,
    CSS: 80,
    HTML: 40,
    Shell: 30,
  });
  assert.equal(shares.length, 6);
  assert.equal(shares.at(-1).name, 'Other');
  assert.equal(
    shares.reduce((sum, item) => sum + item.percent, 0),
    100
  );
});
