(function (global) {
  'use strict';
  function render(target, state, format = 'ipa') {
    target.replaceChildren();
    if (!['american', 'british', 'common'].includes(state?.kind)) return false;
    if (state.kind !== 'american') {
      const label = document.createElement('span');
      label.className = 'region';
      label.textContent = state.kind === 'british' ? 'British: ' : 'Common: ';
      target.append(label);
    }
    const respelling = format === 'ipa' ? null : global.IPAedRespelling.convert(state.ipa);
    function line(text, name, extraClass = '') {
      const row = extraClass ? document.createElement('div') : target;
      if (extraClass) row.className = extraClass;
      row.append(document.createTextNode(text), global.IPAedCopy.button(text, name));
      if (extraClass) target.append(row);
    }
    if (format === 'ipa') line(state.ipa, 'IPA');
    else if (format === 'respelling' && respelling) line(respelling, 'respelling');
    else if (format === 'both' && respelling) {
      line(state.ipa, 'IPA', 'representation');
      line(respelling, 'respelling', 'representation secondary');
    } else {
      line(state.ipa, 'IPA', format === 'both' ? 'representation' : '');
      const note = document.createElement('span');
      note.className = 'unavailable';
      note.textContent = 'Respelling unavailable';
      target.append(note);
    }
    return true;
  }
  const api = { render };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.IPAedView = api;
})(globalThis);
