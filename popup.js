(function () {
  'use strict';
  const enabled = document.getElementById('enabled');
  const british = document.getElementById('british');
  const cotCaughtMerger = document.getElementById('cotCaughtMerger');
  const error = document.getElementById('error');
  const form = document.getElementById('lookup-form');
  const wordInput = document.getElementById('lookup-word');
  const result = document.getElementById('lookup-result');
  const source = document.getElementById('lookup-source');
  const wordPattern = /^[A-Za-z]+(?:['’][A-Za-z]+)*(?:-[A-Za-z]+(?:['’][A-Za-z]+)*)*$/u;
  let queue = Promise.resolve();
  let searchSequence = 0;
  function updateControls() {
    cotCaughtMerger.disabled = british.disabled || british.checked;
  }
  function save() {
    const value = {
      enabled: enabled.checked,
      preference: british.checked ? 'british' : 'american',
      cotCaughtMerger: cotCaughtMerger.checked
    };
    error.hidden = true;
    queue = queue.catch(() => {}).then(() => IPAedSettings.write(value)).catch(() => { error.hidden = false; });
  }
  enabled.addEventListener('change', save);
  british.addEventListener('change', () => { updateControls(); save(); });
  cotCaughtMerger.addEventListener('change', save);
  function showResult(state) {
    result.hidden = false;
    result.className = '';
    result.replaceChildren();
    if (state.kind === 'american' || state.kind === 'british' || state.kind === 'common') {
      if (state.kind !== 'american') {
        const label = document.createElement('span');
        label.className = 'region';
        label.textContent = state.kind === 'british' ? 'British: ' : 'Common: ';
        result.append(label);
      }
      result.append(document.createTextNode(state.ipa), IPAedCopy.button(state.ipa));
    } else {
      result.className = 'status';
      result.textContent = state.kind === 'loading' ? 'Looking up…'
        : state.kind === 'error' ? 'Lookup failed'
          : state.kind === 'invalid' ? 'Enter one English word' : 'Pronunciation not found';
    }
  }
  function clearResult() {
    ++searchSequence;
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
    enabled.disabled = false;
    british.disabled = false;
    updateControls();
  }).catch(() => { error.hidden = false; });
})();
