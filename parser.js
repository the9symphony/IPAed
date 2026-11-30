/* English Wiktionary IPA parser. Unlabelled IPA is presented as Common. */
(function (global) {
  'use strict';

  function templates(line) {
    const found = [];
    for (let i = 0; i < line.length - 1; i++) {
      if (line.slice(i, i + 2) !== '{{') continue;
      const start = i;
      let depth = 1, j = i + 2;
      while (j < line.length - 1 && depth) {
        const pair = line.slice(j, j + 2);
        if (pair === '{{') { depth++; j += 2; }
        else if (pair === '}}') { depth--; j += 2; }
        else j++;
      }
      if (depth === 0) found.push({ start, end: j, parts: splitParts(line.slice(start + 2, j - 2)) });
      i = j - 1;
    }
    return found;
  }

  function splitParts(body) {
    const parts = [];
    let depth = 0, from = 0;
    for (let i = 0; i < body.length; i++) {
      if (body.slice(i, i + 2) === '{{') { depth++; i++; }
      else if (body.slice(i, i + 2) === '}}') { depth--; i++; }
      else if (body[i] === '|' && depth === 0) { parts.push(body.slice(from, i).trim()); from = i + 1; }
    }
    parts.push(body.slice(from).trim());
    return parts;
  }

  function region(label) {
    const terms = label.toLowerCase().replace(/\./g, '').split(/[,;/]|\band\b/).map(x => x.trim());
    const standard = /^(general american|genam|gen am|ga|us|usa|united states|american english|received pronunciation|rp|uk|united kingdom|british english|standard southern british(?: english)?|ssbe)$/;
    // A specific dialect or usage qualifier must not be promoted to a standard accent.
    if (terms.some(term => term && !standard.test(term) && !/^(canada|canadian english|ireland)$/.test(term))) return { us: 0, uk: 0 };
    let us = 0, uk = 0;
    for (const term of terms) {
      if (/^(general american|genam|gen am|ga|us|usa|united states|american english)$/.test(term)) us = Math.max(us, /^(general american|genam|gen am|ga)$/.test(term) ? 2 : 1);
      if (/^(received pronunciation|rp|uk|united kingdom|british english|standard southern british(?: english)?|ssbe)$/.test(term)) uk = Math.max(uk, 1);
    }
    return { us, uk };
  }

  function labels(line, ts) {
    let us = 0, uk = 0;
    for (const t of ts) {
      const [name, language, ...values] = t.parts;
      if (/^(a|accent|q|qualifier|qual)$/i.test(name) && language?.toLowerCase() === 'en') {
        for (const value of values) {
          const r = region(value);
          us = Math.max(us, r.us); uk = Math.max(uk, r.uk);
        }
      }
    }
    // Some entries use a literal label rather than an accent template.
    const bare = line.replace(/\{\{.*?\}\}/g, '');
    const leading = bare.match(/^\s*[*#:]+\s*\(([^)]+)\)/);
    if (leading) { const r = region(leading[1]); us = Math.max(us, r.us); uk = Math.max(uk, r.uk); }
    return { us, uk };
  }

  function enPRAccent(t) {
    if (t.parts[0].toLowerCase() !== 'enpr') return null;
    const accents = t.parts.slice(1).filter(value => /^aa?=/i.test(value));
    if (!accents.length) return null;
    let us = 0, uk = 0, blocked = false;
    for (const accent of accents) {
      const r = region(accent.slice(accent.indexOf('=') + 1));
      us = Math.max(us, r.us); uk = Math.max(uk, r.uk);
      if (!r.us && !r.uk) blocked = true;
    }
    return { us, uk, blocked };
  }

  function ipaFrom(t, outer) {
    if (t.parts[0].toLowerCase() !== 'ipa' || t.parts[1]?.toLowerCase() !== 'en') return [];
    const named = new Map();
    let shared = { ...outer };
    for (const value of t.parts.slice(2)) {
      const match = value.match(/^a{1,2}(\d+)=(.*)$/i);
      if (match) {
        const r = region(match[2]);
        named.set(Number(match[1]), { ...r, blocked: !r.us && !r.uk });
      }
      const qualifier = value.match(/^a{1,2}=(.*)$/i);
      if (qualifier) {
        const r = region(qualifier[1]);
        shared = { ...r, blocked: !r.us && !r.uk };
      }
    }
    const result = [];
    let number = 0;
    for (const value of t.parts.slice(2)) {
      const inline = value.match(/<a:([^>]+)>/i);
      const v = value.replace(/<(?:a|aa|q|qq|ref):[^>]*>/gi, '').trim();
      if (/^(\/[^/\n]+\/|\[[^\]\n]+\])$/u.test(v)) {
        number++;
        const r = inline ? region(inline[1]) : named.get(number) || shared;
        if (r.us || r.uk) result.push({ ipa: v, us: r.us, uk: r.uk });
        else if (!inline && !r.blocked) result.push({ ipa: v, common: true });
      }
    }
    return result;
  }

  function parsePronunciations(wikitext) {
    if (typeof wikitext !== 'string') return null;
    const lines = wikitext.split(/\r?\n/);
    let english = false, pronunciationLevel = 0, candidates = [], parent = [];
    for (const line of lines) {
      const heading = line.match(/^(={2,6})\s*([^=]+?)\s*\1\s*$/);
      if (heading) {
        const level = heading[1].length;
        const name = heading[2].trim();
        if (level === 2) english = name === 'English';
        if (!english || level <= pronunciationLevel) pronunciationLevel = 0;
        if (english && /^Pronunciation(?: \d+)?$/.test(name)) pronunciationLevel = level;
        parent = [];
        continue;
      }
      if (!english || !pronunciationLevel) continue;
      const bullet = line.match(/^(\s*[*#:]+)\s*/);
      if (!bullet) continue;
      const depth = bullet[1].trim().length;
      const ts = templates(line);
      let r = labels(line, ts);
      const explicit = /\{\{(?:a|accent|q|qualifier|qual)\|en\|/i.test(line) || /^\s*[*#:]+\s*\(/.test(line);
      if (explicit && !r.us && !r.uk) r = { ...r, blocked: true };
      if (!explicit && depth > 1 && parent[depth - 1]) r = parent[depth - 1];
      parent[depth] = r;
      parent.length = depth + 1;
      // enPR often carries the accent for the immediately following IPA template.
      let enpr = null;
      for (const t of ts) {
        if (t.parts[0].toLowerCase() === 'enpr') enpr = enPRAccent(t);
        else if (t.parts[0].toLowerCase() === 'ipa') {
          candidates.push(...ipaFrom(t, enpr || r));
          enpr = null;
        }
      }
    }
    const american = candidates.find(c => c.us === 2) || candidates.find(c => c.us === 1);
    const common = candidates.find(c => c.common);
    const british = candidates.find(c => c.uk);
    if (!american && !common && !british) return null;
    return { kind: 'pronunciations', american: american?.ipa || null, common: common?.ipa || null, british: british?.ipa || null };
  }

  function choosePronunciation(variants, preference = 'american') {
    if (!variants || variants.kind === 'missing') return null;
    const order = preference === 'british' ? ['british', 'common', 'american'] : ['american', 'common', 'british'];
    for (const kind of order) if (variants[kind]) return { kind, ipa: variants[kind] };
    return null;
  }

  function parsePronunciation(wikitext, preference = 'american') {
    return choosePronunciation(parsePronunciations(wikitext), preference);
  }

  const api = { parsePronunciation, parsePronunciations, choosePronunciation, region, templates };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.IPAedParser = api;
})(globalThis);
