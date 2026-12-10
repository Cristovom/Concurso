// A completed attempt contributes one observation per question, including blanks.
const RTPerformance = (() => {
  function dateOf(stamp) {
    const d = new Date(stamp);
    if (!Number.isFinite(d.getTime())) throw Error('Data de conclusão inválida.');
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  }
  function completed(attempts) {
    const seen = new Set();
    return attempts.filter(a => {
      if (!a?.finishedAt) return false;
      const key = a.id || a.startedAt || a.finishedAt;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  function result(title, questions, attempt, official=false) {
    if (!questions?.length) throw Error('Banco de questões ausente.');
    const areas = new Map();
    let hits = 0, blanks = 0;
    questions.forEach((q,i) => {
      const answer = attempt.answers?.[official ? q.n : i];
      const area = q.cat || q.subject || 'Outras';
      const key = area === 'Português' ? 'Língua Portuguesa' : area;
      const tally = areas.get(key) || {name:key,hits:0,total:0};
      if (answer === null || answer === undefined || answer === '') blanks++;
      else if (answer === q.answer) { hits++; tally.hits++; }
      tally.total++;
      areas.set(key,tally);
    });
    return {title, day:dateOf(attempt.finishedAt), stamp:new Date(attempt.finishedAt).getTime(), hits, blanks,
      total:questions.length, areas:[...areas.values()]};
  }
  function weekly(profileId, data) {
    const rows = [];
    for (const [id,list] of Object.entries(data?.attempts || {})) {
      const attempts = completed(list);
      if (!attempts.length) continue;
      const pack = data.packs?.[id];
      if (!pack) throw Error('Pacote não encontrado.');
      if ((pack.profileId || 'iprejun') !== profileId) continue;
      for (const a of attempts) rows.push(result(pack.title || id,pack.questions,a));
    }
    return rows;
  }
  function diagnostic(data,bank) {
    return (data?.sessions || []).flatMap((a,i) => a?.finishedAt ?
      [result('Diagnóstico ' + (i+1),bank[i],a)] : []);
  }
  function official(data,bank) {
    const rows = [];
    for (const id of new Set([...Object.keys(data?.attempts || {}), ...Object.keys(data?.current || {})])) {
      const attempts = completed([...(data.attempts?.[id] || []),data.current?.[id]]);
      for (const a of attempts) rows.push(result(bank[id].name,bank[id].questions,a,true));
    }
    return rows;
  }
  function summarize(profiles,from,to) {
    const rows = [], weeks = new Map(), areas = new Map(), byProfile = [];
    let hits=0,total=0,blanks=0,reviews=0,planned=0,done=0;
    const within = day => day && (!from || day >= from) && day <= to;
    for (const p of profiles) {
      const sample = {name:p.name,hits:0,total:0,count:0};
      for (const r of p.rows.filter(row => within(row.day))) {
        rows.push({...r,profile:p.name});
        hits += r.hits; total += r.total; blanks += r.blanks;
        sample.hits += r.hits; sample.total += r.total; sample.count++;
        const week = RTAgenda.monday(r.day);
        const w = weeks.get(week) || {week,hits:0,total:0};
        w.hits += r.hits; w.total += r.total; weeks.set(week,w);
        for (const area of r.areas) {
          const a = areas.get(area.name) || {name:area.name,hits:0,total:0};
          a.hits += area.hits; a.total += area.total; areas.set(a.name,a);
        }
      }
      byProfile.push(sample);
      reviews += p.reviewDays.filter(within).length;
      const blocks = p.blocks.filter(b => within(b.date));
      planned += blocks.length; done += blocks.filter(b => b.done).length;
    }
    return {hits,total,blanks,reviews,planned,done,byProfile,rows:rows.sort((a,b) => b.stamp-a.stamp),
      weeks:[...weeks.values()].sort((a,b)=>a.week.localeCompare(b.week)),
      areas:[...areas.values()].sort((a,b)=>a.hits/a.total-b.hits/b.total || b.total-a.total || a.name.localeCompare(b.name))};
  }
  return {dateOf,weekly,diagnostic,official,summarize};
})();
