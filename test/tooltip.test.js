const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('floating tooltip renders a separate IPA-only copy control for each result', () => {
  class Element {
    constructor(tag) { this.tag = tag; this.style = {}; this.children = []; this.listeners = {}; this.offsetWidth = 180; this.offsetHeight = 90; }
    attachShadow() { this.shadow = new Element('shadow'); return this.shadow; }
    setAttribute(name, value) { this[name] = value; }
    addEventListener(name, fn) { this.listeners[name] = fn; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; this.textContent = ''; }
  }
  const document = {
    createElement: tag => new Element(tag),
    createTextNode: text => ({ textContent: text }),
    documentElement: new Element('html')
  };
  const context = vm.createContext({ document, innerWidth: 800, innerHeight: 600,
    IPAedCopy: { button: ipa => ({ kind: 'copy', ipa }) } });
  for (const file of ['respelling.js', 'pronunciation-view.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'tooltip.js'), 'utf8'), context);
  const tooltip = context.IPAedTooltip;
  const rect = () => ({ left: 100, top: 200, width: 40, height: 20, bottom: 220 });
  const card = tooltip.host.shadow.children[1];
  tooltip.show('economics', { kind: 'american', ipa: '/ˌɛkəˈnɑmɪks/' }, rect, () => {});
  assert.equal(card.children[1].children[0].textContent, '/ˌɛkəˈnɑmɪks/');
  assert.equal(card.children[1].children[1].ipa, '/ˌɛkəˈnɑmɪks/');
  tooltip.show('scheduler', { kind: 'british', ipa: '/ˈʃɛdjələ/' }, rect, () => {});
  assert.equal(card.children[1].children[0].textContent, 'British: ');
  assert.equal(card.children[1].children[2].ipa, '/ˈʃɛdjələ/');
  tooltip.setFormat('both');
  assert.equal(card.children[1].children[1].children[1].ipa, '/ˈʃɛdjələ/');
  assert.equal(card.children[1].children[2].children[1].ipa, 'SHEHD-yuh-luh');
  tooltip.setFormat('respelling');
  assert.equal(card.children[1].children[2].ipa, 'SHEHD-yuh-luh');
  tooltip.show('missing', { kind: 'missing' }, rect, () => {});
  assert.equal(card.children[1].children.length, 0);
});
