/* Tiny animated GIF encoder (GIF89a, LZW) — no dependencies.
   encode({ width, height, palette: [[r,g,b],...], frames: [Uint8Array indices], delay: ms, loop: 0 })
   returns a Uint8Array. Index 0 of the palette is treated as transparent. */
(function (global) {
  'use strict';

  function lzwEncode(minCodeSize, pixels) {
    var clearCode = 1 << minCodeSize;
    var eoiCode = clearCode + 1;
    var codeSize = minCodeSize + 1;
    var nextCode = eoiCode + 1;
    var dict = new Map();
    var out = [];
    var bitBuf = 0, bitCount = 0;

    function emit(code) {
      bitBuf |= code << bitCount;
      bitCount += codeSize;
      while (bitCount >= 8) { out.push(bitBuf & 0xff); bitBuf >>>= 8; bitCount -= 8; }
    }

    emit(clearCode);
    var prefix = pixels[0];
    for (var i = 1; i < pixels.length; i++) {
      var k = pixels[i];
      var key = (prefix << 8) | k;
      var code = dict.get(key);
      if (code !== undefined) { prefix = code; continue; }
      emit(prefix);
      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        // The decoder grows its table one code behind, so widen one step late.
        if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        emit(clearCode);
        dict.clear();
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
      }
      prefix = k;
    }
    emit(prefix);
    emit(eoiCode);
    if (bitCount > 0) out.push(bitBuf & 0xff);
    return out;
  }

  function pushSubBlocks(bytes, out) {
    for (var i = 0; i < bytes.length; i += 255) {
      var chunk = bytes.slice(i, i + 255);
      out.push(chunk.length);
      for (var j = 0; j < chunk.length; j++) out.push(chunk[j]);
    }
    out.push(0);
  }

  function encode(opts) {
    if (!opts || typeof opts !== 'object') throw new Error('GIF options are required');
    var w = Number(opts.width), h = Number(opts.height);
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > 65535 || h > 65535) {
      throw new Error('GIF width and height must be between 1 and 65,535 pixels');
    }
    var palette = opts.palette;                 // [[r,g,b], ...], index 0 = transparent
    var frames = opts.frames;                    // [Uint8Array]
    if (!Array.isArray(palette) || palette.length < 1 || palette.length > 256) throw new Error('A GIF palette must contain 1–256 colours');
    if (!Array.isArray(frames) || frames.length < 1 || frames.length > 256) throw new Error('A GIF must contain 1–256 frames');
    var expectedPixels = w * h;
    frames.forEach(function (frame) {
      if (!frame || frame.length !== expectedPixels) throw new Error('A GIF frame has an invalid pixel count');
      for (var i = 0; i < frame.length; i++) {
        if (!Number.isInteger(frame[i]) || frame[i] < 0 || frame[i] >= palette.length) throw new Error('A GIF frame contains an invalid palette index');
      }
    });
    palette.forEach(function (colour) {
      if (!Array.isArray(colour) || colour.length < 3 || colour.slice(0, 3).some(function (v) { return !Number.isInteger(v) || v < 0 || v > 255; })) {
        throw new Error('A GIF palette contains an invalid colour');
      }
    });
    var fallbackDelay = Number(opts.delay || 100);
    // Per-frame delays in ms (optional): a frame without one falls back to opts.delay.
    var frameDelays = frames.map(function (_, i) {
      var ms = Array.isArray(opts.delays) ? Number(opts.delays[i]) : NaN;
      if (!Number.isFinite(ms) || ms <= 0) ms = fallbackDelay;
      return Math.max(2, Math.min(65535, Math.round(ms / 10))); // in 1/100 s
    });
    var loops = opts.loop == null ? 0 : Math.max(0, Math.min(65535, Math.round(Number(opts.loop) || 0)));

    var bits = 1;
    while ((1 << bits) < palette.length) bits++;
    if (bits > 8) throw new Error('too many colours for a GIF palette');
    var tableSize = 1 << bits;

    var out = [];
    function pushStr(s) { for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); }
    function push16(n) { out.push(n & 0xff, (n >> 8) & 0xff); }

    pushStr('GIF89a');
    push16(w); push16(h);
    out.push(0x80 | (7 << 4) | (bits - 1));   // global colour table, size = 2^bits
    out.push(0);                              // background colour index
    out.push(0);                              // pixel aspect ratio

    for (var i = 0; i < tableSize; i++) {
      var c = palette[i] || [0, 0, 0];
      out.push(c[0], c[1], c[2]);
    }

    // NETSCAPE2.0 looping extension
    out.push(0x21, 0xff, 0x0b);
    pushStr('NETSCAPE2.0');
    out.push(0x03, 0x01); push16(loops); out.push(0x00);

    var minCodeSize = Math.max(2, bits);
    for (var f = 0; f < frames.length; f++) {
      // graphic control: disposal = 2 (restore to background), transparency on
      out.push(0x21, 0xf9, 0x04);
      out.push((2 << 2) | 0x01);
      push16(frameDelays[f]);
      out.push(0);                            // transparent colour index
      out.push(0);

      // image descriptor
      out.push(0x2c);
      push16(0); push16(0); push16(w); push16(h);
      out.push(0);                            // no local table, not interlaced

      out.push(minCodeSize);
      pushSubBlocks(lzwEncode(minCodeSize, frames[f]), out);
    }

    out.push(0x3b);                           // trailer
    return new Uint8Array(out);
  }

  global.PBDGif = { encode: encode };
})(typeof window !== 'undefined' ? window : this);
