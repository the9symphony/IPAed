const test = require('node:test');
const assert = require('node:assert/strict');
const { parsePronunciation: parse, parsePronunciations, choosePronunciation, region, templates } = require('../parser');

// These short wikitext fixtures reproduce the regional IPA lines verified on
// the linked Wiktionary entries. They are not full live page snapshots.
test('US priority, IPA marks and other language isolation: peculiar', () => {
  const page = `==English==
===Pronunciation===
* {{a|en|UK}} {{IPA|en|/pɪˈkjuː.li.ə/|/pəˈkjuː.li.ə/}}
* {{a|en|US}} {{IPA|en|/pɪˈkjul.jɚ/|/pəˈkjul.jɚ/}}
==Spanish==
===Pronunciation===
* {{IPA|es|/pekuˈljaɾ/}}`;
  assert.deepEqual(parse(page), { kind: 'american', ipa: '/pɪˈkjul.jɚ/' });
});

test('first General American beats earlier US and British results', () => {
  const page = `==English==
===Pronunciation===
* {{a|en|RP}} {{IPA|en|/ˈdɑːtə/}}
* {{a|en|US}} {{IPA|en|/ˈdætə/}}
* {{a|en|Received Pronunciation|General American}} {{IPA|en|/ˈdeɪtə/}}`;
  assert.deepEqual(parse(page), { kind: 'american', ipa: '/ˈdeɪtə/' });
});

test('British only: scheduler', () => {
  const page = `==English==
===Pronunciation===
* {{a|en|UK}} {{IPA|en|/ˈʃɛdjələ/|/ˈskɛdjələ/}}
* {{audio|en|scheduler-us.ogg|US}}`;
  assert.deepEqual(parse(page), { kind: 'british', ipa: '/ˈʃɛdjələ/' });
});

test('multiple etymologies and pronunciation sections: don’t', () => {
  const page = `==English==
===Etymology 1===
====Pronunciation====
* {{a|en|Received Pronunciation}} {{IPA|en|/dəʊnt/|[dəʊ̯nt̚]}}
* {{a|en|General American|Canada}} {{IPA|en|/doʊnt/|[doʊ̯nt̚]}}
====Verb====
* {{IPA|en|/wrong/}}
===Etymology 2===
====Pronunciation====
* {{a|en|US}} {{IPA|en|/different/}}`;
  assert.deepEqual(parse(page), { kind: 'american', ipa: '/doʊnt/' });
});

test('heteronym sections remain separate and first standard form wins', () => {
  const page = `==English==
===Pronunciation 1===
* {{a|en|RP}} {{IPA|en|/ˈɹɛk.ɔːd/}}
===Noun===
===Pronunciation 2===
* {{a|en|General American}} {{IPA|en|/ɹɪˈkɔɹd/}}`;
  assert.deepEqual(parse(page), { kind: 'american', ipa: '/ɹɪˈkɔɹd/' });
});

test('template per-value accents, secondary stress, and brackets', () => {
  const page = `==English==
===Pronunciation===
* {{IPA|en|/ˌtɛstˈɪŋ/|[ˌtɛstˈɪŋ]|a1=UK|a2=US}}`;
  assert.deepEqual(parse(page), { kind: 'american', ipa: '[ˌtɛstˈɪŋ]' });
});

test('IPA template shared a= accent is recognized', () => {
  const page = `==English==
===Pronunciation===
* {{IPA|en|/pɪˈkjuː.li.ə/|a=UK}}
* {{IPA|en|/pɪˈkjul.jɚ/|a=US}}`;
  assert.deepEqual(parse(page), { kind: 'american', ipa: '/pɪˈkjul.jɚ/' });
});

test('IPA inline accent is recognized without changing IPA notation', () => {
  const page = `==English==
===Pronunciation===
* {{IPA|en|/ˈtɛst/<a:RP>|/ˌtɛstˈɪŋ/<a:GA>}}`;
  assert.deepEqual(parse(page), { kind: 'american', ipa: '/ˌtɛstˈɪŋ/' });
});

