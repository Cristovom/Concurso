// Keep the original 1.x keys untouched until their owner explicitly copies them.
const RTSpace = (() => {
  const tokenKey = 'rt2-session';
  const claimKey = 'rt2-legacy-owner';
  function session() {
    const raw = sessionStorage.getItem(tokenKey);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (!/^[a-f0-9]{32}$/.test(value.id)) throw Error('Sessão local inválida.');
    return value;
  }
  const pointer = id => 'rt2-current/' + id;
  function scope() {
    const s = session();
    if (!s) return localStorage.getItem(claimKey) ? 'rt2/visitante/' : '';
    return 'rt2/' + s.id + '/' + (localStorage.getItem(pointer(s.id)) || 'initial') + '/';
  }
  const current = scope();
  if (session()) {
    document.addEventListener('DOMContentLoaded', () => {
      for (const link of document.querySelectorAll('a[href="./conta.html"]')) {
        link.textContent = 'Conta e sincronização · ' + session().name;
        link.style.overflowWrap = 'anywhere';
      }
    });
  }
  const guard = () => { if (current !== scope()) { location.reload(); throw Error('O espaço de estudo mudou.'); } };
  const allowed = key => /^(?:iprejun-training-v1|revisati-(?:oficiais-v1|profiles-v1|active-profile-v1|agenda-preferencias-v1|agenda-v1\/\d{4}-\d{2}-\d{2})|(?:revisati-weekly-v1|revisati-materials-v1|revisati_iprejun_2027)(?:::[a-z0-9][a-z0-9-]{0,63})?)$/.test(key);
  function keys(prefix=current) {
    return Object.keys(localStorage).filter(k=>k.startsWith(prefix) && allowed(k.slice(prefix.length)))
      .map(k=>k.slice(prefix.length)).sort();
  }
  const store = {
    getItem(k) { return localStorage.getItem(current+k); },
    setItem(k,v) { guard(); localStorage.setItem(current+k,v); },
    removeItem(k) { guard(); localStorage.removeItem(current+k); },
    keys
  };
  addEventListener('pageshow', () => { if (scope() !== current) location.reload(); });
  addEventListener('storage', e => {
    if ((e.key === claimKey || e.key?.startsWith('rt2-current/') || e.key === null) && scope() !== current) location.reload();
  });
  // A transfer waits for study pages to close; ordinary study may continue offline.
  if (navigator.locks && !location.pathname.endsWith('/conta.html')) {
    const controller = new AbortController();
    let release;
    navigator.locks.request('rt2-study', {mode:'shared',signal:controller.signal}, async () => {
      guard();
      await new Promise(resolve => { release = resolve; });
    }).catch(() => {});
    addEventListener('pagehide', () => { controller.abort(); release?.(); }, {once:true});
    addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  }
  return {tokenKey,claimKey,session,scope,current,pointer,allowed,store,keys};
})();
