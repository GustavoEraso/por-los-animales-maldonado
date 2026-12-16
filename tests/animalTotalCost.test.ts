import assert from 'node:assert/strict';
import test from 'node:test';
import { formatTotalCost, normalizeTotalCost } from '../src/lib/animalTotalCost';

test('normalizes numeric total costs and rejects unusable values', () => {
  assert.equal(normalizeTotalCost(1500), 1500);
  assert.equal(normalizeTotalCost('1500'), 1500);
  assert.equal(normalizeTotalCost(''), null);
  assert.equal(normalizeTotalCost('not-a-number'), null);
  assert.equal(normalizeTotalCost(Number.NaN), null);
  assert.equal(normalizeTotalCost(Number.POSITIVE_INFINITY), null);
  assert.equal(normalizeTotalCost(undefined), null);
  assert.equal(normalizeTotalCost(null), null);
});

test('formats total costs with the Uruguayan currency style', () => {
  assert.equal(formatTotalCost(1500), '$1.500');
});
