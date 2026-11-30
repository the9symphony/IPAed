(function (global) {
  'use strict';

  // IPAed's deliberately small, English-only subset of pronunciation respelling.
  // Longest match wins: diphthongs, rhotic vowels and affricates precede atoms.
  const sounds = [
    ['aɪɚ', 'eye-er'], ['aʊɚ', 'ow-er'], ['ɔɪɚ', 'oy-er'],
    ['ɑːɹ', 'ar'], ['ɑɹ', 'ar'], ['ɔːɹ', 'or'], ['ɔɹ', 'or'],
    ['ɛəɹ', 'air'], ['ɛɹ', 'air'], ['eəɹ', 'air'],
    ['ɪəɹ', 'eer'], ['ɪɹ', 'eer'], ['iɹ', 'eer'],
    ['ʊəɹ', 'oor'], ['ʊɹ', 'oor'], ['uɹ', 'oor'],
    ['əɹ', 'er'], ['ɜːɹ', 'er'], ['ɜɹ', 'er'], ['ʌɹ', 'ur'],
    ['oɹ', 'or'], ['ɪɚ', 'eer'], ['iɚ', 'eer'],
    ['juː', 'yoo'], ['ju', 'yoo'], ['jʊ', 'yuuh'],
    ['eɪ', 'ay'], ['aɪ', 'eye'], ['ɔɪ', 'oy'], ['aʊ', 'ow'],
    ['oʊ', 'oh'], ['əʊ', 'oh'], ['ɛə', 'air'], ['eə', 'air'],
    ['ɪə', 'eer'], ['ʊə', 'oor'],
    ['tʃ', 'ch'], ['dʒ', 'j'],
    ['iː', 'ee'], ['i', 'ee'], ['ɪ', 'ih'], ['e', 'eh'], ['ɛ', 'eh'],
    ['æ', 'a'], ['a', 'a'], ['ɑː', 'ah'], ['ɑ', 'ah'], ['ɒ', 'o'], ['o', 'oh'],
    ['ɔː', 'aw'], ['ɔ', 'aw'], ['ʊ', 'uuh'], ['uː', 'oo'], ['u', 'oo'],
    ['ʌ', 'uh'], ['ə', 'uh'], ['ɐ', 'uh'], ['ɜː', 'er'], ['ɜ', 'er'],
    ['ɝ', 'er'], ['ɚ', 'er'], ['ɨ', 'ih'], ['ᵻ', 'ih'],
    ['b', 'b'], ['d', 'd'], ['f', 'f'], ['ɡ', 'g'], ['g', 'g'],
    ['h', 'h'], ['k', 'k'], ['l', 'l'], ['m', 'm'], ['n', 'n'],
    ['ŋ', 'ng'], ['p', 'p'], ['ɹ', 'r'], ['r', 'r'], ['s', 's'],
    ['ʃ', 'sh'], ['t', 't'], ['θ', 'th'], ['ð', 'dh'], ['v', 'v'],
    ['w', 'w'], ['ʍ', 'wh'], ['j', 'y'], ['z', 'z'], ['ʒ', 'zh'],
    ['ɾ', 'd'], ['ɫ', 'l']
  ].map(([ipa, text]) => ({ ipa, text, vowel: /^[aɑæeɛiɪoɔɒuʊʌəɐɜɝɚɨᵻ]/u.test(ipa) || /^j[uʊ]/u.test(ipa) }));
  sounds.sort((a, b) => b.ipa.length - a.ipa.length);
  const onsets = new Set(['bl', 'br', 'dr', 'fl', 'fr', 'gl', 'gr', 'kl', 'kr', 'pl', 'pr', 'sk', 'sl', 'sm', 'sn', 'sp', 'st', 'sw', 'tr', 'tw', 'θr', 'ʃr', 'skr', 'spl', 'spr', 'str']);

  function tokenize(ipa) {
    if (typeof ipa !== 'string' || ipa.length < 3) return null;
    const open = ipa[0], close = ipa.at(-1);
    if (!(open === '/' && close === '/' || open === '[' && close === ']')) return null;
    let body = ipa.slice(1, -1).trim();
    if (!body || /[()[\]{}<>]/u.test(body)) return null; // Optional segments and alternatives cannot be approximated faithfully.
    body = body.replace(/([td])(?:͡|͜)([ʃʒ])/gu, '$1$2')
      .replace(/([aeiouəɛɪɔʊɑɒ])̯/gu, '$1')
      .replace(/([nml])̩/gu, 'ə$1').replace(/ɹ̩/gu, 'ɚ')
      .replace(/([ptkbdɡ])ʰ/gu, '$1').replace(/([ptkbdɡ])̚/gu, '$1').replace(/ˑ/gu, '');
    const tokens = [];
    for (let i = 0; i < body.length;) {
      const char = body[i];
      if (char === 'ˈ' || char === 'ˌ' || char === '.' || char === '·' || char === ' ' || char === '-') {
        tokens.push({ boundary: char === 'ˈ' ? 'primary' : char === 'ˌ' ? 'secondary' : 'explicit' });
        i++; continue;
      }
      const sound = sounds.find(item => body.startsWith(item.ipa, i));
      if (!sound) return null;
      tokens.push(sound);
      i += sound.ipa.length;
    }
    return tokens;
  }

  function splitChunk(chunk, stress) {
    const nuclei = chunk.flatMap((token, i) => token.vowel ? [i] : []);
    if (!nuclei.length) return null;
    const boundaries = [];
    for (let v = 0; v < nuclei.length - 1; v++) {
      const left = nuclei[v], right = nuclei[v + 1];
      const middle = chunk.slice(left + 1, right);
      let onset = middle.length ? 1 : 0;
      if (middle.length && middle.at(-1).ipa === 'ŋ') onset = 0;
      else if (middle.length === 1 && stress === 'primary'
        && /^[æɛɪʊʌɒ]$/u.test(chunk[left].ipa) && !/[ɹrjlw]/u.test(middle[0].ipa)) onset = 0;
      else for (let n = middle.length; n > 1; n--) {
        if (onsets.has(middle.slice(-n).map(x => x.ipa.replace(/ɹ/gu, 'r').replace(/ɡ/gu, 'g')).join(''))) { onset = n; break; }
      }
      boundaries.push(right - onset);
    }
    const positions = [0, ...boundaries, chunk.length];
    return positions.slice(0, -1).map((start, i) => ({ tokens: chunk.slice(start, positions[i + 1]), stress: i === 0 ? stress : null }));
  }

  function convert(ipa) {
    const tokens = tokenize(ipa);
    if (!tokens) return null;
    const syllables = [];
    let chunk = [], stress = null;
    function flush() {
      if (!chunk.length) return true;
      const split = splitChunk(chunk, stress);
      if (!split) return false;
      syllables.push(...split);
      chunk = []; stress = null;
      return true;
    }
    for (const token of tokens) {
      if (token.boundary) {
        if (!flush()) return null;
        if (token.boundary !== 'explicit') stress = token.boundary;
      } else chunk.push(token);
    }
    if (!flush() || !syllables.length) return null;
    if (syllables.length === 1 && !syllables[0].stress) syllables[0].stress = 'primary';
    return syllables.map(syllable => {
      const text = syllable.tokens.map(token => token.text).join('');
      return syllable.stress === 'primary' ? text.toUpperCase() : text;
    }).join('-');
  }

  const api = { convert, tokenize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.IPAedRespelling = api;
})(globalThis);
