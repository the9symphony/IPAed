---
---
# IPAed privacy policy

IPAed reads text that you select on ordinary HTTP and HTTPS webpages to identify a single English word. It reads the active website's hostname to apply your website-specific automatic-lookup preference. It does not read or transmit the surrounding page, URL path, query parameters, or browsing history. A selected or manually entered word is sent via HTTPS to the English Wiktionary API for pronunciation lookup. If an inflected form has no IPA, IPAed may also request the base form identified by Wiktionary. Wikimedia receives these requests and ordinary network metadata such as the IP address; its handling is governed by [Wikimedia's privacy policy](https://foundation.wikimedia.org/wiki/Policy:Privacy_policy). Clicking the tooltip's Wiktionary link opens the corresponding entry.

IPAed stores your enabled, pronunciation-priority, optional cot–caught merger, and disabled-website preferences in Chrome local storage. Disabled websites are stored by hostname. It also caches pronunciation results for up to 30 days and missing-result markers for up to one day, keyed by the lookup word. This data stays in the browser's extension storage and can be removed by uninstalling the extension or clearing its extension data. The extension has no developer server, account, analytics, advertising, payments, or sale of data. It does not share data with the publisher; Wikimedia is the sole external lookup recipient.

IPAed uses the data solely to show IPA for a selected or manually entered English word. No remote code is executed. This policy applies to version 0.1.8. For privacy questions, use the [IPAed issue tracker](https://github.com/the9symphony/IPAed/issues).
