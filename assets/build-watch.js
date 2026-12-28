/* Build stamp and update watcher for PixBindu Edit.
   Loaded by every page after assets/app.js.

   Every page carries <meta name="pbd-build" content="<version>-<commit>"> and
   assets/version.json names the build the edge is serving right now. When the
   two differ, this script shows a "Refresh now" notice that clears every
   cached copy (Cache Storage and the service worker) and reloads — so a stale
   browser copy never keeps showing an old version. */
(function () {
  'use strict';

  // A deployment address (<id>.pixbinduedit.pages.dev) is frozen at the build
  // it was made from. Send it to the canonical domain, keeping path and hash.
  var host = location.hostname;
  if (/^[0-9a-f]{8}\.pixbinduedit\.pages\.dev$/i.test(host)) {
    location.replace('https://pixbinduedit.pages.dev' + location.pathname + location.search + location.hash);
    return;
  }

  // Resolve the site root from this script's own URL, so nested tool pages work.
  var me = document.currentScript;
  var root = me && me.src ? new URL('../', me.src) : new URL('./', location.href);

  var meta = document.querySelector('meta[name="pbd-build"]');
  var pageBuild = String(meta ? meta.getAttribute('content') : '').trim();
  var checking = false;

  function paintBuild(info) {
    var label = 'v' + info.version + (info.commit ? ' · ' + String(info.commit).slice(0, 7) : '');
    var nodes = document.querySelectorAll('[data-build]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = label;
  }

  async function hardRefresh() {
    try {
      if ('caches' in window) {
        var keys = await caches.keys();
        await Promise.all(keys.map(function (key) { return caches.delete(key); }));
      }
    } catch (err) { /* no cache storage */ }
    try {
      if ('serviceWorker' in navigator) {
        var regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(function (reg) { return reg.unregister(); }));
      }
    } catch (err) { /* no worker support */ }
    var url = new URL(window.location.href);
    url.searchParams.set('v', String(Date.now()));
    window.location.replace(url.toString());
  }

  function showUpdateNotice() {
    if (document.getElementById('pbd-build-update')) return;
    var note = document.createElement('div');
    note.id = 'pbd-build-update';
    note.setAttribute('role', 'status');
    note.setAttribute('aria-live', 'polite');
    note.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;padding:12px 16px;border-radius:12px;background:var(--ink,#0f1220);color:var(--bg,#fff);font:600 13px system-ui;box-shadow:0 8px 28px rgba(0,0,0,.35);display:flex;align-items:center;gap:12px;justify-content:space-between';
    var label = document.createElement('span');
    label.textContent = 'A newer version is available. Refresh this page to update.';
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Refresh now';
    button.style.cssText = 'border:1px solid currentColor;border-radius:8px;padding:6px 10px;background:transparent;color:inherit;font:inherit;cursor:pointer;white-space:nowrap';
    button.addEventListener('click', function () { hardRefresh(); });
    note.appendChild(label);
    note.appendChild(button);
    document.body.appendChild(note);
  }

  async function checkForUpdate() {
    if (checking || !pageBuild || document.visibilityState === 'hidden') return;
    checking = true;
    try {
      var res = await fetch(new URL('assets/version.json?check=' + Date.now(), root).toString(), { cache: 'no-store' });
      if (!res.ok) return;
      var info = await res.json();
      if (!info || !info.version) return;
      paintBuild(info);
      var remoteBuild = String(info.version) + (info.commit ? '-' + String(info.commit).slice(0, 7) : '');
      if (remoteBuild === pageBuild) return;
      showUpdateNotice();
    } catch (err) {
      /* offline, or the version file is briefly unavailable — try again later */
    } finally {
      checking = false;
    }
  }

  // A new worker taking over asks open pages to reload (it reloads them itself
  // through WindowClient.navigate where that exists).
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', function (event) {
      if (event.data && event.data.type === 'pbd-build-reload') window.location.reload();
    });
  }

  checkForUpdate();
  window.setInterval(checkForUpdate, 60000);
  window.addEventListener('focus', checkForUpdate);
  window.addEventListener('pageshow', function (event) { if (event.persisted) checkForUpdate(); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') checkForUpdate();
  });
})();
