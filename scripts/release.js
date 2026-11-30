const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const release = path.join(root, 'chrome-store', 'release');
const unpacked = path.join(release, 'unpacked');
const zipPath = path.join(release, `IPAed-v${manifest.version}.zip`);
const files = ['manifest.json', 'parser.js', 'inflection.js', 'api.js', 'cache.js', 'settings.js', 'sites.js', 'background.js', 'copy-ipa.js', 'respelling.js', 'pronunciation-view.js', 'tooltip.js', 'selection.js', 'popup.html', 'popup.css', 'popup.js', 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'icons/icon16.png', 'icons/icon32.png', 'icons/icon48.png', 'icons/icon128.png'];
const notices = `# Third-party notices

No third-party JavaScript packages, bundled dictionaries, pronunciation files, web fonts, or external executable assets are included.

IPAed retrieves English Wiktionary entry wikitext on demand and displays an extracted IPA pronunciation. The Wiktionary entry text is credited to Wiktionary contributors (https://en.wiktionary.org/) and is offered under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/) and the GFDL (https://www.gnu.org/licenses/fdl-1.3.html). The tooltip links to the exact entry for source, authorship history, and license information. IPAed does not bundle a Wiktionary database. The extension's original code is under MIT; Wiktionary content remains under its own license. See https://en.wiktionary.org/wiki/Wiktionary:Copyrights.
`;
const contents = new Map(files.map(file => [file, file === 'THIRD_PARTY_NOTICES.md' ? Buffer.from(notices) : fs.readFileSync(path.join(root, file))]));
const privacy = fs.readFileSync(path.join(root, 'docs', 'privacy.md'), 'utf8').replace(/^---\r?\n---\r?\n/, '');
fs.mkdirSync(path.join(root, 'chrome-store'), { recursive: true });
fs.writeFileSync(path.join(root, 'chrome-store', 'PRIVACY_POLICY.md'), privacy);
fs.writeFileSync(path.join(root, 'chrome-store', 'THIRD_PARTY_NOTICES.md'), notices);
fs.rmSync(unpacked, { recursive: true, force: true });
fs.mkdirSync(unpacked, { recursive: true });
for (const file of files) {
  const target = path.join(unpacked, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, contents.get(file));
}
// ZIP stored entries with fixed DOS timestamps and order: byte-identical for identical inputs.
function crc32(data) {
  let crc = -1;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ -1) >>> 0;
}
const local = [], central = [];
let offset = 0;
for (const file of files) {
  const name = Buffer.from(file.replaceAll('\\', '/'));
  const data = contents.get(file);
  const crc = crc32(data);
  const head = Buffer.alloc(30);
  head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x800, 6);
  head.writeUInt32LE(crc, 14); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(name.length, 26);
  local.push(head, name, data);
  const dir = Buffer.alloc(46);
  dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(20, 4); dir.writeUInt16LE(20, 6); dir.writeUInt16LE(0x800, 8);
  dir.writeUInt32LE(crc, 16); dir.writeUInt32LE(data.length, 20); dir.writeUInt32LE(data.length, 24); dir.writeUInt16LE(name.length, 28); dir.writeUInt32LE(offset, 42);
  central.push(dir, name);
  offset += head.length + name.length + data.length;
}
const directory = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
fs.mkdirSync(release, { recursive: true });
fs.writeFileSync(zipPath, Buffer.concat([...local, directory, end]));
console.log(zipPath);
