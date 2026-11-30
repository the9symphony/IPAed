# IPAed

IPAed is a free, open-source Manifest V3 Chromium extension. Select one English word on an ordinary webpage to see its English Wiktionary pronunciation. The toolbar popup also lets you type a word and look it up manually, even when automatic selection lookup is off. Choose IPA (the default), a familiar-letter respelling, or both. Use the small copy icon beside either representation to copy it. The popup enables or disables on-page lookups globally or for the current website and chooses American or British pronunciation priority; an unlabelled pronunciation is shown as Common. The optional cot–caught merger switch prioritizes an explicitly labelled merged American variant when one exists. It is off by default and has no effect in British mode. See the [respelling convention](docs/respelling.md) for mappings and limitations.

## Build and install

Requires Node.js 18 or newer; there are no npm dependencies or install step. From the repository root:

```sh
npm test
npm run build
```

The build creates `chrome-store/release/unpacked` and `chrome-store/release/IPAed-v0.1.9.zip`. It copies an explicit runtime allowlist and writes a deterministic ZIP with `manifest.json` at its root. Repeating it on identical source produces identical bytes. To regenerate the icons on Windows, run `powershell -ExecutionPolicy Bypass -File scripts/generate-icons.ps1` before building.

For local installation, open `chrome://extensions` (or `edge://extensions`), enable Developer mode, select **Load unpacked**, and choose `chrome-store/release/unpacked`. Reload open pages after installation. Select a single English word, or click the toolbar icon and type a word for manual lookup. Browser internal pages and some protected pages cannot host content scripts.

## Architecture and data

`selection.js` detects selected words on HTTP and HTTPS pages. `tooltip.js` displays a Shadow DOM card and links to the exact Wiktionary entry. `popup.js` handles typed lookups. Both routes use `background.js`, which serializes requests; `api.js` fetches wikitext via the English Wiktionary API; `parser.js` extracts IPA and chooses the accent. `respelling.js` converts selected IPA locally and `pronunciation-view.js` renders either format in both result views. The cache keeps original IPA data, so changing format requires no new request. For forms without their own IPA, `inflection.js` follows an explicit Wiktionary base-form reference only when the spelling and sound change are predictable. Irregular forms and ambiguous references stay unresolved unless the exact entry has IPA. `settings.js`, `sites.js`, and `cache.js` use `chrome.storage.local`. Website preferences are keyed by hostname; subdomains are separate. Positive results expire after 30 days and misses after one day. No dictionary is bundled. No third-party runtime packages, remote scripts, analytics, ads or payments are used.

The `storage` permission supports settings, website preferences, and caching. The `https://en.wiktionary.org/*` host permission supports the lookup API. HTTP and HTTPS content-script matches support selecting a word on ordinary webpages. The popup learns the active hostname from IPAed's content script; it requests no additional browser permission for website controls. IPAed sends the selected or manually entered word to Wiktionary and may also request its Wiktionary-linked base form for a conservative inflection fallback. See the [privacy policy](docs/privacy.md).

Wiktionary entry text is credited to [Wiktionary contributors](https://en.wiktionary.org/) and is available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) and the [GFDL](https://www.gnu.org/licenses/fdl-1.3.html). IPAed does not bundle a dictionary; the tooltip links to each source entry. The original extension code is MIT licensed. No third-party code packages or fonts are bundled.

## Release status

This public repository contains the extension source and minimal documentation. Local Chrome Web Store submission files, generated ZIPs, promotional assets and development notes are excluded. A Chrome Web Store submission still requires a working public privacy-policy URL, a browser smoke test, and the remaining checklist checks.
