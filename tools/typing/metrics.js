/* Typing-test scoring. Kept pure so timing and score rules can be tested. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PBDTypingMetrics = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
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
  return { calculate: calculate };
});
