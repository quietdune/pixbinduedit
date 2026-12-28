/* Typing-test scoring. Kept pure so timing and score rules can be tested. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PBDTypingMetrics = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function fallbackGraphemes(text) {
    // Keep Devanagari marks, nukta, virama and joiner-linked consonants
    // with their visible cluster when Intl.Segmenter is unavailable.
    var points = Array.from(text), out = [], joinNext = false;
    function isMark(ch) {
      var n = ch.codePointAt(0);
      return (n >= 0x0900 && n <= 0x0903) || (n >= 0x093a && n <= 0x094f) ||
        (n >= 0x0951 && n <= 0x0957) || (n >= 0x0962 && n <= 0x0963) ||
        (n >= 0x1cd0 && n <= 0x1cff) || (n >= 0xa8e0 && n <= 0xa8ff);
    }
    for (var i = 0; i < points.length; i++) {
      var ch = points[i];
      if (!out.length) out.push(ch);
      else if (isMark(ch) || ch === '\u200c' || ch === '\u200d' || joinNext) out[out.length - 1] += ch;
      else out.push(ch);
      joinNext = ch === '\u094d' || ch === '\u200c' || ch === '\u200d';
    }
    return out;
  }

  function graphemes(value) {
    var text = String(value == null ? '' : value).normalize('NFC');
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      var segmenter = new Intl.Segmenter('hi', { granularity: 'grapheme' });
      return Array.from(segmenter.segment(text), function (part) { return part.segment; });
    }
    return fallbackGraphemes(text);
  }


  function calculate(correct, wrong, typedLen, elapsedSeconds) {

    var seconds = Math.max(0, Number(elapsedSeconds) || 0);
    var minutes = Math.max(seconds / 60, 1 / 60);
    var valid = Math.max(0, Number(correct) || 0);
    var typed = Math.max(0, Number(typedLen) || 0);
    return {
      correct: valid,
      wrong: Math.max(0, Number(wrong) || 0),
      typedLen: typed,
      sec: seconds,
      wpm: valid / 5 / minutes,
      cpm: valid / minutes,
      acc: typed ? valid / typed * 100 : 100
    };
  }
  return { calculate: calculate, graphemes: graphemes, fallbackGraphemes: function (value) { return fallbackGraphemes(String(value == null ? '' : value).normalize('NFC')); } };
});
