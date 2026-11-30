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
    show() {}, hide() { hidden++; }, visible() { return false; }, position() {} };
  const events = { addEventListener(name, fn) { listeners.set(name, fn); }, removeEventListener(name) { listeners.delete(name); } };
  const context = vm.createContext({
    IPAedTooltip: tooltip,
    IPAedSettings: { key: 'ipaedSettings', read: async () => ({ enabled: true, preference: 'american' }) },
    document: events, window: { getSelection: () => selection }, getSelection: () => selection,
    addEventListener: events.addEventListener, removeEventListener: events.removeEventListener,
    setTimeout(fn) { timers.push(fn); return timers.length; }, clearTimeout() {},
    chrome: { runtime: { sendMessage() { sends++; throw new Error('Extension context invalidated.'); } },
      storage: { onChanged: { addListener() {}, removeListener() {} } } }
  });
  const source = fs.readFileSync(path.join(__dirname, '..', 'selection.js'), 'utf8');
  vm.runInContext(source, context);
  await Promise.resolve();
  for (const fn of timers.splice(0)) fn();
  assert.equal(sends, 1);
  assert.equal(removed, 1);
  assert.equal(hidden, 1);
  assert.equal(listeners.size, 0);
});
