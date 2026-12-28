/* Lekh — original Krutidev-to-Unicode converter and Unicode text repair tool. */
(function () {
  'use strict';
  var $ = PBD.$;

  var el = {
    modes: $('#modes'), input: $('#in'), out: $('#out'), inLabel: $('#inLabel'),
    optDigits: $('#optDigits'), optTypos: $('#optTypos'), optZw: $('#optZw'), optZwWrap: $('#optZwWrap'),
    sample: $('#sample'), clear: $('#clear'), copy: $('#copy'), save: $('#save'), swap: $('#swap'),
    chars: $('#chars'), stats: $('#stats'), unmapped: $('#unmapped')
  };

  var mode = 'kruti';
  var SAMPLE_KRUTI = 'jkt Hkkjr esa jgrs gSaA ;g ,d fo\'kky ns\'k gSA fganh gekjh jktHkk"kk gSA';
  var SAMPLE_CLEAN = 'हम भारत के निवासी है। िहन्दी हमारी भाषा है।';
  // "Load a sample" walks through a few verified examples for the current mode.
  var SAMPLES_KRUTI = [
    SAMPLE_KRUTI,
    'esjk uke jke gS vkSj eSa fnYyh esa jgrk gwaA',
    'fganh gekjh jktHkk"kk gSA blh ij gekjk xoZ gSA'
  ];
  var SAMPLES_CLEAN = [
    SAMPLE_CLEAN,
    'यह पाठ िवद्यालय में पढ़ाया जाता है। सभी िवद्यार्थी उपिस्थत रहें।',
    'कृपया ध्यान दें — यह वाक्य दोहरे हलन्त ्् के साथ है।'
  ];
  var sampleIndex = 0;

  // ------------------------------------------------------- unicode fixer --
  var CONS = /[\u0915-\u0939\u0958-\u095F\u0979\u097A]/;
  var VIRAMA = '\u094D', NUKTA = '\u093C', I_MATRA = '\u093F';

  // A vowel sign ि must come AFTER its consonant (कि). Copying from a PDF
  // often puts it before (िहन्दी). Move it back.
  function fixPreI(text) {
    var a = Array.from(text);
    var out = [];
    var moved = 0;
    for (var i = 0; i < a.length; i++) {
      var ch = a[i];
      if (ch === I_MATRA) {
        var prev = out[out.length - 1];
        if (prev && (CONS.test(prev) || prev === NUKTA)) { out.push(ch); continue; }
        var j = i + 1;
        if (j < a.length && CONS.test(a[j])) {
          var cluster = [a[j]]; j++;
          while (j < a.length && a[j] === NUKTA) { cluster.push(a[j]); j++; }
          while (j + 1 < a.length && a[j] === VIRAMA && CONS.test(a[j + 1])) {
            cluster.push(a[j], a[j + 1]); j += 2;
            while (j < a.length && a[j] === NUKTA) { cluster.push(a[j]); j++; }
          }
          out.push.apply(out, cluster);
          out.push(ch);
          i = j - 1;
          moved++;
          continue;
        }
      }
      out.push(ch);
    }
    return { text: out.join(''), moved: moved };
  }

  function fixUnicode(text, opts) {
    var t = String(text || '');
    var report = { moved: 0, zw: 0, halant: 0 };
    t = t.normalize('NFC');

    var r = fixPreI(t); t = r.text; report.moved = r.moved;

    // doubled halant (््) is always a slip
    var before = t;
    t = t.replace(/\u094D{2,}/g, VIRAMA);
    report.halant = before.length - t.length;

    // spaces that crept in before a matra or a danda
    t = t.replace(/\s+([\u093E-\u094C\u0964\u0965])/g, '$1');
    t = t.replace(/[ \t]{2,}/g, ' ');

    if (opts.removeZw) {
      var b = t;
      t = t.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '');
      report.zw = b.length - t.length;
    }
    return { text: t, report: report };
  }

  // ------------------------------------------------------------ the work --
  function run() {
    var src = el.input.value;
    var outText = '';
    var unmapped = [];

    if (mode === 'kruti') {
      var res = KrutiDev.analyze(src, {
        devanagariDigits: el.optDigits.checked,
        repairTypos: el.optTypos.checked
      });
      outText = res.text;
      unmapped = res.unmapped;
    } else {
      var fixed = fixUnicode(src, { removeZw: el.optZw.checked });
      outText = fixed.text;
      if (src) {
        var bits = [];
        if (fixed.report.moved) bits.push(fixed.report.moved + ' misplaced ि fixed');
        if (fixed.report.halant) bits.push(fixed.report.halant + ' extra halant removed');
        if (fixed.report.zw) bits.push(fixed.report.zw + ' zero-width characters removed');
        if (!bits.length) bits.push('no changes needed');
        el.unmapped.textContent = 'Fix report: ' + bits.join(' · ');
      } else {
        el.unmapped.textContent = '';
      }
    }

    el.out.value = outText;

    if (mode === 'kruti') {
      el.unmapped.textContent = unmapped.length
        ? 'These characters were left as they are (not part of Krutidev): ' + unmapped.join(' ')
        : '';
    }

    var words = outText.trim() ? outText.trim().split(/\s+/).length : 0;
    el.chars.textContent = outText.length + ' characters · ' + words + ' words';
  }

  // --------------------------------------------------------------- modes --
  el.modes.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-mode]');
    if (!b) return;
    mode = b.dataset.mode;
    PBD.$$('#modes button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    el.optZwWrap.classList.toggle('hidden', mode !== 'clean');
    el.optDigits.parentElement.classList.toggle('hidden', mode !== 'kruti');
    el.optTypos.parentElement.classList.toggle('hidden', mode !== 'kruti');
    el.inLabel.textContent = mode === 'kruti'
      ? 'Paste Krutidev text (for example: esjk uke jke gS)'
      : 'Paste Unicode Hindi text that looks wrong';
    el.input.placeholder = mode === 'kruti'
      ? 'Yahan Krutidev text paste karein…'
      : 'Yahan copied Hindi text paste karein…';
    el.input.value = '';
    sampleIndex = 0;
    run();
  });

  var timer = null;
  el.input.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(run, 120);
  });
  el.optDigits.addEventListener('change', run);
  el.optTypos.addEventListener('change', run);
  el.optZw.addEventListener('change', run);

  el.sample.addEventListener('click', function () {
    var list = mode === 'kruti' ? SAMPLES_KRUTI : SAMPLES_CLEAN;
    el.input.value = list[sampleIndex % list.length];
    sampleIndex++;
    run();
  });

  el.clear.addEventListener('click', function () {
    el.input.value = '';
    run();
    el.input.focus();
  });

  el.swap.addEventListener('click', function () {
    if (!el.out.value) { PBD.toast('Nothing to move yet'); return; }
    var txt = el.out.value;
    if (mode === 'kruti') {
      var b = document.querySelector('#modes button[data-mode="clean"]');
      if (b) b.click();           // switching mode clears the input, so fill it after
    }
    el.input.value = txt;
    run();
    PBD.toast('Moved to the input — edit it and run again');
  });

  el.copy.addEventListener('click', function () {
    if (!el.out.value) { PBD.toast('Nothing to copy yet'); return; }
    PBD.copy(el.out.value).then(function (ok) {
      PBD.toast(ok ? 'Result copied' : 'Could not copy — select the text and copy it');
    });
  });

  el.save.addEventListener('click', function () {
    if (!el.out.value) { PBD.toast('Nothing to save yet'); return; }
    PBD.download(new Blob([el.out.value], { type: 'text/plain;charset=utf-8' }), 'lekh-output.txt');
    PBD.toast('Saved lekh-output.txt');
  });

  run();
})();
