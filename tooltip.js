(function (global) {
  'use strict';
  const host = document.createElement('div');
  host.id = 'ipaed-tooltip-host';
  host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;left:0;top:0;display:none;';
  const shadow = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }
    .card { box-sizing: border-box; min-width: 158px; max-width: 340px; padding: 12px 14px 11px; border-radius: 6px;
      background: #303236; color: #fff; box-shadow: 0 3px 12px #0005; font: 15px/1.45 system-ui, -apple-system,
      "Segoe UI", "Noto Sans", "DejaVu Sans", sans-serif; overflow-wrap: anywhere; }
    .word { font-size: 16px; font-weight: 600; margin-bottom: 5px; }
    .result { font-family: "Noto Sans", "DejaVu Sans", "Segoe UI", system-ui, sans-serif; font-size: 18px; color: #fff; }
    .ipaed-copy { display: inline-flex; vertical-align: middle; align-items: center; justify-content: center;
      width: 22px; height: 22px; margin-left: 5px; padding: 2px; border: 0; border-radius: 3px;
      background: transparent; color: #d5d7da; cursor: pointer; }
    .ipaed-copy:hover { color: #fff; background: #ffffff18; }
    .ipaed-copy:focus-visible { outline: 1px solid #fff; }
    .status { font-size: 14px; color: #d5d7da; }
    .region { color: #b7cde0; font: 14px/1.4 system-ui, "Segoe UI", sans-serif; }
    .representation { white-space: normal; }
    .secondary { font-size: 15px; color: #d5d7da; }
    .unavailable { display: block; color: #b9bbbe; font: 11px/1.4 system-ui, "Segoe UI", sans-serif; }
    .footer { margin-top: 8px; display: flex; align-items: center; gap: 12px; }
    a, button { color: #d5d7da; font: 12px/1.3 system-ui, "Segoe UI", sans-serif; }
    a { text-decoration: none; } a:hover { text-decoration: underline; }
    button { border: 0; padding: 0; background: transparent; cursor: pointer; }
    button:hover { text-decoration: underline; }
  `;
  const card = document.createElement('div');
  card.className = 'card';
  card.setAttribute('role', 'status');
  const wordEl = document.createElement('div'); wordEl.className = 'word';
  const resultEl = document.createElement('div'); resultEl.className = 'result';
  const footer = document.createElement('div'); footer.className = 'footer';
  const link = document.createElement('a'); link.textContent = 'Wiktionary ↗'; link.target = '_blank'; link.rel = 'noopener noreferrer';
  const retry = document.createElement('button'); retry.textContent = 'Retry'; retry.type = 'button';
  footer.append(link, retry); card.append(wordEl, resultEl, footer); shadow.append(style, card);
  (document.documentElement || document.body).append(host);
  let anchor = null, retryHandler = null;
  let current = null, format = 'ipa';
  retry.addEventListener('click', () => retryHandler?.());
  host.addEventListener('mousedown', event => event.stopPropagation());
  host.addEventListener('mouseup', event => event.stopPropagation());

  function position() {
    if (host.style.display === 'none' || !anchor) return;
    const rect = anchor();
    if (!rect || !rect.width && !rect.height) { hide(); return; }
    const margin = 8, gap = 7;
    const width = card.offsetWidth, height = card.offsetHeight;
    const x = Math.min(Math.max(rect.left + rect.width / 2 - width / 2, margin), Math.max(margin, innerWidth - width - margin));
    const above = rect.top - height - gap;
    const y = above >= margin ? above : Math.min(rect.bottom + gap, Math.max(margin, innerHeight - height - margin));
    host.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  function show(word, state, getRect, onRetry) {
    anchor = getRect; retryHandler = onRetry;
    current = { word, state, getRect, onRetry };
    wordEl.textContent = word;
    link.href = `https://en.wiktionary.org/wiki/${encodeURIComponent(word.replace(/ /g, '_')).replace(/'/g, '%27')}`;
    resultEl.replaceChildren();
    retry.hidden = state.kind !== 'error';
    if (!IPAedView.render(resultEl, state, format)) {
      resultEl.className = 'result status';
      resultEl.textContent = state.kind === 'loading' ? 'Looking up…' : state.kind === 'error' ? 'Lookup failed' : 'Pronunciation not found';
    }
    if (state.kind === 'american' || state.kind === 'british' || state.kind === 'common') resultEl.className = 'result';
    host.style.display = 'block'; position();
  }
  function hide() { host.style.display = 'none'; anchor = null; current = null; }
  function setFormat(value) {
    format = value;
    if (current && host.style.display !== 'none') show(current.word, current.state, current.getRect, current.onRetry);
  }
  global.IPAedTooltip = { host, show, hide, position, setFormat, visible: () => host.style.display !== 'none' };
})(globalThis);
