(function () {
  'use strict';
  const enabled = document.getElementById('enabled');
  const british = document.getElementById('british');
  const cotCaughtMerger = document.getElementById('cotCaughtMerger');
  const formats = [...document.querySelectorAll('input[name="format"]')];
  const siteRow = document.getElementById('site-row');
  const siteEnabled = document.getElementById('site-enabled');
  const siteHost = document.getElementById('site-host');
  const error = document.getElementById('error');
  const form = document.getElementById('lookup-form');
  const wordInput = document.getElementById('lookup-word');
  const result = document.getElementById('lookup-result');
  const source = document.getElementById('lookup-source');
  const wordPattern = /^[A-Za-z]+(?:['’][A-Za-z]+)*(?:-[A-Za-z]+(?:['’][A-Za-z]+)*)*$/u;
  let queue = Promise.resolve();
  let searchSequence = 0;
  let siteHostname = null;
  let siteQueue = Promise.resolve();
  let siteRevision = 0;
  let currentResult = null;
  function selectedFormat() { return formats.find(input => input.checked)?.value || 'ipa'; }
  function updateControls() {
    cotCaughtMerger.disabled = british.disabled || british.checked;
  }
  function save() {
    const value = {
      enabled: enabled.checked,
      preference: british.checked ? 'british' : 'american',
      cotCaughtMerger: cotCaughtMerger.checked,
      format: selectedFormat()
    };
    error.hidden = true;
    queue = queue.catch(() => {}).then(() => IPAedSettings.write(value)).catch(() => { error.hidden = false; });
  }
  enabled.addEventListener('change', save);
  british.addEventListener('change', () => { updateControls(); save(); });
  cotCaughtMerger.addEventListener('change', save);
  for (const input of formats) input.addEventListener('change', () => {
    if (currentResult) showResult(currentResult);
    save();
  });
  siteEnabled.addEventListener('change', () => {
    if (!siteHostname) return;
    const value = siteEnabled.checked;
    const revision = ++siteRevision;
    error.hidden = true;
    siteQueue = siteQueue.catch(() => {}).then(() => IPAedSites.write(siteHostname, value)).catch(() => {
      error.hidden = false;
      if (revision === siteRevision) siteEnabled.checked = !value;
    });
  });
  function showResult(state) {
    currentResult = state;
    result.hidden = false;
    result.className = '';
    result.replaceChildren();
    if (!IPAedView.render(result, state, selectedFormat())) {
      result.className = 'status';
      result.textContent = state.kind === 'loading' ? 'Looking up…'
        : state.kind === 'error' ? 'Lookup failed'
          : state.kind === 'invalid' ? 'Enter one English word' : 'Pronunciation not found';
    }
  }
  function clearResult() {
    ++searchSequence;
    currentResult = null;
    result.hidden = true;
    source.hidden = true;
  }
  wordInput.addEventListener('input', clearResult);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const word = wordInput.value.trim().normalize('NFC');
    const token = ++searchSequence;
    if (!word) { result.hidden = true; source.hidden = true; return; }
    if (!wordPattern.test(word) || word.length > 80) {
      source.hidden = true;
      showResult({ kind: 'invalid' });
      return;
    }
    source.href = IPAedAPI.entryUrl(word);
    source.hidden = false;
    showResult({ kind: 'loading' });
    try {
      chrome.runtime.sendMessage({ type: 'manualLookup', word }, response => {
        const failed = chrome.runtime.lastError || response?.error;
        if (token !== searchSequence) return;
        showResult(failed ? { kind: 'error' } : response?.result || { kind: 'error' });
      });
    } catch (_error) {
      if (token === searchSequence) showResult({ kind: 'error' });
    }
  });
  wordInput.focus();
  IPAedSettings.read().then(value => {
    enabled.checked = value.enabled;
    british.checked = value.preference === 'british';
    cotCaughtMerger.checked = value.cotCaughtMerger;
    for (const input of formats) { input.checked = input.value === value.format; input.disabled = false; }
    if (currentResult) showResult(currentResult);
    enabled.disabled = false;
    british.disabled = false;
    updateControls();
  }).catch(() => { error.hidden = false; });
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    const tabId = tabs?.[0]?.id;
    if (typeof tabId !== 'number') return;
    chrome.tabs.sendMessage(tabId, { type: 'siteInfo' }, async response => {
      if (chrome.runtime.lastError || !response?.hostname || !IPAedSites.key(response.hostname)) return;
      try {
        const hostname = response.hostname.toLowerCase();
        const on = await IPAedSites.read(hostname);
        siteHostname = hostname;
        siteHost.textContent = hostname;
        siteEnabled.checked = on;
        siteEnabled.disabled = false;
        siteRow.hidden = false;
      } catch (_error) { error.hidden = false; }
    });
  });
})();
