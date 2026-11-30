const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('manual popup lookup focuses, validates, renders, and ignores stale responses', async () => {
  class Element {
    constructor() {
      this.listeners = new Map(); this.children = []; this.hidden = false;
      this.checked = false; this.disabled = true; this.value = ''; this.textContent = '';
    }
    addEventListener(type, fn) { this.listeners.set(type, fn); }
    fire(type) { this.listeners.get(type)?.({ preventDefault() {} }); }
    replaceChildren() { this.children = []; this.textContent = ''; }
    append(...children) { this.children.push(...children); }
    focus() { this.focused = true; }
  }
  const ids = ['enabled', 'british', 'cotCaughtMerger', 'site-row', 'site-enabled', 'site-host', 'error', 'lookup-form',
    'lookup-word', 'lookup-result', 'lookup-source'];
  const elements = Object.fromEntries(ids.map(id => [id, new Element()]));
  elements['site-row'].hidden = true;
  const sent = [];
  const context = vm.createContext({
    document: {
      getElementById: id => elements[id],
      createElement: () => new Element(),
      createTextNode: text => ({ textContent: text })
    },
    chrome: { runtime: { sendMessage(message, callback) { sent.push({ message, callback }); }, lastError: null },
      tabs: { query(_query, callback) { callback([]); }, sendMessage() {} } },
    IPAedAPI: { entryUrl: word => `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}` },
    IPAedCopy: { button: ipa => ({ ipa, type: 'copy-button' }) },
    IPAedSites: { key: host => 'ipaedSite:' + host, read: async () => true, write: async () => {} },
    IPAedSettings: { read: async () => ({ enabled: false, preference: 'american', cotCaughtMerger: false }), write: async value => value }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'popup.js'), 'utf8'), context);
  await Promise.resolve();
  const input = elements['lookup-word'], form = elements['lookup-form'];
  const result = elements['lookup-result'], source = elements['lookup-source'];
  assert.equal(input.focused, true);
  assert.equal(elements['site-row'].hidden, true, 'unsupported pages hide the website switch');

  form.fire('submit');
  assert.equal(sent.length, 0);
  assert.equal(result.hidden, true);

  input.value = ' two words ';
  input.fire('input'); form.fire('submit');
  assert.equal(sent.length, 0);
  assert.equal(result.textContent, 'Enter one English word');

  input.value = '  ECONOMICS  ';
  input.fire('input'); form.fire('submit');
  assert.deepEqual({ ...sent[0].message }, { type: 'manualLookup', word: 'ECONOMICS' });
  assert.equal(source.href, 'https://en.wiktionary.org/wiki/ECONOMICS');
  assert.equal(result.textContent, 'Looking up…');

  input.value = 'every';
  input.fire('input'); form.fire('submit');
  sent[1].callback({ result: { kind: 'american', ipa: '/ˈɛv.(ə.)ɹi/' } });
  sent[0].callback({ result: { kind: 'british', ipa: '/wrong/' } });
  assert.equal(result.children[0].textContent, '/ˈɛv.(ə.)ɹi/');
  assert.equal(result.children[1].ipa, '/ˈɛv.(ə.)ɹi/');

  input.value = 'scheduler';
  input.fire('input'); form.fire('submit');
  sent[2].callback({ result: { kind: 'british', ipa: '/ˈʃɛdjələ/' } });
  assert.equal(result.children[0].textContent, 'British: ');
  assert.equal(result.children[1].textContent, '/ˈʃɛdjələ/');
  assert.equal(result.children[2].ipa, '/ˈʃɛdjələ/');

  input.value = 'expected';
  input.fire('input'); form.fire('submit');
  sent[3].callback({ result: { kind: 'common', ipa: '/ɪkˈspɛk.tɪd/' } });
  assert.equal(result.children[0].textContent, 'Common: ');

  input.value = 'unfindable';
  input.fire('input'); form.fire('submit');
  sent[4].callback({ result: { kind: 'missing' } });
  assert.equal(result.textContent, 'Pronunciation not found');
  assert.equal(source.hidden, false);

  input.value = 'failure';
  input.fire('input'); form.fire('submit');
  sent[5].callback({ error: 'Lookup failed' });
  assert.equal(result.textContent, 'Lookup failed');
});

test('website control loads the active hostname and saves independently of global mode', async () => {
  class Element {
    constructor() { this.listeners = new Map(); this.hidden = true; this.disabled = true; this.checked = false; this.value = ''; }
    addEventListener(type, fn) { this.listeners.set(type, fn); }
    fire(type) { this.listeners.get(type)?.({ preventDefault() {} }); }
    focus() {}
  }
  const ids = ['enabled', 'british', 'cotCaughtMerger', 'site-row', 'site-enabled', 'site-host',
    'error', 'lookup-form', 'lookup-word', 'lookup-result', 'lookup-source'];
  const elements = Object.fromEntries(ids.map(id => [id, new Element()]));
  const writes = [];
  const context = vm.createContext({
    document: { getElementById: id => elements[id] },
    chrome: { runtime: { lastError: null }, tabs: {
      query(_query, callback) { callback([{ id: 17 }]); },
      sendMessage(id, message, callback) {
        assert.equal(id, 17);
        assert.equal(message.type, 'siteInfo');
        callback({ hostname: 'Example.com' });
      }
    } },
    IPAedSettings: { read: async () => ({ enabled: false, preference: 'american', cotCaughtMerger: false }),
      write: async () => {} },
    IPAedSites: { key: host => 'ipaedSite:' + host, read: async () => true,
      write: async (host, value) => { writes.push([host, value]); } }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'popup.js'), 'utf8'), context);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(elements.enabled.checked, false, 'global lookup may be off');
  assert.equal(elements['site-row'].hidden, false);
  assert.equal(elements['site-host'].textContent, 'example.com');
  assert.equal(elements['site-enabled'].checked, true);
  elements['site-enabled'].checked = false;
  elements['site-enabled'].fire('change');
  await new Promise(resolve => setImmediate(resolve));
  elements['site-enabled'].checked = true;
  elements['site-enabled'].fire('change');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(writes, [['example.com', false], ['example.com', true]]);
});
