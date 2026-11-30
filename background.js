importScripts('parser.js', 'inflection.js', 'api.js', 'cache.js', 'settings.js', 'sites.js');
const pending = new Map();
let requestQueue = Promise.resolve();
async function variantsFor(word) {
  const cached = await IPAedCache.get(word);
  if (cached) return cached;
  if (!pending.has(word)) {
    const fetchJob = requestQueue.then(() => IPAedAPI.lookup(word));
    requestQueue = fetchJob.catch(() => {});
    const job = fetchJob.then(async exact => {
      const value = exact.kind === 'inflection'
        ? IPAedInflection.derive(await variantsFor(exact.base), exact.type) || { kind: 'missing' }
        : exact;
      await IPAedCache.put(word, value);
      return value;
    }).finally(() => pending.delete(word));
    pending.set(word, job);
  }
  return pending.get(word);
}
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const manual = message?.type === 'manualLookup';
  if ((!manual && message?.type !== 'lookup') || typeof message.word !== 'string' || message.word.length > 80) return;
  const word = message.word.normalize('NFC').toLocaleLowerCase('en-US');
  (async () => {
    try {
      const settings = await IPAedSettings.read();
      const hostname = manual ? null : IPAedSites.hostnameFromUrl(sender.url);
      if (!manual && (!settings.enabled || !hostname || !await IPAedSites.read(hostname))) {
        reply({ result: { kind: 'disabled' } }); return;
      }
      const variants = await variantsFor(word);
      const latest = await IPAedSettings.read();
      if (!manual && (!latest.enabled || !await IPAedSites.read(hostname))) {
        reply({ result: { kind: 'disabled' } }); return;
      }
      reply({ result: IPAedParser.choosePronunciation(variants, latest.preference, latest.cotCaughtMerger) || { kind: 'missing' } });
    } catch (_error) { reply({ error: 'Lookup failed' }); }
  })();
  return true;
});