test('pour: enPR accent labels identify RP and GenAm before adjacent IPA', () => {
  // English Wiktionary pour, Pronunciation section, checked 2026-11-30.
  const page = `==English==
===Pronunciation===
* {{enPR|pô|a=RP}}, {{IPA|en|/pɔː/}}
* {{enPR|pôr|a=GenAm}}, {{IPA|en|/poɹ/}}
** {{audio|en|En-us-pour.ogg|a=US}}
* {{enPR|pōr|a=rhotic,non-horse-hoarse}}, {{IPA|en|/po(ː)ɹ/}}
* {{IPA|en|/poə/|a=non-rhotic,non-horse-hoarse}}`;
  assert.deepEqual(parsePronunciations(page), {
    kind: 'pronunciations', american: '/poɹ/', common: null, british: '/pɔː/'
  });
  assert.deepEqual(parse(page, 'american'), { kind: 'american', ipa: '/poɹ/' });
  assert.deepEqual(parse(page, 'british'), { kind: 'british', ipa: '/pɔː/' });
});

test('enPR accents attach only to their own IPA when pairs share a bullet', () => {
  const page = '==English==\n===Pronunciation===\n* {{enPR|first|a=RP}}, {{IPA|en|/uk/}}; {{enPR|second|a=GenAm}}, {{IPA|en|/us/}}';
  assert.deepEqual(parsePronunciations(page), {
    kind: 'pronunciations', american: '/us/', common: null, british: '/uk/'
  });
});

test('accent evidence is independent of unknown or phonetic qualifiers', () => {
  const cases = [
    ['General American', 2, 0], ['GA,CA', 2, 0], ['GenAm; non-rhotic', 2, 0],
    ['American English', 1, 0], ['U.S.A.', 1, 0], ['United States', 1, 0],
    ['Southern US, flapping', 1, 0], ['NY,Italian American,somewhat <<dated>>', 1, 0],
    ['RP, Southern England', 0, 2], ['Standard Southern British', 0, 2], ['SSB', 0, 2],
    ['British English', 0, 1], ['Northern England, Midlands', 0, 1],
    ['Scotland, Northern Ireland', 0, 1], ['Wales', 0, 1],
    ['GA,RP,CA', 2, 2], ['US or UK', 1, 1],
    ['CA', 0, 0], ['Canadian English', 0, 0], ['Ireland', 0, 0],
    ['North American', 0, 0], ['American Samoa', 0, 0], ['British Columbia', 0, 0],
    ['Italian American', 0, 0], ['not US', 0, 0], ['unknown accent', 0, 0]
  ];
  for (const [label, us, uk] of cases) assert.deepEqual(region(label), { us, uk }, label);
});

test('economics: shared IPA label GA,CA outranks earlier RP', () => {
  // https://en.wiktionary.org/w/index.php?title=economics&action=edit&section=3
  const page = `==English==
===Pronunciation===
* {{IPA|en|/ˌiːkəˈnɒmɪks/|/ˌɛ-/|a=RP}}
* {{audio|en|En-uk-economics.ogg|a=RP|IPA=/ˌɛkəˈnɒmɪks/}}
* {{IPA|en|/ˌɛkəˈnɑmɪks/|/ˌi-/|a=GA,CA}}
* {{audio|en|En-us-economics.ogg|a=GA|IPA=/ˌikəˈnɑmɪks/}}
* {{IPA|en|/ˌiːkəˈnɔmɪks/|/ˌɛ-/|a=AU}}`;
  assert.deepEqual(parsePronunciations(page), {
    kind: 'pronunciations', american: '/ˌɛkəˈnɑmɪks/', common: null, british: '/ˌiːkəˈnɒmɪks/'
  });
  assert.deepEqual(parse(page, 'american'), { kind: 'american', ipa: '/ˌɛkəˈnɑmɪks/' });
  assert.deepEqual(parse(page, 'british'), { kind: 'british', ipa: '/ˌiːkəˈnɒmɪks/' });
});

test('every: shared RP,GA,CA pronunciation serves both priorities', () => {
  // https://en.wiktionary.org/w/index.php?title=every&action=edit&section=4
  const page = `==English==\n===Pronunciation===
* {{IPA|en|/ˈɛv.(ə.)ɹi/|a=RP,GA,CA}}
* {{audio|en|En-us-every.ogg|a=US}}
* {{IPA|en|/ˈev.(ə.)ɹi/|a=AU,NZ}}`;
  assert.deepEqual(parsePronunciations(page), {
    kind: 'pronunciations', american: '/ˈɛv.(ə.)ɹi/', common: null, british: '/ˈɛv.(ə.)ɹi/'
  });
  assert.deepEqual(parse(page), { kind: 'american', ipa: '/ˈɛv.(ə.)ɹi/' });
  assert.deepEqual(parse(page, 'british'), { kind: 'british', ipa: '/ˈɛv.(ə.)ɹi/' });
});

