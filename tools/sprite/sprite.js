/* Sprite Animator — pixel art frames, playback and export.
   State is saved to localStorage after every change. */
(function () {
  'use strict';
  var $ = PBD.$;
  var KEY = 'pbd.sprite.v1';

  var PALETTE = ['#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8',
                 '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa'];

  var el = {
    tools: $('#tools'), board: $('#board'), art: $('#art'), grid: $('#grid'),
    onion: $('#onion'), showGrid: $('#showGrid'),
    palette: $('#palette'), colorPick: $('#colorPick'),
    frames: $('#frames'), dupFrame: $('#dupFrame'), delFrame: $('#delFrame'),
    leftFrame: $('#leftFrame'), rightFrame: $('#rightFrame'),
    flipH: $('#flipH'), flipV: $('#flipV'), clearFrame: $('#clearFrame'),
    preview: $('#preview'), playBtn: $('#playBtn'), fps: $('#fps'), fpsText: $('#fpsText'),
    expGif: $('#expGif'), expSheet: $('#expSheet'), expPng: $('#expPng'),
    saveProj: $('#saveProj'), loadProj: $('#loadProj'), projFile: $('#projFile'),
    size: $('#size'), newAll: $('#newAll'), undo: $('#undo'), redo: $('#redo'),
    frameDelay: $('#frameDelay'), frameInfo: $('#frameInfo'),
    importFrame: $('#importFrame'), frameFile: $('#frameFile')
  };

  var state = {
    w: 32, h: 32,
    frames: [],
    cur: 0,
    color: '#1d2b53',
    tool: 'pencil',
    fps: 8,
    playing: false,
    undo: [], redo: []
  };

  function blankFrame() {
    var p = new Array(state.w * state.h).fill(null);
    return { pixels: p };
  }

  function load() {
    var saved = PBD.store.get(KEY, null);
    if (saved) {
      try {
        var clean = PBDProject.validate(saved);
        state.w = clean.w; state.h = clean.h;
        state.frames = clean.frames;
        state.fps = clean.fps;
        if (clean.palette.length) PALETTE = clean.palette;
        state.cur = Math.min(state.cur, state.frames.length - 1);
      } catch (err) {
        state.frames = [blankFrame()];
        PBD.toast('Saved drawing could not be read; a fresh canvas was opened');
      }
    } else {
      state.frames = [blankFrame()];
    }
    if (!state.frames[state.cur]) state.cur = 0;
  }

  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      PBD.store.set(KEY, { w: state.w, h: state.h, frames: state.frames, fps: state.fps, palette: PALETTE });
    }, 250);
  }

  // ---------------------------------------------------------------- undo --
  function snapshot() {
    return state.frames.map(function (f) { return { pixels: f.pixels.slice(), delay: f.delay }; });
  }
  function pushUndo() {
    state.undo.push(snapshot());
    if (state.undo.length > 20) state.undo.shift();
    state.redo = [];
  }
  function restore(snap) {
    state.frames = snap.map(function (f) {
      var frame = { pixels: f.pixels.slice() };
      if (f.delay) frame.delay = f.delay;
      return frame;
    });
    if (state.cur >= state.frames.length) state.cur = state.frames.length - 1;
    renderAll();
  }
  el.undo.addEventListener('click', function () {
    if (!state.undo.length) return;
    state.redo.push(snapshot());
    restore(state.undo.pop());
    save();
  });
  el.redo.addEventListener('click', function () {
    if (!state.redo.length) return;
    state.undo.push(snapshot());
    restore(state.redo.pop());
    save();
  });
  document.addEventListener('keydown', function (e) {
    var target = e.target;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) el.redo.click(); else el.undo.click();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault(); el.redo.click();
    }
  });

  // ------------------------------------------------------------- drawing --
  function frame() { return state.frames[state.cur]; }
  function idx(x, y) { return y * state.w + x; }
  // A frame can carry its own time in ms; otherwise the speed slider (fps) is used.
  function frameDelay(i) {
    var f = state.frames[i];
    return (f && f.delay) ? f.delay : Math.round(1000 / state.fps);
  }

  function drawArt() {
    var c = el.art;
    c.width = state.w; c.height = state.h;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, state.w, state.h);
    var f = frame();

    if (el.onion.checked && !state.playing && state.cur > 0) {
      var prev = state.frames[state.cur - 1];
      ctx.globalAlpha = 0.28;
      for (var i = 0; i < prev.pixels.length; i++) {
        if (prev.pixels[i]) { ctx.fillStyle = prev.pixels[i]; ctx.fillRect(i % state.w, Math.floor(i / state.w), 1, 1); }
      }
      ctx.globalAlpha = 1;
    }
    for (var j = 0; j < f.pixels.length; j++) {
      if (f.pixels[j]) { ctx.fillStyle = f.pixels[j]; ctx.fillRect(j % state.w, Math.floor(j / state.w), 1, 1); }
    }
  }

  function drawGrid() {
    var g = el.grid;
    var show = el.showGrid.checked && state.w <= 48;
    g.style.display = show ? 'block' : 'none';
    if (!show) return;
    g.width = state.w; g.height = state.h;
    var ctx = g.getContext('2d');
    ctx.clearRect(0, 0, state.w, state.h);
    ctx.fillStyle = 'rgba(110,115,140,.38)';
    for (var i = 0; i <= state.w; i++) { ctx.fillRect(i, 0, 0.14, state.h); }
    for (var j = 0; j <= state.h; j++) { ctx.fillRect(0, j, state.w, 0.14); }
  }

  function renderFrames() {
    el.frames.innerHTML = '';
    state.frames.forEach(function (f, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'frm';
      b.setAttribute('aria-pressed', i === state.cur ? 'true' : 'false');
      b.title = 'Frame ' + (i + 1) + ' · ' + frameDelay(i) + ' ms';
      var c = document.createElement('canvas');
      c.width = state.w; c.height = state.h;
      var ctx = c.getContext('2d');
      for (var k = 0; k < f.pixels.length; k++) {
        if (f.pixels[k]) { ctx.fillStyle = f.pixels[k]; ctx.fillRect(k % state.w, Math.floor(k / state.w), 1, 1); }
      }
      var n = document.createElement('span'); n.className = 'num'; n.textContent = String(i + 1);
      b.appendChild(c); b.appendChild(n);
      if (f.delay) {
        var ms = document.createElement('span'); ms.className = 'ms'; ms.textContent = f.delay + 'ms';
        b.appendChild(ms);
      }
      b.addEventListener('click', function () { state.cur = i; renderAll(); });
      el.frames.appendChild(b);
    });
    var add = document.createElement('button');
    add.type = 'button'; add.className = 'frm-add'; add.textContent = '+';
    add.title = 'Add a blank frame';
    add.addEventListener('click', function () {
      if (state.frames.length >= PBDProject.maxFrames) { PBD.toast('A project can contain up to ' + PBDProject.maxFrames + ' frames'); return; }
      pushUndo();
      state.frames.splice(state.cur + 1, 0, blankFrame());
      state.cur++;
      renderAll(); save();
    });
    el.frames.appendChild(add);
  }

  function renderPalette() {
    el.palette.innerHTML = '';
    PALETTE.forEach(function (col) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'sw';
      b.style.background = col;
      b.setAttribute('aria-pressed', state.color.toLowerCase() === col.toLowerCase() ? 'true' : 'false');
      b.title = col;
      b.addEventListener('click', function () { setColor(col); });
      el.palette.appendChild(b);
    });
    el.colorPick.value = state.color;
  }
  function setColor(col) { state.color = col; renderPalette(); }

  function renderPreview() {
    var c = el.preview;
    c.width = state.w; c.height = state.h;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, state.w, state.h);
    var f = state.frames[state.previewIndex == null ? state.cur : state.previewIndex] || frame();
    for (var i = 0; i < f.pixels.length; i++) {
      if (f.pixels[i]) { ctx.fillStyle = f.pixels[i]; ctx.fillRect(i % state.w, Math.floor(i / state.w), 1, 1); }
    }
  }

  function renderAll() {
    drawArt(); drawGrid(); renderFrames(); renderPreview();
    el.size.value = String(state.w);
    var cur = frame();
    el.frameDelay.value = cur && cur.delay ? String(cur.delay) : '0';
    el.frameInfo.textContent = 'Frame ' + (state.cur + 1) + ' of ' + state.frames.length + ' · ' + frameDelay(state.cur) + ' ms';
  }

  // -------------------------------------------------------------- pointer --
  var stroke = null;
  function cellFromEvent(e) {
    var r = el.art.getBoundingClientRect();
    var x = Math.floor((e.clientX - r.left) / r.width * state.w);
    var y = Math.floor((e.clientY - r.top) / r.height * state.h);
    if (x < 0 || y < 0 || x >= state.w || y >= state.h) return null;
    return { x: x, y: y };
  }

  function floodFill(x, y, col) {
    var f = frame();
    var target = f.pixels[idx(x, y)];
    if (target === col) return;
    var stack = [[x, y]];
    while (stack.length) {
      var p = stack.pop();
      var px = p[0], py = p[1];
      if (px < 0 || py < 0 || px >= state.w || py >= state.h) continue;
      var i = idx(px, py);
      if (f.pixels[i] !== target) continue;
      f.pixels[i] = col;
      stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
  }

  function paintAt(x, y) {
    var f = frame();
    var i = idx(x, y);
    if (state.tool === 'pencil') {
      if (f.pixels[i] !== state.color) { f.pixels[i] = state.color; drawArt(); renderFrames(); renderPreview(); }
    } else if (state.tool === 'eraser') {
      if (f.pixels[i] !== null) { f.pixels[i] = null; drawArt(); renderFrames(); renderPreview(); }
    }
  }

  el.art.addEventListener('pointerdown', function (e) {
    if (state.playing) return;
    var c = cellFromEvent(e);
    if (!c) return;
    e.preventDefault();
    try { el.art.setPointerCapture(e.pointerId); } catch (err) {}
    if (state.tool === 'picker') {
      var col = frame().pixels[idx(c.x, c.y)];
      if (col) { setColor(col); PBD.toast('Colour picked: ' + col); }
      return;
    }
    pushUndo();
    if (state.tool === 'fill') { floodFill(c.x, c.y, state.color); drawArt(); renderFrames(); renderPreview(); }
    else { stroke = true; paintAt(c.x, c.y); }
  });
  el.art.addEventListener('pointermove', function (e) {
    if (!stroke || state.playing) return;
    var c = cellFromEvent(e);
    if (c) paintAt(c.x, c.y);
  });
  function endStroke() { if (stroke) { stroke = null; save(); } }
  el.art.addEventListener('pointerup', endStroke);
  el.art.addEventListener('pointercancel', endStroke);
  el.art.addEventListener('pointerleave', endStroke);

  // ---------------------------------------------------------------- tools --
  el.tools.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tool]');
    if (!b) return;
    state.tool = b.dataset.tool;
    PBD.$$('#tools button[data-tool]').forEach(function (x) {
      x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
    });
  });

  el.colorPick.addEventListener('input', function () { setColor(el.colorPick.value); });
  el.onion.addEventListener('change', drawArt);
  el.showGrid.addEventListener('change', drawGrid);

  // --------------------------------------------------------------- frames --
  el.dupFrame.addEventListener('click', function () {
    if (state.frames.length >= PBDProject.maxFrames) { PBD.toast('A project can contain up to ' + PBDProject.maxFrames + ' frames'); return; }
    pushUndo();
    var copy = { pixels: frame().pixels.slice() };
    state.frames.splice(state.cur + 1, 0, copy);
    state.cur++;
    renderAll(); save();
  });
  el.delFrame.addEventListener('click', function () {
    if (state.frames.length === 1) { PBD.toast('At least one frame is needed'); return; }
    pushUndo();
    state.frames.splice(state.cur, 1);
    if (state.cur >= state.frames.length) state.cur = state.frames.length - 1;
    renderAll(); save();
  });
  el.flipH.addEventListener('click', function () {
    pushUndo();
    var f = frame(), w = state.w, h = state.h;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < Math.floor(w / 2); x++) {
        var i = y * w + x, j = y * w + (w - 1 - x);
        var t = f.pixels[i]; f.pixels[i] = f.pixels[j]; f.pixels[j] = t;
      }
    }
    renderAll(); save();
  });
  el.flipV.addEventListener('click', function () {
    pushUndo();
    var f = frame(), w = state.w, h = state.h;
    for (var y = 0; y < Math.floor(h / 2); y++) {
      for (var x = 0; x < w; x++) {
        var i = y * w + x, j = (h - 1 - y) * w + x;
        var t = f.pixels[i]; f.pixels[i] = f.pixels[j]; f.pixels[j] = t;
      }
    }
    renderAll(); save();
  });
  el.clearFrame.addEventListener('click', function () {
    pushUndo();
    frame().pixels.fill(null);
    renderAll(); save();
  });

  el.leftFrame.addEventListener('click', function () {
    if (state.cur === 0) return;
    pushUndo();
    var t = state.frames[state.cur]; state.frames[state.cur] = state.frames[state.cur - 1]; state.frames[state.cur - 1] = t;
    state.cur--; renderAll(); save();
  });
  el.rightFrame.addEventListener('click', function () {
    if (state.cur >= state.frames.length - 1) return;
    pushUndo();
    var t = state.frames[state.cur]; state.frames[state.cur] = state.frames[state.cur + 1]; state.frames[state.cur + 1] = t;
    state.cur++; renderAll(); save();
  });

  // ---------------------------------------------------------------- play --
  var playTimer = null, playIndex = 0;
  function startPlay() {
    state.playing = true; playIndex = 0;
    el.playBtn.textContent = 'Stop';
    el.board.classList.add('playing');
    clearTimeout(playTimer);
    var step = function () {
      if (!state.playing) return;
      state.previewIndex = playIndex % state.frames.length;
      renderPreview();
      var wait = frameDelay(state.previewIndex);
      playIndex++;
      playTimer = setTimeout(step, wait);
    };
    step();
  }
  function stopPlay() {
    state.playing = false; state.previewIndex = null;
    clearTimeout(playTimer); playTimer = null;
    el.playBtn.textContent = 'Play';
    el.board.classList.remove('playing');
    renderPreview();
  }
  el.playBtn.addEventListener('click', function () { if (state.playing) stopPlay(); else startPlay(); });
  el.fps.addEventListener('input', function () {
    state.fps = +el.fps.value;
    el.fpsText.textContent = state.fps;
    if (state.playing) startPlay();
    renderFrames();
    el.frameInfo.textContent = 'Frame ' + (state.cur + 1) + ' of ' + state.frames.length + ' · ' + frameDelay(state.cur) + ' ms';
    save();
  });

  // Per-frame time: 0 means "use the speed slider".
  el.frameDelay.addEventListener('change', function () {
    var f = frame();
    if (!f) return;
    var ms = Math.round(+el.frameDelay.value);
    pushUndo();
    if (isFinite(ms) && ms > 0) f.delay = Math.max(20, Math.min(5000, ms));
    else delete f.delay;
    renderAll(); save();
  });

  // -------------------------------------------------------------- exports --
  function paletteOf() {
    var seen = {}, list = [[0, 0, 0]]; // index 0 = transparent
    state.frames.forEach(function (f) {
      f.pixels.forEach(function (p) {
        if (p && !seen[p]) { seen[p] = list.length; list.push(hexToRgb(p)); }
      });
    });
    return { list: list, map: seen };
  }
  function hexToRgb(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  el.expGif.addEventListener('click', function () {
    try {
      var pal = paletteOf();
      if (pal.list.length > 256) { PBD.toast('Too many colours for a GIF (max 255)'); return; }
      var frames = state.frames.map(function (f) {
        var arr = new Uint8Array(state.w * state.h);
        for (var i = 0; i < arr.length; i++) arr[i] = f.pixels[i] ? pal.map[f.pixels[i]] : 0;
        return arr;
      });
      var delays = state.frames.map(function (f, i) { return frameDelay(i); });
      var bytes = PBDGif.encode({
        width: state.w, height: state.h, palette: pal.list, frames: frames,
        delay: Math.round(1000 / state.fps), delays: delays, loop: 0
      });
      PBD.download(new Blob([bytes], { type: 'image/gif' }), 'sprite.gif');
      PBD.toast('Saved sprite.gif (' + state.frames.length + ' frames)');
    } catch (err) {
      console.error(err);
      PBD.toast('Could not build the GIF: ' + err.message);
    }
  });

  el.expSheet.addEventListener('click', function () {
    var c = document.createElement('canvas');
    c.width = state.w * state.frames.length; c.height = state.h;
    var ctx = c.getContext('2d');
    state.frames.forEach(function (f, fi) {
      for (var i = 0; i < f.pixels.length; i++) {
        if (f.pixels[i]) { ctx.fillStyle = f.pixels[i]; ctx.fillRect(fi * state.w + (i % state.w), Math.floor(i / state.w), 1, 1); }
      }
    });
    c.toBlob(function (b) { PBD.download(b, 'sprite-sheet.png'); PBD.toast('Saved sprite-sheet.png'); }, 'image/png');
  });

  el.expPng.addEventListener('click', function () {
    var c = document.createElement('canvas');
    c.width = state.w; c.height = state.h;
    var ctx = c.getContext('2d');
    var f = frame();
    for (var i = 0; i < f.pixels.length; i++) {
      if (f.pixels[i]) { ctx.fillStyle = f.pixels[i]; ctx.fillRect(i % state.w, Math.floor(i / state.w), 1, 1); }
    }
    c.toBlob(function (b) { PBD.download(b, 'sprite-frame-' + (state.cur + 1) + '.png'); PBD.toast('Frame saved'); }, 'image/png');
  });

  el.saveProj.addEventListener('click', function () {
    var data = { v: 1, w: state.w, h: state.h, fps: state.fps, palette: PALETTE, frames: state.frames };
    PBD.download(new Blob([JSON.stringify(data)], { type: 'application/json' }), 'sprite-project.json');
    PBD.toast('Project saved');
  });
  el.loadProj.addEventListener('click', function () { el.projFile.click(); });
  el.projFile.addEventListener('change', function () {
    var file = el.projFile.files[0]; el.projFile.value = '';
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { PBD.toast('Project files must be smaller than 3 MB'); return; }
    PBD.readText(file).then(function (txt) {
        var d;
      try { d = PBDProject.validate(JSON.parse(txt)); } catch (e) { PBD.toast(e.message || 'Not a valid project file'); return; }
      if (!confirm('Replace the current sprite with this project?')) return;
      state.w = d.w; state.h = d.h;
      state.frames = d.frames;
      state.fps = d.fps; el.fps.value = state.fps; el.fpsText.textContent = state.fps;
      if (d.palette.length) PALETTE = d.palette;
      state.cur = 0; state.undo = []; state.redo = [];
      renderAll(); renderPalette(); save(); PBD.toast('Project loaded');
    }).catch(function () { PBD.toast('Could not read that file'); });
  });

  el.size.addEventListener('change', function () {
    var n = +el.size.value;
    if (n === state.w) return;
    if (!confirm('Change the canvas to ' + n + ' × ' + n + '? The current frames will be cleared.')) {
      el.size.value = String(state.w); return;
    }
    state.w = n; state.h = n;
    state.frames = [blankFrame()]; state.cur = 0; state.undo = []; state.redo = [];
    renderAll(); save();
  });

  el.newAll.addEventListener('click', function () {
    if (!confirm('Clear all frames and start again?')) return;
    state.frames = [blankFrame()]; state.cur = 0; state.undo = []; state.redo = [];
    renderAll(); save(); PBD.toast('Cleared');
  });

  // --------------------------------------------------------- import frame --
  function nearestPalette(r, g, b) {
    var best = PALETTE[0] || '#000000', bestD = Infinity;
    for (var i = 0; i < PALETTE.length; i++) {
      var c = hexToRgb(PALETTE[i]);
      var dr = r - c[0], dg = g - c[1], db = b - c[2];
      var d = dr * dr + dg * dg + db * db;
      if (d < bestD) { bestD = d; best = PALETTE[i]; }
    }
    return best;
  }

  el.importFrame.addEventListener('click', function () { el.frameFile.click(); });
  el.frameFile.addEventListener('change', function () {
    var file = el.frameFile.files[0];
    el.frameFile.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) { PBD.toast('Choose a PNG, JPG or WebP image'); return; }
    if (state.frames.length >= PBDProject.maxFrames) { PBD.toast('A project can contain up to ' + PBDProject.maxFrames + ' frames'); return; }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      var c = document.createElement('canvas');
      c.width = state.w; c.height = state.h;
      var ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      // Fill the canvas with the image (centre crop), then match each pixel to the palette.
      var scale = Math.max(state.w / img.naturalWidth, state.h / img.naturalHeight);
      var dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
      ctx.drawImage(img, (state.w - dw) / 2, (state.h - dh) / 2, dw, dh);
      var data = ctx.getImageData(0, 0, state.w, state.h).data;
      var pixels = new Array(state.w * state.h).fill(null);
      for (var i = 0; i < pixels.length; i++) {
        if (data[i * 4 + 3] < 128) continue;
        pixels[i] = nearestPalette(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
      }
      pushUndo();
      state.frames.splice(state.cur + 1, 0, { pixels: pixels });
      state.cur++;
      renderAll(); save();
      PBD.toast('Image added as frame ' + (state.cur + 1));
    };
    img.onerror = function () { URL.revokeObjectURL(url); PBD.toast('Could not read that image'); };
    img.src = url;
  });

  // ---------------------------------------------------------------- start --
  load();
  el.fps.value = state.fps; el.fpsText.textContent = state.fps;
  renderPalette(); renderAll();
  window.addEventListener('pagehide', function () {
    clearTimeout(saveTimer);
    PBD.store.set(KEY, { w: state.w, h: state.h, frames: state.frames, fps: state.fps, palette: PALETTE });
    stopPlay();
  });
})();
