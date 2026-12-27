/*
 * Krutidev 010 → Unicode — PixBindu Edit
 *
 * Own implementation. The character chart follows the public Kruti Dev 010
 * keyboard layout (a legacy Hindi font that stores Devanagari shapes on
 * Latin keys). The algorithm is written for this project:
 *
 *   1. tokenise  — read the legacy codes into typed tokens (longest code first)
 *   2. assemble  — walk the tokens and build Devanagari clusters, handling the
 *                  four order quirks of Kruti Dev: ि typed before its letter,
 *                  reph (र्) typed after the syllable, ्र / ्य typed after the
 *                  letter, and the nukta typed after the letter.
 *
 * Public API
 *   KrutiDev.convert(text, opts)  -> string
 *   KrutiDev.analyze(text, opts)  -> { text, unmapped: [] }
 *   opts: { devanagariDigits: true, repairTypos: true, normalizeQuotes: true }
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KrutiDev = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VIRAMA = '\u094D';   // ्
  var NUKTA = '\u093C';    // ़

  // ---------------------------------------------------------------- chart --

  // Independent vowels (they stand on their own, not after a consonant).
  var VOWEL = {
    'vkS': 'औ', 'vks': 'ओ', 'vk': 'आ', 'v‚': 'ऑ', 'v': 'अ',
    'b±': 'ईं', 'bZ': 'ई', 'Ã': 'ई', 'b': 'इ',
    'm': 'उ', 'Å': 'ऊ', '_': 'ऋ', ',s': 'ऐ', ',': 'ए'
  };

  // Vowel signs (matras) that hang off a consonant.
  var SIGN = {
    'ks': 'ो', 'kS': 'ौ', 'k': 'ा', 'h': 'ी', 'q': 'ु', 'w': 'ू', '`': 'ृ',
    's': 'े', 'S': 'ै', 'a': 'ं', '¡': 'ँ', '%': 'ः', '‚': 'ॉ',
    '¨': 'ो', '©': 'ौ', '¢': 'े', 'W': 'ॅ', 'È': 'ीं'
  };

  // Full consonants and one-glyph conjuncts.
  var LETTER = {
    'd': 'क', 'x': 'ग', 'p': 'च', 'N': 'छ', 't': 'ज', '>': 'झ', '¥': 'ञ',
    'V': 'ट', 'B': 'ठ', 'M': 'ड', '<': 'ढ', 'r': 'त', 'n': 'द', 'u': 'न',
    'i': 'प', 'Q': 'फ', 'c': 'ब', 'e': 'म', ';': 'य', 'j': 'र', 'y': 'ल',
    'o': 'व', 'l': 'स', 'g': 'ह', 'G': 'ळ',
    '£': 'ख', 'Ä': 'घ', '³': 'ङ', 'Ò': 'भ',
    'K': 'ज्ञ', '=': 'त्र', 'J': 'श्र', 'Ø': 'क्र', 'ç': 'प्र', 'Á': 'प्र',
    'Ý': 'फ्र', 'æ': 'द्र', '|': 'द्य', '}': 'द्व', ')': 'द्ध',
    'ô': 'क्क', 'ä': 'क्त', '—': 'कृ', '–': 'दृ', 'Ñ': 'कृ',
    'é': 'न्न', 'à': 'ह्न', 'á': 'ह्य', 'â': 'हृ', 'ã': 'ह्म',
    'í': 'द्द', 'Ì': 'द्द', 'Í': 'ट्ट', 'ê': 'ट्ट', 'Î': 'ट्ठ', 'ë': 'ट्ठ',
    'Ï': 'ड्ड', 'ì': 'ड्ड', 'Ô': 'ड्ढ', 'ï': 'ड्ढ', '#': 'रु', ':': 'रू'
  };

  // Half forms: the consonant + virama. Typing "k" after one of these turns
  // it into the full letter ("[k" = ख, "Hk" = भ, "'k" = श).
  var HALF = {
    'D': 'क', '[': 'ख', 'X': 'ग', '?': 'घ', 'P': 'च', 'T': 'ज', '÷': 'झ', 'Ö': 'झ',
    '.': 'ण', 'R': 'त', 'F': 'थ', '/': 'ध', 'è': 'ध', 'Ë': 'ध', 'U': 'न',
    'I': 'प', '¶': 'फ', 'C': 'ब', 'H': 'भ', 'E': 'म', '¸': 'य', 'Y': 'ल',
    'O': 'व', "'": 'श', '"': 'ष', 'Ü': 'श', 'L': 'स', 'º': 'ह',
    '{': 'क्ष', '«': 'त्र', 'Ù': 'त्त', '™': 'न्न'
  };

  // Codes two or three characters long that are one letter (nukta and
  // half-consonant ligatures).
  var LIGATURE = {
    '<ªª': 'ढ्र', 'ºz': 'ह्र', '[+k': 'ख़',
    'Nî': 'छ्य', 'Vî': 'ट्य', 'Bî': 'ठ्य', 'Mî': 'ड्य', '<î': 'ढ्य'
  };

  var PUNCT = {
    'A': '।', '-': '.', '&': '-', ']': ',', '@': '/', '\\': '?', '(': ';',
    '¼': '(', '½': ')', '¿': '{', 'À': '}', '¾': '=', '^': '‘', '*': '’',
    'Þ': '“', 'ß': '”', 'Œ': '॰', 'ñ': '॰', '•': 'ऽ', '·': 'ऽ', '∙': 'ऽ'
  };

  var DIGITS = '०१२३४५६७८९';
  var ALT_DIGITS = 'å ƒ „ … † ‡ ˆ ‰ Š ‹'.split(' ');

  // ----------------------------------------------------------------- step 1 --

  // Turn legacy codes into typed tokens. A token is { t, v } where t is one of
  //   C consonant · H half form · M vowel sign · V vowel · I pre-base ि
  //   R reph · RA ्र · YA ्य · N nukta · L virama · O anything else
  function tokenise(src, devanagariDigits) {
    var tokens = [];
    var i = 0, n = src.length;
    var at = function (k) { return src.substr(i, k); };
    var next = function () { return src[i + 1]; };

    while (i < n) {
      var c1 = src[i], c2 = at(2), c3 = at(3);

      if (LIGATURE[c3]) { tokens.push({ t: 'C', v: LIGATURE[c3] }); i += 3; continue; }
      if (VOWEL[c3]) { tokens.push({ t: 'V', v: VOWEL[c3] }); i += 3; continue; }
      if (LIGATURE[c2]) { tokens.push({ t: 'C', v: LIGATURE[c2] }); i += 2; continue; }
      if (VOWEL[c2]) { tokens.push({ t: 'V', v: VOWEL[c2] }); i += 2; continue; }
      if (SIGN[c2]) { tokens.push({ t: 'M', v: SIGN[c2] }); i += 2; continue; }

      // half glyph + "k" = the full letter, e.g. "[k" = ख
      if (HALF[c1] && next() === 'k') { tokens.push({ t: 'C', v: HALF[c1] }); i += 2; continue; }

      if (VOWEL[c1]) { tokens.push({ t: 'V', v: VOWEL[c1] }); i += 1; continue; }
      if (LETTER[c1]) { tokens.push({ t: 'C', v: LETTER[c1] }); i += 1; continue; }
      if (HALF[c1]) { tokens.push({ t: 'H', v: HALF[c1] }); i += 1; continue; }
      if (SIGN[c1]) { tokens.push({ t: 'M', v: SIGN[c1] }); i += 1; continue; }

      // composite glyphs
      if (c1 === '±') { tokens.push({ t: 'R' }, { t: 'M', v: 'ं' }); i += 1; continue; }
      if (c1 === 'Ê') { tokens.push({ t: 'M', v: 'ी' }, { t: 'R' }); i += 1; continue; }
      if (c1 === 'Æ') { tokens.push({ t: 'L', v: 'र' }, { t: 'I' }); i += 1; continue; }
      if (c1 === 'Ç') { tokens.push({ t: 'I', anus: true }); i += 1; continue; }
      if (c1 === 'É') { tokens.push({ t: 'L', v: 'र' }, { t: 'I', anus: true }); i += 1; continue; }

      if (c1 === 'f') { tokens.push({ t: 'I' }); i += 1; continue; }
      if (c1 === 'Z') { tokens.push({ t: 'R' }); i += 1; continue; }
      if (c1 === 'z' || c1 === 'ª') { tokens.push({ t: 'RA' }); i += 1; continue; }
      if (c1 === 'Ó') { tokens.push({ t: 'YA' }); i += 1; continue; }
      if (c1 === '+') { tokens.push({ t: 'N' }); i += 1; continue; }
      if (c1 === '~') {
        if (next() === 'j') { tokens.push({ t: 'RA' }); i += 2; continue; }
        tokens.push({ t: 'L' }); i += 1; continue;
      }

      if (PUNCT[c1]) { tokens.push({ t: 'O', v: PUNCT[c1] }); i += 1; continue; }

      var ad = ALT_DIGITS.indexOf(c1);
      if (ad !== -1 && devanagariDigits) { tokens.push({ t: 'O', v: DIGITS[ad] }); i += 1; continue; }
      if (c1 >= '0' && c1 <= '9' && devanagariDigits) { tokens.push({ t: 'O', v: DIGITS[+c1] }); i += 1; continue; }

      tokens.push({ t: 'O', v: c1, raw: true });
      i += 1;
    }
    return tokens;
  }

  // ----------------------------------------------------------------- step 2 --

  // Walk the tokens and build the Devanagari text.
  function assemble(tokens) {
    var out = [];          // output pieces, joined at the end
    var open = false;      // a half form is waiting for its consonant
    var start = 0;         // index in out where the current cluster began
    var lastStart = -1;    // where the last finished cluster began (for reph)
    var iWaiting = false;  // a pre-base ि is waiting for its cluster to end
    var iAnus = false;     // ... and it carries an anusvara
    var iReady = false;    // the ि must be written at the next boundary
    var iReadyAnus = false;
    var unmapped = {};

    // Write the ि that has been held back.
    function release() {
      if (!iReady) return;
      out.push(iReadyAnus ? 'िं' : 'ि');
      iReady = false; iReadyAnus = false;
    }

    for (var k = 0; k < tokens.length; k++) {
      var tk = tokens[k];

      switch (tk.t) {
        case 'H':                       // half form — starts or continues a cluster
          release();
          if (!open) { start = out.length; open = true; }
          out.push(tk.v + VIRAMA);
          break;

        case 'C':                       // full consonant
          release();
          if (!open) start = out.length;
          out.push(tk.v);
          lastStart = start;
          open = false;
          if (iWaiting) { iReady = true; iReadyAnus = iAnus; iWaiting = false; iAnus = false; }
          break;

        case 'L':                       // explicit virama (~) or a fixed 'र'
          if (tk.v) {                   // composite glyph that carries a letter
            release();
            open = false;
            out.push(tk.v + VIRAMA);
            start = out.length - 1;
            break;
          }
          out.push(VIRAMA);
          start = lastStart;
          open = true;
          if (iReady) { iReady = false; iWaiting = true; iAnus = iReadyAnus; iReadyAnus = false; }
          break;

        case 'RA':                      // ्र below the letter
          out.push(VIRAMA + 'र');
          break;

        case 'YA':                      // ्य
          out.push(VIRAMA + 'य');
          break;

        case 'N':                       // nukta goes before a virama
          var tail = out.length ? out[out.length - 1] : '';
          if (tail && tail.charAt(tail.length - 1) === VIRAMA) out[out.length - 1] = tail.slice(0, -1) + NUKTA + VIRAMA;
          else out.push(NUKTA);
          break;

        case 'I':                       // ि is typed before its letter
          release();
          iWaiting = true;
          iAnus = !!tk.anus;
          break;

        case 'R':                       // reph: र् sits before the syllable
          release();
          if (lastStart >= 0) out.splice(lastStart, 0, 'र' + VIRAMA);
          else out.push('र' + VIRAMA);
          break;

        default:                        // V, M, O
          release();
          open = false;
          out.push(tk.v);
          if (tk.raw && /[^\s\u0900-\u097F]/.test(tk.v)) unmapped[tk.v] = true;
      }
    }
    release();
    return { text: out.join(''), unmapped: Object.keys(unmapped) };
  }

  // ----------------------------------------------------------------- step 3 --

  // Small clean-ups for the slips found in old documents.
  function tidy(text) {
    return text
      .replace(/ाे/g, 'ो').replace(/ाॅ/g, 'ॉ').replace(/ंै/g, 'ैं')
      .replace(/े्र/g, '्रे').replace(/अौ/g, 'औ').replace(/अो/g, 'ओ').replace(/आॅ/g, 'ऑ');
  }

  function run(src, opts) {
    opts = opts || {};
    var devanagariDigits = opts.devanagariDigits !== false;
    var text = String(src == null ? '' : src);

    if (opts.normalizeQuotes !== false) {
      // Word processors curl the quote keys, which are letters in Kruti Dev.
      text = text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"');
    }
    if (opts.repairTypos !== false) {
      text = text.replace(/ZZ+/g, 'Z').replace(/aa+/g, 'a')
                 .replace(/sas/g, 'sa').replace(/=kk/g, '=k');
    }

    var result = assemble(tokenise(text, devanagariDigits));
    if (opts.repairTypos !== false) result.text = tidy(result.text);
    return result;
  }

  return {
    convert: function (src, opts) { return run(src, opts).text; },
    analyze: run,
    chart: { VOWEL: VOWEL, SIGN: SIGN, LETTER: LETTER, HALF: HALF, LIGATURE: LIGATURE, PUNCT: PUNCT }
  };
});
