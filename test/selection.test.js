const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('an invalidated content script stops instead of logging an uncaught error', async () => {
  const listeners = new Map();
  const timers = [];
  const node = {};
  const range = { cloneRange() { return this; }, getClientRects() { return [{ left: 10, top: 10, width: 40, height: 12, bottom: 22 }]; } };
  const selection = { isCollapsed: false, rangeCount: 1, anchorNode: node, focusNode: node, anchorOffset: 0, focusOffset: 8,
    toString() { return 'peculiar'; }, getRangeAt() { return range; } };
  let sends = 0, removed = 0, hidden = 0;
  const tooltip = { host: { contains() { return false; }, remove() { removed++; } },
    show() {}, hide() { hidden++; }, visible() { return false; }, position() {}, setFormat() {} };
  const events = { addEventListener(name, fn) { listeners.set(name, fn); }, removeEventListener(name) { listeners.delete(name); } };
  const context = vm.createContext({
    IPAedTooltip: tooltip,
    IPAedSettings: { key: 'ipaedSettings', read: async () => ({ enabled: true, preference: 'american' }) },
    IPAedSites: { key: host => 'ipaedSite:' + host, read: async () => true },
    location: { hostname: 'example.com' },
    document: events, window: { getSelection: () => selection }, getSelection: () => selection,
    addEventListener: events.addEventListener, removeEventListener: events.removeEventListener,
    setTimeout(fn) { timers.push(fn); return timers.length; }, clearTimeout() {},
    chrome: { runtime: { sendMessage() { sends++; throw new Error('Extension context invalidated.'); },
      onMessage: { addListener() {}, removeListener() {} } },
      storage: { onChanged: { addListener() {}, removeListener() {} } } }
  });
  const source = fs.readFileSync(path.join(__dirname, '..', 'selection.js'), 'utf8');
  vm.runInContext(source, context);
  await new Promise(resolve => setImmediate(resolve));
  for (const fn of timers.splice(0)) fn();
  assert.equal(sends, 1);
  assert.equal(removed, 1);
  assert.equal(hidden, 1);
  assert.equal(listeners.size, 0);
});

test('site and global switches immediately control open tabs without a reload', async () => {
  const stored = new Map();
  const storageListeners = new Set();
  const storage = { local: {
    async get(key) { return { [key]: stored.get(key) }; },
    async set(values) {
      const changes = {};
      for (const [key, value] of Object.entries(values)) {
        changes[key] = { oldValue: stored.get(key), newValue: value };
        stored.set(key, value);
      }
      for (const listener of storageListeners) listener(changes, 'local');
    },
    async remove(key) {
      const oldValue = stored.get(key);
      stored.delete(key);
      for (const listener of storageListeners) listener({ [key]: { oldValue, newValue: undefined } }, 'local');
    }
  }, onChanged: { addListener(fn) { storageListeners.add(fn); }, removeListener(fn) { storageListeners.delete(fn); } } };
  function page(hostname) {
    const timers = new Map();
    let timerId = 0, shown = false, sends = 0, runtimeListener, format = null;
    const node = {};
    const range = { cloneRange() { return this; }, getClientRects() { return [{ left: 8, top: 8, width: 40, height: 10 }]; } };
    const selection = { isCollapsed: false, rangeCount: 1, anchorNode: node, focusNode: node, anchorOffset: 0, focusOffset: 4,
      toString() { return 'cats'; }, getRangeAt() { return range; } };
    const tooltip = { host: { contains() { return false; }, remove() {} },
      show() { shown = true; }, hide() { shown = false; }, visible() { return shown; }, position() {}, setFormat(value) { format = value; } };
    const events = { addEventListener() {}, removeEventListener() {} };
    const chrome = { storage, runtime: {
      onMessage: { addListener(fn) { runtimeListener = fn; }, removeListener() {} },
      sendMessage(_message, callback) { sends++; callback({ result: { kind: 'common', ipa: '/kæts/' } }); },
      lastError: null
    } };
    const context = vm.createContext({ chrome, URL, location: { hostname }, IPAedTooltip: tooltip,
      document: events, window: { getSelection: () => selection }, getSelection: () => selection,
      addEventListener: events.addEventListener, removeEventListener: events.removeEventListener,
      setTimeout(fn) { const id = ++timerId; timers.set(id, fn); return id; },
      clearTimeout(id) { timers.delete(id); }
    });
    for (const file of ['settings.js', 'sites.js', 'selection.js'])
      vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, { filename: file });
    return { context, timers, get shown() { return shown; }, get sends() { return sends; }, get format() { return format; },
      siteInfo() { let reply; runtimeListener({ type: 'siteInfo' }, {}, value => { reply = value; }); return reply; } };
  }
  const one = page('example.com'), two = page('example.com'), other = page('other.com');
  async function flush() {
    await new Promise(resolve => setImmediate(resolve));
    for (const p of [one, two, other]) {
      for (const fn of p.timers.values()) fn();
      p.timers.clear();
    }
  }
  await flush();
  assert.deepEqual([one.sends, two.sends, other.sends], [1, 1, 1], 'new websites default to enabled');
  await one.context.IPAedSettings.write({ enabled: true, preference: 'american', format: 'both' });
  assert.deepEqual([one.format, two.format, other.format], ['both', 'both', 'both']);
  assert.deepEqual([one.shown, two.shown, other.shown], [true, true, true], 'format switching keeps open tooltips');
  assert.deepEqual([one.sends, two.sends, other.sends], [1, 1, 1], 'format switching sends no lookup');
  assert.equal(one.siteInfo().hostname, 'example.com');
  await one.context.IPAedSites.write('example.com', false);
  assert.deepEqual([one.shown, two.shown, other.shown], [false, false, true]);
  await flush();
  assert.deepEqual([one.sends, two.sends, other.sends], [1, 1, 1], 'disabled site makes no new requests');
  await one.context.IPAedSites.write('example.com', true);
  assert.equal(one.timers.size, 1, 'reenabling schedules a fresh selection lookup');
  await flush();
  assert.deepEqual([one.shown, two.shown, other.shown], [true, true, true]);
  assert.deepEqual([one.sends, two.sends, other.sends], [1, 1, 1], 'reenabling reuses the local cache');
  await one.context.IPAedSettings.write({ enabled: false, preference: 'american' });
  assert.deepEqual([one.shown, two.shown, other.shown], [false, false, false], 'global off wins on all sites');
  await flush();
  assert.deepEqual([one.sends, two.sends, other.sends], [1, 1, 1]);
  await one.context.IPAedSites.write('example.com', false);
  await one.context.IPAedSettings.write({ enabled: true, preference: 'american' });
  await flush();
  assert.deepEqual([one.shown, two.shown, other.shown], [false, false, true],
    'global reenable does not override a disabled website');
});
