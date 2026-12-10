'use strict';

const $ = id => document.getElementById(id);
const P = RTProfiles;
let active, catalog = {entries: []}, radarError = '';
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]));
const fmt = date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
  ? date.split('-').reverse().join('/') : 'A definir';

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return date.getFullYear() + '-' + month + '-' + day;
}

function isHttps(value) {
  try { return new URL(value).protocol === 'https:'; }
  catch { return false; }
}

const materialsKey = id => P.ls('revisati-materials-v1', id);
function materials(id) {
  try {
    const list = JSON.parse(RTSpace.store.getItem(materialsKey(id)));
    return Array.isArray(list) ? list.filter(item => item && typeof item === 'object') : [];
  } catch { return []; }
}

function openContest(id) {
  P.select(id);
  location.href = P.url('index.html', id);
}

function renderProfiles() {
  const profiles = P.all();
  $('back').hidden = !active;
  $('back').href = P.url('index.html', active?.id);
  $('empty').hidden = profiles.length > 0;
  $('export-meta').disabled = !profiles.length;

  $('profiles').innerHTML = profiles.map(profile => {
    const selected = profile.id === active?.id;
    return `<article class="card ${selected ? 'active' : ''}">
      <div class="row"><h3>${esc(profile.name)}</h3><span class="tag">${esc(profile.status || 'Planejamento')}</span></div>
      <p class="muted">${esc(profile.role || 'Cargo a definir')}</p>
      <p class="tiny muted">${esc(profile.board || 'Banca a definir')} · Prova ${fmt(profile.date)}</p>
      <div class="actions"><button class="btn primary" data-open="${profile.id}">${selected ? 'Continuar estudo' : 'Estudar'}</button>
      <button class="btn" data-edit="${profile.id}">Editar</button></div>
    </article>`;
  }).join('');

  $('materiais').hidden = !active;
  if (active) renderMaterials();
  renderEdital();
}


function renderEdital() {
  const container = $('edital');
  const rule = RTEditais.forProfile(active);
  container.hidden = !rule;
  if (!rule) return;

  const rows = rule.sections.map(section => `<tr><th scope="row">${esc(section.label)}</th>
    <td>${section.questions}</td><td>${section.weight}</td><td>${section.min || '—'}</td></tr>`).join('');
  const topics = rule.sections.map(section => `<details><summary>${esc(section.label)}</summary>
    <ul>${section.topics.map(topic => `<li>${esc(topic)}</li>`).join('')}</ul></details>`).join('');
  const calendar = rule.calendar.map(([start, event, end]) => `<li><time datetime="${start}">${fmt(start)}</time>
    ${end ? `a <time datetime="${end}">${fmt(end)}</time>` : ''} · ${esc(event)}</li>`).join('');
  const total = rule.sections.reduce((sum, section) => sum + section.questions, 0);
  container.innerHTML = `
    <h2>Edital e calendário</h2>
    <p>${esc(rule.label)} · Edital ${esc(rule.edital)}</p>
    <div class="actions"><a class="btn" href="${rule.source}" target="_blank" rel="noopener">Ler edital</a>
      <a class="btn" href="${rule.agency}" target="_blank" rel="noopener">Conferir na banca</a>
      <a class="btn primary" href="${P.url('semanais.html', active.id)}">Abrir simulados</a></div>
    <div class="card">
      <h3>Matriz da prova</h3>
      <table class="matrix"><caption>${total} questões · ${rule.duration} min</caption>
        <thead><tr><th scope="col">Disciplina</th><th scope="col">Questões</th>
          <th scope="col">Pontos por acerto</th><th scope="col">Mínimo em pontos</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p class="muted">${esc(rule.criteria)}</p>
      <h3>Conteúdo programático</h3>${topics}
    </div>
    <div class="card"><h3>Datas previstas no edital</h3><ul>${calendar}</ul></div>`;
}

function renderMaterials() {
  $('material-label').textContent = active.name;
  const library = active.id === 'iprejun'
    ? '<div class="card"><h3>Biblioteca IPREJUN</h3><p>Editais, provas e gabaritos de São Bernardo e Santo André</p><a class="btn" href="./provas.html?profile=iprejun">Abrir biblioteca</a> <a class="btn" href="https://www.vunesp.com.br/IPJU2601" target="_blank" rel="noopener">Edital IPREJUN</a></div>'
    : '';
  const links = materials(active.id).map((item, index) => `
    <div class="card material"><div class="row">
      <div><span class="tag">${esc(item.kind)}</span><h3>${esc(item.title)}</h3></div>
      <div class="actions"><a class="btn" href="${isHttps(item.url) ? esc(item.url) : '#'}" target="_blank" rel="noopener">Abrir</a>
      <button class="btn" data-remove="${index}">Remover</button></div>
    </div></div>`).join('');
  $('materials').innerHTML = library + links || '<p class="notice">Nenhuma referência adicionada.</p>';
}

