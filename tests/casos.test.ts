import assert from 'node:assert/strict';
import test from 'node:test';
import { deriveCaseStage, isCaseStageOpen } from '../src/lib/casos';
import type { Animal, PrivateInfoType } from '../src/types';

const baseAnimal: Animal = {
  id: 'animal-1',
  name: 'Luna',
  gender: 'hembra',
  species: 'perro',
  images: [],
  description: '',
  aproxBirthDate: 0,
  lifeStage: 'adulto',
  size: 'mediano',
  compatibility: { dogs: 'si', cats: 'no_se', kids: 'no_se' },
  isSterilized: 'no',
  isVisible: false,
  status: 'protectora',
  waitingSince: 0,
};

const basePrivateInfo: PrivateInfoType = {
  id: 'animal-1',
  name: 'Luna',
};

test('derives case stages from legacy animal fields', () => {
  assert.equal(deriveCaseStage(baseAnimal, basePrivateInfo), 'rescatado');
  assert.equal(
    deriveCaseStage({ ...baseAnimal, status: 'transitorio' }, basePrivateInfo),
    'transito'
  );
  assert.equal(deriveCaseStage({ ...baseAnimal, status: 'adoptado' }, basePrivateInfo), 'adoptado');
  assert.equal(deriveCaseStage({ ...baseAnimal, status: 'fallecido' }, basePrivateInfo), 'baja');
  assert.equal(
    deriveCaseStage(
      { ...baseAnimal, status: 'adoptado' },
      { ...basePrivateInfo, caseStage: 'adopcion' }
    ),
    'adopcion'
  );
});

test('knows which stages are open', () => {
  assert.equal(isCaseStageOpen('rescatado'), true);
  assert.equal(isCaseStageOpen('veterinaria'), true);
  assert.equal(isCaseStageOpen('transito'), true);
  assert.equal(isCaseStageOpen('adopcion'), true);
  assert.equal(isCaseStageOpen('adoptado'), false);
  assert.equal(isCaseStageOpen('baja'), false);
});
