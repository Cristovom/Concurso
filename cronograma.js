const Cronograma = (() => {
  'use strict';
  const A = RTAgenda;
  const dayNames = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
  const prefKey = 'revisati-agenda-preferencias-v1';
  let week, initialized = false, editing;
  const msg = text => { $('plan-msg').textContent = text; };
  const chosen = id => [...$(id).querySelectorAll('input:checked')].map(el => el.value);
  const check = (value, label, selected) => `<label><input type="checkbox" value="${esc(value)}" ${selected ? 'checked' : ''}>${esc(label)}</label>`;
  const profileOptions = () => P.all().map(p => new Option(p.name, p.id));
  function render() {
    $('week-title').textContent = fmt(week) + ' a ' + fmt(A.shift(week,6));
    const profiles = P.all();
    $('week-days').innerHTML = A.dates(week).map((date,i) => {
      const block = A.read(date);
      const deadlines = A.deadlines(profiles,date).map(({profile,label,url}) =>
        `<p class="muted">Prazo · ${esc(profile.name)} · ${esc(label)} ${url ? `<a href="${esc(url)}" rel="noopener" target="_blank">Conferir na banca</a>` : ''}</p>`).join('');
      return `<article class="card day-block" data-date="${date}"><h3>${dayNames[i]} · ${fmt(date)}${date === today() ? ' · Hoje' : ''}</h3>
        ${deadlines}${block ? `<b>${esc(P.get(block.profileId)?.name || block.profileId)} · ${esc(block.topic)}</b>
        <p>${esc(block.time)} · ${block.minutes} min · ${block.done ? 'Concluído' : 'Planejado'}</p>
        <div class="actions"><button class="btn" data-do="toggle" data-done="${block.done}">${block.done ? 'Reabrir' : 'Concluir'}</button>
        <button class="btn" data-do="edit">Editar</button><button class="btn" data-do="remove">Remover</button></div>` :
        `<p class="muted">Sem bloco de estudo.</p>${profiles.length ? '<button class="btn" data-do="edit">Adicionar bloco</button>' : '<a href="#meus-concursos">Adicionar concurso</a>'}`}</article>`;
    }).join('');
  }

  function refresh() {
    try { render(); }
    catch (e) { $('week-days').replaceChildren(); msg('Falha ao ler o cronograma. ' + e.message); }
  }
  function showWeek(next) { week = next; msg(''); refresh(); }
  async function change(action) {
    try {
      // Serialize edits across tabs. Each date also has its own storage key.
      const result = navigator.locks ? await navigator.locks.request(A.prefix, action) : await action();
      msg(result || '');
    } catch (e) { msg('Não foi possível concluir. ' + e.message); }
    refresh();
  }

  function generate(event) {
    event.preventDefault();
    const ids = chosen('plan-profiles'), weekdays = chosen('plan-days').map(Number);
    if (!ids.length || !weekdays.length) return msg('Selecione pelo menos um concurso e um dia de estudo.');
    const minutes = Number($('plan-min').value), time = $('plan-time').value;
    const selectedWeek = week;
    change(() => {
      const blocks = A.suggest({week:selectedWeek, today:today(), profiles:P.all().filter(p => ids.includes(p.id)),
        weekdays, minutes, time, existing:A.dates(selectedWeek).map(A.read).filter(Boolean)});
      for (const block of blocks) A.write(block);
      RTSpace.store.setItem(prefKey, JSON.stringify({ids,weekdays,minutes,time}));
      return blocks.length ? `${blocks.length} bloco(s) incluído(s).` : 'Nenhum dia livre atende aos critérios desta semana.';
    });
  }

  function dayAction(event) {
    const button = event.target.closest('[data-do]');
    if (!button) return;
    const date = button.closest('[data-date]').dataset.date;
    const original = A.read(date);
    if (button.dataset.do === 'edit') {
      editing = {date, original};
      $('block-title').textContent = 'Bloco de ' + fmt(date);
      $('block-profile').replaceChildren(...profileOptions());
      $('block-profile').value = original?.profileId || P.active()?.id || '';
      $('block-topic').setCustomValidity('');
      $('block-topic').value = original?.topic || '';
      $('block-time').value = original?.time || $('plan-time').value;
      $('block-min').value = original?.minutes || $('plan-min').value;
      $('plan-editor').showModal();
      return;
    }
    if (!original) return refresh();
    if (button.dataset.do === 'remove' && !confirm('Remover o bloco de ' + fmt(date) + '?')) return;
    change(() => {
      if (JSON.stringify(A.read(date)) !== JSON.stringify(original)) throw Error('O bloco mudou em outra aba. Confira a semana.');
      if (button.dataset.do === 'remove') RTSpace.store.removeItem(A.prefix + date);
      else A.write({...original,done:button.dataset.done !== 'true'});
    });
  }

  function saveBlock(event) {
    event.preventDefault();
    const {date, original} = editing;
    const block = {date, profileId:$('block-profile').value, topic:$('block-topic').value.trim(), time:$('block-time').value,
      minutes:Number($('block-min').value), done:original?.done || false};
    if (!A.validBlock(block)) { $('block-topic').setCustomValidity('Informe um tema.'); $('block-topic').reportValidity(); return; }
    change(() => {
      if (JSON.stringify(A.read(date)) !== JSON.stringify(original)) {
        $('plan-editor').close(); throw Error('O bloco mudou em outra aba. Abra-o novamente.');
      }
      try { A.write(block); }
      catch (error) { $('plan-editor').close(); throw error; }
      $('plan-editor').close();
      return 'Bloco salvo.';
    });
  }

  function exportPlan() {
    const data = {schema:'revisati-agenda-v1', blocks:A.entries()};
    const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:'application/json'}));
    const link = Object.assign(document.createElement('a'),{href:url,download:'revisati-cronograma-' + today() + '.json'});
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  async function importPlan(event) {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.schema !== 'revisati-agenda-v1' || !Array.isArray(data.blocks) || data.blocks.some(b => !A.validBlock(b)) ||
          new Set(data.blocks.map(b => b.date)).size !== data.blocks.length) throw Error('Arquivo de cronograma inválido.');
      if (data.blocks.some(b => !P.get(b.profileId))) throw Error('Importe primeiro o backup dos perfis associados.');
      await change(() => {
        const missing = data.blocks.filter(b => !A.read(b.date));
        for (const b of missing) A.write(b);
        return `${missing.length} bloco(s) importado(s). ${data.blocks.length-missing.length} dia(s) já ocupado(s).`;
      });
    } catch (e) { msg(e.message); }
    finally { event.target.value = ''; }
  }
  async function open() {
    await P.ready();
    if (!initialized) {
      initialized = true;
      week = A.monday(today());
      $('prev-week').onclick = () => showWeek(A.shift(week,-7));
      $('next-week').onclick = () => showWeek(A.shift(week,7));
      $('this-week').onclick = () => showWeek(A.monday(today()));
      $('generate-week').onsubmit = generate;
      $('block-form').onsubmit = saveBlock;
      $('block-topic').oninput = () => $('block-topic').setCustomValidity('');
      $('block-cancel').onclick = () => $('plan-editor').close();
      $('week-days').onclick = event => { try { dayAction(event); } catch (e) { msg(e.message); } };
      $('plan-export').onclick = () => { try { exportPlan(); } catch (e) { msg(e.message); } };
      $('plan-import').onchange = importPlan;
      window.addEventListener('storage', e => { if (e.key?.startsWith(RTSpace.current + A.prefix) && location.hash === '#cronograma') refresh(); });
    }
    let prefs;
    try { prefs = JSON.parse(RTSpace.store.getItem(prefKey)); } catch { /* use initial form values */ }
    const profiles = P.all();
    $('plan-profiles').innerHTML = profiles.length ? profiles.map(p => check(p.id,p.name,Array.isArray(prefs?.ids) ?
      prefs.ids.includes(p.id) : p.id !== 'trf' && p.status !== 'Concluído' && !!RTEditais.forProfile(p))).join('') :
      '<a href="#meus-concursos">Adicione um concurso para planejar a semana.</a>';
    $('plan-days').innerHTML = dayNames.map((label,i) => check(i,label,Array.isArray(prefs?.weekdays) ? prefs.weekdays.includes(i) : i < 5)).join('');
    if (prefs?.time) $('plan-time').value = prefs.time;
    if (prefs?.minutes) $('plan-min').value = prefs.minutes;
    refresh();
  }
  return {open};
})();
