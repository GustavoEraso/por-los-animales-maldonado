import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addDaysToDateKey,
  getAgendaNow,
  getTurnoDisplayState,
  getTurnoId,
  isSlotPast,
  isTurnoPublished,
  parseTimeToMinutes,
} from '../src/lib/agendaTime';

test('builds deterministic slot ids and parses times', () => {
  assert.equal(getTurnoId('2026-12-17', '09:30'), '2026-12-17_0930');
  assert.equal(parseTimeToMinutes('08:00'), 480);
  assert.equal(parseTimeToMinutes('23:00'), 1380);
});

test('adds days across month and year boundaries', () => {
  assert.equal(addDaysToDateKey('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysToDateKey('2026-12-17', -90), '2026-09-18');
});

test('detects past slots against the Montevideo clock', () => {
  const now = { fecha: '2026-12-17', minutes: 600 };
  assert.equal(isSlotPast('2026-12-16', '23:00', now), true);
  assert.equal(isSlotPast('2026-12-17', '09:30', now), true);
  assert.equal(isSlotPast('2026-12-17', '11:00', now), false);
  assert.equal(isSlotPast('2026-12-18', '08:00', now), false);
});

test('past reserved slots count as published unless marked nopub', () => {
  const now = { fecha: '2026-12-17', minutes: 600 };
  assert.equal(
    isTurnoPublished({ estado: 'reservado', fecha: '2026-12-16', hora: '20:00' }, now),
    true
  );
  assert.equal(
    isTurnoPublished({ estado: 'nopub', fecha: '2026-12-16', hora: '20:00' }, now),
    false
  );
  assert.equal(
    isTurnoPublished({ estado: 'publicado', fecha: '2026-12-18', hora: '20:00' }, now),
    true
  );
  assert.equal(
    isTurnoPublished({ estado: 'reservado', fecha: '2026-12-18', hora: '20:00' }, now),
    false
  );
});

test('resolves agenda display states', () => {
  const now = { fecha: '2026-12-17', minutes: 600 };
  assert.equal(
    getTurnoDisplayState({ estado: 'reservado', fecha: '2026-12-17', hora: '09:30' }, now),
    'published'
  );
  assert.equal(
    getTurnoDisplayState({ estado: 'nopub', fecha: '2026-12-17', hora: '09:30' }, now),
    'nopub'
  );
  assert.equal(
    getTurnoDisplayState({ estado: 'reservado', fecha: '2026-12-17', hora: '11:00' }, now),
    'pending'
  );
});

test('returns a valid Montevideo clock shape', () => {
  const now = getAgendaNow();
  assert.match(now.fecha, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(now.hora, /^\d{2}:\d{2}$/);
  assert.equal(Number.isFinite(now.minutes), true);
});
