// Build suggestions from completed attempts without writing to any exam store.
const RTReview = (() => {
  const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const aliases = new Map(Object.entries({
    'windows server gpo': 'gpo', 'interpretacao de texto': 'interpretacao',
    'banco de dados sql': 'sql', 'tls e certificados': 'tls'
  }));
  const key = value => aliases.get(normalize(value)) || normalize(value);
  const signature = card => JSON.stringify([card.front.trim(), card.back.trim()]);

  function collect(profile, weekly, diagnostics, diagnosticBank, official, officialBank, catalog) {
    const topics = new Map();
    function record(label, source, card) {
      const id = key(label);
      if (!id) return;
      if (!topics.has(id)) topics.set(id, {label, errors: 0, sources: new Set(), cards: new Map()});
      const topic = topics.get(id);
      topic.errors++;
      topic.sources.add(source);
      if (card) topic.cards.set(signature(card), card);
    }
    function answeredWrong(value, answer) {
      return value !== undefined && value !== null && value !== '' && value !== answer;
    }
    for (const [id, pack] of Object.entries(weekly?.packs || {})) {
      if ((pack.profileId || 'iprejun') !== profile || !Array.isArray(pack.questions)) continue;
      const seen = new Set();
      for (const attempt of weekly.attempts?.[id] || []) {
        const identity = attempt?.id || attempt?.startedAt || attempt?.finishedAt;
        if (!attempt?.finishedAt || seen.has(identity)) continue;
        seen.add(identity);
        pack.questions.forEach((q, i) => {
          if (!answeredWrong(attempt.answers?.[i], q.answer)) return;
          const passage = pack.passages?.[q.passage];
          const front = [passage, q.q, ...(q.options || []).map((option, n) => 'ABCDE'[n] + ') ' + option)].filter(Boolean).join('\n\n');
          const back = [q.answer + ') ' + q.options['ABCDE'.indexOf(q.answer)], q.why].filter(Boolean).join('\n\n');
          record(q.topic || q.cat, pack.title || id, {front, back, topic: q.topic || q.cat});
        });
      }
    }
    if (profile === 'iprejun') {
      const sessions = diagnostics?.sessions || [];
      const unlocked = sessions.length === 3 && sessions.every(s => s?.finishedAt);
      sessions.forEach((session, i) => {
        if (!session?.finishedAt) return;
        for (const [j,q] of (diagnosticBank[i] || []).entries()) {
          if (answeredWrong(session.answers?.[j], q.answer)) {
            const card = unlocked ? {front: [q.q, ...q.options].join('\n\n'), back: q.options[q.answer] + '\n\n' + q.why, topic: q.topic} : null;
            record(q.topic, 'Diagnóstico ' + (i+1), card);
          }
        }
      });
      for (const [id, exam] of Object.entries(officialBank)) {
        const seen = new Set();
        for (const attempt of official?.attempts?.[id] || []) {
          if (!attempt?.finishedAt || seen.has(attempt.finishedAt)) continue;
          seen.add(attempt.finishedAt);
          for (const q of exam.questions) {
            if (answeredWrong(attempt.answers?.[q.n], q.answer)) record(q.topic || q.subject, exam.name, null);
          }
        }
      }
    }
    for (const card of catalog) {
      const topic = topics.get(key(card.topic));
      if (topic && !card.suspended && typeof card.front === 'string' && typeof card.back === 'string') {
        topic.cards.set(signature(card), card);
      }
    }
    return [...topics.values()].sort((a,b) => b.errors - a.errors || a.label.localeCompare(b.label,'pt-BR'));
  }

  async function load(profile, catalog) {
    const read = key => JSON.parse(localStorage.getItem(key) || 'null');
    const weekly = read(RTProfiles.ls('revisati-weekly-v1', profile));
    const diagnostics = profile === 'iprejun' && read('iprejun-training-v1');
    const official = profile === 'iprejun' && read('revisati-oficiais-v1');
    async function source(path) {
      const response = await fetch(path);
      if (!response.ok) throw Error('Fonte indisponível');
      return response;
    }
    const [bank, exams] = await Promise.all([
      diagnostics?.sessions?.some(s => s?.finishedAt) ? source('./simulados.html').then(r => r.text()).then(html =>
        JSON.parse(new DOMParser().parseFromString(html, 'text/html').getElementById('bank').textContent)) : [],
      Object.values(official?.attempts || {}).some(list => list.length) ? source('./provas-data.json').then(r => r.json()) : {}
    ]);
    return collect(profile, weekly, diagnostics, bank, official, exams, catalog);
  }
  return {load, collect, signature};
})();

