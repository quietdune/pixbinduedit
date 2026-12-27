/*
 * Kruti Dev 010 -> Unicode (Devanagari) converter engine.
 *
 * Dependency-free; runs in the browser and in Node. Nothing is sent anywhere.
 * The mapping tables are plain data so a Hindi typist can review and correct
 * them without touching the algorithm.
 *
 * Usage:
 *   KrutiDev.convert("Hkkjr");        // "भारत"
 *   KrutiDev.analyze("Hkkjr G @");    // { text, unmapped: [...] }
 *
 * Options: { devanagariDigits: true, normalizeQuotes: true, repairTypos: true }
 *
 * MIT License. See LICENSE.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KrutiDev = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var HALANT = '\u094D';
  var NUKTA = '\u093C';

  // ---------------------------------------------------------------- tables --
  // Independent vowels (longest match wins).
  var VOWELS = {
    'vkS': 'औ', 'vks': 'ओ', 'vk': 'आ', 'v‚': 'ऑ', 'v': 'अ',
    'b±': 'ईं', 'bZ': 'ई', 'Ã': 'ई', 'b': 'इ',
    'm': 'उ', 'Å': 'ऊ', '_': 'ऋ', ',s': 'ऐ', ',': 'ए'
  };

  // Full consonants / conjunct glyphs that end a cluster.
  var FULL = {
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
    'Ï': 'ड्ड', 'ì': 'ड्ड', 'Ô': 'ड्ढ', 'ï': 'ड्ढ',
    '#': 'रु', ':': 'रू'
  };
  // Multi-character full glyphs.
  var FULL_MULTI = {
    '<ªª': 'ढ्र', 'ºz': 'ह्र', '[+k': 'ख़',
    'Nî': 'छ्य', 'Vî': 'ट्य', 'Bî': 'ठ्य', 'Mî': 'ड्य', '<î': 'ढ्य'
  };

  // Half-form glyphs (consonant + halant). A half glyph followed by "k"
  // is the full consonant, e.g. "[k" = ख, "Hk" = भ, "'k" = श.
  var HALF = {
    'D': 'क', '[': 'ख', 'X': 'ग', '?': 'घ', 'P': 'च', 'T': 'ज', '÷': 'झ', 'Ö': 'झ',
    '.': 'ण', 'R': 'त', 'F': 'थ', '/': 'ध', 'è': 'ध', 'Ë': 'ध', 'U': 'न',
    'I': 'प', '¶': 'फ', 'C': 'ब', 'H': 'भ', 'E': 'म', '¸': 'य', 'Y': 'ल',
    'O': 'व', "'": 'श', '"': 'ष', 'Ü': 'श', 'L': 'स', 'º': 'ह',
    '{': 'क्ष', '«': 'त्र', 'Ù': 'त्त', '™': 'न्न'
  };

  // Vowel signs that follow a consonant.
  var MATRA = {
    'ks': 'ो', 'kS': 'ौ',
    'k': 'ा', 'h': 'ी', 'q': 'ु', 'w': 'ू', '`': 'ृ',
    's': 'े', 'S': 'ै', 'a': 'ं', '¡': 'ँ', '%': 'ः',
    '‚': 'ॉ', '¨': 'ो', '©': 'ौ', '¢': 'े', 'W': 'ॅ', 'È': 'ीं'
  };

  // Punctuation and symbol keys.
  var PUNCT = {
    'A': '।', '-': '.', '&': '-', ']': ',', '@': '/', '\\': '?',
    '(': ';', '¼': '(', '½': ')', '¿': '{', 'À': '}', '¾': '=',
    '^': '‘', '*': '’', 'Þ': '“', 'ß': '”', 'Œ': '॰', 'ñ': '॰',
    '•': 'ऽ', '·': 'ऽ', '∙': 'ऽ'
  };

  var DIGITS = '०१२३४५६७८९';
  var ALT_DIGITS = 'å ƒ „ … † ‡ ˆ ‰ Š ‹'.split(' ');

  // -------------------------------------------------------------- tokenizer --
  function tokenize(src, devanagariDigits) {
    var toks = [];
    var i = 0;
    while (i < src.length) {
      var c1 = src.charAt(i);
      var c2 = src.substr(i, 2);
      var c3 = src.substr(i, 3);
      var next = src.charAt(i + 1);

      if (FULL_MULTI[c3]) { toks.push({ t: 'C', v: FULL_MULTI[c3] }); i += 3; continue; }
      if (VOWELS[c3]) { toks.push({ t: 'V', v: VOWELS[c3] }); i += 3; continue; }
      if (FULL_MULTI[c2]) { toks.push({ t: 'C', v: FULL_MULTI[c2] }); i += 2; continue; }
      if (VOWELS[c2]) { toks.push({ t: 'V', v: VOWELS[c2] }); i += 2; continue; }
      if (MATRA[c2]) { toks.push({ t: 'M', v: MATRA[c2] }); i += 2; continue; }

      // half glyph + "k" = full consonant (no vowel sign)
      if (HALF[c1] && next === 'k') {
        toks.push({ t: 'C', v: HALF[c1] }); i += 2; continue;
      }

      if (VOWELS[c1]) { toks.push({ t: 'V', v: VOWELS[c1] }); i += 1; continue; }
      if (FULL[c1]) { toks.push({ t: 'C', v: FULL[c1] }); i += 1; continue; }
      if (HALF[c1]) { toks.push({ t: 'H', v: HALF[c1] }); i += 1; continue; }
      if (MATRA[c1]) { toks.push({ t: 'M', v: MATRA[c1] }); i += 1; continue; }

      // composite glyphs
      if (c1 === '±') { toks.push({ t: 'REPH' }); toks.push({ t: 'M', v: 'ं' }); i += 1; continue; }
      if (c1 === 'Ê') { toks.push({ t: 'M', v: 'ी' }); toks.push({ t: 'REPH' }); i += 1; continue; }
      if (c1 === 'Æ') { toks.push({ t: 'LIT', v: 'र' + HALANT }); toks.push({ t: 'PRE' }); i += 1; continue; }
      if (c1 === 'Ç') { toks.push({ t: 'PRE', anusvara: true }); i += 1; continue; }
      if (c1 === 'É') { toks.push({ t: 'LIT', v: 'र' + HALANT }); toks.push({ t: 'PRE', anusvara: true }); i += 1; continue; }

      if (c1 === 'f') { toks.push({ t: 'PRE' }); i += 1; continue; }       // ि is typed before the consonant
      if (c1 === 'Z') { toks.push({ t: 'REPH' }); i += 1; continue; }      // र् above the syllable
      if (c1 === 'z' || c1 === 'ª') { toks.push({ t: 'RA' }); i += 1; continue; } // ्र below a consonant
      if (c1 === 'Ó') { toks.push({ t: 'YA' }); i += 1; continue; }        // ्य
      if (c1 === '+') { toks.push({ t: 'NUKTA' }); i += 1; continue; }
      if (c1 === '~') {
        if (next === 'j') { toks.push({ t: 'RA' }); i += 2; continue; }
        toks.push({ t: 'HAL' }); i += 1; continue;
      }

      if (PUNCT[c1]) { toks.push({ t: 'O', v: PUNCT[c1] }); i += 1; continue; }

      var ad = ALT_DIGITS.indexOf(c1);
      if (ad !== -1 && devanagariDigits) { toks.push({ t: 'O', v: DIGITS.charAt(ad) }); i += 1; continue; }
      if (c1 >= '0' && c1 <= '9' && devanagariDigits) {
        toks.push({ t: 'O', v: DIGITS.charAt(+c1) }); i += 1; continue;
      }

      toks.push({ t: 'O', v: c1, raw: true });
      i += 1;
    }
    return toks;
  }

  // ---------------------------------------------------------------- assembler --
  function run(src, opts) {
    opts = opts || {};
    var devanagariDigits = opts.devanagariDigits !== false;
    var text = String(src == null ? '' : src);
    if (opts.normalizeQuotes !== false) {
      // Word may curl the straight quote keys, which are letters in Kruti Dev.
      text = text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"');
    }
    if (opts.repairTypos !== false) {
      // Common typing slips in legacy documents: doubled reph / anusvara, and
      // 's' typed twice around an anusvara.
      text = text.replace(/ZZ+/g, 'Z').replace(/aa+/g, 'a').replace(/sas/g, 'sa').replace(/=kk/g, '=k');
    }
    var toks = tokenize(text, devanagariDigits);

    var out = [];
    var unmapped = {};
    var inCluster = false;   // a half consonant / halant waits for the next consonant
    var clusterStart = -1;   // index in out where the current cluster begins
    var lastStart = -1;      // start of the last finished cluster (used by reph)
    var pendingI = false;    // ि typed, waiting for the cluster's last consonant
    var pendingAnus = false; // that ि also carries an anusvara
    var needI = false;       // ि must be written after the cluster (and its ्र / nukta)
    var needAnus = false;

    function flush() {
      if (needI) { out.push(needAnus ? 'िं' : 'ि'); needI = false; needAnus = false; }
    }

    for (var k = 0; k < toks.length; k++) {
      var tk = toks[k];
      switch (tk.t) {
        case 'H':
          flush();
          if (!inCluster) { clusterStart = out.length; inCluster = true; }
          out.push(tk.v + HALANT);
          break;
        case 'C':
          flush();
          if (!inCluster) clusterStart = out.length;
          out.push(tk.v);
          lastStart = clusterStart;
          inCluster = false;
          if (pendingI) { needI = true; needAnus = pendingAnus; pendingI = false; pendingAnus = false; }
          break;
        case 'HAL':
          out.push(HALANT);
          clusterStart = lastStart;
          inCluster = true;
          if (needI) { needI = false; pendingI = true; pendingAnus = needAnus; needAnus = false; }
          break;
        case 'RA':
          out.push(HALANT + 'र');
          break;
        case 'YA':
          out.push(HALANT + 'य');
          break;
        case 'NUKTA':
          var last = out.length ? out[out.length - 1] : '';
          if (last && last.charAt(last.length - 1) === HALANT) {
            out[out.length - 1] = last.slice(0, -1) + NUKTA + HALANT; // nukta goes before the halant
          } else {
            out.push(NUKTA);
          }
          break;
        case 'PRE':
          flush();
          pendingI = true;
          pendingAnus = !!tk.anusvara;
          break;
        case 'REPH':
          flush();
          if (lastStart >= 0) out.splice(lastStart, 0, 'र' + HALANT);
          else out.push('र' + HALANT);
          break;
        case 'LIT':
          flush();
          inCluster = false;
          out.push(tk.v);
          break;
        case 'M':
        case 'V':
          flush();
          inCluster = false;
          out.push(tk.v);
          break;
        default: // 'O'
          flush();
          inCluster = false;
          out.push(tk.v);
          if (tk.raw && /[^\s\u0900-\u097F]/.test(tk.v)) unmapped[tk.v] = true;
      }
    }
    flush();
    var result = out.join('');
    if (opts.repairTypos !== false) {
      // Vowel signs typed in the wrong order (or as two glyphs) in older files.
      result = result.replace(/ाे/g, 'ो').replace(/ाॅ/g, 'ॉ').replace(/ंै/g, 'ैं')
                     .replace(/े्र/g, '्रे').replace(/अौ/g, 'औ').replace(/अो/g, 'ओ').replace(/आॅ/g, 'ऑ');
    }
    return { text: result, unmapped: Object.keys(unmapped) };
  }

  return {
    convert: function (src, opts) { return run(src, opts).text; },
    analyze: run,
    tables: { VOWELS: VOWELS, FULL: FULL, FULL_MULTI: FULL_MULTI, HALF: HALF, MATRA: MATRA, PUNCT: PUNCT }
  };
});
