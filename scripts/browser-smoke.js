/* Optional unpacked-extension smoke test in installed Chromium browsers. */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const unpacked = path.resolve(__dirname, '..', 'chrome-store', 'release', 'unpacked');
const browsers = [
  ['Edge', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'],
  ['Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe']
].filter(([name, exe]) => fs.existsSync(exe) && (!process.argv.includes('--edge-only') || name === 'Edge'));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function connect(url) {
  const socket = new WebSocket(url);
  const pending = new Map();
  let next = 0;
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (!message.id) return;
    const item = pending.get(message.id);
    if (!item) return;
    pending.delete(message.id);
    message.error ? item.reject(new Error(message.error.message)) : item.resolve(message.result);
  };
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  return {
    send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++next;
        pending.set(id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
    close() { socket.close(); }
  };
}

async function smoke(name, exe, testUrl) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ipaed-smoke-'));
  const child = spawn(exe, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-allow-origins=*', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, `--disable-extensions-except=${unpacked}`,
    `--load-extension=${unpacked}`, testUrl
  ], { stdio: 'ignore', windowsHide: true });
  let client, workerClient;
  try {
    const portFile = path.join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(100);
    if (!fs.existsSync(portFile)) throw new Error('browser did not start a debugging endpoint');
    const port = Number(fs.readFileSync(portFile, 'utf8').split(/\r?\n/)[0]);
    let page, extensionOrigin;
    for (let i = 0; i < 100 && (!page || !workerClient); i++) {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      page = targets.find(t => t.type === 'page' && t.url === testUrl);
      for (const target of targets.filter(t => t.url.startsWith('chrome-extension://') && t.url.endsWith('background.js'))) {
        if (workerClient) break;
        const candidate = await connect(target.webSocketDebuggerUrl);
        const identity = await candidate.send('Runtime.evaluate', {
          expression: 'chrome.runtime.getManifest().name', returnByValue: true
        });
        if (identity.result.value === 'IPAed') { workerClient = candidate; extensionOrigin = target.url.slice(0, target.url.indexOf('/background.js')); }
        else candidate.close();
      }
      if (!page || !workerClient) await sleep(100);
    }
    if (!page) throw new Error('test page target missing');
    if (!workerClient) throw new Error('IPAed worker missing; this browser may ignore command-line extension loading');
    client = await connect(page.webSocketDebuggerUrl);
    await client.send('Runtime.enable');
    await client.send('Page.enable');
    await client.send('Page.reload', { ignoreCache: true });
    let injected = false;
    for (let i = 0; i < 100; i++) {
      const result = await client.send('Runtime.evaluate', {
        expression: `Boolean(document.querySelector('#ipaed-tooltip-host'))`, returnByValue: true
      });
      if (result.result.value === true) { injected = true; break; }
      await sleep(100);
    }
    if (!injected) throw new Error('content script did not inject its tooltip host');
    await client.send('Runtime.evaluate', { expression: `(() => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('#word'));
      const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range);
      document.dispatchEvent(new Event('selectionchange'));
    })()` });
    let visible = false;
    for (let i = 0; i < 40; i++) {
      await sleep(100);
      const result = await client.send('Runtime.evaluate', {
        expression: `document.querySelector('#ipaed-tooltip-host')?.style.display === 'block'`,
        returnByValue: true
      });
      if (result.result.value === true) { visible = true; break; }
    }
    if (!visible) throw new Error('selection tooltip did not appear');
    await workerClient.send('Runtime.evaluate', { expression: `chrome.storage.local.set({ [IPAedCache.key('cat')]: {
      value: { kind: 'pronunciations', american: '/ˈkæt/', common: null, british: null },
      expires: Date.now() + 60000 } })`, awaitPromise: true });
    await client.send('Page.navigate', { url: `${extensionOrigin}/popup.html` });
    let ready = false;
    for (let i = 0; i < 100; i++) {
      const state = await client.send('Runtime.evaluate', {
        expression: `Boolean(document.querySelector('input[value="respelling"]:not(:disabled)'))`, returnByValue: true
      });
      if (state.result.value === true) { ready = true; break; }
      await sleep(100);
    }
    if (!ready) throw new Error('popup format control did not initialize');
    await client.send('Runtime.evaluate', { expression: `(() => {
      const input = document.querySelector('#lookup-word'); input.value = 'cat';
      document.querySelector('#lookup-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    })()` });
    async function waitForText(expected) {
      for (let i = 0; i < 50; i++) {
        const state = await client.send('Runtime.evaluate', {
          expression: `document.querySelector('#lookup-result')?.textContent`, returnByValue: true
        });
        if (state.result.value === expected) return;
        await sleep(100);
      }
      throw new Error(`popup did not display ${expected}`);
    }
    await waitForText('/ˈkæt/');
    await client.send('Runtime.evaluate', { expression: `document.querySelector('input[value="respelling"]').click()` });
    await waitForText('KAT');
    await client.send('Runtime.evaluate', { expression: `document.querySelector('input[value="both"]').click()` });
    await waitForText('/ˈkæt/KAT');
    if (process.argv.includes('--screenshot')) {
      const capture = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      fs.writeFileSync(path.resolve(__dirname, '..', 'popup-qa.png'), Buffer.from(capture.data, 'base64'));
    }
    console.log(`${name}: unpacked extension, selection tooltip, popup IPA/respelling/both verified`);
  } finally {
    client?.close();
    workerClient?.close();
    child.kill();
    const resolved = path.resolve(profile);
    if (path.dirname(resolved) === path.resolve(os.tmpdir()) && path.basename(resolved).startsWith('ipaed-smoke-')) {
      try { fs.rmSync(resolved, { recursive: true, force: true }); } catch (_error) { /* Browser may still be closing. */ }
    }
  }
}

(async () => {
  if (!fs.existsSync(path.join(unpacked, 'manifest.json'))) throw new Error('Build the unpacked extension first');
  const server = http.createServer((_req, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end('<!doctype html><html><body><p id="word">peculiar</p></body></html>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const testUrl = `http://127.0.0.1:${server.address().port}/`;
    for (const [name, exe] of browsers) await smoke(name, exe, testUrl);
    if (!browsers.length) console.log('No Edge or Chrome executable found');
  } finally { server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
