// Development-only audit: run after collect-respelling.ps1. Nothing here is packaged.
const fs = require('node:fs');
const path = require('node:path');
const parser = require('../parser');
const respelling = require('../respelling');
const root = path.resolve(__dirname, '..');
const pages = JSON.parse(fs.readFileSync(path.join(root, 'test/fixtures/live-wiktionary-pages.json'), 'utf8').replace(/^\uFEFF/, ''));
const rows = pages.map(page => {
  const selected = parser.choosePronunciation(parser.parsePronunciations(page.wikitext));
  return { word: page.word, revision: page.revision, kind: selected?.kind || null,
    ipa: selected?.ipa || null, respelling: selected ? respelling.convert(selected.ipa) : null };
});
fs.writeFileSync(path.join(root, 'test/fixtures/respelling-audit.tsv'),
  ['word\tkind\tIPA\trespelling\trevision', ...rows.map(row => [row.word, row.kind || '', row.ipa || '', row.respelling || '', row.revision].join('\t'))].join('\n'));
const accepted = rows.filter(row => row.ipa && row.respelling);
fs.writeFileSync(path.join(root, 'test/fixtures/respelling-corpus.json'), JSON.stringify(accepted, null, 2) + '\n');
console.log({ fetched: rows.length, selectedIPA: rows.filter(row => row.ipa).length, converted: accepted.length,
  unconverted: rows.filter(row => row.ipa && !row.respelling).map(row => [row.word, row.ipa]),
  missing: rows.filter(row => !row.ipa).map(row => row.word) });
