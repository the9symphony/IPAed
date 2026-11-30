const test = require('node:test');
const assert = require('node:assert/strict');
const parser = require('../parser');
const { reference, derive, inflectIpa } = require('../inflection');

const entry = definition => `==English==\n===Noun===\n# ${definition}\n==French==\n# {{plural of|en|wrong}}`;

test('structured Wiktionary form references validate the exact spelling and reject ambiguity', () => {
  const cases = [
    ['cats', '{{plural of|en|cat}}', 'cat', 's'],
    ['dogs', '{{plural of|en|dog}}', 'dog', 's'],
    ['horses', '{{plural of|en|horse}}', 'horse', 's'],
    ['walked', '{{infl of|en|walk||ed-form}}', 'walk', 'ed'],
    ['played', '{{infl of|en|play||ed-form}}', 'play', 'ed'],
    ['wanted', '{{infl of|en|want||ed-form}}', 'want', 'ed'],
    ['stopped', '{{infl of|en|stop||ed-form}}', 'stop', 'ed'],
    ['running', '{{infl of|en|run||ing-form}}', 'run', 'ing'],
    ['swimming', '{{infl of|en|swim||ing-form}}', 'swim', 'ing'],
    ['making', '{{infl of|en|make||ing-form}}', 'make', 'ing'],
    ['biggest', '{{superlative of|en|big}}', 'big', 'est'],
    ['happier', '{{comparative of|en|happy}}', 'happy', 'er'],
    ["John's", '{{possessive of|en|John}}', 'john', 'possessive']
  ];
  for (const [word, template, base, type] of cases)
    assert.deepEqual(reference(entry(template), word), { base, type }, word);
  for (const [word, template] of [
    ['children', '{{plural of|en|child}}'], ['mice', '{{plural of|en|mouse}}'],
    ['feet', '{{plural of|en|foot}}'], ['went', '{{infl of|en|go||ed-form}}'],
    ['bought', '{{infl of|en|buy||ed-form}}'], ['thought', '{{infl of|en|think||ed-form}}'],
    ['better', '{{comparative of|en|good}}'],
    ["John's", '{{plural of|en|John}}']
  ]) assert.equal(reference(entry(template), word), null, word);
  assert.equal(reference(entry('an independent noun'), 'news'), null);
  assert.equal(reference(entry('an independent noun'), 'buses'), null);
  assert.equal(reference(entry('{{plural of|en|ax}} {{plural of|en|axe}}'), 'axes'), null);
  assert.equal(reference('==French==\n# {{plural of|en|cat}}', 'cats'), null);
});

test('phonological endings match Wiktionary examples without copying the base IPA unchanged', () => {
  // Expected values checked against en.wiktionary.org/wiki/{cats,dogs,horses,
  // walked,played,wanted,running,swimming,making,biggest,happier}.
  const cases = [
    ['/kæt/', 's', '/kæts/'], ['/dɔɡ/', 's', '/dɔɡz/'], ['/hoɹs/', 's', '/ˈhoɹsɪz/'],
    ['/wɔk/', 'ed', '/wɔkt/'], ['/pleɪ/', 'ed', '/pleɪd/'], ['/wɑnt/', 'ed', '/ˈwɑntɪd/'],
    ['/stɑp/', 'ed', '/stɑpt/'],
    ['/ɹʌn/', 'ing', '/ˈɹʌnɪŋ/'], ['/swɪm/', 'ing', '/ˈswɪmɪŋ/'],
    ['/meɪk/', 'ing', '/ˈmeɪkɪŋ/'], ['/bɪɡ/', 'est', '/ˈbɪɡɪst/'],
    ['/ˈhæpi/', 'er', '/ˈhæpiɚ/']
  ];
  for (const [base, type, expected] of cases) assert.equal(inflectIpa(base, type, 'american'), expected, base + type);
  assert.equal(inflectIpa('/ˈhæpi/', 'er', 'british'), '/ˈhæpiə/');
  assert.equal(inflectIpa('[ˈhæpi]', 'er', 'american'), null);
  assert.equal(inflectIpa('/ˈmeɪ(k)/', 'ing', 'american'), null);
  assert.equal(inflectIpa('/əbaʊt/', 'ing', 'american'), null);
  assert.equal(inflectIpa('/dɔɡ/', 'possessive', 'american'), '/dɔɡz/');
});

test('derived regional variants keep the original priority categories', () => {
  const base = { kind: 'pronunciations', american: '/dɔɡ/', common: null, british: '/dɒɡ/', americanMerged: '/dɑɡ/' };
  const forms = derive(base, 's');
  assert.deepEqual(forms, { kind: 'pronunciations', american: '/dɔɡz/', common: null,
    british: '/dɒɡz/', americanMerged: '/dɑɡz/' });
  assert.deepEqual(parser.choosePronunciation(forms), { kind: 'american', ipa: '/dɔɡz/' });
  assert.deepEqual(parser.choosePronunciation(forms, 'british'), { kind: 'british', ipa: '/dɒɡz/' });
  assert.deepEqual(parser.choosePronunciation(forms, 'american', true), { kind: 'american', ipa: '/dɑɡz/' });
  assert.equal(derive({ kind: 'missing' }, 's'), null);
});

test('exact irregular and contracted forms use their own documented IPA', () => {
  const cases = [
    ['children', '/ˈt͡ʃɪldɹən/', 'US'], ['mice', '/maɪs/', 'US'], ['feet', '/ˈfiːt/', 'US'],
    ['went', '/wɛnt/', 'US'], ['bought', '/ˈbɔt/', 'GA'], ['thought', '/θɔt/', 'GA'],
    ['better', '[ˈbɛɾ.ɚ]', 'GA'], ['biggest', '/ˈbɪɡ.ɪst/', null],
    ['happier', '/ˈhæpi.ɚ/', 'GA'], ["doesn't", '/ˈdʌz.ənt/', 'US'],
    ["can't", '/kænt/', 'US']
  ];
  for (const [word, ipa, accent] of cases) {
    const line = `* {{IPA|en|${ipa}${accent ? `|a=${accent}` : ''}}}`;
    assert.deepEqual(parser.parsePronunciation(`==English==\n===Pronunciation===\n${line}`),
      { kind: accent ? 'american' : 'common', ipa }, word);
  }
  assert.equal(parser.parsePronunciation("==English==\n===Proper noun===\n# John's College"), null);
});
