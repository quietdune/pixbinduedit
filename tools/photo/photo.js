/* Exam Photo Resizer — PixBindu Edit
   Everything happens on the device: the image is drawn to a canvas,
   compressed to JPEG and checked against the chosen KB range. */
(function () {
  'use strict';
  var $ = PBD.$;

  // width/height in px, min/max in KB. Based on 2026 notices.
  var PRESETS = [
    { id: 'ssc-photo',  label: 'SSC (CGL, CHSL, MTS, CPO) · photo',          w: 100, h: 120, min: 20, max: 50 },
    { id: 'ssc-sign',   label: 'SSC · signature',                            w: 140, h: 60,  min: 10, max: 20 },
    { id: 'ibps-photo', label: 'IBPS / SBI · photo',                         w: 200, h: 230, min: 20, max: 50 },
    { id: 'ibps-sign',  label: 'IBPS / SBI · signature',                     w: 140, h: 60,  min: 10, max: 20 },
    { id: 'ibps-thumb', label: 'IBPS · left thumb impression',               w: 240, h: 240, min: 20, max: 50 },
    { id: 'ibps-decl',  label: 'IBPS · hand-written declaration',            w: 800, h: 400, min: 50, max: 100 },
    { id: 'nta-photo',  label: 'NEET / JEE (NTA) · photo (200×230 suggested)', w: 200, h: 230, min: 10, max: 200 },
    { id: 'nta-sign',   label: 'NEET / JEE (NTA) · signature (140×60 suggested)', w: 140, h: 60, min: 10, max: 100 },
    { id: 'custom',     label: 'Custom…' }
  ];

  var el = {
    preset: $('#preset'), custom: $('#custom'),
    cw: $('#cw'), ch: $('#ch'), cmin: $('#cmin'), cmax: $('#cmax'),
    specText: $('#specText'), drop: $('#drop'), file: $('#file'),
    editor: $('#editor'), stage: $('#stage'), cv: $('#stageCanvas'),
    zoom: $('#zoom'), rotate: $('#rotate'), reset: $('#reset'), change: $('#change'),
    preview: $('#preview'), sizeText: $('#sizeText'), dimText: $('#dimText'),
    status: $('#status'), download: $('#download'), quality: $('#quality')
  };

  var state = {
    src: null, iw: 0, ih: 0,       // the loaded image (Image or canvas)
    zoom: 1, ox: 0, oy: 0,          // pan/zoom in stage CSS pixels
    stageW: 0, stageH: 0, dpr: 1,
    spec: null, out: null, outUrl: null, fileName: 'photo.jpg',
    encoding: false, pending: false
  };

  // ------------------------------------------------------------ presets --
  PRESETS.forEach(function (p) {
    var o = document.createElement('option');
    o.value = p.id; o.textContent = p.label;
    el.preset.appendChild(o);
  });
  el.preset.value = 'ssc-photo';

  function readSpec() {
    var id = el.preset.value;
    if (id === 'custom') {
      var w = clampInt(+el.cw.value, 16, 4000, 200);
      var h = clampInt(+el.ch.value, 16, 4000, 230);
      var mn = clampInt(+el.cmin.value, 0, 5000, 20);
      var mx = clampInt(+el.cmax.value, 1, 10000, 50);
      if (mx < mn) mx = mn;
      return { id: 'custom', w: w, h: h, min: mn, max: mx };
    }
    var p = PRESETS.filter(function (x) { return x.id === id; })[0] || PRESETS[0];
    return { id: p.id, w: p.w, h: p.h, min: p.min, max: p.max };
  }
  function clampInt(v, lo, hi, dflt) {
    if (!isFinite(v)) return dflt;
    return Math.min(hi, Math.max(lo, Math.round(v)));
  }

  function applySpec() {
    state.spec = readSpec();
    el.custom.classList.toggle('hidden', el.preset.value !== 'custom');
    el.specText.textContent = state.spec.w + ' × ' + state.spec.h + ' px  ·  ' +
      state.spec.min + '–' + state.spec.max + ' KB  ·  JPEG';
    if (state.src) {
      el.stage.style.aspectRatio = state.spec.w + ' / ' + state.spec.h;
      resizeStage();
      scheduleEncode();
    }
  }
  el.preset.addEventListener('change', applySpec);
  [el.cw, el.ch, el.cmin, el.cmax].forEach(function (i) { i.addEventListener('change', applySpec); });

  // -------------------------------------------------------------- image --
  function loadFile(file) {
    if (!file || !/^image\//.test(file.type)) { PBD.toast('Please choose an image file'); return; }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      state.src = img; state.iw = img.naturalWidth; state.ih = img.naturalHeight;
      state.fileName = (file.name || 'photo').replace(/\.[^.]+$/, '');
      el.drop.classList.add('hidden');
      el.editor.classList.remove('hidden');
      el.stage.style.aspectRatio = state.spec.w + ' / ' + state.spec.h;
      el.zoom.value = 1;
      state.zoom = 1; state.ox = 0; state.oy = 0;
      resizeStage();
      scheduleEncode();
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      PBD.toast('Could not read that image — try a JPG or PNG');
    };
    img.src = url;
  }

  el.drop.addEventListener('click', function () { el.file.click(); });
  el.drop.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.file.click(); }
  });
  el.file.addEventListener('change', function () { if (el.file.files[0]) loadFile(el.file.files[0]); el.file.value = ''; });
  el.change.addEventListener('click', function () { el.file.click(); });

  ['dragenter', 'dragover'].forEach(function (ev) {
    el.drop.addEventListener(ev, function (e) { e.preventDefault(); el.drop.classList.add('over'); });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    el.drop.addEventListener(ev, function (e) { e.preventDefault(); el.drop.classList.remove('over'); });
  });
  el.drop.addEventListener('drop', function (e) {
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) loadFile(f);
  });
  // Dropping on the editor area also works.
  document.addEventListener('dragover', function (e) { e.preventDefault(); });
  document.addEventListener('drop', function (e) {
    e.preventDefault();
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f && /^image\//.test(f.type)) loadFile(f);
  });

  // ---------------------------------------------------------- stage maths --
  function coverScale() {
    if (!state.src) return 1;
    return Math.max(state.stageW / state.iw, state.stageH / state.ih);
  }
  function clampPan() {
    var s = coverScale() * state.zoom;
    var W = state.iw * s, H = state.ih * s;
    state.ox = Math.min(0, Math.max(state.stageW - W, state.ox));
    state.oy = Math.min(0, Math.max(state.stageH - H, state.oy));
  }
  function resizeStage() {
    var r = el.stage.getBoundingClientRect();
    if (!r.width) return;
    state.stageW = r.width; state.stageH = r.height;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.cv.width = Math.round(r.width * state.dpr);
    el.cv.height = Math.round(r.height * state.dpr);
    el.cv.style.width = r.width + 'px';
    el.cv.style.height = r.height + 'px';
    clampPan();
    draw();
  }
  function draw() {
    if (!state.src) return;
    var ctx = el.cv.getContext('2d');
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, state.stageW, state.stageH);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, state.stageW, state.stageH);
    var s = coverScale() * state.zoom;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(state.src, state.ox, state.oy, state.iw * s, state.ih * s);
  }

  if (window.ResizeObserver) {
    new ResizeObserver(function () { if (state.src) { resizeStage(); scheduleEncode(); } }).observe(el.stage);
  } else {
    window.addEventListener('resize', function () { if (state.src) resizeStage(); });
  }

  // ------------------------------------------------------------ gestures --
  var drag = null;
  el.stage.addEventListener('pointerdown', function (e) {
    if (!state.src) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    try { el.stage.setPointerCapture(e.pointerId); } catch (err) {}
    el.stage.classList.add('dragging');
    e.preventDefault();
  });
  el.stage.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    state.ox += e.clientX - drag.x;
    state.oy += e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    clampPan(); draw();
  });
  function endDrag(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    drag = null;
    el.stage.classList.remove('dragging');
    scheduleEncode();
  }
  el.stage.addEventListener('pointerup', endDrag);
  el.stage.addEventListener('pointercancel', endDrag);

  el.zoom.addEventListener('input', function () {
    if (!state.src) return;
    var z = Math.max(1, Math.min(4, +el.zoom.value));
    // Keep the middle of the crop in place while zooming.
    var s0 = coverScale() * state.zoom;
    var cx = (state.stageW / 2 - state.ox) / s0;
    var cy = (state.stageH / 2 - state.oy) / s0;
    state.zoom = z;
    var s1 = coverScale() * state.zoom;
    state.ox = state.stageW / 2 - cx * s1;
    state.oy = state.stageH / 2 - cy * s1;
    clampPan(); draw();
    scheduleEncode();
  });

  el.reset.addEventListener('click', function () {
    if (!state.src) return;
    state.zoom = 1; el.zoom.value = 1; state.ox = 0; state.oy = 0;
    clampPan(); draw(); scheduleEncode();
  });

  el.rotate.addEventListener('click', function () {
    if (!state.src) return;
    var c = document.createElement('canvas');
    c.width = state.ih; c.height = state.iw;
    var ctx = c.getContext('2d');
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(state.src, -state.iw / 2, -state.ih / 2);
    state.src = c; state.iw = c.width; state.ih = c.height;
    state.zoom = 1; el.zoom.value = 1; state.ox = 0; state.oy = 0;
    clampPan(); draw(); scheduleEncode();
  });

  // ------------------------------------------------------------ encoding --
  function toBlob(canvas, q) {
    return new Promise(function (res) { canvas.toBlob(res, 'image/jpeg', q); });
  }

  // Add JPEG comment segments (FF FE) so a small image reaches the minimum KB.
  // The picture data is untouched; only harmless metadata is added.
  function padJpeg(bytes, target) {
    var pad = target - bytes.length;
    if (pad < 4) return new Blob([bytes], { type: 'image/jpeg' });
    var n = Math.ceil(pad / 65537);
    var payload = pad - 4 * n;
    if (payload < 0) { n = 1; payload = pad - 4; }
    var out = new Uint8Array(target);
    out.set(bytes.subarray(0, 2), 0);          // SOI
    var off = 2;
    for (var i = 0; i < n; i++) {
      var p = i === n - 1 ? payload : Math.min(65533, payload);
      payload -= p;
      out[off] = 0xFF; out[off + 1] = 0xFE;
      out[off + 2] = ((p + 2) >> 8) & 0xFF; out[off + 3] = (p + 2) & 0xFF;
      out.fill(0x20, off + 4, off + 4 + p);   // spaces
      off += 4 + p;
    }
    out.set(bytes.subarray(2), off);           // rest of the JPEG
    return new Blob([out], { type: 'image/jpeg' });
  }

  async function encode() {
    if (!state.src || state.encoding) return;
    state.encoding = true;
    try {
      var sp = state.spec;
      var c = document.createElement('canvas');
      c.width = sp.w; c.height = sp.h;
      var ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, sp.w, sp.h);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      var s = coverScale() * state.zoom;
      ctx.drawImage(state.src, -state.ox / s, -state.oy / s, state.stageW / s, state.stageH / s, 0, 0, sp.w, sp.h);

      var maxB = sp.max * 1024, minB = sp.min * 1024;
      var smallest = el.quality.value === 'small';
      var lo = 0.3, hi = 1.0, best = null;
      for (var i = 0; i < 14; i++) {
        var mid = (lo + hi) / 2;
        var b = await toBlob(c, mid);
        if (!b) break;
        if (b.size <= maxB) { best = b; lo = mid; } else { hi = mid; }
      }
      if (!best) best = await toBlob(c, 0.3);
      if (smallest) best = await toBlob(c, 0.3);   // lowest quality, then pad up to the minimum

      var blob = best, note = '';
      if (blob.size < minB) {
        var target = Math.min(maxB, minB + 1024);
        blob = padJpeg(new Uint8Array(await blob.arrayBuffer()), target);
        note = 'padded to reach the minimum';
      }
      state.out = blob;
      showResult(blob, note);
    } catch (err) {
      console.error(err);
      PBD.toast('Could not resize this image');
    } finally {
      state.encoding = false;
      if (state.pending) { state.pending = false; scheduleEncode(); }
    }
  }

  var encTimer = null;
  function scheduleEncode() {
    if (state.encoding) { state.pending = true; return; }
    clearTimeout(encTimer);
    encTimer = setTimeout(encode, 120);
  }

  function showResult(blob, note) {
    var sp = state.spec;
    if (state.outUrl) URL.revokeObjectURL(state.outUrl);
    state.outUrl = URL.createObjectURL(blob);
    el.preview.src = state.outUrl;
    el.sizeText.textContent = PBD.fmtKB(blob.size);
    el.dimText.textContent = sp.w + ' × ' + sp.h + ' px · JPEG';

    var kb = blob.size / 1024;
    el.status.className = 'small';
    if (kb > sp.max + 0.05) {
      el.status.textContent = 'Too big — ' + kb.toFixed(1) + ' KB is over the ' + sp.max + ' KB limit. Try a lower resolution under Custom.';
      el.status.style.color = 'var(--danger)';
    } else if (kb < sp.min - 0.05) {
      el.status.textContent = 'Too small — ' + kb.toFixed(1) + ' KB is under the ' + sp.min + ' KB minimum.';
      el.status.style.color = 'var(--warn)';
    } else {
      el.status.textContent = 'In range: ' + sp.min + '–' + sp.max + ' KB' + (note ? ' (' + note + ')' : '');
      el.status.style.color = 'var(--ok)';
    }
  }

  el.quality.addEventListener('change', scheduleEncode);

  el.download.addEventListener('click', function () {
    if (!state.out) return;
    var sp = state.spec;
    PBD.download(state.out, state.fileName + '-' + sp.w + 'x' + sp.h + '.jpg');
    PBD.toast('Saved ' + state.fileName + '-' + sp.w + 'x' + sp.h + '.jpg');
  });

  // ---------------------------------------------------------------- start --
  applySpec();
})();