function edit(profile = {}) {
  $('edit-title').textContent = profile.id ? 'Editar concurso' : 'Novo concurso';
  const values = {
    pid: profile.id || '', pcatalog: profile.catalogId || '', pname: profile.name || '', prole: profile.role || '',
    pboard: profile.board || '', pdate: profile.date || '', parea: profile.area || 'ti', pstatus: profile.status || 'Planejamento',
  };
  for (const [id, value] of Object.entries(values)) $(id).value = value;
  const rule = RTEditais.forProfile(profile);
  $('pedital').replaceChildren(new Option('Sem edital vinculado', ''), ...RTEditais.rules.map(item => new Option(item.label, item.id)));
  $('pedital').value = rule?.id || '';
  $('pedital').disabled = Boolean(profile.id === 'iprejun' || RTEditais.get(profile.catalogId));
  $('editor').showModal();
}

function profileFor(entry) {
  return P.all().find(profile => profile.catalogId === entry.id || profile.id === entry.profileId || profile.editalId === entry.id);
}

function situation(entry) {
  if (entry.status === 'forecast') return 'forecast';
  if (entry.end && today() > entry.end) return 'closed';
  if (entry.start && today() < entry.start) return 'scheduled';
  return entry.start && entry.end ? 'open' : 'unknown';
}

const statusLabels = {
  open: 'Inscrições abertas', closed: 'Inscrições encerradas', forecast: 'Previsto / autorizado',
  scheduled: 'Inscrições futuras', unknown: 'A confirmar',
};

function renderRadar() {
  const query = $('search').value.toLowerCase();
  const status = $('filter-status').value;
  const area = $('filter-area').value;
  const entries = catalog.entries.filter(entry =>
    (status === 'all' || situation(entry) === status) &&
    (area === 'all' || entry.area === area) &&
    [entry.name, entry.role, entry.board, entry.location].join(' ').toLowerCase().includes(query)
  );
  $('radar-date').textContent = radarError || 'Última verificação geral: ' + fmt(catalog.checkedAt) + ' · ' + entries.length + ' oportunidade(s)';
  $('radar-list').innerHTML = entries.map(entry => {
    const linked = profileFor(entry);
    const sameDay = P.all().filter(p => p.date && p.date === entry.exam && p.id !== linked?.id);
    return `<article class="card">
      <div class="row"><span class="tag">${statusLabels[situation(entry)]}</span><span class="tiny muted">${esc(entry.board)}</span></div>
      <h3>${esc(entry.name)}</h3><p>${esc(entry.role)}</p>
      <p class="muted tiny">${esc(entry.location)}<br>Inscrições: ${fmt(entry.start)} a ${fmt(entry.end)}<br>Prova: ${fmt(entry.exam)}</p>
      ${sameDay.length ? `<p class="warn">Mesma data de ${esc(sameDay.map(p => p.name).join(', '))}.</p>` : ''}
      <p class="tiny">${esc(entry.details)}</p>
      ${entry.checkedAt ? `<p class="muted tiny">Fonte conferida em ${fmt(entry.checkedAt)}</p>` : ''}
      <div class="actions">
        ${isHttps(entry.source) ? `<a class="btn" href="${esc(entry.source)}" target="_blank" rel="noopener">Fonte oficial</a>` : ''}
        <button class="btn" data-radar="${esc(entry.id)}">${linked ? 'Abrir meu espaço' : 'Acompanhar'}</button>
      </div>
    </article>`;
  }).join('');
}

async function refresh() {
  try {
    const response = await fetch('./radar.json', {cache: 'no-store'});
    if (!response.ok) throw Error();
    const data = await response.json();
    if (data.schema !== 'revisati-radar-v1' || !Array.isArray(data.entries)) throw Error();
    catalog = {...data, entries: data.entries.filter(entry => entry && P.validId(entry.id))};
    radarError = '';
  } catch {
    radarError = 'Catálogo indisponível. Confira a conexão e tente novamente.';
  }
  renderRadar();
}

function showSection() {
  const section = ['#radar','#cronograma','#desempenho'].includes(location.hash) ? location.hash.slice(1) : 'meus-concursos';
  for (const [id, link] of [['desempenho','link-performance'],['radar','link-radar'],['cronograma','link-agenda'],['meus-concursos','link-personal']]) {
    $(id).hidden = section !== id;
    $(link).setAttribute('aria-current', section === id ? 'page' : 'false');
  }
  if (section === 'desempenho') Painel.open();
  if (section === 'cronograma') Cronograma.open();
}

