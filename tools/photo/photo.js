/* Chhavi — Photo Studio & Exam Resizer — PixBindu Edit
   Everything happens on the device: the image is drawn to a canvas,
   adjusted, composed with text/shape layers, compressed and checked
   against the chosen KB range. */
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

  // Quick aspect ratios fill the Custom fields with a common frame.
  var RATIOS = {
    '1:1': [1080, 1080],
    '4:5': [1080, 1350],
    '3:2': [1200, 800],
    '16:9': [1280, 720]
  };

  var FORMATS = {
    jpeg: { mime: 'image/jpeg', ext: 'jpg', label: 'JPEG' },
    webp: { mime: 'image/webp', ext: 'webp', label: 'WebP' },
    png: { mime: 'image/png', ext: 'png', label: 'PNG' }
  };

  var DEFAULT_ADJUST = { brightness: 100, contrast: 100, saturation: 100, warmth: 0 };
  var FONT_STACK = 'system-ui, "Segoe UI", Roboto, "Noto Sans Devanagari", "Nirmala UI", Arial, sans-serif';

  var el = {
    preset: $('#preset'), ratio: $('#ratio'), custom: $('#custom'),
    cw: $('#cw'), ch: $('#ch'), cmin: $('#cmin'), cmax: $('#cmax'),
    specText: $('#specText'), drop: $('#drop'), file: $('#file'),
    editor: $('#editor'), stage: $('#stage'), cv: $('#stageCanvas'),
    zoom: $('#zoom'), rotate: $('#rotate'), reset: $('#reset'), change: $('#change'),
    compare: $('#compare'), undo: $('#undo'), redo: $('#redo'),
    preview: $('#preview'), sizeText: $('#sizeText'), dimText: $('#dimText'),
    brightness: $('#brightness'), contrast: $('#contrast'), saturation: $('#saturation'), warmth: $('#warmth'),
    brightnessValue: $('#brightnessValue'), contrastValue: $('#contrastValue'), saturationValue: $('#saturationValue'), warmthValue: $('#warmthValue'),
    looks: $('#looks'), resetAdjustments: $('#resetAdjustments'),
    format: $('#format'), quality: $('#quality'),
    addText: $('#addText'), addRect: $('#addRect'), addEllipse: $('#addEllipse'),
    layers: $('#layers'), layersEmpty: $('#layersEmpty'), layerProps: $('#layerProps'),
    layerText: $('#layerText'), layerTextWrap: $('#layerTextWrap'),
    layerColor: $('#layerColor'), layerSize: $('#layerSize'), layerSizeWrap: $('#layerSizeWrap'), layerSizeVal: $('#layerSizeVal'),
    layerW: $('#layerW'), layerWwrap: $('#layerWwrap'), layerWVal: $('#layerWVal'),
    layerH: $('#layerH'), layerHwrap: $('#layerHwrap'), layerHVal: $('#layerHVal'),
    layerBold: $('#layerBold'), layerBoldWrap: $('#layerBoldWrap'),
    layerOpacity: $('#layerOpacity'), layerOpacityVal: $('#layerOpacityVal'),
    status: $('#status'), download: $('#download')
  };

  var state = {
    orig: null, iw0: 0, ih0: 0, rot: 0,   // the loaded image and its quarter-turn count
    src: null, iw: 0, ih: 0,               // the oriented source (Image or canvas)
    zoom: 1, ox: 0, oy: 0,                  // pan/zoom in stage CSS pixels
    adjustments: { brightness: 100, contrast: 100, saturation: 100, warmth: 0 },
    look: 'original',
    layers: [], selLayer: null,
    stageW: 0, stageH: 0, dpr: 1,
    spec: null, out: null, outUrl: null, fileName: 'photo',
    format: 'jpeg',
    encoding: false, pending: false, comparing: false,
    history: [], future: []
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
    if (el.preset.value !== 'custom') el.ratio.value = 'preset';
    var fmt = FORMATS[state.format];
    el.specText.textContent = state.spec.w + ' × ' + state.spec.h + ' px  ·  ' +
      state.spec.min + '–' + state.spec.max + ' KB  ·  ' + fmt.label;
    if (state.src) {
      el.stage.style.aspectRatio = state.spec.w + ' / ' + state.spec.h;
      resizeStage();
      scheduleEncode();
    }
  }
  el.preset.addEventListener('change', applySpec);
  [el.cw, el.ch, el.cmin, el.cmax].forEach(function (i) { i.addEventListener('change', applySpec); });

  el.ratio.addEventListener('change', function () {
    var r = RATIOS[el.ratio.value];
    if (!r) return;
    el.preset.value = 'custom';
    el.cw.value = r[0]; el.ch.value = r[1];
    applySpec();
  });

  el.format.addEventListener('change', function () {
    state.format = el.format.value;
    el.download.textContent = 'Download ' + FORMATS[state.format].label;
    applySpec();
  });

  // Some browsers cannot encode WebP from a canvas; hide the option when that is the case.
  function supportsType(mime) {
    try {
      var c = document.createElement('canvas'); c.width = 1; c.height = 1;
      return c.toDataURL(mime).indexOf('data:' + mime) === 0;
    } catch (e) { return false; }
  }
  if (!supportsType('image/webp')) {
    var webpOpt = el.format.querySelector('option[value="webp"]');
    if (webpOpt) { webpOpt.disabled = true; webpOpt.textContent = 'WebP — not supported by this browser'; }
  }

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
      state.orig = img; state.iw0 = img.naturalWidth; state.ih0 = img.naturalHeight; state.rot = 0;
      state.src = img; state.iw = state.iw0; state.ih = state.ih0;
      state.layers = []; state.selLayer = null;
      state.history = []; state.future = [];
      state.look = 'original';
      setLook('original');
      state.fileName = (file.name || 'photo').replace(/\.[^.]+$/, '');
      el.drop.classList.add('hidden');
      el.editor.classList.remove('hidden');
      el.stage.style.aspectRatio = state.spec.w + ' / ' + state.spec.h;
      el.zoom.value = 1;
      state.zoom = 1; state.ox = 0; state.oy = 0;
      renderLayers(); syncLayerProps(); syncHistory();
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

  // ----------------------------------------------------------- layers --
  function uid() { return 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function layerById(id) {
    return state.layers.filter(function (L) { return L.id === id; })[0] || null;
  }
  function selectedLayer() { return layerById(state.selLayer); }

  function fontFor(L, W) {
    var px = Math.max(6, Math.round(L.size * W));
    return (L.bold ? '700 ' : '600 ') + px + 'px ' + FONT_STACK;
  }

  // Draw the layers in frame coordinates (0..1) so the stage preview and the
  // exported image use exactly the same layout.
  function drawLayers(ctx, W, H) {
    for (var i = 0; i < state.layers.length; i++) {
      var L = state.layers[i];
      if (!L.visible) continue;
      ctx.save();
      ctx.globalAlpha = L.opacity;
      if (L.type === 'text') {
        ctx.font = fontFor(L, W);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = L.color;
        ctx.fillText(L.text || '', L.x * W, L.y * H);
      } else if (L.type === 'rect') {
        ctx.fillStyle = L.color;
        ctx.fillRect((L.x - L.w / 2) * W, (L.y - L.h / 2) * H, L.w * W, L.h * H);
      } else {
        ctx.fillStyle = L.color;
        ctx.beginPath();
        ctx.ellipse(L.x * W, L.y * H, L.w * W / 2, L.h * H / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function layerBounds(L, W, H) {
    if (L.type === 'text') {
      var ctx = el.cv.getContext('2d');
      ctx.save();
      ctx.font = fontFor(L, W);
      var m = ctx.measureText(L.text || ' ');
      ctx.restore();
      var tw = Math.max(10, m.width), th = Math.max(10, L.size * W * 1.3);
      return { x: L.x * W - tw / 2, y: L.y * H - th / 2, w: tw, h: th };
    }
    return { x: (L.x - L.w / 2) * W, y: (L.y - L.h / 2) * H, w: L.w * W, h: L.h * H };
  }

  function layerAt(px, py) {
    for (var i = state.layers.length - 1; i >= 0; i--) {
      var L = state.layers[i];
      if (!L.visible) continue;
      var b = layerBounds(L, state.stageW, state.stageH);
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return L;
    }
    return null;
  }

  function layerLabel(L) {
    if (L.type === 'text') return L.text ? 'Text: ' + L.text.slice(0, 18) : 'Text';
    return L.type === 'rect' ? 'Box' : 'Circle';
  }

  function accentColor() {
    try {
      var c = getComputedStyle(document.body).getPropertyValue('--accent').trim();
      return c || '#f97316';
    } catch (e) { return '#f97316'; }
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
    var showOriginal = state.comparing;
    if (nativeFilter && !showOriginal) ctx.filter = filterString();
    ctx.drawImage(state.src, state.ox, state.oy, state.iw * s, state.ih * s);
    if (nativeFilter) ctx.filter = 'none';
    if (showOriginal) return;
    if (!nativeFilter) applyPixelAdjustments(ctx, el.cv);
    drawLayers(ctx, state.stageW, state.stageH);

    // Outline the selected layer so it is easy to find and drag.
    var sel = selectedLayer();
    if (sel && sel.visible) {
      var b = layerBounds(sel, state.stageW, state.stageH);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = accentColor();
      ctx.strokeRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
      ctx.restore();
    }
  }

  if (window.ResizeObserver) {
    new ResizeObserver(function () { if (state.src) { resizeStage(); scheduleEncode(); } }).observe(el.stage);
  } else {
    window.addEventListener('resize', function () { if (state.src) resizeStage(); });
  }

  // ------------------------------------------------------------ history --
  function snapshot() {
    return {
      rot: state.rot, zoom: state.zoom, ox: state.ox, oy: state.oy,
      adjustments: {
        brightness: state.adjustments.brightness, contrast: state.adjustments.contrast,
        saturation: state.adjustments.saturation, warmth: state.adjustments.warmth
      },
      look: state.look,
      layers: state.layers.map(function (L) { return Object.assign({}, L); }),
      selLayer: state.selLayer
    };
  }
  function pushHistory() {
    if (!state.src) return;
    state.history.push(snapshot());
    if (state.history.length > 40) state.history.shift();
    state.future = [];
    syncHistory();
  }
  function syncHistory() {
    el.undo.disabled = state.history.length === 0;
    el.redo.disabled = state.future.length === 0;
  }
  function applySnapshot(s) {
    state.rot = s.rot; applyRotation();
    state.zoom = s.zoom; el.zoom.value = s.zoom;
    state.ox = s.ox; state.oy = s.oy;
    state.adjustments = {
      brightness: s.adjustments.brightness, contrast: s.adjustments.contrast,
      saturation: s.adjustments.saturation, warmth: s.adjustments.warmth
    };
    state.look = s.look;
    state.layers = s.layers.map(function (L) { return Object.assign({}, L); });
    state.selLayer = s.selLayer;
    clampPan();
    syncAdjustmentControls(); syncLookButtons(); renderLayers(); syncLayerProps(); syncHistory();
    draw(); scheduleEncode();
  }
  function undo() {
    if (!state.history.length) return;
    state.future.push(snapshot());
    applySnapshot(state.history.pop());
  }
  function redo() {
    if (!state.future.length) return;
    state.history.push(snapshot());
    applySnapshot(state.future.pop());
  }
  el.undo.addEventListener('click', undo);
  el.redo.addEventListener('click', redo);

  // A slider drag or a typing burst is one undo step: snapshot before the first change.
  var editing = false;
  function beginEdit() { if (editing) return; pushHistory(); editing = true; }
  function endEdit() { editing = false; }

  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault(); redo();
    }
  });

  // ------------------------------------------------------------ gestures --
  var drag = null;       // panning the photo
  var layerDrag = null;  // dragging a layer

  el.stage.addEventListener('pointerdown', function (e) {
    if (!state.src) return;
    endEdit();
    var r = el.stage.getBoundingClientRect();
    var px = e.clientX - r.left, py = e.clientY - r.top;
    var hit = layerAt(px, py);
    try { el.stage.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
    if (hit) {
      state.selLayer = hit.id;
      layerDrag = { x: e.clientX, y: e.clientY, id: e.pointerId, layerId: hit.id, pushed: false };
      el.stage.classList.add('dragging');
      renderLayers(); syncLayerProps(); draw();
      return;
    }
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, pushed: false };
    el.stage.classList.add('dragging');
  });

  el.stage.addEventListener('pointermove', function (e) {
    if (layerDrag && e.pointerId === layerDrag.id) {
      var L = layerById(layerDrag.layerId);
      if (!L) return;
      if (!layerDrag.pushed) { pushHistory(); layerDrag.pushed = true; }
      L.x = Math.min(1, Math.max(0, L.x + (e.clientX - layerDrag.x) / state.stageW));
      L.y = Math.min(1, Math.max(0, L.y + (e.clientY - layerDrag.y) / state.stageH));
      layerDrag.x = e.clientX; layerDrag.y = e.clientY;
      draw();
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.pushed) { pushHistory(); drag.pushed = true; }
    state.ox += e.clientX - drag.x;
    state.oy += e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    clampPan(); draw();
  });

  function endDrag(e) {
    if (layerDrag && (!e || e.pointerId === layerDrag.id)) {
      layerDrag = null;
      el.stage.classList.remove('dragging');
      scheduleEncode();
    }
    if (drag && (!e || e.pointerId === drag.id)) {
      drag = null;
      el.stage.classList.remove('dragging');
      scheduleEncode();
    }
  }
  el.stage.addEventListener('pointerup', endDrag);
  el.stage.addEventListener('pointercancel', endDrag);

  el.stage.addEventListener('keydown', function (e) {
    if (!state.src) return;
    var step = e.shiftKey ? 20 : 4;
    var sel = selectedLayer();
    if (sel && e.key.indexOf('Arrow') === 0) {
      var d = e.shiftKey ? 0.05 : 0.01;
      pushHistory();
      if (e.key === 'ArrowLeft') sel.x = Math.max(0, sel.x - d);
      else if (e.key === 'ArrowRight') sel.x = Math.min(1, sel.x + d);
      else if (e.key === 'ArrowUp') sel.y = Math.max(0, sel.y - d);
      else if (e.key === 'ArrowDown') sel.y = Math.min(1, sel.y + d);
      e.preventDefault();
      draw(); scheduleEncode();
      return;
    }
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
    beginEdit();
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
  el.zoom.addEventListener('change', endEdit);

  el.reset.addEventListener('click', function () {
    if (!state.src) return;
    pushHistory();
    state.zoom = 1; el.zoom.value = 1; state.ox = 0; state.oy = 0;
    clampPan(); draw(); scheduleEncode();
  });

  // Rotate by quarter turns on top of the original image, so undo can go back.
  function applyRotation() {
    if (!state.orig) return;
    var r = ((state.rot % 4) + 4) % 4;
    if (!r) {
      state.src = state.orig; state.iw = state.iw0; state.ih = state.ih0;
      return;
    }
    var swap = r % 2 === 1;
    var c = document.createElement('canvas');
    c.width = swap ? state.ih0 : state.iw0;
    c.height = swap ? state.iw0 : state.ih0;
    var ctx = c.getContext('2d');
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(r * Math.PI / 2);
    ctx.drawImage(state.orig, -state.iw0 / 2, -state.ih0 / 2);
    state.src = c; state.iw = c.width; state.ih = c.height;
  }

  el.rotate.addEventListener('click', function () {
    if (!state.src) return;
    pushHistory();
    state.rot = (state.rot + 1) % 4;
    applyRotation();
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

  function syncLookButtons() {
    PBD.$$('#looks button[data-look]').forEach(function (button) {
      button.setAttribute('aria-pressed', button.dataset.look === state.look ? 'true' : 'false');
    });
  }

  function setLook(name) {
    var look = LOOKS[name];
    if (!look) return;
    state.look = name;
    state.adjustments = {
      brightness: look.brightness, contrast: look.contrast,
      saturation: look.saturation, warmth: look.warmth
    };
    syncAdjustmentControls();
    syncLookButtons();
    draw();
    scheduleEncode();
  }

  function customAdjustment() {
    state.look = 'custom';
    state.adjustments = {
      brightness: +el.brightness.value,
      contrast: +el.contrast.value,
      saturation: +el.saturation.value,
      warmth: +el.warmth.value
    };
    ['brightness', 'contrast', 'saturation', 'warmth'].forEach(function (key) {
      el[key + 'Value'].textContent = state.adjustments[key] + '%';
    });
    syncLookButtons();
    draw();
    scheduleEncode();
  }

  el.looks.addEventListener('click', function (event) {
    var button = event.target.closest('button[data-look]');
    if (!button) return;
    beginEdit();
    setLook(button.dataset.look);
    endEdit();
  });
  [el.brightness, el.contrast, el.saturation, el.warmth].forEach(function (input) {
    input.addEventListener('input', function () { beginEdit(); customAdjustment(); });
    input.addEventListener('change', endEdit);
  });
  el.resetAdjustments.addEventListener('click', function () { beginEdit(); setLook('original'); endEdit(); });

  // A reset button beside each slider puts only that adjustment back.
  el.editor.addEventListener('click', function (event) {
    var b = event.target.closest('button[data-reset]');
    if (!b) return;
    var key = b.dataset.reset;
    if (!(key in DEFAULT_ADJUST)) return;
    beginEdit();
    state.look = 'custom';
    state.adjustments[key] = DEFAULT_ADJUST[key];
    syncAdjustmentControls(); syncLookButtons();
    draw(); scheduleEncode();
    endEdit();
  });

  // ---------------------------------------------------------- before/after --
  function setCompare(on) {
    if (state.comparing === on) return;
    state.comparing = on;
    el.compare.setAttribute('aria-pressed', on ? 'true' : 'false');
    draw();
  }
  el.compare.addEventListener('pointerdown', function (e) { e.preventDefault(); setCompare(true); });
  el.compare.addEventListener('pointerup', function () { setCompare(false); });
  el.compare.addEventListener('pointerleave', function () { setCompare(false); });
  el.compare.addEventListener('pointercancel', function () { setCompare(false); });
  el.compare.addEventListener('keydown', function (e) {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setCompare(true); }
  });
  el.compare.addEventListener('keyup', function () { setCompare(false); });
  el.compare.addEventListener('blur', function () { setCompare(false); });

  // ------------------------------------------------------------ layers UI --
  function renderLayers() {
    el.layers.innerHTML = '';
    el.layersEmpty.classList.toggle('hidden', state.layers.length > 0);
    state.layers.forEach(function (L, i) {
      var row = document.createElement('div');
      row.className = 'layer-row' + (L.id === state.selLayer ? ' sel' : '');

      var vis = document.createElement('input');
      vis.type = 'checkbox'; vis.checked = L.visible;
      vis.setAttribute('aria-label', 'Show ' + layerLabel(L));
      vis.addEventListener('change', function () {
        pushHistory();
        L.visible = vis.checked;
        draw(); scheduleEncode();
      });

      var name = document.createElement('button');
      name.type = 'button'; name.className = 'layer-name';
      name.textContent = layerLabel(L);
      name.addEventListener('click', function () {
        state.selLayer = L.id;
        renderLayers(); syncLayerProps(); draw();
      });

      var tools = document.createElement('div'); tools.className = 'layer-tools';
      function tool(text, title, fn) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = text; b.title = title;
        b.setAttribute('aria-label', title);
        b.addEventListener('click', fn);
        tools.appendChild(b);
      }
      tool('↑', 'Move up', function () { moveLayer(i, 1); });
      tool('↓', 'Move down', function () { moveLayer(i, -1); });
      tool('⧉', 'Duplicate', function () { duplicateLayer(i); });
      tool('✕', 'Delete layer', function () { deleteLayer(L.id); });

      row.appendChild(vis); row.appendChild(name); row.appendChild(tools);
      el.layers.appendChild(row);
    });
  }

  function moveLayer(i, dir) {
    var j = i + dir;
    if (j < 0 || j >= state.layers.length) return;
    pushHistory();
    var t = state.layers[i]; state.layers[i] = state.layers[j]; state.layers[j] = t;
    renderLayers(); draw(); scheduleEncode();
  }
  function duplicateLayer(i) {
    pushHistory();
    var copy = Object.assign({}, state.layers[i], { id: uid() });
    copy.x = Math.min(1, copy.x + 0.04); copy.y = Math.min(1, copy.y + 0.04);
    state.layers.splice(i + 1, 0, copy);
    state.selLayer = copy.id;
    renderLayers(); syncLayerProps(); draw(); scheduleEncode();
  }
  function deleteLayer(id) {
    pushHistory();
    state.layers = state.layers.filter(function (L) { return L.id !== id; });
    if (state.selLayer === id) state.selLayer = null;
    renderLayers(); syncLayerProps(); draw(); scheduleEncode();
  }

  function addLayer(type) {
    if (!state.src) return;
    pushHistory();
    var L = {
      id: uid(), type: type, x: 0.5, y: 0.5,
      color: type === 'text' ? '#111827' : '#f97316', opacity: 1, visible: true
    };
    if (type === 'text') { L.text = 'Your text'; L.size = 0.1; L.bold = true; }
    else { L.w = 0.4; L.h = type === 'ellipse' ? 0.4 : 0.25; }
    state.layers.push(L);
    state.selLayer = L.id;
    renderLayers(); syncLayerProps(); draw(); scheduleEncode();
  }
  el.addText.addEventListener('click', function () { addLayer('text'); });
  el.addRect.addEventListener('click', function () { addLayer('rect'); });
  el.addEllipse.addEventListener('click', function () { addLayer('ellipse'); });

  function syncLayerProps() {
    var L = selectedLayer();
    el.layerProps.classList.toggle('hidden', !L);
    if (!L) return;
    var isText = L.type === 'text';
    el.layerTextWrap.classList.toggle('hidden', !isText);
    el.layerBoldWrap.classList.toggle('hidden', !isText);
    el.layerSizeWrap.classList.toggle('hidden', !isText);
    el.layerWwrap.classList.toggle('hidden', isText);
    el.layerHwrap.classList.toggle('hidden', isText);
    el.layerColor.value = L.color;
    el.layerOpacity.value = Math.round(L.opacity * 100);
    el.layerOpacityVal.textContent = Math.round(L.opacity * 100) + '%';
    if (isText) {
      el.layerText.value = L.text;
      el.layerSize.value = Math.round(L.size * 100);
      el.layerSizeVal.textContent = Math.round(L.size * 100) + '%';
      el.layerBold.checked = !!L.bold;
    } else {
      el.layerW.value = Math.round(L.w * 100);
      el.layerWVal.textContent = Math.round(L.w * 100) + '%';
      el.layerH.value = Math.round(L.h * 100);
      el.layerHVal.textContent = Math.round(L.h * 100) + '%';
    }
  }

  function editSelected(fn) {
    var L = selectedLayer();
    if (!L) return;
    fn(L);
    draw(); scheduleEncode();
    renderLayers();
  }
  el.layerText.addEventListener('input', function () {
    beginEdit(); editSelected(function (L) { L.text = el.layerText.value; });
  });
  el.layerText.addEventListener('change', endEdit);
  el.layerColor.addEventListener('input', function () {
    beginEdit(); editSelected(function (L) { L.color = el.layerColor.value; });
  });
  el.layerColor.addEventListener('change', endEdit);
  el.layerSize.addEventListener('input', function () {
    el.layerSizeVal.textContent = el.layerSize.value + '%';
    beginEdit(); editSelected(function (L) { L.size = +el.layerSize.value / 100; });
  });
  el.layerSize.addEventListener('change', endEdit);
  el.layerW.addEventListener('input', function () {
    el.layerWVal.textContent = el.layerW.value + '%';
    beginEdit(); editSelected(function (L) { L.w = +el.layerW.value / 100; });
  });
  el.layerW.addEventListener('change', endEdit);
  el.layerH.addEventListener('input', function () {
    el.layerHVal.textContent = el.layerH.value + '%';
    beginEdit(); editSelected(function (L) { L.h = +el.layerH.value / 100; });
  });
  el.layerH.addEventListener('change', endEdit);
  el.layerOpacity.addEventListener('input', function () {
    el.layerOpacityVal.textContent = el.layerOpacity.value + '%';
    beginEdit(); editSelected(function (L) { L.opacity = +el.layerOpacity.value / 100; });
  });
  el.layerOpacity.addEventListener('change', endEdit);
  el.layerBold.addEventListener('change', function () {
    pushHistory(); editSelected(function (L) { L.bold = el.layerBold.checked; });
  });

  // ------------------------------------------------------------ encoding --
  function toBlob(canvas, type, q) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error('This browser could not encode the image'));
      }, type, q);
    });
  }

  async function encode() {
    if (!state.src || state.encoding) return;
    state.encoding = true;
    try {
      var sp = state.spec;
      var fmt = FORMATS[state.format];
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
      drawLayers(ctx, sp.w, sp.h);

      var best = null, note = '';

      if (state.format === 'png') {
        // PNG is lossless: no quality search, and the KB window does not apply.
        best = await toBlob(c, fmt.mime);
        note = 'PNG is lossless, so the KB range does not apply to it.';
      } else {
        var maxB = sp.max * 1024, minB = sp.min * 1024;
        var smallest = el.quality.value === 'small';
        var lo = 0.3, hi = 1.0;

        if (smallest) {
          // Find the lowest quality that produces a genuine file inside the range.
          for (var i = 0; i < 16; i++) {
            var mid = (lo + hi) / 2;
            var candidate = await toBlob(c, fmt.mime, mid);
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
            var blobAtQuality = await toBlob(c, fmt.mime, quality);
            if (blobAtQuality.size <= maxB) { best = blobAtQuality; lo = quality; }
            else { hi = quality; }
          }
        }

        if (!best) {
          var lowQuality = await toBlob(c, fmt.mime, 0.3);
          var highQuality = await toBlob(c, fmt.mime, 1.0);
          if (lowQuality.size > maxB) best = lowQuality;
          else if (highQuality.size < minB) best = highQuality;
          else best = Math.abs(lowQuality.size - minB) < Math.abs(highQuality.size - minB) ? lowQuality : highQuality;
          note = 'The requested size range could not be reached without altering the image data.';
        }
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
    var fmt = FORMATS[state.format];
    if (state.outUrl) URL.revokeObjectURL(state.outUrl);
    state.outUrl = URL.createObjectURL(blob);
    el.preview.src = state.outUrl;
    el.sizeText.textContent = PBD.fmtKB(blob.size);
    el.dimText.textContent = sp.w + ' × ' + sp.h + ' px · ' + fmt.label;

    var kb = blob.size / 1024;
    el.status.className = 'small';
    el.status.style.color = '';
    if (state.format === 'png') {
      el.status.textContent = fmt.label + ' · ' + kb.toFixed(1) + ' KB' + (note ? ' — ' + note : '');
      el.status.style.color = 'var(--muted)';
    } else if (kb > sp.max + 0.05) {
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
    var fmt = FORMATS[state.format];
    var name = state.fileName + '-' + sp.w + 'x' + sp.h + '.' + fmt.ext;
    PBD.download(state.out, name);
    PBD.toast('Saved ' + name);
  });

  // ---------------------------------------------------------------- start --
  state.format = el.format.value;
  el.download.textContent = 'Download ' + FORMATS[state.format].label;
  syncAdjustmentControls();
  applySpec();
  renderLayers();
  syncLayerProps();
  syncHistory();
  window.addEventListener('pagehide', function () { if (state.outUrl) URL.revokeObjectURL(state.outUrl); });
})();
