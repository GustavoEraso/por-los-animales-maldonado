import assert from 'node:assert/strict';
import test from 'node:test';
import { STALE_EVALUATION_THRESHOLD_MS, hasStaleEvaluation } from '../src/lib/evaluation/state';

const NOW_MS = Date.parse('2026-01-01T12:00:00.000Z');

const isoTimestamp = (offsetMs: number): string => new Date(NOW_MS + offsetMs).toISOString();

test('does not flag evaluations that are not running', () => {
  assert.equal(
    hasStaleEvaluation(
      {
        evaluationState: 'completed',
        evaluationStartedAt: isoTimestamp(-60 * 60 * 1000),
        createdAt: isoTimestamp(-60 * 60 * 1000),
      },
      NOW_MS
    ),
    false
  );

  assert.equal(
    hasStaleEvaluation(
      {
        evaluationState: 'failed',
        createdAt: isoTimestamp(-60 * 60 * 1000),
      },
      NOW_MS
    ),
    false
  );
});

test('does not flag a recently started evaluation', () => {
  assert.equal(
    hasStaleEvaluation(
      {
        evaluationState: 'running',
        evaluationStartedAt: isoTimestamp(-30 * 1000),
        createdAt: isoTimestamp(-30 * 1000),
      },
      NOW_MS
    ),
    false
  );
});

test('flags a running evaluation older than the threshold', () => {
  assert.equal(
    hasStaleEvaluation(
      {
        evaluationState: 'running',
        evaluationStartedAt: isoTimestamp(-(STALE_EVALUATION_THRESHOLD_MS + 1000)),
        createdAt: isoTimestamp(-(STALE_EVALUATION_THRESHOLD_MS + 1000)),
      },
      NOW_MS
    ),
    true
  );
});

test('falls back to createdAt for legacy records', () => {
  assert.equal(
    hasStaleEvaluation(
      {
        evaluationState: 'running',
        createdAt: isoTimestamp(-(STALE_EVALUATION_THRESHOLD_MS + 1000)),
      },
      NOW_MS
    ),
    true
  );
});

test('prefers evaluationStartedAt over createdAt', () => {
  assert.equal(
    hasStaleEvaluation(
      {
        evaluationState: 'running',
        evaluationStartedAt: isoTimestamp(-10 * 1000),
        createdAt: isoTimestamp(-60 * 60 * 1000),
      },
      NOW_MS
    ),
    false
  );
});

test('flags running evaluations with an invalid timestamp', () => {
  assert.equal(
    hasStaleEvaluation(
      {
        evaluationState: 'running',
        evaluationStartedAt: 'not-a-date',
        createdAt: isoTimestamp(-5000),
      },
      NOW_MS
    ),
    true
  );
});
