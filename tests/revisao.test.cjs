const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {collect} = vm.runInNewContext(fs.readFileSync(require.resolve('../revisao.js'), 'utf8') + '; RTReview');
const question = {topic:'DNS', q:'Qual serviço resolve nomes?', options:['DNS','DHCP','IP','TCP'], answer:'A', why:'Resolução de nomes.'};
const pack = {title:'Treino', questions:[question]};
const failed = {id:'um', finishedAt:10, answers:{0:'B'}};
const weekly = {packs:{p:pack}, attempts:{p:[failed, failed, {...failed,id:'dois'}, {...failed,id:'aberta',finishedAt:null},
  {...failed,id:'acerto',answers:{0:'A'}}, {...failed,id:'branco',answers:{}}]}};
const catalog = [{front:'O que é DNS?',back:'Sistema de nomes.',topic:'DNS'}];

test('Erros repetidos priorizam o tema mantendo apenas um cartão por conteúdo', () => {
  const [topic] = collect('iprejun',weekly,null,[],null,{},catalog);
  assert.equal(topic.errors,2);
  assert.equal(topic.cards.size,2);
  assert.equal([...topic.sources].join(),'Treino');
});

test('Carapicuíba só lê os pacotes associados ao perfil e reutiliza o conteúdo comum', () => {
  const diag = {sessions:[{finishedAt:1,answers:[0]}]};
  const bank = [[{topic:'Privado',answer:1}]];
  assert.equal(collect('carapicuiba',weekly,diag,bank,null,{},catalog).length,0);
  const own = {...weekly,packs:{p:{...pack,profileId:'carapicuiba'}}};
  assert.equal(collect('carapicuiba',own,diag,bank,null,{},catalog)[0].cards.size,2);
});

test('Preserva o gabarito dos diagnósticos e considera as provas oficiais arquivadas uma vez', () => {
  const s = {finishedAt:1,answers:[0]};
  const q = {topic:'DNS',q:'Diagnóstico',answer:1,options:['a','b'],why:'explicação'};
  const exam = {sbc:{name:'SBC',questions:[{n:1,topic:'DNS',answer:'B'}]}};
  const archived = {finishedAt:2,answers:{1:'A'}};
  const official = {attempts:{sbc:[archived,archived]},current:{sbc:archived}};
  const [locked] = collect('iprejun',null,{sessions:[s,null,null]},[[q]],official,exam,[]);
  assert.equal(locked.errors,2);
  assert.equal(locked.cards.size,0);
  const [ready] = collect('iprejun',null,{sessions:[s,s,s]},[[q]],official,exam,[]);
  assert.equal(ready.cards.size,1);
});
