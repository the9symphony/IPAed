(function (global) {
  'use strict';
  const API = 'https://en.wiktionary.org/w/api.php';
  function entryUrl(word) { return `https://en.wiktionary.org/wiki/${encodeURIComponent(word.replace(/ /g, '_')).replace(/'/g, '%27')}`; }
  async function lookup(word) {
    const url = new URL(API);
    url.search = new URLSearchParams({ action: 'parse', page: word, prop: 'wikitext', format: 'json', formatversion: '2', redirects: '1', origin: '*', maxlag: '5' });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    let response;
    try {
      response = await fetch(url, { signal: controller.signal, credentials: 'omit', headers: { 'Api-User-Agent': 'IPAed/0.1.7 (browser extension; Wiktionary IPA lookup)' } });
    } finally { clearTimeout(timeout); }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (data.error) {
      if (data.error.code === 'missingtitle') return { kind: 'missing' };
      throw new Error(data.error.code || 'API error');
    }
    if (typeof data.parse?.wikitext !== 'string') throw new Error('Invalid API response');
    const exact = global.IPAedParser.parsePronunciations(data.parse.wikitext);
    if (exact) return exact;
    const form = global.IPAedInflection.reference(data.parse.wikitext, word);
    return form ? { kind: 'inflection', ...form } : { kind: 'missing' };
  }
  const api = { lookup, entryUrl };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.IPAedAPI = api;
})(globalThis);
