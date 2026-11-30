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
    // Wiktionary accent parameters are lists of independent labels. An unknown
    // label (e.g. CA or a phonetic qualifier) does not negate an explicit GA.
    const terms = label.toLowerCase()
      .replace(/<<([^<>]+)>>/g, (_, value) => value.split('!')[0])
      .replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1')
      .replace(/\./g, '')
      .replace(/[()]/g, ',')
      .split(/[,;/]|\b(?:and|or)\b/)
      .map(x => x.replace(/^[\s:–—-]+|[\s:–—-]+$/g, '').replace(/\s+/g, ' ').trim());
    let us = 0, uk = 0;
    for (const term of terms) {
      if (/^(?:general american(?: english)?|gen[ -]?am|ga)$/.test(term)) us = 2;
      else if (/^(?:us|usa|united states|american|american english|american accent|us english|ame)$/.test(term)
        || /^(?:(?:north|south|east|west|northern|southern|eastern|western|central|midwestern|northeastern|northwestern|southeastern|southwestern|upper midwestern) )?(?:us|usa|united states)$/.test(term)
        || /^(?:dialects? of|accents? (?:of|in)|some dialects? of|some accents? (?:of|in)) (?:the )?(?:us|usa|united states)$/.test(term)
        || /^(?:new york|ny|new england|california|aave|african-american vernacular|african american english)$/.test(term)) us = Math.max(us, 1);
      if (/^(?:received pronunciation|rp|standard southern british(?: english)?|ssbe?|standard british english)$/.test(term)) uk = 2;
      else if (/^(?:uk|united kingdom|british|british english|british accent|bre)$/.test(term)
        || /^(?:(?:north|south|northern|southern|eastern|western|central|southwest|northwest|southeast|northeast) )?(?:england|scotland|wales|northern ireland)$/.test(term)
        || /^(?:scottish(?: english)?|welsh(?: english)?|london|yorkshire|lancashire|northumbria|midlands)$/.test(term)) uk = Math.max(uk, 1);
    }
    return { us, uk };
  }

  function cotCaught(label) {
    const value = label.toLowerCase().replace(/[‐‑‒–—]/g, '-');
    if (!/\bcot-caught\b/.test(value)) return null;
    if (/\b(?:without(?: the)?|non-|no |not )\s*cot-caught\b/.test(value)) return false;
    return true;
  }

  function otherRegion(label) {
    const terms = label.toLowerCase().replace(/\./g, '').split(/[,;/]|\b(?:and|or)\b/).map(x => x.trim());
    return terms.some(term => /^(?:ca|canada|canadian(?: english| dialects)?|au|aue|australia|australian(?: english)?|nz|nze|new zealand|ireland|irish(?: english)?|ine|india|indian(?: english)?|south africa|singapore|malaysia)$/.test(term));
  }

  function phoneticQualifier(label) {
    // A nested pronunciation bullet may refine its parent's accent rather than
    // name a new one. Only inherit for a recognizable phonetic refinement.
    return /^(?:(?:without|with|no|non-)?\s*(?:\/[^/]+\/\s*)?(?:raising|flapping|rhotic(?:ity)?|merger|split|tapping)|(?:without|with|no|non-)\s*the\s+[\w–-]+\s+(?:merger|split|raising))$/iu.test(label.trim());
  }

  function accentState(label, inherited) {
    const r = region(label);
    const merger = cotCaught(label);
    const foreign = !r.us && !r.uk && otherRegion(label);
    const inheritRegion = (merger !== null || phoneticQualifier(label)) && !foreign && !r.us && !r.uk
      && inherited && (inherited.us || inherited.uk);
    const us = inheritRegion ? inherited.us : r.us;
    const uk = inheritRegion ? inherited.uk : r.uk;
    const sameRegion = inherited && ((us && inherited.us) || (uk && inherited.uk));
    return {
      us, uk, blocked: !us && !uk, foreign,
      merger: merger !== null ? merger : (sameRegion ? inherited.merger ?? null : null)
    };
  }

  function accentTemplate(t, inherited) {
    const [name, language, ...values] = t.parts;
    if (!/^(a|accent|q|qualifier|qual)$/i.test(name) || language?.toLowerCase() !== 'en') return null;
    return accentState(values.join(','), inherited);
  }

  function combineAccents(a, b) {
    if (!a) return b;
    const us = Math.max(a.us, b.us), uk = Math.max(a.uk, b.uk);
    const merger = a.merger !== null && b.merger !== null && a.merger !== b.merger
      ? null : b.merger ?? a.merger ?? null;
    return { us, uk, blocked: !us && !uk, foreign: !us && !uk && (a.foreign || b.foreign), merger };
  }

  function enPRAccent(t, inherited) {
    if (t.parts[0].toLowerCase() !== 'enpr') return null;
    const accents = t.parts.slice(1).filter(value => /^aa?=/i.test(value));
    if (!accents.length) return null;
    let result = null;
    for (const accent of accents) {
      result = combineAccents(result, accentState(accent.slice(accent.indexOf('=') + 1), inherited));
    }
    return result;
  }

  function ipaFrom(t, outer) {
    if (t.parts[0].toLowerCase() !== 'ipa' || t.parts[1]?.toLowerCase() !== 'en') return [];
    const named = new Map();
    let shared = null;
    for (const value of t.parts.slice(2)) {
      const match = value.match(/^a{1,2}(\d+)=(.*)$/i);
      if (match) {
        const number = Number(match[1]);
        named.set(number, combineAccents(named.get(number), accentState(match[2], outer)));
      }
      const qualifier = value.match(/^a{1,2}=(.*)$/i);
      if (qualifier) {
        shared = combineAccents(shared, accentState(qualifier[1], outer));
      }
    }
    shared ||= outer;
    const result = [];
    let number = 0;
    for (const value of t.parts.slice(2)) {
      const inline = value.match(/<(?:a|aa):((?:<<[^<>]*>>|[^<>])*)>/i);
      const v = value.replace(/<(?:a|aa|q|qq|ref):(?:<<[^<>]*>>|[^<>])*>/gi, '').trim();
      if (/^(\/[^/\n]+\/|\[[^\]\n]+\])$/u.test(v)) {
        number++;
        const specific = named.get(number);
        const base = specific && (specific.us || specific.uk || specific.foreign) ? specific
          : (shared.us || shared.uk ? { ...shared, merger: specific?.merger ?? shared.merger ?? null } : specific || shared);
        const inlineAccent = inline && accentState(inline[1], base);
        const r = inlineAccent && (inlineAccent.us || inlineAccent.uk || inlineAccent.foreign) ? inlineAccent : base;
        if (r.us || r.uk) result.push({ ipa: v, us: r.us, uk: r.uk, merger: r.merger ?? null });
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
      const leading = line.match(/^\s*[*#:]+\s*\(([^)]+)\)/);
      const literal = leading && accentState(leading[1]);
      const inherited = depth > 1 && parent[depth - 1];
      let current = literal || inherited || { us: 0, uk: 0, merger: null };
      // enPR often carries the accent for the immediately following IPA template.
      let enpr = null, accentGroup = null;
      for (const t of ts) {
        const accent = accentTemplate(t, current);
        if (accent) {
          accentGroup = combineAccents(accentGroup, accent);
          current = accentGroup;
        } else if (t.parts[0].toLowerCase() === 'enpr') enpr = enPRAccent(t, current);
        else if (t.parts[0].toLowerCase() === 'ipa') {
          const found = ipaFrom(t, enpr || current);
          candidates.push(...found);
          // Wiktionary can nest a qualified IPA variant beneath another IPA.
          if (found.length && found.every(c => c.us === found[0].us && c.uk === found[0].uk && c.merger === found[0].merger))
            current = { us: found[0].us || 0, uk: found[0].uk || 0, merger: found[0].merger, blocked: false };
          else if (!found.length && t.parts.some(value => /^aa?(?:\d+)?=/i.test(value)))
            current = { us: 0, uk: 0, merger: null, blocked: true };
          enpr = null; accentGroup = null;
        }
      }
      parent[depth] = enpr || current;
      parent.length = depth + 1;
    }
    const american = candidates.find(c => c.us === 2) || candidates.find(c => c.us === 1);
    const americanMerged = candidates.find(c => c.us === 2 && c.merger === true)
      || candidates.find(c => c.us === 1 && c.merger === true);
    const common = candidates.find(c => c.common);
    const british = candidates.find(c => c.uk === 2) || candidates.find(c => c.uk === 1);
    if (!american && !common && !british) return null;
    const variants = { kind: 'pronunciations', american: american?.ipa || null, common: common?.ipa || null, british: british?.ipa || null };
    if (americanMerged) variants.americanMerged = americanMerged.ipa;
    return variants;
  }

  function choosePronunciation(variants, preference = 'american', preferCotCaughtMerger = false) {
    if (!variants || variants.kind === 'missing') return null;
    const order = preference === 'british' ? ['british', 'common', 'american'] : ['american', 'common', 'british'];
    for (const kind of order) {
      if (kind === 'american' && preference !== 'british' && preferCotCaughtMerger && variants.americanMerged)
        return { kind, ipa: variants.americanMerged };
      if (variants[kind]) return { kind, ipa: variants[kind] };
    }
    return null;
  }

  function parsePronunciation(wikitext, preference = 'american', preferCotCaughtMerger = false) {
    return choosePronunciation(parsePronunciations(wikitext), preference, preferCotCaughtMerger);
  }

  const api = { parsePronunciation, parsePronunciations, choosePronunciation, region, templates };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.IPAedParser = api;
})(globalThis);
