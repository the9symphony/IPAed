const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { convert } = require('../respelling');
const { choosePronunciation } = require('../parser');

test('vowels, diphthongs, consonants, affricates and rhotic vowels use the documented English subset', () => {
  const cases = [
    ['/iː/', 'EE'], ['/ɪ/', 'IH'], ['/ɛ/', 'EH'], ['/æ/', 'A'], ['/ɑː/', 'AH'],
    ['/ɔː/', 'AW'], ['/ʊ/', 'UUH'], ['/uː/', 'OO'], ['/ʌ/', 'UH'], ['/ə/', 'UH'],
    ['/ɝ/', 'ER'], ['/ɚ/', 'ER'], ['/ɒ/', 'O'], ['/e/', 'EH'], ['/o/', 'OH'],
    ['/eɪ/', 'AY'], ['/aɪ/', 'EYE'], ['/ɔɪ/', 'OY'], ['/aʊ/', 'OW'],
    ['/oʊ/', 'OH'], ['/əʊ/', 'OH'], ['/ɛə/', 'AIR'], ['/ɪə/', 'EER'],
    ['/t͡ʃi/', 'CHEE'], ['/d͡ʒi/', 'JEE'], ['/ʃi/', 'SHEE'], ['/ʒi/', 'ZHEE'],
    ['/θi/', 'THEE'], ['/ði/', 'DHEE'], ['/iŋ/', 'EENG'], ['/jɛs/', 'YEHS'],
    ['/ɹɛd/', 'REHD'], ['/ʍɪtʃ/', 'WHIHCH'], ['/ɡoʊ/', 'GOH'],
    ['/poɹ/', 'POR'], ['/ɪɚ/', 'EER'], ['/ɜːɹ/', 'ER']
  ];
  for (const [ipa, expected] of cases) assert.equal(convert(ipa), expected, ipa);
});

test('stress, explicit syllables and inferred syllables respect the IPA rather than the spelling', () => {
  const cases = [
    ['/ˌiːkəˈnɑmɪks/', 'ee-kuh-NAH-mihks'],
    ['/ˈkʌmftɚbəl/', 'KUHMF-ter-buhl'],
    ['/pɹəˌnʌnsiˈeɪʃən/', 'pruh-nuhn-see-AY-shuhn'],
    ['/saɪˈkɑlədʒi/', 'seye-KAH-luh-jee'],
    ['/ˈbjutəfəl/', 'BYOO-tuh-fuhl'],
    ['/ɪˈnʌf/', 'ih-NUHF'],
    ['/ˈpɑlətɪks/', 'PAH-luh-tihks'],
    ['/ˈwɑtɚ/', 'WAH-ter'],
    ['/ˈæp.əl/', 'AP-uhl'],
    ['/ˈmæɡ.nɪt/', 'MAG-niht'],
    ['/ˈbʌtn̩/', 'BUHT-uhn'],
    ['/ˈbʌtl̩/', 'BUHT-uhl'],
    ['[ˈbɛɾ.ɚ]', 'BEHD-er'],
    ['/eɪ̯/', 'AY'], ['/ˈkʰæt/', 'KAT'], ['[fʊt̚]', 'FUUHT']
  ];
  for (const [ipa, expected] of cases) assert.equal(convert(ipa), expected, ipa);
});

test('actual Wiktionary entries: reviewed 151-entry snapshot keeps selected IPA and conversion stable', () => {
  const rows = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/respelling-corpus.json'), 'utf8'));
  assert.ok(rows.length >= 100);
  const kinds = new Set(rows.map(row => row.kind));
  assert.deepEqual([...kinds].sort(), ['american', 'british', 'common']);
  for (const row of rows) {
    assert.ok(Number.isInteger(row.revision), row.word);
    assert.equal(convert(row.ipa), row.respelling, `${row.word} at revision ${row.revision}`);
    assert.match(row.respelling, /^[A-Za-z-]+$/, row.word);
  }
  const byWord = Object.fromEntries(rows.map(row => [row.word, row]));
  for (const [word, expected] of Object.entries({
    economics: 'eh-kuh-NAH-mihks', pronunciation: 'pruh-nuhn-see-AY-shuhn',
    psychology: 'seye-KAH-luh-jee', beautiful: 'BYOO-tih-fuhl',
    politics: 'PAH-lih-tihks', water: 'WAW-ter', winter: 'WIHN-tuh',
    cats: 'KATS', dogs: 'DAWGZ', horses: 'HOR-sihz',
    walked: 'WAWKT', played: 'PLAYD', wanted: 'WAHN-tihd',
    running: 'RUHN-ihng', swimming: 'SWIHM-eeng', making: 'MAY-kihng',
    better: 'BEHD-er', pour: 'POR', foot: 'FUUHT', apple: 'AP-uhl'
  })) assert.equal(byWord[word]?.respelling, expected, word);
});

test('unsupported and malformed IPA is never partially respelled', () => {
  for (const ipa of ['/ˈɛv.(ə.)ɹi/', '/ˈkʌmf.tə(ɹ).bəl/', '[ɹɐɪʔt]',
    '/kæt̃/', '/kæt//', '[kæt/', '/kæt', 'kæt', '//', '/ˈ/', '/tː/', '/aβ/'])
    assert.equal(convert(ipa), null, ipa);
});

test('accent and merger choices retain distinct IPA before local conversion', () => {
  const variants = { kind: 'pronunciations', american: '/ˈwɔtɚ/',
    americanMerged: '/ˈwɑtɚ/', british: '/ˈwɔːtə/', common: null };
  assert.equal(convert(choosePronunciation(variants, 'american').ipa), 'WAW-ter');
  assert.equal(convert(choosePronunciation(variants, 'american', true).ipa), 'WAH-ter');
  assert.equal(convert(choosePronunciation(variants, 'british').ipa), 'WAW-tuh');
  assert.equal(convert(choosePronunciation(variants, 'british', true).ipa), 'WAW-tuh');
});

test('both views share regional labels, copy payloads, and unavailable fallback', () => {
  class Element {
    constructor() { this.children = []; this.textContent = ''; this.className = ''; }
    replaceChildren() { this.children = []; this.textContent = ''; }
    append(...children) { this.children.push(...children); }
  }
  const context = vm.createContext({
    document: { createElement: () => new Element(), createTextNode: text => ({ textContent: text }) },
    IPAedCopy: { button: (value, label) => ({ value, label }) }
  });
  for (const file of ['respelling.js', 'pronunciation-view.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
  const target = new Element();
  const view = context.IPAedView;
  view.render(target, { kind: 'british', ipa: '/ˈwɔːtə/' }, 'both');
  assert.equal(target.children[0].textContent, 'British: ');
  assert.equal(target.children[1].children[1].value, '/ˈwɔːtə/');
  assert.equal(target.children[2].children[1].value, 'WAW-tuh');
  view.render(target, { kind: 'common', ipa: '/kæts/' }, 'respelling');
  assert.equal(target.children[0].textContent, 'Common: ');
  assert.equal(target.children[2].value, 'KATS');
  view.render(target, { kind: 'american', ipa: '/ˈɛv.(ə.)ɹi/' }, 'respelling');
  assert.equal(target.children[1].value, '/ˈɛv.(ə.)ɹi/');
  assert.equal(target.children[2].textContent, 'Respelling unavailable');
  view.render(target, { kind: 'missing' }, 'both');
  assert.equal(target.children.length, 0);
});
