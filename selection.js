(function () {
  'use strict';
  const tooltip = globalThis.IPAedTooltip;
  const wordPattern = /^[A-Za-z]+(?:['’][A-Za-z]+)*(?:-[A-Za-z]+(?:['’][A-Za-z]+)*)*$/u;
  let timer = null, currentKey = '', sequence = 0, anchorRange = null, selecting = false, dismissedSignature = null;
  let settings = null;
  let active = true;
  const local = new Map();
  function contextInvalidated(error) { return /Extension context invalidated/i.test(String(error?.message || error)); }
  function signature() {
    const s = getSelection();
    return s ? [s.anchorNode, s.anchorOffset, s.focusNode, s.focusOffset] : null;
  }
  function sameSignature(a, b) { return a && b && a.every((part, i) => part === b[i]); }
  function extract() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
    if (tooltip.host.contains(selection.anchorNode) || tooltip.host.contains(selection.focusNode)) return { inside: true };
    const word = selection.toString().trim().replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
    if (!word || !wordPattern.test(word) || word.length > 80) return null;
    const range = selection.getRangeAt(0).cloneRange();
    return { word, range };
  }
  function rect() {
    if (!anchorRange) return null;
    const boxes = anchorRange.getClientRects();
    return boxes.length ? boxes[0] : anchorRange.getBoundingClientRect();
  }
  function dismiss() { ++sequence; currentKey = ''; anchorRange = null; tooltip.hide(); }
  function deactivate() {
    if (!active) return;
    active = false;
    clearTimeout(timer);
    dismiss();
    document.removeEventListener('selectionchange', schedule);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('pointercancel', onPointerCancel);
    document.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('keydown', onKeyDown, true);
    removeEventListener('scroll', onScroll, true);
    removeEventListener('resize', onResize);
    try { chrome.storage.onChanged.removeListener(onSettingsChanged); } catch (_error) { /* Extension was reloaded. */ }
    tooltip.host.remove();
  }
  function request(word, token, force = false) {
    if (!active || !settings?.enabled) return;
    const key = word.toLocaleLowerCase('en-US');
    if (!force && local.has(key)) { tooltip.show(word, local.get(key), rect, () => request(word, token, true)); return; }
    tooltip.show(word, { kind: 'loading' }, rect, () => request(word, token, true));
    try {
      chrome.runtime.sendMessage({ type: 'lookup', word }, response => {
        let lastError;
        try { lastError = chrome.runtime.lastError; }
        catch (error) { if (contextInvalidated(error)) { deactivate(); return; } lastError = error; }
        if (contextInvalidated(lastError)) { deactivate(); return; }
        if (!active || token !== sequence || currentKey !== key) return;
        if (response?.result?.kind === 'disabled') { dismiss(); return; }
        const state = lastError || response?.error ? { kind: 'error' } : response?.result || { kind: 'error' };
        if (state.kind !== 'error') local.set(key, state);
        tooltip.show(word, state, rect, () => request(word, token, true));
      });
    } catch (error) {
      if (contextInvalidated(error)) { deactivate(); return; }
      if (active && token === sequence && currentKey === key) tooltip.show(word, { kind: 'error' }, rect, () => request(word, token, true));
    }
  }
  function update() {
    timer = null;
    if (!active || !settings?.enabled) return;
    if (selecting) return;
    const selectedAt = signature();
    if (sameSignature(selectedAt, dismissedSignature)) return;
    dismissedSignature = null;
    const item = extract();
    if (item?.inside) return;
    if (!item) { dismiss(); return; }
    const key = item.word.toLocaleLowerCase('en-US');
    anchorRange = item.range;
    if (currentKey === key && tooltip.visible()) { tooltip.position(); return; }
    currentKey = key;
    const token = ++sequence;
    request(item.word, token);
  }
  function schedule() { if (!active) return; clearTimeout(timer); if (!selecting) timer = setTimeout(update, 220); }
  function onPointerUp() { selecting = false; schedule(); }
  function onPointerCancel() { selecting = false; }
  function onKeyUp(event) { if (event.key.startsWith('Arrow') || event.key === 'Shift') schedule(); }
  function onPointerDown(event) { if (!active) return; if (!tooltip.host.contains(event.target)) { selecting = true; dismissedSignature = signature(); dismiss(); } }
  function onKeyDown(event) { if (!active) return; if (event.key === 'Escape') { dismissedSignature = signature(); dismiss(); } }
  function onScroll() { if (active) tooltip.position(); }
  function onResize() { if (active) tooltip.position(); }
  function onSettingsChanged(changes, area) {
    if (!active) return;
    if (area !== 'local' || !changes[IPAedSettings.key]) return;
    const next = IPAedSettings.normalize(changes[IPAedSettings.key].newValue);
    const changed = settings?.enabled !== next.enabled || settings?.preference !== next.preference
      || settings?.cotCaughtMerger !== next.cotCaughtMerger;
    settings = next;
    if (!changed) return;
    local.clear();
    dismissedSignature = null;
    dismiss();
    if (settings.enabled) schedule();
  }
  document.addEventListener('selectionchange', schedule);
  document.addEventListener('pointerup', onPointerUp);
  document.addEventListener('pointercancel', onPointerCancel);
  document.addEventListener('keyup', onKeyUp);
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('keydown', onKeyDown, true);
  addEventListener('scroll', onScroll, true);
  addEventListener('resize', onResize);
  try {
    chrome.storage.onChanged.addListener(onSettingsChanged);
    IPAedSettings.read().then(value => { if (!active) return; settings = value; if (settings.enabled) schedule(); })
      .catch(error => { if (contextInvalidated(error)) deactivate(); });
  } catch (error) { if (contextInvalidated(error)) deactivate(); else throw error; }
})();