test('economic and economy: GA survives Canadian dialect qualifiers', () => {
  // https://en.wiktionary.org/w/index.php?title=economic&action=edit&section=3
  const economic = `==English==\n===Pronunciation===
* {{IPA|en|/ˌiːkəˈnɒmɪk/|a=RP}}
* {{IPA|en|/ˌɛkəˈnɑmɪk/|/ˌi-/|a=GA,Canadian dialects}}
* {{IPA|en|/ˌikəˈnɑmɪk/|a=CA}}`;
  // https://en.wiktionary.org/w/index.php?title=economy&action=edit&section=4
  const economy = `==English==\n===Pronunciation===
* {{IPA|en|/ɪˈkɒ.nə.mi/|a=RP}}
* {{enPR|ĭkŏʹnəmē|əkŏʹnəmē|a=GA,dialects of Canada}} {{IPA|en|/iˈkɑ.nə.mi/|/ɪˈkɑ.nə.mi/}}
* {{IPA|en|/ɪˈkɒn.ə.mi/|a=CA,dialects of the US}}`;
  assert.deepEqual(parse(economic), { kind: 'american', ipa: '/ˌɛkəˈnɑmɪk/' });
  assert.deepEqual(parse(economy), { kind: 'american', ipa: '/iˈkɑ.nə.mi/' });
  assert.deepEqual(parse(economy, 'british'), { kind: 'british', ipa: '/ɪˈkɒ.nə.mi/' });
});

test('British standard outranks earlier regional variant: Cumbria', () => {
  // https://en.wiktionary.org/w/index.php?title=Cumbria&action=edit&section=3
  const page = `==English==\n===Pronunciation===
* {{IPA|en|/ˈkʊm.bɹi.ə/|a=Northern England}}
* {{IPA|en|/ˈkʌm.bɹi.ə/|a=RP,Southern England}}`;
  assert.deepEqual(parse(page, 'british'), { kind: 'british', ipa: '/ˈkʌm.bɹi.ə/' });
  assert.deepEqual(parse(page.replace('* {{IPA|en|/ˈkʌm.bɹi.ə/|a=RP,Southern England}}', ''), 'british'),
    { kind: 'british', ipa: '/ˈkʊm.bɹi.ə/' });
});

test('same IPA can explicitly serve both regions; non-US labels stay excluded', () => {
  // https://en.wiktionary.org/w/index.php?title=country&action=edit&section=4
  const page = `==English==\n===Pronunciation===
* {{enPR|kŭn'tri}}
** {{IPA|en|/ˈkʌntɹi/|a=RP,US,CA}}
** {{IPA|en|/ˈkʌntɹɪj/|a=SSB}}
** {{IPA|en|/ˈkʊntɹi/|a=Northern England,Midlands}}
** {{IPA|en|/ˈkɐntɹi/|a=AuE,NZ}}`;
  assert.deepEqual(parsePronunciations(page), {
    kind: 'pronunciations', american: '/ˈkʌntɹi/', common: null, british: '/ˈkʌntɹi/'
  });
});

test('adjacent accent templates do not label earlier IPA on the same bullet', () => {
  const page = '==English==\n===Pronunciation===\n* {{a|en|UK}} {{IPA|en|/uk/}}; {{a|en|US|flapping}} {{IPA|en|/us/}}';
  assert.deepEqual(parsePronunciations(page), {
    kind: 'pronunciations', american: '/us/', common: null, british: '/uk/'
  });
});

test('inline accent notation handles Wiktionary double-angle labels', () => {
  const page = '==English==\n===Pronunciation===\n* {{IPA|en|/us/<a:<<GA>>,non-rhotic>|/uk/<aa:<<RP>>>}}';
  assert.deepEqual(parsePronunciations(page), {
    kind: 'pronunciations', american: '/us/', common: null, british: '/uk/'
  });
});

test('phonetic subqualifiers retain an explicit shared or numbered region', () => {
  const page = `==English==\n===Pronunciation===
* {{IPA|en|/us/<a:flapping>|a=GA}}
* {{IPA|en|/uk/|a1=RP|aa1=non-rhotic}}`;
  assert.deepEqual(parsePronunciations(page), {
    kind: 'pronunciations', american: '/us/', common: null, british: '/uk/'
  });
});

