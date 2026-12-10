const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const load = name => fs.readFileSync(require.resolve('../'+name),'utf8');
const perf = vm.runInNewContext(load('agenda.js')+load('desempenho.js')+';RTPerformance');
const now = new Date('2026-12-10T12:00:00Z').getTime();
function attempt(id,answers,finishedAt=now) { return {id,answers,finishedAt}; }
const pack = {title:'Semanal',questions:['B','A','A','A'].map(answer=>({answer,cat:'Português'}))};
const saved = {packs:{p:pack},attempts:{p:[attempt('a',{0:'B',1:'A',2:'C'}),attempt('a',{}),attempt('b',{},null)]}};
const profile = (name,rows) => ({name,rows,reviewDays:[],blocks:[]});

test('Deduplica por prova, exclui o parcial e classifica os brancos', () => {
  const rows=perf.weekly('iprejun',saved);
  assert.equal(rows.length,1);
  assert.equal(rows[0].hits,2);
  assert.equal(rows[0].blanks,1);
  assert.equal(rows[0].areas[0].name,'Língua Portuguesa');
  assert.equal(perf.weekly('camara',saved).length,0);
});

test('Diagnóstico aceita índice zero como acerto e considera somente sessões concluídas', () => {
  const rows=perf.diagnostic({sessions:[attempt(1,[0,null]),attempt(2,[1],null)]},[[{answer:0},{answer:2}]]);
  assert.equal(rows.length,1);
  assert.equal(rows[0].hits,1);
  assert.equal(rows[0].blanks,1);
});

test('Provas oficiais usam o número da questão e contam uma vez a cópia em current', () => {
  const finished=attempt('a',{1:'C'});
  const rows=perf.official({current:{sbc:finished},attempts:{sbc:[finished]}},{sbc:{name:'SBC',questions:[{n:1,answer:'C'}]}});
  assert.equal(rows.length,1);
  assert.equal(rows[0].hits,1);
});

test('Integra acertos por questão e aplica o mesmo período a revisões e blocos', () => {
  const one=profile('IPREJUN',perf.weekly('iprejun',saved));
  const two=profile('Câmara',[perf.diagnostic({sessions:[attempt('b',[1])]},[[{answer:1}]])[0]]);
  one.reviewDays=['2026-12-01','2026-12-10'];
  two.blocks=[{date:'2026-12-09',done:true},{date:'2026-12-11',done:false}];
  const s=perf.summarize([one,two],'2026-12-04','2026-12-10');
  assert.equal(s.hits/s.total,.6);
  assert.equal(s.weeks.length,1);
  assert.equal(s.rows.length,2);
  assert.equal(s.reviews,1);
  assert.equal(s.planned,1);
  assert.equal(s.done,1);
  assert.equal(perf.summarize([one,two],null,'2026-12-01').rows.length,0);
});
