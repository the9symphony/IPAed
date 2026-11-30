(function (global) {
  'use strict';
  const SUCCESS = 30 * 24 * 60 * 60 * 1000;
  const MISSING = 24 * 60 * 60 * 1000;
  const prefix = 'ipaed:inflection-1:';
  const key = word => prefix + word.normalize('NFC').toLocaleLowerCase('en-US');
  async function get(word) {
    const k = key(word);
    const item = (await chrome.storage.local.get(k))[k];
    if (!item) return null;
    if (item.expires <= Date.now()) { await chrome.storage.local.remove(k); return null; }
    return item.value;
  }
  async function put(word, value) {
    await chrome.storage.local.set({ [key(word)]: { value, expires: Date.now() + (value.kind === 'missing' ? MISSING : SUCCESS) } });
  }
  global.IPAedCache = { get, put, key };
})(globalThis);
