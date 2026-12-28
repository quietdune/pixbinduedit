/* Exam Photo Resizer — PixBindu Edit
   Everything happens on the device: the image is drawn to a canvas,
   compressed to JPEG and checked against the chosen KB range. */
(function () {
  'use strict';
  var $ = PBD.$;

  // Exam presets are starting points only; verify every value against the current notice.
  var PRESETS = [
    { id: 'standard-photo', label: 'Standard exam · photo',                 w: 100, h: 120, min: 20, max: 50 },
    { id: 'standard-signature', label: 'Standard exam · signature',           w: 140, h: 60,  min: 10, max: 20 },
    { id: 'bank-photo', label: 'Banking exam · photo',                       w: 200, h: 230, min: 20, max: 50 },
    { id: 'bank-signature', label: 'Banking exam · signature',                w: 140, h: 60,  min: 10, max: 20 },
    { id: 'thumb-impression', label: 'Left thumb impression',                w: 240, h: 240, min: 20, max: 50 },
    { id: 'declaration', label: 'Hand-written declaration',                 w: 800, h: 400, min: 50, max: 100 },
    { id: 'online-photo', label: 'Online form · photo (200×230 suggested)',   w: 200, h: 230, min: 10, max: 200 },
    { id: 'online-signature', label: 'Online form · signature (140×60 suggested)', w: 140, h: 60, min: 10, max: 100 },
    { id: 'custom',     label: 'Custom…' }
  ];

  var el = {
    preset: $('#preset'), custom: $('#custom'),
    cw: $('#cw'), ch: $('#ch'), cmin: $('#cmin'), cmax: $('#cmax'),
    specText: $('#specText'), drop: $('#drop'), file: $('#file'),
    editor: $('#editor'), stage: $('#stage'), cv: $('#stageCanvas'),
    zoom: $('#zoom'), rotate: $('#rotate'), reset: $('#reset'), change: $('#change'),
    preview: $('#preview'), sizeText: $('#sizeText'), dimText: $('#dimText'),
    brightness: $('#brightness'), contrast: $('#contrast'), saturation: $('#saturation'), warmth: $('#warmth'),
    brightnessValue: $('#brightnessValue'), contrastValue: $('#contrastValue'), saturationValue: $('#saturationValue'), warmthValue: $('#warmthValue'),
    looks: $('#looks'), resetAdjustments: $('#resetAdjustments'),
    status: $('#status'), download: $('#download'), quality: $('#quality')
  };

  var state = {
    src: null, iw: 0, ih: 0,       // the loaded image (Image or canvas)
    zoom: 1, ox: 0, oy: 0,          // pan/zoom in stage CSS pixels
    adjustments: { brightness: 100, contrast: 100, saturation: 100, warmth: 0 },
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
  el.preset.value = 'standard-photo';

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
    if (!file || !/^image\/(jpeg|png|webp)$/i.test(file.type)) { PBD.toast('Choose a JPG, PNG or WebP image'); return; }
    if (file.size > 20 * 1024 * 1024) { PBD.toast('Choose an image smaller than 20 MB'); return; }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      if (!img.naturalWidth || !img.naturalHeight || img.naturalWidth * img.naturalHeight > 40000000) {
        PBD.toast('This image is too large to process safely (maximum 40 megapixels)');
        return;
      }
      state.src = img; state.iw = img.naturalWidth; state.ih = img.naturalHeight;
      setLook('original');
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
  // Dropping on the editor works too, without hijacking drops elsewhere on the page.
  el.editor.addEventListener('dragover', function (e) { e.preventDefault(); el.editor.classList.add('over'); });
  el.editor.addEventListener('dragleave', function (e) {
    if (!el.editor.contains(e.relatedTarget)) el.editor.classList.remove('over');
  });
  el.editor.addEventListener('drop', function (e) {
    e.preventDefault(); el.editor.classList.remove('over');
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) loadFile(f);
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
  function filterString() {
    var a = state.adjustments;
    return 'brightness(' + a.brightness + '%) contrast(' + a.contrast + '%) saturate(' + a.saturation + '%) sepia(' + a.warmth + '%)';
  }

  // CanvasRenderingContext2D.filter is not supported in every browser yet.
  // This pixel-based fallback keeps the same local controls working there.
  function applyPixelAdjustments(ctx, canvas) {
    var a = state.adjustments;
    if (a.brightness === 100 && a.contrast === 100 && a.saturation === 100 && a.warmth === 0) return;
    var image;
    try { image = ctx.getImageData(0, 0, canvas.width, canvas.height); }
    catch (err) { throw new Error('This browser could not read the edited pixels'); }
    var pixels = image.data;
    var brightness = a.brightness / 100;
    var contrast = a.contrast / 100;
    var saturation = a.saturation / 100;
    var warmth = a.warmth / 100;
    for (var i = 0; i < pixels.length; i += 4) {
      var r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      // Preserve the white crop/export background instead of tinting it.
      if (r === 255 && g === 255 && b === 255 && pixels[i + 3] === 255) continue;
      r = (r * brightness - 128) * contrast + 128;
      g = (g * brightness - 128) * contrast + 128;
      b = (b * brightness - 128) * contrast + 128;
      var luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = luma + (r - luma) * saturation;
      g = luma + (g - luma) * saturation;
      b = luma + (b - luma) * saturation;
      if (warmth > 0) {
        var sr = 0.393 * r + 0.769 * g + 0.189 * b;
        var sg = 0.349 * r + 0.686 * g + 0.168 * b;
        var sb = 0.272 * r + 0.534 * g + 0.131 * b;
        r += (sr - r) * warmth;
        g += (sg - g) * warmth;
        b += (sb - b) * warmth;
      }
      pixels[i] = Math.max(0, Math.min(255, Math.round(r)));
      pixels[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
      pixels[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
    ctx.putImageData(image, 0, 0);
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
    var nativeFilter = 'filter' in ctx;
    if (nativeFilter) ctx.filter = filterString();
    ctx.drawImage(state.src, state.ox, state.oy, state.iw * s, state.ih * s);
    if (nativeFilter) ctx.filter = 'none';
    else applyPixelAdjustments(ctx, el.cv);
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
  el.stage.addEventListener('keydown', function (e) {
    if (!state.src) return;
    var step = e.shiftKey ? 20 : 4;
    if (e.key === 'ArrowLeft') state.ox -= step;
    else if (e.key === 'ArrowRight') state.ox += step;
    else if (e.key === 'ArrowUp') state.oy -= step;
    else if (e.key === 'ArrowDown') state.oy += step;
    else return;
    e.preventDefault();
    clampPan(); draw(); scheduleEncode();
  });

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

  // ---------------------------------------------------------- photo looks --
  var LOOKS = {
    original: { brightness: 100, contrast: 100, saturation: 100, warmth: 0 },
    natural:  { brightness: 103, contrast: 104, saturation: 108, warmth: 3 },
    vivid:    { brightness: 102, contrast: 115, saturation: 132, warmth: 0 },
    warm:     { brightness: 104, contrast: 105, saturation: 112, warmth: 18 },
    mono:     { brightness: 100, contrast: 108, saturation: 0, warmth: 0 }
  };

  function syncAdjustmentControls() {
    ['brightness', 'contrast', 'saturation', 'warmth'].forEach(function (key) {
      el[key].value = state.adjustments[key];
      el[key + 'Value'].textContent = state.adjustments[key] + '%';
    });
  }

  function setLook(name) {
    var look = LOOKS[name];
    if (!look) return;
    state.adjustments = {
      brightness: look.brightness, contrast: look.contrast,
      saturation: look.saturation, warmth: look.warmth
    };
    syncAdjustmentControls();
    PBD.$$('#looks button[data-look]').forEach(function (button) {
      button.setAttribute('aria-pressed', button.dataset.look === name ? 'true' : 'false');
    });
    draw();
    scheduleEncode();
  }

  function customAdjustment() {
    state.adjustments = {
      brightness: +el.brightness.value,
      contrast: +el.contrast.value,
      saturation: +el.saturation.value,
      warmth: +el.warmth.value
    };
    ['brightness', 'contrast', 'saturation', 'warmth'].forEach(function (key) {
      el[key + 'Value'].textContent = state.adjustments[key] + '%';
    });
    PBD.$$('#looks button[data-look]').forEach(function (button) { button.setAttribute('aria-pressed', 'false'); });
    draw();
    scheduleEncode();
  }

  el.looks.addEventListener('click', function (event) {
    var button = event.target.closest('button[data-look]');
    if (button) setLook(button.dataset.look);
  });
  [el.brightness, el.contrast, el.saturation, el.warmth].forEach(function (input) {
    input.addEventListener('input', customAdjustment);
  });
  el.resetAdjustments.addEventListener('click', function () { setLook('original'); });

  // ------------------------------------------------------------ encoding --
  function toBlob(canvas, q) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error('This browser could not encode the image'));
      }, 'image/jpeg', q);
    });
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
      var nativeFilter = 'filter' in ctx;
      if (nativeFilter) ctx.filter = filterString();
      var s = coverScale() * state.zoom;
      ctx.drawImage(state.src, -state.ox / s, -state.oy / s, state.stageW / s, state.stageH / s, 0, 0, sp.w, sp.h);
      if (nativeFilter) ctx.filter = 'none';
      else applyPixelAdjustments(ctx, c);

      var maxB = sp.max * 1024, minB = sp.min * 1024;
      var smallest = el.quality.value === 'small';
      var lo = 0.3, hi = 1.0, best = null;

      if (smallest) {
        // Find the lowest quality that produces a genuine JPEG inside the range.
        for (var i = 0; i < 16; i++) {
          var mid = (lo + hi) / 2;
          var candidate = await toBlob(c, mid);
          if (candidate.size < minB) {
            lo = mid;
          } else if (candidate.size > maxB) {
            hi = mid;
          } else {
            best = candidate;
            hi = mid;
          }
        }
      } else {
        // Find the highest quality that stays at or below the maximum size.
        for (var j = 0; j < 16; j++) {
          var quality = (lo + hi) / 2;
          var blobAtQuality = await toBlob(c, quality);
          if (blobAtQuality.size <= maxB) { best = blobAtQuality; lo = quality; }
          else { hi = quality; }
        }
      }

      var note = '';
      if (!best) {
        var lowQuality = await toBlob(c, 0.3);
        var highQuality = await toBlob(c, 1.0);
        if (lowQuality.size > maxB) best = lowQuality;
        else if (highQuality.size < minB) best = highQuality;
        else best = Math.abs(lowQuality.size - minB) < Math.abs(highQuality.size - minB) ? lowQuality : highQuality;
        note = 'The requested size range could not be reached without altering the image data.';
      }

      state.out = best;
      showResult(best, note);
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
      el.status.textContent = 'Too big — ' + kb.toFixed(1) + ' KB is over the ' + sp.max + ' KB limit. Try a lower resolution under Custom.' + (note ? ' ' + note : '');
      el.status.style.color = 'var(--danger)';
    } else if (kb < sp.min - 0.05) {
      el.status.textContent = 'Too small — ' + kb.toFixed(1) + ' KB is under the ' + sp.min + ' KB minimum.' + (note ? ' ' + note : '');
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
  syncAdjustmentControls();
  applySpec();
  window.addEventListener('pagehide', function () { if (state.outUrl) URL.revokeObjectURL(state.outUrl); });
})();
