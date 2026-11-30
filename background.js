importScripts('parser.js', 'api.js', 'cache.js', 'settings.js');
const pending = new Map();
let requestQueue = Promise.resolve();
chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  const manual = message?.type === 'manualLookup';
  if ((!manual && message?.type !== 'lookup') || typeof message.word !== 'string' || message.word.length > 80) return;
  const word = message.word.normalize('NFC').toLocaleLowerCase('en-US');
  (async () => {
    try {
      const settings = await IPAedSettings.read();
      if (!manual && !settings.enabled) { reply({ result: { kind: 'disabled' } }); return; }
      let variants = await IPAedCache.get(word);
      if (!variants) {
        if (!pending.has(word)) {
          const job = requestQueue.then(() => IPAedAPI.lookup(word)).then(async value => { await IPAedCache.put(word, value); return value; }).finally(() => pending.delete(word));
          pending.set(word, job);
          requestQueue = job.catch(() => {});
        }
        variants = await pending.get(word);
      }
      const latest = await IPAedSettings.read();
      if (!manual && !latest.enabled) { reply({ result: { kind: 'disabled' } }); return; }
      reply({ result: IPAedParser.choosePronunciation(variants, latest.preference, latest.cotCaughtMerger) || { kind: 'missing' } });
    } catch (_error) { reply({ error: 'Lookup failed' }); }
  })();
  return true;
});
