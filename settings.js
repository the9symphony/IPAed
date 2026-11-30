(function (global) {
  'use strict';
  const key = 'ipaedSettings';
  function normalize(value) {
    return {
      enabled: value?.enabled !== false,
      preference: value?.preference === 'british' ? 'british' : 'american',
      cotCaughtMerger: value?.cotCaughtMerger === true,
      format: ['ipa', 'respelling', 'both'].includes(value?.format) ? value.format : 'ipa'
    };
  }
  async function read() {
    return normalize((await chrome.storage.local.get(key))[key]);
  }
  async function write(value) {
    const settings = normalize(value);
    await chrome.storage.local.set({ [key]: settings });
    return settings;
  }
  const api = { key, normalize, read, write };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.IPAedSettings = api;
})(globalThis);
