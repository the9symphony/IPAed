const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('copy buttons copy only their own IPA, reset, and survive clipboard failure', async () => {
  class Element {
    constructor(tag) { this.tag = tag; this.children = []; this.listeners = {}; this.style = {}; }
    setAttribute(name, value) { this[name] = value; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    addEventListener(name, fn) { this.listeners[name] = fn; }
    async click() { let stopped = false; await this.listeners.click({ stopPropagation() { stopped = true; } }); return stopped; }
    select() { this.selected = true; }
    remove() { this.removed = true; }
  }
  const written = [], timers = [];
  let clipboardFails = false, fallbackWorks = true;
  const document = {
    createElement: tag => new Element(tag),
    createElementNS: (_ns, tag) => new Element(tag),
    body: new Element('body'),
    execCommand(command) { assert.equal(command, 'copy'); return fallbackWorks; }
  };
  const context = vm.createContext({ document,
    navigator: { clipboard: { async writeText(value) { if (clipboardFails) throw new Error('denied'); written.push(value); } } },
    setTimeout(fn) { timers.push(fn); return timers.length; }, clearTimeout() {} });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'copy-ipa.js'), 'utf8'), context);
  const us = context.IPAedCopy.button('/ˌɛkəˈnɑmɪks/');
  const uk = context.IPAedCopy.button('/ˌiːkəˈnɒmɪks/');
  const spelled = context.IPAedCopy.button('eh-kuh-NAH-mihks', 'respelling');
  assert.equal(spelled.title, 'Copy respelling');
  assert.equal(spelled['aria-label'], 'Copy respelling');
  assert.equal(us.title, 'Copy IPA');
  assert.equal(us['aria-label'], 'Copy IPA');
  assert.equal(await us.click(), true);
  assert.equal(await uk.click(), true);
  assert.deepEqual(written, ['/ˌɛkəˈnɑmɪks/', '/ˌiːkəˈnɒmɪks/']);
  await spelled.click();
  assert.equal(written[2], 'eh-kuh-NAH-mihks');
  assert.equal(spelled['aria-label'], 'Copied respelling');
  assert.equal(us.title, 'Copied');
  timers.shift()();
  assert.equal(us.title, 'Copy IPA');
  assert.equal(await us.click(), true);
  assert.equal(written.length, 4);

  clipboardFails = true;
  const fallback = context.IPAedCopy.button('[tɛst]');
  assert.equal(await fallback.click(), true);
  const field = document.body.children.at(-1);
  assert.equal(field.value, '[tɛst]');
  assert.equal(field.selected, true);
  assert.equal(field.removed, true);
  assert.equal(fallback.title, 'Copied');

  fallbackWorks = false;
  const failure = context.IPAedCopy.button('/failure/');
  assert.equal(await failure.click(), true);
  assert.equal(failure.title, 'Copy failed');
  assert.equal(failure.children[0].children.length, 2, 'failure keeps the copy icon');
});
