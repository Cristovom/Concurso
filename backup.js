const RTBackup = (() => {
  const plain = x => x && typeof x === 'object' && !Array.isArray(x);
  function validate(s) {
    if (s?.schema !== 'revisati-full-v1' || !plain(s.values) || !plain(s.flash)) throw Error('Formato de backup inválido.');
    for (const [key,raw] of Object.entries(s.values)) {
      if (!RTSpace.allowed(key) || typeof raw !== 'string') throw Error('Chave de estudo inválida.');
      if (key === 'revisati-active-profile-v1') {
        if (!RTProfiles.validId(raw)) throw Error('Perfil ativo inválido.');
      } else {
        const data=JSON.parse(raw);
        if (key==='revisati-profiles-v1') {
          if (!Array.isArray(data) || data.some(p=>!RTProfiles.validId(p?.id) || !p?.name?.trim())) throw Error('Cadastros inválidos.');
        } else if (key.startsWith('revisati-materials-v1')) {
          if (!Array.isArray(data)) throw Error('Referências inválidas.');
        } else if (!plain(data)) throw Error('Dados inválidos em '+key);
        if (key==='iprejun-training-v1' && (!Array.isArray(data.sessions) || data.sessions.length!==3)) throw Error('Diagnósticos inválidos.');
        if (key.startsWith('revisati-weekly-v1') && (!plain(data.packs) || !plain(data.attempts))) throw Error('Simulados inválidos.');
        if (key==='revisati-oficiais-v1' && (!plain(data.current) || !plain(data.attempts))) throw Error('Provas inválidas.');
        if (key.startsWith('revisati_iprejun_2027') && ![data.cards,data.logs,data.decks].every(Array.isArray)) throw Error('Cópia de cartões inválida.');
      }
    }
    for (const [id,value] of Object.entries(s.flash)) {
      if (!RTProfiles.validId(id) || !Array.isArray(value?.cards) || !Array.isArray(value.decks) || !Array.isArray(value.logs))
        throw Error('Flashcards inválidos.');
    }
    return s;
  }
  async function capture(scope) {
    const values=Object.fromEntries(RTSpace.keys(scope).map(k=>[k,localStorage.getItem(scope+k)]));
    const profiles=JSON.parse(values['revisati-profiles-v1'] || '[]');
    const ids=new Set(['iprejun','trf',...profiles.map(p=>p.id)]);
    for (const k of Object.keys(values)) if (k.includes('::')) ids.add(k.split('::')[1]);
    if (indexedDBAvailable() && indexedDB.databases) {
      for (const {name} of await indexedDB.databases()) {
        const prefix=scope+'revisati-concurso-db-';
        if (name?.startsWith(prefix)) ids.add(name.slice(prefix.length));
      }
    }
    const flash=Object.create(null);
    for (const id of [...ids].sort()) {
      if (!RTProfiles.validId(id)) throw Error('Identificador de concurso inválido.');
      const state=await RTProfiles.flashSnapshot(id,scope);
      if (state) flash[id]=state;
    }
    return validate({schema:'revisati-full-v1',values,flash});
  }
  function indexedDBAvailable() { return !!window.indexedDB; }
  function writeFlash(id,scope,value) {
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open(RTProfiles.db(id,scope),1);
      req.onupgradeneeded=()=>req.result.createObjectStore('state');
      req.onerror=req.onblocked=()=>reject(Error('Falha ao abrir os flashcards no dispositivo.'));
      req.onsuccess=()=>{
        const db=req.result;
        const tx=db.transaction('state','readwrite');
        tx.objectStore('state').put(value,'main');
        tx.oncomplete=()=>{db.close();resolve();};
        tx.onabort=()=>{db.close();reject(tx.error);};
      };
    });
  }
  // A failed import cannot expose a half-restored workspace. Swap the pointer only after verification.
  function discardStage(prefix,snapshot) {
    for (const k of RTSpace.keys(prefix)) localStorage.removeItem(prefix+k);
    for (const id of Object.keys(snapshot.flash)) if (indexedDBAvailable()) indexedDB.deleteDatabase(RTProfiles.db(id,prefix));
  }
  async function stage(account,snapshot) {
    validate(snapshot);
    const gen=crypto.randomUUID(), prefix='rt2/'+account.id+'/'+gen+'/';
    try {
      for (const [k,v] of Object.entries(snapshot.values)) localStorage.setItem(prefix+k,v);
      for (const [id,state] of Object.entries(snapshot.flash)) await writeFlash(id,prefix,state);
      if (await digest(await capture(prefix)) !== await digest(snapshot)) throw Error('Falha ao verificar a restauração.');
      return {gen,prefix};
    } catch (error) {
      discardStage(prefix,snapshot);
      throw error;
    }
  }
  // Stable fingerprints across Python serialization and IndexedDB property order.
  function ordered(value) {
    if (Array.isArray(value)) return value.map(ordered);
    if (plain(value)) return Object.fromEntries(Object.keys(value).sort().map(k=>[k,ordered(value[k])]));
    return value;
  }
  async function digest(value) {
    const bytes=new TextEncoder().encode(JSON.stringify(ordered(value)));
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  }
  const empty=s=>!Object.keys(s.values).length && !Object.keys(s.flash).length;
  function download(s,name) {
    const url=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}));
    const a=Object.assign(document.createElement('a'),{href:url,download:name});
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  return {capture,stage,discardStage,empty,digest,download,validate};
})();