let reviewTopics = [];
let reviewMessage = '';
let savingReview = false;

async function openReview() {
  reviewTopics = [];
  reviewMessage = 'Lendo as tentativas concluídas…';
  setView('review');
  try {
    reviewTopics = await RTReview.load(PROFILE.id, [...seedPacks.flatMap(p => p.cards), ...state.cards]);
    reviewMessage = reviewTopics.length ? '' : 'Nenhuma resposta errada nas tentativas concluídas deste concurso.';
  } catch {
    reviewMessage = 'Não foi possível ler todos os resultados. Confira os backups e tente abrir a revisão novamente.';
  }
  if (view === 'review') render();
}

function reviewRender() {
  return `<button class="secondary" data-nav="simulados">← Provas</button>
    <h1 class="hero-title">Revisão por erros</h1><p class="lede">${safe(PROFILE.name)} · Temas ordenados pelo número de respostas erradas. Questões em branco e provas em andamento ficam fora da contagem.</p>
    ${reviewMessage ? `<div class="panel" role="status">${safe(reviewMessage)}</div>` : ''}
    <div class="deck-grid">${reviewTopics.map((topic, i) => `<article class="deck-card">
      <h2>${safe(topic.label)}</h2><p>${num(topic.errors)} resposta(s) errada(s) · ${safe([...topic.sources].join(', '))}</p>
      ${topic.cards.size ? `<button class="secondary" data-review-topic="${i}">Revisar tema</button>` :
      '<p>Sem cartão associado. Você pode criar um cartão com este tema em Biblioteca.</p>'}</article>`).join('')}</div>`;
}

async function studyReviewTopic(index) {
  const topic = reviewTopics[index];
  if (!topic || savingReview) return;
  savingReview = true;
  try {
    const existing = new Map(state.cards.map(card => [RTReview.signature(card), card]));
    const selected = new Set();
    const added = [];
    const deckId = 'review-errors';
    const now = tNow();
    for (const [signature, template] of topic.cards) {
      let card = existing.get(signature);
      if (!card) {
        card = {id:uid(), deckId, front:template.front, back:template.back, topic:template.topic,
          tags:'', source:'Revisão por erros', createdAt:now, dueAt:now, interval:0, ease:2.5,
          reps:0, lapses:0, totalReviews:0, suspended:false, lastReviewed:null};
        added.push(card);
      }
      selected.add(card.id);
    }
    const newDeck = added.length && !deckOf(deckId);
    if (added.length) {
      if (newDeck) state.decks.push({id:deckId, name:'Revisão por erros', description:'Cartões adicionados ao revisar temas de provas.', color:'#4f9cf0', icon:'cards', createdAt:now});
      state.cards.push(...added);
    }
    const queue = listForSession('all', selected).map(card => card.id);
    if (added.length && !await persist()) {
      state.cards = state.cards.filter(card => !added.includes(card));
      if (newDeck) state.decks = state.decks.filter(deck => deck.id !== deckId);
      return;
    }
    if (view !== 'review') return;
    if (!queue.length) { toast('Nenhum cartão disponível neste tema agora. Confira os intervalos e limites diários.'); return; }
    study = {deckId:'all', queue, index:0, completed:0, flipped:false, fromReview:true};
    undo = null;
    view = 'study';
    render();
    window.scrollTo(0,0);
  } finally { savingReview = false; }
}
