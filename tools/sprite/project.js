/* PixBindu sprite project validation. No dependencies; runs in browser and Node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PBDProject = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var ALLOWED_SIZES = [16, 24, 32, 48, 64];
  var MAX_FRAMES = 60;
  var HEX = /^#[0-9a-f]{6}$/i;

  function validate(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Not a sprite project');
    if (data.v != null && data.v !== 1) throw new Error('This sprite project version is not supported');
    var w = Number(data.w), h = Number(data.h);
    if (ALLOWED_SIZES.indexOf(w) < 0 || ALLOWED_SIZES.indexOf(h) < 0 || w !== h) {
      throw new Error('Canvas size must be 16, 24, 32, 48 or 64 pixels');
    }
    if (!Array.isArray(data.frames) || data.frames.length < 1 || data.frames.length > MAX_FRAMES) {
      throw new Error('A project must contain between 1 and ' + MAX_FRAMES + ' frames');
    }
    var pixelsPerFrame = w * h;
    var frames = data.frames.map(function (frame, index) {
      if (!frame || !Array.isArray(frame.pixels) || frame.pixels.length !== pixelsPerFrame) {
        throw new Error('Frame ' + (index + 1) + ' has invalid pixel data');
      }
      return { pixels: frame.pixels.map(function (pixel) {
        if (pixel === null || pixel === '') return null;
        if (typeof pixel !== 'string' || !HEX.test(pixel)) throw new Error('Invalid colour in frame ' + (index + 1));
        return pixel.toLowerCase();
      }) };
    });
    var palette = Array.isArray(data.palette) ? data.palette.filter(function (c) { return typeof c === 'string' && HEX.test(c); }).slice(0, 64) : [];
    var fps = Number(data.fps);
    if (!Number.isFinite(fps)) fps = 8;
    fps = Math.max(1, Math.min(24, Math.round(fps)));
    return { v: 1, w: w, h: h, fps: fps, palette: palette, frames: frames };
  }

  return { validate: validate, maxFrames: MAX_FRAMES, allowedSizes: ALLOWED_SIZES.slice() };
});