function addFromRadar(id) {
  const entry = catalog.entries.find(entry => entry.id === id);
  if (!entry) return;
  const linked = profileFor(entry);
  if (linked) return openContest(linked.id);
  edit({catalogId: entry.id, name: entry.name, role: entry.role, board: entry.board, date: entry.exam, area: entry.area});
}

function saveProfile(event) {
  event.preventDefault();
  const rule = RTEditais.get($('pedital').value);
  const draft = {
    name: $('pname').value.trim(), role: $('prole').value.trim(), board: $('pboard').value.trim(),
    date: $('pdate').value || rule?.examDate || '', area: $('parea').value, status: $('pstatus').value, editalId: rule?.id || '',
  };
  const id = $('pid').value;
  const entry = catalog.entries.find(entry => entry.id === $('pcatalog').value);
  try {
    let saved;
    if (id) saved = P.put({...P.get(id), ...draft, id});
    else if (entry) {
      const profileId = entry.profileId || 'radar-' + entry.id;
      saved = profileFor(entry) || P.put({...draft, catalogId: entry.id, id: profileId});
    } else saved = P.create(draft);
    if (!active) P.select(saved.id);
    active = P.active();
    if (id) {
      P.select(id);
      active = P.get(id);
      const updated = new URL(location.href);
      if (updated.searchParams.has('profile')) {
        updated.searchParams.set('profile', id);
        history.replaceState(null, '', updated);
      }
    }
    $('editor').close();
    location.hash = 'meus-concursos';
    renderProfiles();
    renderRadar();
  } catch (error) { alert(error.message); }
}

function saveMaterial(event) {
  event.preventDefault();
  const url = $('mat-url').value.trim();
  if (!isHttps(url)) return alert('Use um endereço HTTPS válido.');
  const list = materials(active.id);
  list.push({title: $('mat-title').value.trim(), kind: $('mat-kind').value, url});
  RTSpace.store.setItem(materialsKey(active.id), JSON.stringify(list));
  event.target.reset();
  renderMaterials();
}

function exportMetadata() {
  const profiles = P.all();
  const data = {schema: 'revisati-profiles-backup-v1', profiles, materials: Object.fromEntries(profiles.map(p => [p.id, materials(p.id)]))};
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}));
  link.href = url;
  link.download = 'revisati-perfis-referencias.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importMetadata(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.schema !== 'revisati-profiles-backup-v1' || !Array.isArray(data.profiles) ||
        data.profiles.some(p => !p || !P.validId(p.id) || typeof p.name !== 'string' || !p.name.trim())) throw Error('Backup inválido.');
    if (!confirm('Mesclar cadastros e referências? Os históricos de estudo permanecem no dispositivo.')) return;
    for (const profile of data.profiles) {
      if (!P.get(profile.id) || ['iprejun', 'trf'].includes(profile.id)) P.put(profile);
      const existing = materials(profile.id);
      const imported = data.materials?.[profile.id];
      if (!Array.isArray(imported)) continue;
      for (const item of imported) {
        if (item && isHttps(item.url) && !existing.some(old => old.url === item.url && old.title === item.title)) existing.push(item);
      }
      RTSpace.store.setItem(materialsKey(profile.id), JSON.stringify(existing));
    }
    active = P.active();
    renderProfiles();
    renderRadar();
    alert('Cadastros mesclados. Importe os históricos separadamente.');
  } catch (error) { alert('Não foi possível importar: ' + error.message); }
  finally { event.target.value = ''; }
}

async function init() {
  showSection();
  window.addEventListener('hashchange', showSection);
  await P.ready();
  active = P.active();
  renderProfiles();
  refresh();
  $('new').disabled = $('import-meta').disabled = false;

  $('new').onclick = () => edit();
  $('cancel').onclick = () => $('editor').close();
  $('editor-form').onsubmit = saveProfile;
  $('material-form').onsubmit = saveMaterial;
  $('refresh').onclick = refresh;
  $('export-meta').onclick = exportMetadata;
  $('import-meta').onchange = importMetadata;

  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.open) openContest(button.dataset.open);
    if (button.dataset.edit) edit(P.get(button.dataset.edit));
    if (button.dataset.radar) addFromRadar(button.dataset.radar);
    if (button.dataset.remove !== undefined && active && confirm('Remover esta referência?')) {
      const list = materials(active.id);
      list.splice(Number(button.dataset.remove), 1);
      RTSpace.store.setItem(materialsKey(active.id), JSON.stringify(list));
      renderMaterials();
    }
  });
  for (const id of ['search', 'filter-status', 'filter-area']) $(id).addEventListener('input', renderRadar);
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
init();
