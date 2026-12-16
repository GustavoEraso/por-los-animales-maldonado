import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getContactDisplay,
  getFollowupDateState,
  getSterilizationDisplay,
  getVaccinationDisplay,
} from '../src/app/plam-admin/seguimientos/followupPresentation';
import type { AdoptedAnimalFollowup } from '../src/lib/data/seguimientos';

const NOW = Date.parse('2026-01-01T12:00:00.000Z');
const DAY_MS = 24 * 60 * 60 * 1000;

const makeFollowup = (overrides: Partial<AdoptedAnimalFollowup> = {}): AdoptedAnimalFollowup => ({
  animalId: 'animal-1',
  animalName: 'Luna',
  newName: '',
  animalSpecies: 'perro',
  animalImageUrl: '',
  isSterilized: 'no',
  caseManager: [],
  followUpManager: [],
  contactName: '',
  contacts: [],
  address: '',
  notes: [],
  vaccinations: [],
  nextFollowUpDate: 0,
  adoptionDate: 0,
  lastFollowUpNote: '',
  lastFollowUpDate: 0,
  sterilizationDate: 0,
  followUpStatus: 'active',
  litterName: '',
  litterId: '',
  ...overrides,
});

test('resolves the follow-up date state', () => {
  assert.equal(getFollowupDateState(makeFollowup(), NOW), 'none');
  assert.equal(
    getFollowupDateState(makeFollowup({ nextFollowUpDate: NOW + 10 * DAY_MS }), NOW),
    'ok'
  );
  assert.equal(
    getFollowupDateState(makeFollowup({ nextFollowUpDate: NOW + 3 * DAY_MS }), NOW),
    'soon'
  );
  assert.equal(
    getFollowupDateState(makeFollowup({ nextFollowUpDate: NOW - DAY_MS }), NOW),
    'overdue'
  );
  assert.equal(
    getFollowupDateState(
      makeFollowup({ nextFollowUpDate: NOW - DAY_MS, followUpStatus: 'closed' }),
      NOW
    ),
    'closed'
  );
});

test('builds sterilization and vaccination badges', () => {
  assert.deepEqual(getSterilizationDisplay('si'), {
    label: 'Sí',
    className: 'bg-green-forest/15 text-ink',
  });
  assert.deepEqual(getSterilizationDisplay('no'), {
    label: 'No',
    className: 'bg-signal/15 text-signal',
  });
  assert.deepEqual(getSterilizationDisplay('no_se'), {
    label: '?',
    className: 'bg-paper text-ink/70',
  });

  assert.deepEqual(getVaccinationDisplay([]), {
    label: 'No',
    className: 'bg-paper text-ink/70',
  });
  assert.deepEqual(getVaccinationDisplay([{ date: NOW, vaccine: 'Antirrábica' }]), {
    label: 'Sí (1)',
    className: 'bg-sun/25 text-ink',
  });
});

test('normalizes phone, email and other contacts', () => {
  const phone = getContactDisplay({ type: 'celular', value: '099 123 456', label: 'Cel.' });
  assert.equal(phone.isPhone, true);
  assert.equal(phone.copyValue, '099123456');
  assert.equal(phone.href, 'https://wa.me/099123456');

  const email = getContactDisplay({
    type: 'email',
    value: 'maria@example.com',
    label: 'Email',
  });
  assert.equal(email.isEmail, true);
  assert.equal(email.href, 'mailto:maria@example.com');

  const other = getContactDisplay({ type: 'other', value: 'Vecina', label: 'Ref.' });
  assert.equal(other.href, null);
  assert.equal(other.label, 'Ref.');
});
