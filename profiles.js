/* The legacy IPREJUN and TRF storage identifiers remain stable. */
(() => {
  'use strict';

  const key = 'revisati-profiles-v1';
  const activeKey = 'revisati-active-profile-v1';
  const legacy = [
    {id: 'iprejun', catalogId: 'iprejun-2026', name: 'IPREJUN', role: 'Analista de Planejamento, Gestão e Orçamento — Informática', board: 'VUNESP', date: '2027-02-21', area: 'ti', status: 'Em preparação'},
    {id: 'trf', name: 'TRF', role: 'TI — cargo e região a definir', board: '', date: '', area: 'tribunais', status: 'Planejamento'},
  ];
  const recovered = new Set();
  let initialization;

  const validId = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
  const ls = (base, id) => id === 'iprejun' ? base : base + '::' + id;
  const db = (id,scope=RTSpace.current) => scope + (id === 'iprejun' ? 'revisati-iprejun-db' : 'revisati-concurso-db-' + id);
  const url = (page, id) => './' + page + (id ? '?profile=' + encodeURIComponent(id) : '');

  function read(key) {
    try { return RTSpace.store.getItem(key); }
    catch { return null; }
  }

  function savedProfiles() {
    try {
      const profiles = JSON.parse(read(key));
      return Array.isArray(profiles)
        ? profiles.filter(p => p && validId(p.id) && typeof p.name === 'string' && p.name.trim())
        : [];
    } catch { return []; }
  }

  function hasLegacyLocalData(id) {
    if (read(activeKey) === id) return true;
    const keys = ['revisati-weekly-v1', 'revisati_iprejun_2027', 'revisati-materials-v1'].map(key => ls(key, id));
    if (id === 'iprejun') keys.push('iprejun-training-v1', 'revisati-oficiais-v1');
    return keys.some(key => read(key) !== null);
  }

  // Opening a missing database would create it. Abort that upgrade even on browsers
  // without indexedDB.databases(), so a read never creates a profile or seeds cards.
  function flashSnapshot(id,scope=RTSpace.current) {
    if (!window.indexedDB) return Promise.resolve(null);
    return new Promise((resolve,reject) => {
      const request = indexedDB.open(db(id,scope));
      let missing = false;
      request.onupgradeneeded = () => { missing = true; request.transaction.abort(); };
      request.onerror = () => missing ? resolve(null) : reject(request.error);
      request.onblocked = () => reject(Error('Banco em uso por outra aba.'));
      request.onsuccess = () => {
        const connection = request.result;
        try {
          const lookup = connection.transaction('state','readonly').objectStore('state').get('main');
          lookup.onsuccess = () => resolve(lookup.result ?? null);
          lookup.onerror = () => reject(lookup.error);
        } catch (error) { reject(error); }
        finally { connection.close(); }
      };
    });
  }

  function all() {
    const profiles = new Map(legacy.filter(p => recovered.has(p.id) || hasLegacyLocalData(p.id)).map(p => [p.id, {...p}]));
    for (const p of savedProfiles()) profiles.set(p.id, p);
    return [...profiles.values()];
  }

  function ready() {
    initialization ??= Promise.all(legacy.map(async p => {
      if (!get(p.id) && await flashSnapshot(p.id).catch(() => null)) recovered.add(p.id);
    }));
    return initialization;
  }

  function get(id) {
    return all().find(p => p.id === id);
  }

  function active() {
    const id = new URLSearchParams(location.search).get('profile');
    return get(id) || get(read(activeKey)) || get('iprejun') || all()[0] || null;
  }

  function select(id) {
    if (!get(id)) throw Error('Concurso não encontrado.');
    RTSpace.store.setItem(activeKey, id);
    return id;
  }

  function put(profile) {
    if (!validId(profile.id) || !profile.name?.trim()) throw Error('Nome ou identificador inválido.');
    const profiles = all().filter(p => p.id !== profile.id);
    RTSpace.store.setItem(key, JSON.stringify([...profiles, profile]));
    return profile;
  }

  function create(profile) {
    const id = 'c-' + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2));
    return put({...profile, id});
  }

  function legacyAccess() {
    const requested = new URLSearchParams(location.search).get('profile');
    if (!requested || requested === 'iprejun') return true;
    document.documentElement.hidden = true;
    location.replace(url('index.html', active()?.id));
    return false;
  }

  window.RTProfiles = {all, ready, flashSnapshot, get, active, select, put, create, ls, db, url, validId, legacyAccess};
})();
