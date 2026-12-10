const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const sandbox = vm.createContext({window:{}, RTProfiles:{validId:s => /^[a-z0-9-]+$/.test(s)}});
const source = name => fs.readFileSync(require.resolve('../'+name), 'utf8');
vm.runInContext(source('editais.js'), sandbox);
sandbox.RTEditais = sandbox.window.RTEditais;
const A = vm.runInContext(source('agenda.js')+';RTAgenda',sandbox);
const i = {id:'iprejun'}, c = {id:'camara',editalId:'carapicuiba-cmc-02-2026'};
const input = {week:'2026-12-07',today:'2026-12-07',profiles:[i,c],weekdays:[0,1,2,3,4],minutes:90,time:'07:30',existing:[]};

test('Segunda e domingo locais e virada de ano', () => {
  assert.equal(A.monday('2027-01-03'),'2026-12-28');
  assert.equal(A.dates('2026-12-28')[6],'2027-01-03');
  assert.equal(A.shift('2028-02-28',1),'2028-02-29');
});

test('Equilibra blocos, começa pela prova mais próxima e usa apenas o edital do perfil', () => {
  const blocks=A.suggest(input);
  assert.equal(blocks.length,5);
  assert.equal(Array.from(blocks,b=>b.profileId).join(','),'camara,iprejun,camara,iprejun,camara');
  for(const b of blocks) {
    assert.ok(A.validBlock(b));
    const rule=sandbox.RTEditais.forProfile(b.profileId===i.id ? i : c);
    assert.ok(rule.sections.some(s => s.topics.some(t => b.topic===s.label+' · '+t)));
  }
  assert.equal(A.suggest({...input,existing:blocks}).length,0);
});

test('Respeita o passado, dias já ocupados, seleção de dias e data de prova', () => {
  const sample=A.suggest(input)[2];
  const options={...input,today:'2026-12-09',existing:[sample],profiles:[{...c,date:'2026-12-11'}]};
  const blocks=A.suggest(options);
  assert.equal(blocks.length,1);
  assert.equal(blocks[0].date,'2026-12-10');
  assert.equal(A.suggest({...input,profiles:[]}).length,0);
});

test('Prazos em intervalos aparecem nos dois dias só para perfis cadastrados', () => {
  for(const date of ['2026-12-10','2026-12-11']) {
    assert.equal(A.deadlines([c,i],date)[0].profile.id,'camara');
    assert.equal(A.deadlines([i],date).length,0);
  }
  assert.equal(A.deadlines([{id:'outro',date:'2026-12-10'}],'2026-12-10')[0].label,'Prova · data do perfil');
});

test('Recusa horários, datas e durações inválidos antes de importar', () => {
  const block=A.suggest(input)[0];
  for(const invalid of [{date:'2026-02-31'},{date:''},{time:'24:00'},{minutes:0},{topic:' '},{done:1}])
    assert.ok(!A.validBlock({...block,...invalid}));
});
