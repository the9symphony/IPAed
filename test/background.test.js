const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('toolbar settings control requests and reverse priority without a second fetch', async () => {
  const stored = new Map();
  let listener, requests = 0;
  const pages = {
    mixed: '==English==\n===Pronunciation===\n* {{IPA|en|/us/|a=US}}\n* {{IPA|en|/common/}}\n* {{IPA|en|/uk/|a=UK}}',
    shared: '==English==\n===Pronunciation===\n* {{IPA|en|/us/|a=US}}\n* {{IPA|en|/common/}}',
    pour: '==English==\n===Pronunciation===\n* {{enPR|pô|a=RP}}, {{IPA|en|/pɔː/}}\n* {{enPR|pôr|a=GenAm}}, {{IPA|en|/poɹ/}}',
    water: '==English==\n===Pronunciation===\n* {{IPA|en|/ˈwɔː.tə/|a=RP}}\n* {{a|en|GA}}\n** {{IPA|en|/ˈwɔ.tɚ/|a=non-cot-caught}}\n** {{IPA|en|/ˈwɑ.tɚ/|a=cot-caught}}',
    several: '==English==\n===Pronunciation===\n* {{IPA|en|/first/|/second/|a=GA}}',
    britishonly: '==English==\n===Pronunciation===\n* {{IPA|en|/british/|a=RP}}'
  };
  const chrome = {
    storage: { local: {
      async get(key) { return { [key]: stored.get(key) }; },
      async set(values) { for (const [key, value] of Object.entries(values)) stored.set(key, value); },
      async remove(key) { stored.delete(key); }
    } },
    runtime: { onMessage: { addListener(fn) { listener = fn; } } }
  };
  const context = vm.createContext({ chrome, URL, URLSearchParams, AbortController, setTimeout, clearTimeout,
    fetch: async url => {
      requests++;
      const word = url.searchParams.get('page');
      if (word === 'failure') throw new Error('network');
      return { ok: true, json: async () => pages[word]
        ? { parse: { wikitext: pages[word] } } : { error: { code: 'missingtitle' } } };
    }
  });
  function load(file) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, { filename: file });
  }
  context.importScripts = (...files) => files.forEach(load);
  load('background.js');
  const send = word => new Promise(resolve => listener({ type: 'lookup', word }, { url: 'https://example.com/article' }, resolve));

  stored.set('ipaedSettings', { enabled: false, preference: 'american' });
  assert.equal((await send('mixed')).result.kind, 'disabled');
  assert.equal(requests, 0);

  stored.set('ipaedSettings', { enabled: true, preference: 'american' });
  assert.equal((await send('mixed')).result.kind, 'american');
  stored.set('ipaedSettings', { enabled: true, preference: 'british' });
  assert.equal((await send('mixed')).result.kind, 'british');
  assert.equal(requests, 1);

  assert.equal((await send('shared')).result.kind, 'common');
  assert.equal(requests, 2);

  stored.set('ipaedSettings', { enabled: true, preference: 'american' });
  assert.deepEqual(JSON.parse(JSON.stringify((await send('pour')).result)), { kind: 'american', ipa: '/poɹ/' });
  stored.set('ipaedSettings', { enabled: true, preference: 'british' });
  assert.deepEqual(JSON.parse(JSON.stringify((await send('pour')).result)), { kind: 'british', ipa: '/pɔː/' });
  assert.equal(requests, 3);

  stored.set('ipaedSettings', { enabled: true, preference: 'american', cotCaughtMerger: false });
  assert.deepEqual(JSON.parse(JSON.stringify((await send('water')).result)),
    { kind: 'american', ipa: '/ˈwɔ.tɚ/' });
  stored.set('ipaedSettings', { enabled: true, preference: 'american', cotCaughtMerger: true });
  assert.deepEqual(JSON.parse(JSON.stringify((await send('water')).result)),
    { kind: 'american', ipa: '/ˈwɑ.tɚ/' });
  stored.set('ipaedSettings', { enabled: true, preference: 'british', cotCaughtMerger: true });
  assert.deepEqual(JSON.parse(JSON.stringify((await send('water')).result)),
    { kind: 'british', ipa: '/ˈwɔː.tə/' });
  assert.equal(requests, 4);

  stored.set('ipaedSettings', { enabled: false, preference: 'american', cotCaughtMerger: false });
  const manual = word => new Promise(resolve => listener({ type: 'manualLookup', word }, {}, resolve));
  assert.deepEqual(JSON.parse(JSON.stringify((await manual('PoUr')).result)), { kind: 'american', ipa: '/poɹ/' });
  assert.equal(requests, 4, 'manual and automatic lookup share the cache');
  assert.deepEqual(JSON.parse(JSON.stringify((await manual('several')).result)), { kind: 'american', ipa: '/first/' });
  assert.deepEqual(JSON.parse(JSON.stringify((await manual('britishOnly')).result)), { kind: 'british', ipa: '/british/' });
  assert.equal((await manual('unfindableword')).result.kind, 'missing');
  assert.equal((await manual('failure')).error, 'Lookup failed');
  assert.equal((await send('several')).result.kind, 'disabled', 'on-page lookup stays off');
  stored.set('ipaedSettings', { enabled: true, preference: 'american' });
  stored.set('ipaedSite:example.com', false);
  const before = requests;
  assert.equal((await send('newword')).result.kind, 'disabled');
  assert.equal(requests, before, 'disabled site does not make an API request');
  const otherSite = await new Promise(resolve => listener(
    { type: 'lookup', word: 'mixed' }, { url: 'https://other.com/different-path?query=1' }, resolve));
  assert.equal(otherSite.result.kind, 'american', 'a disabled site does not disable other hostnames');
  assert.equal(requests, before, 'another site can reuse the shared pronunciation cache');
  assert.deepEqual(JSON.parse(JSON.stringify((await manual('pour')).result)), { kind: 'american', ipa: '/poɹ/' },
    'manual lookup ignores both automatic controls');
  stored.delete('ipaedSite:example.com');
  assert.equal((await send('newword')).result.kind, 'missing');
  assert.equal(requests, before + 1);
});

