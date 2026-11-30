const test = require('node:test');
const assert = require('node:assert/strict');
const settings = require('../settings');

test('settings default to enabled, American, and merger preference off', () => {
  assert.deepEqual(settings.normalize(), { enabled: true, preference: 'american', cotCaughtMerger: false, format: 'ipa' });
  assert.deepEqual(settings.normalize({ enabled: false, preference: 'british' }),
    { enabled: false, preference: 'british', cotCaughtMerger: false, format: 'ipa' });
  assert.deepEqual(settings.normalize({ enabled: 'bad', preference: 'bad', cotCaughtMerger: 'yes' }),
    { enabled: true, preference: 'american', cotCaughtMerger: false, format: 'ipa' });
  assert.deepEqual(settings.normalize({ preference: 'american', cotCaughtMerger: true }),
    { enabled: true, preference: 'american', cotCaughtMerger: true, format: 'ipa' });
  assert.equal(settings.normalize({ format: 'both' }).format, 'both');
  assert.equal(settings.normalize({ format: 'respelling' }).format, 'respelling');
  assert.equal(settings.normalize({ format: 'unknown' }).format, 'ipa');
});

test('format persists in the existing settings key across reads', async () => {
  const oldChrome = global.chrome;
  let stored;
  global.chrome = { storage: { local: {
    async get() { return { [settings.key]: stored }; },
    async set(value) { stored = value[settings.key]; }
  } } };
  try {
    await settings.write({ enabled: false, preference: 'british', format: 'both' });
    assert.deepEqual(await settings.read(), {
      enabled: false, preference: 'british', cotCaughtMerger: false, format: 'both'
    });
    stored = { enabled: true, preference: 'american' };
    assert.equal((await settings.read()).format, 'ipa', 'old installations default to IPA');
  } finally { global.chrome = oldChrome; }
});
