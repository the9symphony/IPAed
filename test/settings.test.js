const test = require('node:test');
const assert = require('node:assert/strict');
const settings = require('../settings');

test('settings default to enabled, American, and merger preference off', () => {
  assert.deepEqual(settings.normalize(), { enabled: true, preference: 'american', cotCaughtMerger: false });
  assert.deepEqual(settings.normalize({ enabled: false, preference: 'british' }),
    { enabled: false, preference: 'british', cotCaughtMerger: false });
  assert.deepEqual(settings.normalize({ enabled: 'bad', preference: 'bad', cotCaughtMerger: 'yes' }),
    { enabled: true, preference: 'american', cotCaughtMerger: false });
  assert.deepEqual(settings.normalize({ preference: 'american', cotCaughtMerger: true }),
    { enabled: true, preference: 'american', cotCaughtMerger: true });
});