test('inflected lookup prefers exact IPA and caches a conservative derived fallback', async () => {
  const stored = new Map([['ipaedSettings', { enabled: true, preference: 'american' }]]);
  const calls = [];
  const pages = {
    cats: '==English==\n===Pronunciation===\n* {{IPA|en|/kæts/}}\n===Noun===\n# {{plural of|en|cat}}',
    dogs: '==English==\n===Noun===\n# {{plural of|en|dog}}',
    dog: '==English==\n===Pronunciation===\n* {{IPA|en|/dɒɡ/|a=RP}}\n* {{IPA|en|/dɔɡ/|a=GA}}',
    children: '==English==\n===Noun===\n# {{plural of|en|child}}',
    ambiguous: '==English==\n===Noun===\n# {{plural of|en|dog}}\n# {{plural of|en|cat}}'
  };
  let listener;
  const chrome = { storage: { local: {
    async get(key) { return { [key]: stored.get(key) }; },
    async set(values) { for (const [key, value] of Object.entries(values)) stored.set(key, value); },
    async remove(key) { stored.delete(key); }
  } }, runtime: { onMessage: { addListener(fn) { listener = fn; } } } };
  const context = vm.createContext({ chrome, URL, URLSearchParams, AbortController, setTimeout, clearTimeout,
    fetch: async url => {
      const word = url.searchParams.get('page'); calls.push(word);
      return { ok: true, json: async () => pages[word]
        ? { parse: { wikitext: pages[word] } } : { error: { code: 'missingtitle' } } };
    }
  });
  context.importScripts = (...files) => files.forEach(file => vm.runInContext(
    fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, { filename: file }));
  context.importScripts('background.js');
  const lookup = word => new Promise(resolve => listener({ type: 'lookup', word }, { url: 'https://example.com/article' }, resolve));
  assert.deepEqual(JSON.parse(JSON.stringify((await lookup('cats')).result)), { kind: 'common', ipa: '/kæts/' });
  assert.deepEqual(calls, ['cats'], 'exact IPA does not fetch the lemma');
  assert.deepEqual(JSON.parse(JSON.stringify((await lookup('dogs')).result)), { kind: 'american', ipa: '/dɔɡz/' });
  assert.deepEqual(calls, ['cats', 'dogs', 'dog']);
  stored.set('ipaedSettings', { enabled: true, preference: 'british' });
  assert.deepEqual(JSON.parse(JSON.stringify((await lookup('dogs')).result)), { kind: 'british', ipa: '/dɒɡz/' });
  assert.equal(calls.length, 3, 'derived result is cached and reselected by preference');
  assert.equal((await lookup('children')).result.kind, 'missing');
  assert.equal((await lookup('ambiguous')).result.kind, 'missing');
  assert.equal(calls.includes('child'), false, 'irregular spelling never fetches the lemma');
});
