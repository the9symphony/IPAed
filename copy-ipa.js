(function (global) {
  'use strict';
  const namespace = 'http://www.w3.org/2000/svg';
  function icon(kind) {
    const svg = document.createElementNS(namespace, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.7');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    if (kind === 'copy') {
      const back = document.createElementNS(namespace, 'path');
      back.setAttribute('d', 'M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h3');
      const front = document.createElementNS(namespace, 'rect');
      for (const [name, value] of Object.entries({ x: 8, y: 8, width: 11, height: 12, rx: 1 })) front.setAttribute(name, value);
      svg.append(back, front);
    } else {
      const mark = document.createElementNS(namespace, 'path');
      mark.setAttribute('d', 'm4 12 5 5L20 6');
      svg.append(mark);
    }
    return svg;
  }
  function legacyCopy(ipa) {
    const selection = global.getSelection?.();
    const ranges = selection ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange()) : [];
    const field = document.createElement('textarea');
    field.value = ipa;
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    (document.body || document.documentElement).append(field);
    try {
      field.select();
      if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
    } finally {
      field.remove();
      if (selection && ranges.length) {
        selection.removeAllRanges();
        for (const range of ranges) selection.addRange(range);
      }
    }
  }
  async function copy(ipa) {
    if (global.navigator?.clipboard?.writeText) {
      try { await global.navigator.clipboard.writeText(ipa); return; }
      catch (_error) { /* Try the user-gesture fallback. */ }
    }
    legacyCopy(ipa);
  }
  function button(ipa, representation = 'IPA') {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'ipaed-copy';
    control.title = `Copy ${representation}`;
    control.setAttribute('aria-label', `Copy ${representation}`);
    control.append(icon('copy'));
    let resetTimer;
    control.addEventListener('click', async event => {
      event.stopPropagation();
      try {
        await copy(ipa);
        control.replaceChildren(icon('done'));
        control.title = 'Copied';
        control.setAttribute('aria-label', `Copied ${representation}`);
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          control.replaceChildren(icon('copy'));
          control.title = `Copy ${representation}`;
          control.setAttribute('aria-label', `Copy ${representation}`);
        }, 1200);
      } catch (_error) {
        control.title = 'Copy failed';
        setTimeout(() => { control.title = `Copy ${representation}`; }, 1200);
      }
    });
    return control;
  }
  global.IPAedCopy = { button };
  if (typeof module !== 'undefined' && module.exports) module.exports = { button, copy };
})(globalThis);
