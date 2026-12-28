/* PixBindu Edit — shared helpers.
   Loaded by every page before the tool's own script. */
(function () {
  'use strict';

  // Shown in the footer of every page. Bump this line with every real change
  // so a stale browser copy is easy to spot.
  var BUILD = 'v3.3.0 · 28 Dec 2026';

  var PBD = {};

  PBD.BUILD = BUILD;

  PBD.$ = function (sel, root) { return (root || document).querySelector(sel); };
  PBD.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  // Fill every element that has data-build with the version stamp.
  PBD.stamp = function () {
    PBD.$$('[data-build]').forEach(function (el) { el.textContent = BUILD; });
  };

  // A small message that floats at the bottom of the screen.
  var toastTimer = null;
  PBD.toast = function (msg) {
    var el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  };

  // Save a Blob or string as a file in the user's downloads.
  PBD.download = function (blobOrText, filename) {
    var blob = blobOrText instanceof Blob
      ? blobOrText
      : new Blob([blobOrText], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  };

  PBD.fmtKB = function (bytes) { return (bytes / 1024).toFixed(1) + ' KB'; };

  PBD.uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };

  // localStorage that never throws (private mode, full quota, corrupt JSON).
  PBD.store = {
    get: function (key, fallback) {
      try {
        var raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); return true; }
      catch (e) { PBD.toast('Could not save — browser storage is full or blocked'); return false; }
    },
    // Rough size of PixBindu-owned keys, in bytes (UTF-16 characters × 2).
    usage: function () {
      try {
        var bytes = 0;
        for (var i = 0; i < localStorage.length; i++) {
          var key = localStorage.key(i);
          if (!key || key.indexOf('pbd.') !== 0) continue;
          bytes += (key.length + (localStorage.getItem(key) || '').length) * 2;
        }
        return bytes;
      } catch (e) { return 0; }
    }
  };

  // Copy text to the clipboard, with a fallback for older browsers.
  PBD.copy = function (text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  };
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  // Read a file the user picked (or dropped) as text.
  PBD.readText = function (file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result)); };
      r.onerror = function () { reject(r.error || new Error('read failed')); };
      r.readAsText(file);
    });
  };

  // Rupee formatting: 1234567.5 -> "12,34,567.50"
  PBD.money = function (n, decimals) {
    var d = decimals == null ? 0 : decimals;
    var neg = n < 0;
    var parts = Math.abs(n).toFixed(d).split('.');
    var x = parts[0];
    var last3 = x.slice(-3);
    var rest = x.slice(0, -3);
    if (rest) last3 = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
    var out = last3 + (parts[1] ? '.' + parts[1] : '');
    return (neg ? '-' : '') + '₹' + out;
  };

  // Today as YYYY-MM-DD in the user's local time.
  PBD.today = function () {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  };

  // "2026-12-27" -> "27 Dec 2026"
  PBD.prettyDate = function (iso) {
    var p = String(iso || '').split('-');
    if (p.length !== 3) return iso || '';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return (+p[2]) + ' ' + (months[+p[1] - 1] || '') + ' ' + p[0];
  };

  // ---------------------------------------------------------- appearance --
  // Theme (auto / light / dark) and a site-wide accent colour. Both are saved
  // in this browser. "default" means each tool keeps its own colour.

  var THEME_KEY = 'pbd.theme';
  var ACCENT_KEY = 'pbd.accent';

  // Accent families follow the Veridell Indo palette: indigo is the default,
  // and the other four switch the --accent tokens through html[data-accent].
  var ACCENTS = [
    { id: 'default', name: 'Indigo', a: '#315ed8', b: '#16aaa9' },
    { id: 'ocean', name: 'Ocean', a: '#175ba6', b: '#286db8' },
    { id: 'violet', name: 'Violet', a: '#65409b', b: '#7652aa' },
    { id: 'amber', name: 'Amber', a: '#94500e', b: '#a66018' },
    { id: 'forest', name: 'Forest', a: '#1f5f52', b: '#2a7a68' }
  ];

  function accentKnown(id) {
    return ACCENTS.some(function (x) { return x.id === id; });
  }

  PBD.theme = {
    mode: function () { return PBD.store.get(THEME_KEY, 'auto'); },
    accent: function () {
      var id = PBD.store.get(ACCENT_KEY, 'default');
      // older releases stored ids this palette no longer has
      if (id === 'indigo' || id === 'emerald' || id === 'rose') return 'default';
      return accentKnown(id) ? id : 'default';
    },

    apply: function () {
      var mode = PBD.theme.mode();
      var root = document.documentElement;
      if (mode === 'light' || mode === 'dark') root.setAttribute('data-theme', mode);
      else root.removeAttribute('data-theme');

      var id = PBD.theme.accent();
      if (id !== 'default') root.setAttribute('data-accent', id);
      else root.removeAttribute('data-accent');
      return id;
    },

    setMode: function (m) { PBD.store.set(THEME_KEY, m); PBD.theme.apply(); PBD.theme.sync(); },
    setAccent: function (id) { PBD.store.set(ACCENT_KEY, id); PBD.theme.apply(); PBD.theme.sync(); },

    // Refresh the open Theme panel so its buttons show the saved choice.
    sync: function () {
      var dlg = document.getElementById('pbdThemeDlg');
      if (!dlg) return;
      var mode = PBD.theme.mode(), accent = PBD.theme.accent();
      PBD.$$('#pbdThemeSeg button').forEach(function (b) {
        b.setAttribute('aria-pressed', b.dataset.mode === mode ? 'true' : 'false');
      });
      PBD.$$('#pbdAccentRow button').forEach(function (b) {
        b.setAttribute('aria-pressed', b.dataset.accent === accent ? 'true' : 'false');
      });
      var note = document.getElementById('pbdAccentNote');
      if (note) note.textContent = accent === 'default'
        ? 'Indigo — the default colour of PixBindu Edit.'
        : 'One accent colour for every tool and page.';
    }
  };



  // Remove only PixBindu-owned keys; never clear unrelated site storage.
  PBD.clearLocalData = function () {
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key && key.indexOf('pbd.') === 0) keys.push(key);
      }
      keys.forEach(function (key) { localStorage.removeItem(key); });
      return true;
    } catch (err) { return false; }
  };

  function setupLocalDataClear() {
    var button = document.getElementById('clearLocalData');
    if (!button) return;
    button.addEventListener('click', function () {
      var message = 'This permanently removes PixBindu appearance preferences, Khata records, Chalchitra projects and the Akshar best score from this browser. Export important data first. Continue?';
      if (!window.confirm(message)) return;
      if (!PBD.clearLocalData()) { PBD.toast('Could not clear browser storage'); return; }
      PBD.toast('PixBindu data cleared');
      setTimeout(function () { window.location.reload(); }, 500);
    });
  }

  // Search the home-page tools by their visible names and descriptions.
  function setupToolSearch() {
    var input = document.getElementById('toolSearch');
    var grid = document.getElementById('toolGrid');
    if (!input || !grid) return;
    var cards = PBD.$$('.toolcard', grid);
    var empty = document.getElementById('noToolResults');
    if (!empty) {
      empty = document.createElement('p');
      empty.id = 'noToolResults'; empty.className = 'small muted';
      empty.textContent = 'No matching tools. Try another search.';
      grid.parentNode.insertBefore(empty, grid.nextSibling);
    }

    function apply() {
      var query = input.value.trim().toLocaleLowerCase();
      cards.forEach(function (card) {
        card.hidden = !!query && card.textContent.toLocaleLowerCase().indexOf(query) < 0;
      });
      empty.hidden = cards.some(function (card) { return !card.hidden; });
    }
    input.addEventListener('input', apply);

    // The Search button (and Enter in the box) filters and goes to the tool list.
    function goToResults() {
      if (!input.value.trim()) { input.focus(); return; }
      apply();
      var heading = document.getElementById('tools');
      if (heading) heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    var go = document.getElementById('searchGo');
    if (go) go.addEventListener('click', goToResults);
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); goToResults(); }
    });

    // Suggestion chips fill the box with a word.
    var hints = document.getElementById('searchHints');
    if (hints) hints.addEventListener('click', function (event) {
      var chip = event.target.closest('button[data-q]');
      if (!chip) return;
      input.value = chip.dataset.q;
      apply();
      input.focus();
    });
  }

  // Offer install only when the browser says that installation is available.
  var installPrompt = null;
  function setupInstall(topbar) {
    if (!topbar || document.getElementById('pbdInstallBtn')) return;
    var btn = document.createElement('button');
    btn.id = 'pbdInstallBtn'; btn.type = 'button';
    btn.className = 'btn sm install-btn'; btn.textContent = 'Install app';
    btn.hidden = true;
    topbar.appendChild(btn);

    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      installPrompt = event;
      btn.hidden = false;
    });
    window.addEventListener('appinstalled', function () {
      installPrompt = null; btn.hidden = true;
      PBD.toast('PixBindu Edit installed');
    });
    btn.addEventListener('click', function () {
      if (!installPrompt) return;
      installPrompt.prompt();
      installPrompt.userChoice.then(function () {
        installPrompt = null; btn.hidden = true;
      }).catch(function () { installPrompt = null; btn.hidden = true; });
    });
  }

  // Resolve the site root from this shared script so nested tool pages also
  // register the correct worker when hosted below a project sub-path.
  function registerOfflineWorker() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    var script = Array.prototype.slice.call(document.scripts).filter(function (item) {
      return /assets\/app\.js(?:$|[?#])/.test(item.src);
    })[0];
    if (!script) return;
    var root = new URL('../', script.src);
    navigator.serviceWorker.register(new URL('sw.js', root).toString(), { scope: root.pathname })
      .catch(function (err) { console.warn('Offline support could not be enabled:', err); });
  }

  // The Theme button + panel are added to every page from here, so a page only
  // needs the shared stylesheet and this script.
  function buildThemePanel() {
    var topbar = document.querySelector('.topbar');
    if (!topbar || document.getElementById('pbdThemeBtn')) return;

    var btn = document.createElement('button');
    btn.id = 'pbdThemeBtn';
    btn.type = 'button';
    btn.className = 'btn sm theme-btn';
    btn.title = 'Theme and colour';
    btn.setAttribute('aria-label', 'Theme and colour');
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><span>Theme</span>';
    topbar.appendChild(btn);

    var dlg = document.createElement('dialog');
    dlg.id = 'pbdThemeDlg';
    dlg.setAttribute('aria-labelledby', 'pbdThemeTitle');
    dlg.innerHTML =
      '<div class="dlg-head"><h3 id="pbdThemeTitle">Appearance</h3></div>' +
      '<div class="dlg-body">' +
        '<p class="field-label">Theme</p>' +
        '<div class="seg" id="pbdThemeSeg" role="group" aria-label="Theme">' +
          '<button type="button" data-mode="auto">Auto</button>' +
          '<button type="button" data-mode="light">Light</button>' +
          '<button type="button" data-mode="dark">Dark</button>' +
        '</div>' +
        '<p class="field-label" style="margin-top:18px">Theme colour</p>' +
        '<div class="swatches" id="pbdAccentRow"></div>' +
        '<p class="small muted" id="pbdAccentNote" style="margin-top:10px"></p>' +
      '</div>' +
      '<div class="dlg-foot"><button class="btn" type="button" id="pbdThemeDone">Done</button></div>';
    document.body.appendChild(dlg);

    var row = dlg.querySelector('#pbdAccentRow');
    ACCENTS.forEach(function (a) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch' + (a.id === 'default' ? ' swatch-default' : '');
      b.dataset.accent = a.id;
      b.title = a.name;
      b.setAttribute('aria-label', a.name);
      if (a.a) b.style.background = 'linear-gradient(135deg,' + a.a + ',' + a.b + ')';
      row.appendChild(b);
    });

    btn.addEventListener('click', function () { PBD.theme.sync(); dlg.showModal(); });
    dlg.querySelector('#pbdThemeDone').addEventListener('click', function () { dlg.close(); });
    dlg.querySelector('#pbdThemeSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-mode]');
      if (b) PBD.theme.setMode(b.dataset.mode);
    });
    row.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-accent]');
      if (b) PBD.theme.setAccent(b.dataset.accent);
    });
  }

  function init() {
    PBD.stamp();
    PBD.theme.apply();
    buildThemePanel();
    PBD.theme.sync();
    setupToolSearch();
    setupLocalDataClear();
    setupInstall(document.querySelector('.topbar'));
    registerOfflineWorker();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.PBD = PBD;
})();
