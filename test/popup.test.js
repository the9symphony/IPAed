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
  const formats = ['ipa', 'respelling', 'both'].map(value => Object.assign(new Element(), { value, checked: value === 'ipa' }));
  elements['site-row'].hidden = true;
  const sent = [];
  const writes = [];
  const context = vm.createContext({
    document: {
      getElementById: id => elements[id],
      querySelectorAll: () => formats,
      createElement: () => new Element(),
      createTextNode: text => ({ textContent: text })
    },
    chrome: { runtime: { sendMessage(message, callback) { sent.push({ message, callback }); }, lastError: null },
      tabs: { query(_query, callback) { callback([]); }, sendMessage() {} } },
    IPAedAPI: { entryUrl: word => `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}` },
    IPAedCopy: { button: ipa => ({ ipa, type: 'copy-button' }) },
    IPAedSites: { key: host => 'ipaedSite:' + host, read: async () => true, write: async () => {} },
    IPAedSettings: { read: async () => ({ enabled: false, preference: 'american', cotCaughtMerger: false, format: 'ipa' }), write: async value => { writes.push(value); return value; } }
  });
  for (const file of ['respelling.js', 'pronunciation-view.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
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
  formats[0].checked = false; formats[1].checked = true;
  formats[1].fire('change');
  assert.equal(sent.length, 4, 'format switching reuses the displayed lookup');
  assert.equal(result.children[1].textContent, 'ihk-SPEHK-tihd');
  assert.equal(result.children[2].ipa, 'ihk-SPEHK-tihd');
  formats[1].checked = false; formats[2].checked = true;
  formats[2].fire('change');
  assert.equal(sent.length, 4);
  assert.equal(result.children[1].children[0].textContent, '/ɪkˈspɛk.tɪd/');
  assert.equal(result.children[2].children[1].ipa, 'ihk-SPEHK-tihd');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(writes.at(-1).format, 'both');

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
  const formats = ['ipa', 'respelling', 'both'].map(value => Object.assign(new Element(), { value, checked: value === 'ipa' }));
  const writes = [];
  const context = vm.createContext({
    document: { getElementById: id => elements[id], querySelectorAll: () => formats },
    chrome: { runtime: { lastError: null }, tabs: {
      query(_query, callback) { callback([{ id: 17 }]); },
      sendMessage(id, message, callback) {
        assert.equal(id, 17);
        assert.equal(message.type, 'siteInfo');
        callback({ hostname: 'Example.com' });
      }
    } },
    IPAedSettings: { read: async () => ({ enabled: false, preference: 'american', cotCaughtMerger: false, format: 'ipa' }),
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

test('popup places format and manual lookup before the site control', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'popup.html'), 'utf8');
  const ids = ['id="enabled"', 'name="format"', 'id="lookup-form"', 'id="lookup-result"', 'id="site-row"'];
  const positions = ids.map(id => html.indexOf(id));
  assert.ok(positions.every(position => position >= 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.match(html, /Pronunciation using familiar English letters\./);
});
