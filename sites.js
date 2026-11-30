/* Hostname-scoped automatic lookup preferences. Missing keys mean enabled. */
(function (global) {
  'use strict';
  const prefix = 'ipaedSite:';
  function hostnameFromUrl(url) {
    try {
      const parsed = new URL(url);
      return /^https?:$/.test(parsed.protocol) ? parsed.hostname.toLowerCase() : null;
    } catch (_error) { return null; }
  }
  function key(hostname) {
    if (typeof hostname !== 'string' || !hostname || hostname.length > 253) return null;
    return prefix + hostname.toLowerCase();
  }
  async function read(hostname) {
    const k = key(hostname);
    if (!k) return false;
    return (await chrome.storage.local.get(k))[k] !== false;
  }
  async function write(hostname, enabled) {
    const k = key(hostname);
    if (!k) throw new Error('Unsupported website');
    if (enabled) await chrome.storage.local.remove(k);
    else await chrome.storage.local.set({ [k]: false });
  }
  const api = { hostnameFromUrl, key, read, write };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.IPAedSites = api;
})(globalThis);
