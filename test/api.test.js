const test = require('node:test');
const assert = require('node:assert/strict');
require('../parser');
require('../inflection');
const { entryUrl, lookup } = require('../api');

test('entry links encode apostrophes, hyphens, and non-ASCII safely', () => {
  assert.equal(entryUrl("don't"), 'https://en.wiktionary.org/wiki/don%27t');
  assert.equal(entryUrl('mother-in-law'), 'https://en.wiktionary.org/wiki/mother-in-law');
  assert.equal(entryUrl('café'), 'https://en.wiktionary.org/wiki/caf%C3%A9');
});

test('Action API success preserves a regionally identified IPA', async () => {
  const original = global.fetch;
  global.fetch = async (url, options) => {
    assert.equal(url.hostname, 'en.wiktionary.org');
    assert.equal(url.searchParams.get('prop'), 'wikitext');
    assert.equal(options.credentials, 'omit');
    return { ok: true, json: async () => ({ parse: { wikitext: '==English==\n===Pronunciation===\n* {{a|en|US}} {{IPA|en|/ˈtɛst/}}' } }) };
  };
  try { assert.deepEqual(await lookup('test'), { kind: 'pronunciations', american: '/ˈtɛst/', common: null, british: null }); }
  finally { global.fetch = original; }
});

test('missing entry differs from API failure', async () => {
  const original = global.fetch;
  try {
    global.fetch = async () => ({ ok: true, json: async () => ({ error: { code: 'missingtitle' } }) });
    assert.deepEqual(await lookup('madeupword'), { kind: 'missing' });
    global.fetch = async () => ({ ok: false, status: 429 });
    await assert.rejects(lookup('test'), /HTTP 429/);
  } finally { global.fetch = original; }
});

test('exact IPA wins over a form-of reference, while an unpronounced form returns its lemma reference', async () => {
  const original = global.fetch;
  try {
    global.fetch = async url => ({ ok: true, json: async () => ({ parse: { wikitext: url.searchParams.get('page') === 'cats'
      ? '==English==\n===Pronunciation===\n* {{IPA|en|/kæts/}}\n===Noun===\n# {{plural of|en|cat}}'
      : '==English==\n===Noun===\n# {{plural of|en|dog}}' } }) });
    assert.deepEqual(await lookup('cats'), { kind: 'pronunciations', american: null, common: '/kæts/', british: null });
    assert.deepEqual(await lookup('dogs'), { kind: 'inflection', base: 'dog', type: 's' });
  } finally { global.fetch = original; }
});
