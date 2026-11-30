const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'sites.js'), 'utf8');

test('website preferences default on, persist by hostname, and omit enabled keys', async () => {
  const stored = new Map();
  const chrome = { storage: { local: {
    async get(k) { return { [k]: stored.get(k) }; },
    async set(items) { for (const [k, v] of Object.entries(items)) stored.set(k, v); },
    async remove(k) { stored.delete(k); }
  } } };
  const context = vm.createContext({ chrome, URL });
  vm.runInContext(source, context);
  const sites = context.IPAedSites;
  assert.equal(sites.hostnameFromUrl('https://Example.COM/a?q=1'), 'example.com');
  assert.equal(sites.hostnameFromUrl('http://example.com/other'), 'example.com');
  assert.equal(sites.hostnameFromUrl('edge://extensions'), null);
  assert.equal(sites.hostnameFromUrl('file:///test'), null);
  assert.equal(await sites.read('example.com'), true);
  await sites.write('Example.COM', false);
  assert.equal(await sites.read('example.com'), false);
  assert.equal(await sites.read('other.com'), true);
  assert.equal(await sites.read('sub.example.com'), true);
  assert.equal(stored.get('ipaedSite:example.com'), false);
  const reopened = vm.createContext({ chrome, URL });
  vm.runInContext(source, reopened);
  assert.equal(await reopened.IPAedSites.read('example.com'), false, 'new extension context sees persisted preference');
  await sites.write('example.com', true);
  assert.equal(stored.has('ipaedSite:example.com'), false);
  assert.equal(await sites.read('example.com'), true);
});
