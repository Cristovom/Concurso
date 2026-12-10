const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'editais.js'), 'utf8'), {window});
const editais = window.RTEditais;
const iprejun = editais.get('iprejun-2026');
const carapicuiba = editais.get('carapicuiba-cmc-02-2026');
const iprejunPack = require('../packs/semana-01.json');
const carapicuibaPack = require('../packs/carapicuiba-01.json');

function gradeWith(rule, pack, countForEachSection) {
  const selected = {};
  rule.sections.forEach((section, index) => {
    pack.questions
      .map((question, position) => [question, position])
      .filter(([question]) => section.names.includes(question.cat))
      .slice(0, countForEachSection[index])
      .forEach(([question, position]) => { selected[position] = question.answer; });
  });
  return editais.grade(rule, pack.questions, selected);
}

test('Cada pacote completo segue apenas a própria matriz', () => {
  assert.equal(editais.matches(iprejun, iprejunPack.questions), true);
  assert.equal(editais.matches(carapicuiba, carapicuibaPack.questions), true);
  assert.equal(editais.matches(iprejun, carapicuibaPack.questions), false);
  assert.equal(editais.matches(carapicuiba, iprejunPack.questions), false);
  assert.equal(editais.grade(carapicuiba, carapicuibaPack.questions.slice(1), {}), null);
});

test('A Vunesp exige 50 pontos e pelo menos um acerto em Conhecimentos Específicos', () => {
  const zeroSpecific = gradeWith(iprejun, iprejunPack, [10, 10, 5, 0]);
  assert.equal(zeroSpecific.total, 50);
  assert.equal(zeroSpecific.passed, false);

  const passing = gradeWith(iprejun, iprejunPack, [10, 9, 5, 1]);
  assert.equal(passing.total, 50);
  assert.equal(passing.passed, true);

  const below = gradeWith(iprejun, iprejunPack, [10, 8, 5, 1]);
  assert.equal(below.total, 48);
  assert.equal(below.passed, false);
});

test('O ISET aplica os pesos e cada mínimo por disciplina', () => {
  const passing = gradeWith(carapicuiba, carapicuibaPack, [5, 3, 3, 10]);
  assert.equal(passing.total, 52);
  assert.equal(passing.passed, true);
  assert.equal(passing.max, 100);

  const belowLogic = gradeWith(carapicuiba, carapicuibaPack, [10, 2, 5, 20]);
  assert.equal(belowLogic.total, 94);
  assert.equal(belowLogic.sections[1].points, 4);
  assert.equal(belowLogic.sections[1].min, 5);
  assert.equal(belowLogic.passed, false);

  const zeroMunicipal = gradeWith(carapicuiba, carapicuibaPack, [10, 5, 0, 20]);
  assert.equal(zeroMunicipal.total, 90);
  assert.equal(zeroMunicipal.passed, false);
});

test('Um perfil existente pode vincular o edital sem trocar o ID local', () => {
  const profile = {id: 'c-existente', editalId: carapicuiba.id};
  assert.equal(editais.forProfile(profile), carapicuiba);
  assert.equal(profile.id, 'c-existente');
  assert.equal(editais.forProfile({id: 'iprejun'}), iprejun);
  assert.equal(editais.forProfile({id: 'trf'}), null);
});