test('cot-caught preference uses a labelled GA child variant: water', () => {
  // https://en.wiktionary.org/w/index.php?title=water&action=edit&section=2
  const page = `==English==\n===Pronunciation===
* {{a|en|UK}}
** {{IPA|en|/ˈwɔː.tə/|a=RP}}
* {{a|en|GA}}
** {{IPA|en|/ˈwɔ.tɚ/|a=non-cot-caught}}
** {{IPA|en|/ˈwɑ.tɚ/|a=cot-caught}}
* {{IPA|en|/ˈwoː.tə/|a=AU,NZ}}`;
  const variants = parsePronunciations(page);
  assert.deepEqual(variants, {
    kind: 'pronunciations', american: '/ˈwɔ.tɚ/', americanMerged: '/ˈwɑ.tɚ/',
    common: null, british: '/ˈwɔː.tə/'
  });
  assert.deepEqual(choosePronunciation(variants, 'american'), { kind: 'american', ipa: '/ˈwɔ.tɚ/' });
  assert.deepEqual(choosePronunciation(variants, 'american', true), { kind: 'american', ipa: '/ˈwɑ.tɚ/' });
  assert.deepEqual(choosePronunciation(variants, 'british', true), { kind: 'british', ipa: '/ˈwɔː.tə/' });
  assert.deepEqual(choosePronunciation({ ...variants, british: null }, 'british', true),
    { kind: 'american', ipa: '/ˈwɔ.tɚ/' });
});

test('cot-caught preference recognizes compound and nested labels: ought and tong', () => {
  // https://en.wiktionary.org/w/index.php?title=ought&action=edit&section=3
  const ought = `==English==\n===Pronunciation===
* {{IPA|en|/ɔːt/|a=RP}}
* {{IPA|en|/ɔt/|a=GA,non-cot-caught}}
* {{IPA|en|/ɑt/|a=GA,cot-caught,Atlantic Canada,Inland North}}`;
  // https://en.wiktionary.org/w/index.php?title=tong&action=edit&section=2
  const tong = `==English==\n===Pronunciation===
* {{IPA|en|/tɒŋ/|a=RP}}
* {{IPA|en|/tɔŋ/|a=GA}}
** {{IPA|en|/tɑŋ/|a=cot-caught}}`;
  assert.deepEqual(parse(ought), { kind: 'american', ipa: '/ɔt/' });
  assert.deepEqual(parse(ought, 'american', true), { kind: 'american', ipa: '/ɑt/' });
  assert.deepEqual(parse(ought, 'british', true), { kind: 'british', ipa: '/ɔːt/' });
  assert.deepEqual(parse(tong), { kind: 'american', ipa: '/tɔŋ/' });
  assert.deepEqual(parse(tong, 'american', true), { kind: 'american', ipa: '/tɑŋ/' });
});

test('cot-caught inline modifier does not change default or British selection', () => {
  // https://en.wiktionary.org/wiki/Template:IPA/documentation#Inline_modifiers
  const page = `==English==\n===Pronunciation===
* {{IPA|en|/ˈpɪŋˌpɒŋ/|a=RP}}
* {{IPA|en|a=GA|/ˈpɪŋˌpɔŋ/|;|/ˈpɪŋˌpɑŋ/<a:cot-caught>}}`;
  assert.deepEqual(parse(page), { kind: 'american', ipa: '/ˈpɪŋˌpɔŋ/' });
  assert.deepEqual(parse(page, 'american', true), { kind: 'american', ipa: '/ˈpɪŋˌpɑŋ/' });
  assert.deepEqual(parse(page, 'british', true), { kind: 'british', ipa: '/ˈpɪŋˌpɒŋ/' });
});

test('nested accent label applies to child but regional subvariant is ignored', () => {
  const page = `==English==
===Pronunciation===
* {{a|en|General American}}
** {{IPA|en|/ˈwɜɹd/}}
** {{a|en|US|flapping}} {{IPA|en|[ˈwɜɾd]}}`;
  assert.deepEqual(parse(page), { kind: 'american', ipa: '/ˈwɜɹd/' });
});

