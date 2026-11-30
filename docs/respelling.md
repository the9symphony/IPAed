# IPAed respelling convention

IPAed respelling is a local approximation of the selected English IPA transcription. It follows the spirit of [Wikipedia's English pronunciation respelling key](https://en.wikipedia.org/wiki/Help:Pronunciation_respelling_key), with IPAed's explicit `ih`, `eh`, `uh`, and `uuh` spellings in place of some of that key's one-letter vowels and schwa. It uses ordinary letters, syllable hyphens, and capital letters for primary stress. It does not change the chosen American, Common, or British pronunciation.

| IPA | IPAed spelling | IPA | IPAed spelling |
| --- | --- | --- | --- |
| /i(ː)/ | ee | /ɪ/ | ih |
| /e/, /ɛ/ | eh | /æ/ | a |
| /ɑ(ː)/ | ah | /ɒ/ | o |
| /ɔ(ː)/ | aw | /ʊ/ | uuh |
| /u(ː)/ | oo | /ʌ/, /ə/, /ɐ/ | uh |
| /ɜ(ː)/, /ɝ/, /ɚ/ | er | /ɨ/, /ᵻ/ | ih |
| /eɪ/ | ay | /aɪ/ | eye |
| /ɔɪ/ | oy | /aʊ/ | ow |
| /oʊ/, /əʊ/, /o/ | oh | /ɛə/ | air |
| /ɪə/ | eer | /ʊə/ | oor |
| /ju(ː)/ | yoo | /jʊ/ | yuuh |
| /ɑɹ/ | ar | /ɔɹ/, /oɹ/ | or |
| /ɛɹ/ | air | /ɪɹ/, /ɪɚ/ | eer |
| /ʊɹ/ | oor | /əɹ/ | er |

Consonants mostly retain familiar letters. Distinct mappings are /ʃ/ `sh`, /ʒ/ `zh`, /θ/ `th`, /ð/ `dh`, /tʃ/ `ch`, /dʒ/ `j`, /ŋ/ `ng`, /j/ `y`, /ɹ/ `r`, and /ʍ/ `wh`. /ɾ/ is approximated as `d`; /ɫ/ as `l`. Tie bars in /t͡ʃ/ and /d͡ʒ/, aspiration on common stops, unreleased-stop marks, non-syllabic marks on diphthongs, and predictable syllabic /n̩/, /l̩/, /m̩/, /ɹ̩/ are normalized before conversion.

The converter scans longest sound sequences first. Wiktionary dots and stress marks mark syllable boundaries. Between vowels without explicit boundaries, it keeps a permitted onset cluster together; after a short stressed vowel it keeps a single following consonant with the stressed syllable for readability (`AP-uhl`). The resulting syllables are joined by hyphens. Only primary stress is capitalized; secondary stress still marks a boundary. An unmarked monosyllable is treated as stressed. The converter never uses the word's spelling to choose sounds.

The approximation intentionally loses detail: vowel length and some allophonic features are not visible; `eye` inside a syllable can look unusual (`TEYEM` for /taɪm/); inferred boundaries may differ from a dictionary's preferred respelling. Optional segments in parentheses, ambiguous alternatives, unknown IPA symbols and unhandled diacritics produce no respelling. In Respelling mode IPA remains visible with “Respelling unavailable”; Both mode retains its IPA row and the same note. The original IPA and its region label remain authoritative.

## Audit

On 2026-11-30, `scripts/collect-respelling.ps1` fetched 162 current English Wiktionary wikitext entries with revision IDs through the Action API. The existing IPAed parser selected an IPA for 160. `scripts/audit-respelling.js` converted 151 of them and wrote the selected IPA, revision, and reviewed conversion to `test/fixtures/respelling-corpus.json`. `test/fixtures/respelling-audit.tsv` records all 162 outcomes. The nine unconverted IPA strings had optional pronunciations or phonetic detail that this approximation cannot represent safely. `play` and `John's` had no selected IPA through the existing parser. The full wikitext snapshot is generated locally for the audit and is not retained or bundled.

Examples from that audit: `economics` /ˌɛkəˈnɑmɪks/ → `eh-kuh-NAH-mihks`; `pronunciation` /pɹəˌnʌn.siˈeɪ.ʃən/ → `pruh-nuhn-see-AY-shuhn`; `psychology` /saɪˈkɑləd͡ʒi/ → `seye-KAH-luh-jee`; `water` /ˈwɔ.tɚ/ → `WAW-ter`; British `winter` /ˈwɪntə/ → `WIHN-tuh`. These follow the retrieved IPA, so they can differ from example respellings based on another accent or variant.
