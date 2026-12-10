/* Civil dates are stored as YYYY-MM-DD. UTC arithmetic preserves calendar days across DST. */
const RTAgenda = (() => {
  'use strict';
  const dayMs = 86400000;
  const prefix = 'revisati-agenda-v1/';
  const at = iso => new Date(iso + 'T12:00:00Z');
  const iso = date => date.toISOString().slice(0,10);
  const shift = (date, days) => iso(new Date(at(date).getTime() + days * dayMs));
  const monday = date => shift(date, -((at(date).getUTCDay() + 6) % 7));
  const dates = week => Array.from({length:7}, (_,i) => shift(week,i));
  const validDate = date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(at(date).getTime()) && iso(at(date)) === date;
  const validBlock = b => b && validDate(b.date) && RTProfiles.validId(b.profileId) &&
    typeof b.topic === 'string' && b.topic.trim() && b.topic.length <= 500 &&
    typeof b.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time) &&
    Number.isInteger(b.minutes) && b.minutes >= 5 && b.minutes <= 480 && typeof b.done === 'boolean';

  function read(date) {
    const raw = localStorage.getItem(prefix + date);
    if (raw === null) return null;
    const block = JSON.parse(raw);
    if (!validBlock(block) || block.date !== date) throw Error('Bloco inválido no armazenamento para ' + date);
    return block;
  }
  function write(block) {
    if (!validBlock(block)) throw Error('Confira data, horário, duração e tema.');
    localStorage.setItem(prefix + block.date, JSON.stringify(block));
  }
  function entries() {
    return Object.keys(localStorage).filter(k => k.startsWith(prefix)).sort().map(k => read(k.slice(prefix.length)));
  }

  function suggest({week, today, profiles, weekdays, minutes, time, existing}) {
    const result = [];
    const counts = new Map();
    for (const block of existing) counts.set(block.profileId, (counts.get(block.profileId) || 0) + 1);
    const occupied = new Set(existing.map(block => block.date));
    // Use a stable rotation so consecutive weeks cover different topics.
    const weekNumber = Math.floor(at(week).getTime() / (7 * dayMs));
    for (const [i,date] of dates(week).entries()) {
      if (date < today || !weekdays.includes(i) || occupied.has(date)) continue;
      const eligible = profiles.filter(p => {
        const exam = p.date || RTEditais.forProfile(p)?.examDate;
        return !exam || date < exam;
      }).sort((a,b) => (counts.get(a.id) || 0) - (counts.get(b.id) || 0) ||
        (a.date || RTEditais.forProfile(a)?.examDate || '9999').localeCompare(b.date || RTEditais.forProfile(b)?.examDate || '9999') || a.id.localeCompare(b.id));
      if (!eligible.length) continue;
      const profile = eligible[0];
      const count = counts.get(profile.id) || 0;
      const sections = RTEditais.forProfile(profile)?.sections;
      let topic = 'Revisão do conteúdo do concurso';
      if (sections?.length) {
        const n = weekNumber + count;
        const section = sections[n % sections.length];
        topic = section.label + ' · ' + section.topics[Math.floor(n / sections.length) % section.topics.length];
      }
      const block = {date, profileId:profile.id, topic, time, minutes, done:false};
      if (!validBlock(block)) throw Error('Confira os dados do bloco de estudo.');
      result.push(block);
      counts.set(profile.id, count + 1);
    }
    return result;
  }

  function deadlines(profiles, date) {
    return profiles.flatMap(profile => {
      const rule = RTEditais.forProfile(profile);
      const list = (rule?.calendar || []).filter(([start,,end]) => start <= date && date <= (end || start))
        .map(([,label]) => ({profile, label, url:rule.agency}));
      if (profile.date === date && profile.date !== rule?.examDate) list.push({profile,label:'Prova · data do perfil'});
      return list;
    });
  }

  return {prefix, monday, shift, dates, validBlock, read, write, entries, suggest, deadlines};
})();
