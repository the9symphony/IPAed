/* Conservative fallback for English forms with an explicit Wiktionary lemma link. */
(function (global) {
  'use strict';
  function formType(template) {
    const name = template.parts[0].toLowerCase().replace(/_/g, ' ');
    if (template.parts[1]?.toLowerCase() !== 'en') return null;
    if (['plural of', 'third-person singular of'].includes(name)) return 's';
    if (name === 'possessive of') return 'possessive';
    if (['past of', 'simple past of', 'past participle of'].includes(name)) return 'ed';
    if (['present participle of', 'gerund of'].includes(name)) return 'ing';
    if (name === 'comparative of') return 'er';
    if (name === 'superlative of') return 'est';
    if (!['infl of', 'inflection of'].includes(name)) return null;
    const tags = template.parts.slice(3).map(x => x.toLowerCase());
    if (tags.includes('ed-form') || tags.includes('spast') || (tags.includes('past') && tags.includes('part'))) return 'ed';
    if (tags.includes('ing-form') || (tags.includes('pres') && tags.includes('part')) || tags.includes('ger')) return 'ing';
    if (tags.includes('s-verb-form') || (tags.includes('3') && tags.includes('s') && tags.includes('pres'))) return 's';
    if (tags.includes('p') || tags.includes('plural')) return 's';
    if (tags.includes('comp') || tags.includes('comparative')) return 'er';
    if (tags.includes('sup') || tags.includes('superlative')) return 'est';
    return null;
  }
  function regularSpelling(base, type) {
    if (type === 'possessive') return base + "'s";
    if (type === 's') {
      if (/[^aeiou]y$/.test(base)) return base.slice(0, -1) + 'ies';
      if (/(?:s|x|z|ch|sh)$/.test(base)) return base + 'es';
      return base + 's';
    }
    if (type === 'ed') {
      if (/[^aeiou]y$/.test(base)) return base.slice(0, -1) + 'ied';
      if (/[^aeiou][aeiou][^aeiouyw]$/.test(base) && base.length <= 4) return base + base.at(-1) + 'ed';
      return base + (base.endsWith('e') ? 'd' : 'ed');
    }
    if (type === 'ing') {
      if (/[^aeiou]ie$/.test(base)) return base.slice(0, -2) + 'ying';
      if (/[^aeiou]e$/.test(base) && !/ee$/.test(base)) return base.slice(0, -1) + 'ing';
      if (/[^aeiou][aeiou][^aeiouyw]$/.test(base) && base.length <= 4) return base + base.at(-1) + 'ing';
      return base + 'ing';
    }
    if (type === 'er' || type === 'est') {
      const suffix = type === 'er' ? 'er' : 'est';
      if (/[^aeiou]y$/.test(base)) return base.slice(0, -1) + 'i' + suffix;
      if (/[^aeiou][aeiou][^aeiouyw]$/.test(base) && base.length <= 4) return base + base.at(-1) + suffix;
      return base + (base.endsWith('e') ? suffix.slice(1) : suffix);
    }
    return null;
  }
  function reference(wikitext, requested) {
    if (typeof wikitext !== 'string') return null;
    const target = requested.toLowerCase();
    let english = false;
    const found = [];
    for (const line of wikitext.split(/\r?\n/)) {
      const heading = line.match(/^==\s*([^=]+?)\s*==\s*$/);
      if (heading) { english = heading[1] === 'English'; continue; }
      if (!english || !/^#(?![:*])/.test(line)) continue;
      for (const template of global.IPAedParser.templates(line)) {
        const type = formType(template);
        const base = template.parts[2]?.trim().toLowerCase();
        if (!type || !base || !/^[a-z]+$/.test(base) || regularSpelling(base, type) !== target) continue;
        found.push({ base, type });
      }
    }
    if (!found.length || found.some(item => item.base !== found[0].base || item.type !== found[0].type)) return null;
    return found[0];
  }
  function inflectIpa(ipa, type, region) {
    const match = typeof ipa === 'string' && ipa.match(/^\/([^\/\[\]()\s]+)\/$/u);
    if (!match) return null;
    let body = match[1];
    const last = body.at(-1);
    const addsSyllable = ['ing', 'er', 'est'].includes(type)
      || (type === 's' || type === 'possessive') && (/[szʃʒ]/u.test(last) || body.endsWith('t͡ʃ') || body.endsWith('d͡ʒ'))
      || type === 'ed' && (last === 't' || last === 'd');
    if (addsSyllable && !/[ˈˌ]/u.test(body)) {
      const nuclei = body.replace(/(?:eɪ|aɪ|ɔɪ|aʊ|oʊ)/gu, 'V').match(/[Vɑɒæɛɪɔʊʌəɚɜieouɐ]/gu) || [];
      if (nuclei.length !== 1) return null;
      body = 'ˈ' + body;
    }
    if (type === 's' || type === 'possessive') {
      if (/[szʃʒ]/u.test(last) || body.endsWith('t͡ʃ') || body.endsWith('d͡ʒ')) body += 'ɪz';
      else if (/[p t k f θ]/u.test(last)) body += 's';
      else body += 'z';
    } else if (type === 'ed') {
      body += last === 't' || last === 'd' ? 'ɪd' : /[p k f s ʃ θ t͡ʃ]/u.test(last) ? 't' : 'd';
    } else if (type === 'ing') body += 'ɪŋ';
    else if (type === 'er') body += region === 'british' ? 'ə' : 'ɚ';
    else if (type === 'est') body += 'ɪst';
    else return null;
    return '/' + body + '/';
  }
  function derive(base, type) {
    if (!base || base.kind !== 'pronunciations') return null;
    const values = {};
    for (const key of ['american', 'common', 'british', 'americanMerged']) {
      values[key] = base[key] && !(type === 'er' && key === 'common') ? inflectIpa(base[key], type, key) : null;
    }
    if (!values.american && !values.common && !values.british) return null;
    const result = { kind: 'pronunciations', american: values.american, common: values.common, british: values.british };
    if (values.americanMerged) result.americanMerged = values.americanMerged;
    return result;
  }
  const api = { reference, derive, inflectIpa, regularSpelling };
  global.IPAedInflection = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
