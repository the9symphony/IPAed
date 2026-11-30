(function () {
  'use strict';
  const enabled = document.getElementById('enabled');
  const british = document.getElementById('british');
  const error = document.getElementById('error');
  let queue = Promise.resolve();
  function save() {
    const value = { enabled: enabled.checked, preference: british.checked ? 'british' : 'american' };
    error.hidden = true;
    queue = queue.catch(() => {}).then(() => IPAedSettings.write(value)).catch(() => { error.hidden = false; });
  }
  enabled.addEventListener('change', save);
  british.addEventListener('change', save);
  IPAedSettings.read().then(value => {
    enabled.checked = value.enabled;
    british.checked = value.preference === 'british';
    enabled.disabled = false;
    british.disabled = false;
  }).catch(() => { error.hidden = false; });
})();
