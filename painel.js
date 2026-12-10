const Painel = (() => {
  const M = RTPerformance;
  let snapshots = [], latest = 0;
  const read = key => JSON.parse(RTSpace.store.getItem(key) || 'null');
  const percent = (hits,total) => total ? new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(100*hits/total)+'%' : '—';

  async function loadProfile(profile,agenda) {
    const p = {id:profile.id,name:profile.name,rows:[],reviewDays:[],blocks:[],warnings:[]};
    async function part(label,fn) {
      try { await fn(); } catch { p.warnings.push(label); }
    }
    await Promise.all([
      part('Cronograma', () => {
        if (!agenda) throw Error();
        p.blocks = agenda.filter(b => b.profileId === p.id);
      }),
      part('Simulados do concurso', () => {
        p.rows.push(...M.weekly(p.id,read(P.ls('revisati-weekly-v1',p.id))));
      }),
      part('Diagnósticos', async () => {
        if (p.id !== 'iprejun') return;
        const d = read('iprejun-training-v1');
        if (d?.sessions?.some(a => a?.finishedAt)) p.rows.push(...M.diagnostic(d,await RTBanks.diagnostics()));
      }),
      part('Provas oficiais', async () => {
        if (p.id !== 'iprejun') return;
        const d = read('revisati-oficiais-v1');
        if (d && (Object.values(d.attempts || {}).some(list=>list.length) ||
            Object.values(d.current || {}).some(a=>a?.finishedAt))) p.rows.push(...M.official(d,await RTBanks.official()));
      }),
      part('Flashcards', async () => {
        let snapshot, readFailed = false;
        try { snapshot = await P.flashSnapshot(p.id); } catch { readFailed = true; }
        if (!snapshot) snapshot = read(P.ls('revisati_iprejun_2027',p.id));
        if (!snapshot) { if (readFailed) throw Error(); return; }
        if (snapshot.profileId && snapshot.profileId !== p.id) throw Error();
        p.reviewDays = snapshot.logs.map(log => log.date || M.dateOf(log.timestamp));
      })
    ]);
    return p;
  }

  function stat(label,value,detail) {
    return `<div class="card"><h3>${label}</h3><strong class="metric">${value}</strong><div class="muted">${detail}</div></div>`;
  }
  function render() {
    const id = $('perf-profile').value;
    const profiles = snapshots.filter(p => !id || p.id === id);
    const days = Number($('perf-period').value), end = today();
    const s = M.summarize(profiles,days ? RTAgenda.shift(end,1-days) : null,end);
    const warnings = profiles.filter(p=>p.warnings.length).map(p=>p.name+' ('+p.warnings.join(', ')+')');
    $('perf-status').textContent = warnings.length ? 'Dados parciais. Não foi possível ler: '+warnings.join(' · ')+'.' : '';
    const node = $('perf-content');
    if (!profiles.length) {
      node.innerHTML = '<p class="notice">Cadastre um concurso em Meus concursos para acompanhar seus estudos.</p>'; return;
    }
    const weekRows = s.weeks.slice(-12).map(w => `<li><span>Semana de ${fmt(w.week)}</span>
      <meter aria-label="Aproveitamento semanal" min="0" max="100" value="${100*w.hits/w.total}"></meter>
      <b>${percent(w.hits,w.total)}</b><span class="muted">${w.hits}/${w.total}</span></li>`).join('');
    const subjectRows = s.areas.map(a => `<tr><th scope="row">${esc(a.name)}</th><td>${a.hits}/${a.total}</td><td>${percent(a.hits,a.total)}</td></tr>`).join('');
    const profileRows = s.byProfile.map(p => `<tr><th scope="row">${esc(p.name)}</th><td>${p.count}</td><td>${p.hits}/${p.total}</td><td>${percent(p.hits,p.total)}</td></tr>`).join('');
    const history = s.rows.slice(0,20).map(r => `<li><b>${esc(r.title)}</b><span>${fmt(r.day)} · ${esc(r.profile)}</span>
      <span>${r.hits}/${r.total} acertos · ${percent(r.hits,r.total)}</span></li>`).join('');
    node.innerHTML = `<div class="perf-grid">
      ${stat('Aproveitamento',percent(s.hits,s.total),s.hits+' acertos em '+s.total+' questões')}
      ${stat('Tentativas concluídas',s.rows.length,s.blanks+' questões em branco')}
      ${stat('Revisões de flashcards',s.reviews,'Avaliações registradas no período')}
      ${stat('Blocos concluídos',s.done+' / '+s.planned,'Blocos programados até hoje')}
      </div>
      ${s.rows.length ? `<section class="card"><h2>Evolução semanal</h2><p class="muted">Até 12 semanas com provas concluídas.</p><ul class="perf-weeks">${weekRows}</ul></section>`
      : '<p class="notice">Nenhuma tentativa concluída para estes filtros. Uma prova em andamento aparece aqui depois da correção.</p>'}
      ${!id ? `<section class="card"><h2>Por concurso</h2><table class="matrix"><thead><tr><th>Concurso</th><th>Tentativas</th><th>Acertos / total</th><th>%</th></tr></thead><tbody>${profileRows}</tbody></table></section>` : ''}
      ${s.rows.length ? `<section class="card"><h2>Por disciplina</h2><table class="matrix"><thead><tr><th>Disciplina</th><th>Acertos / total</th><th>%</th></tr></thead><tbody>${subjectRows}</tbody></table></section>
      <section class="card"><h2>Últimas tentativas</h2><ul class="perf-history">${history}</ul></section>` : ''}`;
  }

  async function open() {
    const request = ++latest;
    $('perf-status').textContent = 'Lendo os resultados deste navegador…';
    $('perf-content').replaceChildren();
    await P.ready();
    const list = P.all();
    let agenda;
    try { agenda = RTAgenda.entries(); } catch { /* Report a partial result. */ }
    const data = await Promise.all(list.map(p=>loadProfile(p,agenda)));
    if (request !== latest) return;
    snapshots = data;
    const selected = $('perf-profile').value;
    $('perf-profile').replaceChildren(new Option('Todos os concursos',''),...list.map(p=>new Option(p.name,p.id)));
    if (list.some(p=>p.id===selected)) $('perf-profile').value = selected;
    $('perf-period').onchange = $('perf-profile').onchange = render;
    $('perf-refresh').onclick = open;
    render();
  }
  return {open};
})();
