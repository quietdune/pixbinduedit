/* Hindi typing test — live WPM/CPM/accuracy against a passage. */
(function () {
  'use strict';
  var $ = PBD.$;

  var el = {
    passage: $('#passage'), duration: $('#duration'), start: $('#start'), reset: $('#reset'),
    best: $('#best'), text: $('#passageText'), typed: $('#typed'), rule: $('#rule'),
    tTime: $('#tTime'), tWpm: $('#tWpm'), tCpm: $('#tCpm'), tAcc: $('#tAcc'),
    result: $('#result'), rWpm: $('#rWpm'), rCpm: $('#rCpm'), rAcc: $('#rAcc'), rDetail: $('#rDetail'),
    reportBtn: $('#reportBtn'),
    kbd: $('#kbd'), customWrap: $('#customWrap'), customText: $('#customText')
  };

  var BEST_KEY = 'pbd.typing.best';
  var run = { active: false, startedAt: 0, endedAt: null, timer: null, target: '', durationSec: 120 };
  var spans = [];
  var lastResult = null;

  function charsOf(value) { return PBDTypingMetrics.graphemes(value); }

  // -------------------------------------------------------------- setup --
  PBDTyping.passages.forEach(function (p) {
    var o = document.createElement('option');
    o.value = p.id; o.textContent = p.label;
    el.passage.appendChild(o);
  });
  var ownOption = document.createElement('option');
  ownOption.value = '__own'; ownOption.textContent = 'My own text…';
  el.passage.appendChild(ownOption);

  function currentPassage() {
    if (el.passage.value === '__own') {
      var t = (el.customText.value || '').replace(/\s+/g, ' ').trim();
      return { id: '__own', text: t };
    }
    return PBDTyping.passages.filter(function (p) { return p.id === el.passage.value; })[0] || PBDTyping.passages[0];
  }

  function showOwn() {
    el.customWrap.classList.toggle('hidden', el.passage.value !== '__own');
  }

  function buildPassage() {
    run.target = currentPassage().text;
    el.text.innerHTML = '';
    spans = [];
    charsOf(run.target).forEach(function (ch) {
      var s = document.createElement('span');
      s.textContent = ch;
      s.className = 'todo';
      el.text.appendChild(s);
      spans.push(s);
    });
  }

  // ------------------------------------------------------------- scoring --
  function compare() {
    var typed = charsOf(el.typed.value);
    var target = charsOf(run.target);
    var correct = 0;
    for (var i = 0; i < typed.length && i < target.length; i++) if (typed[i] === target[i]) correct++;
    return { typed: typed, target: target, correct: correct, wrong: typed.length - correct };
  }

  function paint() {
    var c = compare();
    var n = Math.min(c.typed.length, spans.length);
    for (var i = 0; i < spans.length; i++) {
      var cls;
      if (i < n) cls = c.typed[i] === c.target[i] ? 'ok' : 'bad';
      else if (i === c.typed.length) cls = 'cur';
      else cls = 'todo';
      spans[i].className = cls;
    }
  }

  function elapsedSec() {
    if (!run.startedAt) return 0;
    var end = run.active ? Date.now() : (run.endedAt || run.startedAt);
    return Math.min(run.durationSec, Math.max(0, (end - run.startedAt) / 1000));
  }

  function stats() {
    var c = compare();
    return PBDTypingMetrics.calculate(c.correct, c.wrong, c.typed.length, elapsedSec());
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.ceil(sec));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }

  function tick() {
    var s = stats();
    el.tTime.textContent = fmtTime(run.durationSec - s.sec);
    el.tWpm.textContent = Math.round(s.wpm);
    el.tCpm.textContent = Math.round(s.cpm);
    el.tAcc.textContent = Math.round(s.acc) + '%';
    paint();
    if (s.sec >= run.durationSec) finish();
  }

  // --------------------------------------------------------- start / end --
  function startRun() {
    if (el.passage.value === '__own' && charsOf(currentPassage().text).length < 20) {
      PBD.toast('Write at least 20 characters in your own passage');
      return;
    }
    run.target = currentPassage().text;
    run.durationSec = +el.duration.value;
    buildPassage();
    el.typed.value = '';
    el.typed.disabled = false;
    el.result.classList.add('hidden');
    run.active = true;
    run.startedAt = Date.now();
    run.endedAt = null;
    clearInterval(run.timer);
    run.timer = setInterval(tick, 200);
    tick();
    el.typed.focus();
    el.start.textContent = 'Restart';
  }

  function finish() {
    if (!run.active) return;
    run.endedAt = Date.now();
    run.active = false;
    clearInterval(run.timer);
    run.timer = null;
    el.typed.disabled = true;
    var s = stats();
    el.rWpm.textContent = Math.round(s.wpm);
    el.rCpm.textContent = Math.round(s.cpm);
    el.rAcc.textContent = Math.round(s.acc) + '%';
    el.rDetail.textContent = 'Typed ' + s.typedLen + ' characters in ' + fmtTime(s.sec) + ' — ' + s.correct + ' correct, ' + s.wrong + ' wrong.' +
      (el.rule.value === 'stop' ? ' Stopped at the first mistake.' : '');
    el.result.classList.remove('hidden');
    lastResult = {
      s: s,
      passage: el.passage.value === '__own' ? 'My own text' : (el.passage.options[el.passage.selectedIndex].textContent || ''),
      limit: run.durationSec,
      rule: el.rule.value
    };
    saveBest(s);
  }

  el.reportBtn.addEventListener('click', function () {
    if (!lastResult) { PBD.toast('Finish a test first'); return; }
    var s = lastResult.s;
    var lines = [
      'Akshar — Hindi Typing Test',
      'Date: ' + PBD.prettyDate(PBD.today()),
      'Passage: ' + lastResult.passage,
      'Time limit: ' + (lastResult.limit / 60) + ' min · used ' + fmtTime(s.sec),
      'Speed: ' + Math.round(s.wpm) + ' WPM · ' + Math.round(s.cpm) + ' CPM',
      'Accuracy: ' + Math.round(s.acc) + '%',
      'Typed: ' + s.typedLen + ' characters · ' + s.correct + ' correct · ' + s.wrong + ' wrong',
      'Accuracy rule: ' + (lastResult.rule === 'stop' ? 'Stop at the first mistake' : 'Standard')
    ];
    PBD.download(new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' }), 'akshar-result-' + PBD.today() + '.txt');
    PBD.toast('Result saved');
  });

  function saveBest(s) {
    var best = PBD.store.get(BEST_KEY, null);
    if (!best || s.wpm > best.wpm) {
      PBD.store.set(BEST_KEY, { wpm: Math.round(s.wpm), acc: Math.round(s.acc), date: PBD.today() });
      showBest('New best! ');
    } else {
      showBest('');
    }
  }
  function showBest(prefix) {
    var best = PBD.store.get(BEST_KEY, null);
    el.best.textContent = best ? prefix + 'Best: ' + best.wpm + ' WPM · ' + best.acc + '%' : '';
  }

  el.start.addEventListener('click', startRun);
  el.reset.addEventListener('click', function () {
    run.active = false;
    run.endedAt = null;
    run.startedAt = 0;
    clearInterval(run.timer); run.timer = null;
    el.typed.disabled = true;
    el.typed.value = '';
    lastResult = null;
    el.result.classList.add('hidden');
    el.tTime.textContent = fmtTime(+el.duration.value);
    el.tWpm.textContent = '0'; el.tCpm.textContent = '0'; el.tAcc.textContent = '100%';
    buildPassage();
    el.start.textContent = 'Start test';
  });

  el.typed.addEventListener('input', function () {
    if (!run.active) return;
    var c = compare();
    tick();
    if (el.rule.value === 'stop' && c.wrong > 0) { finish(); return; }
    if (c.typed.length >= c.target.length) finish();
  });

  el.passage.addEventListener('change', function () {
    showOwn();
    if (!run.active) buildPassage();
  });
  el.customText.addEventListener('input', function () { if (!run.active) buildPassage(); });
  el.duration.addEventListener('change', function () { if (!run.active) el.tTime.textContent = fmtTime(+el.duration.value); });

  // ------------------------------------------------------- keyboard chart --
  function buildKbd() {
    var rows = [
      PBDTyping.inscript.slice(0, 12),
      PBDTyping.inscript.slice(12, 25),
      PBDTyping.inscript.slice(25, 36),
      PBDTyping.inscript.slice(36, 47)
    ];
    rows.forEach(function (row) {
      var r = document.createElement('div'); r.className = 'krow';
      row.forEach(function (k) {
        var d = document.createElement('div'); d.className = 'key';
        var en = document.createElement('span'); en.className = 'en'; en.textContent = k[0];
        var nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = k[1];
        var sh = document.createElement('span'); sh.className = 'sh'; sh.textContent = k[2];
        d.appendChild(en); d.appendChild(nm); d.appendChild(sh);
        r.appendChild(d);
      });
      el.kbd.appendChild(r);
    });
  }

  // ---------------------------------------------------------------- start --
  buildPassage();
  buildKbd();
  el.tTime.textContent = fmtTime(+el.duration.value);
  showBest('');
})();