test("can't: nested phonetic qualifier inherits US but explicit UK replaces it", () => {
  // https://en.wiktionary.org/wiki/can't#Pronunciation
  const page = `==English==\n===Pronunciation===
* {{a|en|without the trap-bath split}}
** {{a|en|US|Canada|Conservative Ireland varieties}}
*** {{a|en|without /æ/ raising}} {{IPA|en|/kænt/}}
*** {{a|en|/æ/ raising}} {{IPA|en|/keə̯nt/}}
** {{a|en|Northern England}} {{IPA|en|/känt/}}`;
  assert.deepEqual(parse(page), { kind: 'american', ipa: '/kænt/' });
  assert.deepEqual(parse(page, 'british'), { kind: 'british', ipa: '/känt/' });
});

test('unlabelled English IPA is common while explicit regional variants remain excluded', () => {
  assert.deepEqual(parse('==English==\n===Pronunciation===\n* {{IPA|en|/həˈloʊ/}}'), { kind: 'common', ipa: '/həˈloʊ/' });
  assert.equal(parse('==English==\n===Pronunciation===\n* {{a|en|Australian}} {{IPA|en|/teːst/}}'), null);
  assert.equal(parse('==English==\n===Pronunciation===\n* {{IPA|en|/teːst/|a=Australia}}'), null);
  assert.equal(parse('==English==\n===Pronunciation===\n* {{IPA|en|/teːst/<a:Australia>}}'), null);
  assert.equal(parse('==English==\n===Pronunciation===\n* {{a|en|Australia}}\n** {{IPA|en|/teːst/}}'), null);
  assert.equal(parse('==Spanish==\n===Pronunciation===\n* {{a|en|US}} {{IPA|en|/wrong/}}'), null);
});

test('expected and strange use their unlabelled IPA as Common', () => {
  assert.deepEqual(parse('==English==\n===Pronunciation===\n* {{IPA|en|/ɪkˈspɛk.tɪd/}}'), { kind: 'common', ipa: '/ɪkˈspɛk.tɪd/' });
  assert.deepEqual(parse('==English==\n===Pronunciation===\n* {{IPA|en|/stɹeɪnd͡ʒ/|[stɹeɪnd͡ʒ]}}'), { kind: 'common', ipa: '/stɹeɪnd͡ʒ/' });
});

test('American then Common then British pronunciation priority', () => {
  const page = '==English==\n===Pronunciation===\n* {{IPA|en|/common/}}\n* {{IPA|en|/british/|a=UK}}\n* {{IPA|en|/american/|a=US}}';
  assert.deepEqual(parse(page), { kind: 'american', ipa: '/american/' });
  assert.deepEqual(parse(page.replace('* {{IPA|en|/american/|a=US}}', '')), { kind: 'common', ipa: '/common/' });
  assert.deepEqual(parse(page.replace('* {{IPA|en|/american/|a=US}}', '').replace('* {{IPA|en|/common/}}', '')), { kind: 'british', ipa: '/british/' });
});

test('British preference reverses priority with Common still between', () => {
  const page = '==English==\n===Pronunciation===\n* {{IPA|en|/american/|a=US}}\n* {{IPA|en|/common/}}\n* {{IPA|en|/british/|a=UK}}';
  const variants = parsePronunciations(page);
  assert.deepEqual(variants, { kind: 'pronunciations', american: '/american/', common: '/common/', british: '/british/' });
  assert.deepEqual(choosePronunciation(variants, 'british'), { kind: 'british', ipa: '/british/' });
  assert.deepEqual(parse(page.replace('* {{IPA|en|/british/|a=UK}}', ''), 'british'), { kind: 'common', ipa: '/common/' });
  assert.deepEqual(parse(page.replace('* {{IPA|en|/british/|a=UK}}', '').replace('* {{IPA|en|/common/}}', ''), 'british'), { kind: 'american', ipa: '/american/' });
});

test('apostrophe and hyphen entries can be parsed without altering title', () => {
  assert.deepEqual(parse('==English==\n===Pronunciation===\n* {{a|en|US}} {{IPA|en|/doʊnt/}}'), { kind: 'american', ipa: '/doʊnt/' });
  assert.deepEqual(parse('==English==\n===Pronunciation===\n* {{a|en|UK}} {{IPA|en|/ˈmʌð.ə.ɪn.lɔː/}}'), { kind: 'british', ipa: '/ˈmʌð.ə.ɪn.lɔː/' });
});

test('template lexer respects nested templates', () => {
  assert.deepEqual(templates('* {{a|en|US}} {{IPA|en|/hɛˈloʊ/}}').map(x => x.parts[0]), ['a', 'IPA']);
});
