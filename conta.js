'use strict';
const el=id=>document.getElementById(id);
const account=RTSpace.session();
const localhost=['localhost','127.0.0.1'].includes(location.hostname);
const api=window.RT_API_ORIGIN || (localhost ? 'http://127.0.0.1:8766' : '');
const metaKey=prefix=>'rt2-sync/'+prefix;
const previousKey=account && 'rt2-previous/'+account.id;
const note=text=>{el('msg').textContent=text;};
const headOf=list=>list[0]?.revision || 0;
let busy=false;
function reload(message) {
  sessionStorage.setItem('rt2-notice',message);
  location.replace('./conta.html');
}
async function request(path,method='GET',data=null,auth=true) {
  if (!api) throw Error('A API de contas ainda não foi configurada neste endereço.');
  const origin=new URL(api);
  if (origin.origin!==api || (origin.protocol!=='https:' && !(localhost && ['localhost','127.0.0.1'].includes(origin.hostname))))
    throw Error('Configure uma origem HTTPS para a API.');
  const headers={};
  if (auth) {
    if (!account || api!==account.api) throw Error('Entre novamente na conta deste servidor.');
    headers.Authorization='Bearer '+account.token;
  }
  if (data!==null) headers['Content-Type']='application/json';
  let response;
  try {
    response=await fetch(api+'/api/'+path,{method,headers,body:data===null ? undefined : JSON.stringify(data),
      credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(45000)});
  } catch { throw Error('API indisponível. O estudo permanece salvo neste navegador.'); }
  if (!response.ok) {
    const detail=(await response.json().catch(()=>({}))).detail;
    throw Error(typeof detail==='string' ? detail : 'Falha no servidor ('+response.status+').');
  }
  return response.json();
}
async function run(fn,exclusive=false) {
  if (busy) return;
  busy=true; el('msg').setAttribute('aria-busy','true');note('Processando…');
  try {
    if (exclusive) {
      if (!navigator.locks) throw Error('A transferência precisa de um navegador com Web Locks em HTTPS ou localhost.');
      await navigator.locks.request('rt2-study',{ifAvailable:true},async lock=>{
        if (RTSpace.current!==RTSpace.scope()) return location.reload();
        if (!lock) throw Error('Feche as outras abas de estudo do Revisa TI neste navegador e tente novamente.');
        await fn();
      });
    } else await fn();
  } catch (e) { note(e.message || 'Falha na operação.'); }
  finally { busy=false;el('msg').removeAttribute('aria-busy'); }
}
function meta() { return JSON.parse(localStorage.getItem(metaKey(RTSpace.current)) || '{"revision":0,"hash":null}'); }
function remember(prefix,revision,hash) {
  localStorage.setItem(metaKey(prefix),JSON.stringify({revision,hash}));
}
async function install(snapshot,revision,message,claim=false) {
  const prior=localStorage.getItem(RTSpace.pointer(account.id)) || 'initial';
  const stage=await RTBackup.stage(account,snapshot);
  const previous=localStorage.getItem(previousKey);
  const owner=localStorage.getItem(RTSpace.claimKey);
  try {
    remember(stage.prefix,revision,await RTBackup.digest(snapshot));
    localStorage.setItem(previousKey,prior);
    if (claim) localStorage.setItem(RTSpace.claimKey,account.id);
    localStorage.setItem(RTSpace.pointer(account.id),stage.gen);
  } catch (error) {
    RTBackup.discardStage(stage.prefix,snapshot);
    localStorage.removeItem(metaKey(stage.prefix));
    if (claim && !owner) localStorage.removeItem(RTSpace.claimKey);
    if (!previous) localStorage.removeItem(previousKey);
    else localStorage.setItem(previousKey,previous);
    throw error;
  }
  reload(message);
}
async function sync() {
  const local=await RTBackup.capture(RTSpace.current);
  const hash=await RTBackup.digest(local), base=meta();
  const head=headOf(await request('backups'));
  if (!head && base.revision) throw Error('A versão conhecida está ausente no servidor. Confira a conta e o endereço configurado.');
  if (head===base.revision) {
    if ((!head && RTBackup.empty(local)) || (head && hash===base.hash)) return note('Tudo em dia. Nenhuma versão nova.');
    const saved=await request('backups','POST',{parent:head,snapshot:local});
    remember(RTSpace.current,saved.revision,hash);return reload('Backup salvo na conta.');
  }
  const remote=(await request('backups/'+head)).snapshot;
  if (await RTBackup.digest(remote)===hash) {
    remember(RTSpace.current,head,hash);return reload('Os dispositivos já têm a mesma cópia.');
  }
  if ((base.revision===0 && RTBackup.empty(local)) || hash===base.hash) {
    return install(remote,head,'Versão '+head+' recuperada neste dispositivo.');
  }
  await versions();
  el('online').querySelector('details').open=true;
  note('Os dois dispositivos têm alterações. Baixe o backup local e escolha recuperar a versão da conta ou enviar sua cópia local como nova versão. Ambas podem ser guardadas no histórico.');
}
async function versions() {
  const rows=await request('backups');
  el('versions').replaceChildren(...rows.map(r=>new Option('Versão '+r.revision+' · '+new Date(r.created*1000).toLocaleString('pt-BR'),r.revision)));
  note(rows.length ? rows.length+' versão(ões) na conta.' : 'A conta ainda não tem backups.');
}
el('access').onsubmit=e=>{
  e.preventDefault();
  const action=e.submitter?.value || 'login';
  run(async()=>{
    const s=await request(action,'POST',{name:el('name').value.trim(),password:el('password').value},false);
    sessionStorage.setItem(RTSpace.tokenKey,JSON.stringify({...s,api}));
    reload('Conta aberta. Use Sincronizar agora para conferir a cópia da conta.');
  });
};
el('identity').textContent=account ? 'Conta nesta aba · '+account.name : 'Modo local neste navegador';
el('signin').hidden=!!account; el('online').hidden=el('private').hidden=!account;
const owner=localStorage.getItem(RTSpace.claimKey);
el('legacy').hidden=!account || !!owner && owner!==account.id;
el('undo').hidden=!account || !localStorage.getItem(previousKey);
if (!api) { el('access').hidden=true; el('setup').textContent='O administrador precisa conectar a API para ativar as contas. O backup integral está disponível abaixo.'; }
if (account) {
  const m=meta();
  el('last').textContent=m.revision ? 'Versão de referência deste dispositivo: '+m.revision : 'Primeira sincronização pendente.';
}
note(sessionStorage.getItem('rt2-notice') || '');sessionStorage.removeItem('rt2-notice');
el('export').onclick=()=>run(async()=>{
  RTBackup.download(await RTBackup.capture(RTSpace.current),'Revisa_TI_backup_integral.json');
  note('Backup preparado. Confira o arquivo baixado.');
},true);
el('logout').onclick=()=>run(async()=>{
  let revoked=true;
  try { await request('logout','POST'); } catch { revoked=false; }
  sessionStorage.removeItem(RTSpace.tokenKey);reload(revoked?'Sessão encerrada.':'Sessão encerrada nesta aba. A revogação no servidor depende da expiração do token.');
});
el('sync').onclick=()=>run(sync,true);
el('list').onclick=()=>run(versions);
el('restore').onclick=()=>run(async()=>{
  const revision=Number(el('versions').value);
  if (!revision) throw Error('Carregue e selecione uma versão.');
  if (!confirm('Abrir a versão '+revision+' neste dispositivo? Sua cópia atual poderá ser recuperada em Voltar à cópia local anterior.')) return note('Operação cancelada.');
  const data=await request('backups/'+revision);
  await install(data.snapshot,revision,'Versão '+revision+' recuperada.');
},true);
el('publish').onclick=()=>run(async()=>{
  const local=await RTBackup.capture(RTSpace.current);
  if (RTBackup.empty(local)) throw Error('O espaço desta conta está vazio.');
  const head=headOf(await request('backups'));
  if (!confirm('Guardar a cópia local depois da versão '+head+'? As versões anteriores continuarão disponíveis.')) return note('Envio cancelado.');
  const saved=await request('backups','POST',{parent:head,snapshot:local});
  remember(RTSpace.current,saved.revision,await RTBackup.digest(local));reload('Cópia local guardada na conta.');
},true);
el('file').onchange=e=>run(async()=>{
  const file=e.target.files[0];e.target.value='';
  if (!file) return;
  const s=RTBackup.validate(JSON.parse(await file.text()));
  if (RTBackup.empty(s)) throw Error('O arquivo está vazio.');
  if (!confirm('Recuperar este arquivo na conta '+account.name+'? A cópia atual ficará disponível para voltar.')) return note('Recuperação cancelada.');
  await install(s,0,'Arquivo recuperado no dispositivo. Sincronize para guardar na conta.');
},true);
el('adopt').onclick=()=>run(async()=>{
  const claimed=localStorage.getItem(RTSpace.claimKey);
  if (claimed && claimed!==account.id) throw Error('O histórico anterior já foi associado a outra conta.');
  if (!RTBackup.empty(await RTBackup.capture(RTSpace.current))) throw Error('Esta conta já tem dados neste dispositivo. Exporte o histórico pelo seu espaço de origem antes de escolher uma cópia.');
  const legacy=await RTBackup.capture('');
  if (RTBackup.empty(legacy)) return note('Nenhum histórico anterior encontrado neste navegador.');
  if (!confirm('Associar o histórico anterior deste navegador à conta '+account.name+'? O modo visitante passará a abrir um espaço vazio.')) return note('Associação cancelada.');
  await install(legacy,0,'Histórico copiado. Use Sincronizar agora para guardá-lo na conta.',true);
},true);
el('undo').onclick=()=>run(async()=>{
  const prior=localStorage.getItem(previousKey);
  if (!prior || !confirm('Voltar à cópia local anterior desta conta?')) return note('Operação cancelada.');
  const current=localStorage.getItem(RTSpace.pointer(account.id)) || 'initial';
  localStorage.setItem(previousKey,current);localStorage.setItem(RTSpace.pointer(account.id),prior);
  reload('Cópia local anterior aberta.');
},true);
