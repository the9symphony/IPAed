(function () {
  'use strict';
  const enabled = document.getElementById('enabled');
  const british = document.getElementById('british');
  const cotCaughtMerger = document.getElementById('cotCaughtMerger');
  const error = document.getElementById('error');
  let queue = Promise.resolve();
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
  IPAedSettings.read().then(value => {
    enabled.checked = value.enabled;
    british.checked = value.preference === 'british';
    cotCaughtMerger.checked = value.cotCaughtMerger;
    enabled.disabled = false;
    british.disabled = false;
    updateControls();
  }).catch(() => { error.hidden = false; });
})();
