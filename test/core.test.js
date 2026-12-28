'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const KrutiDev = require('../tools/lekh/krutidev.js');
const PBDGif = require('../tools/sprite/gif.js').PBDGif;
const PBDProject = require('../tools/sprite/project.js');
const TypingMetrics = require('../tools/typing/metrics.js');
const LedgerData = require('../tools/udhaar/data.js');

test('Krutidev converter handles a common Hindi sentence', () => {
  assert.equal(
    KrutiDev.convert('esjk uke jke gS', { devanagariDigits: true, repairTypos: true }),
    'मेरा नाम राम है'
  );
});

test('Krutidev converter can emit Devanagari digits', () => {
  assert.equal(KrutiDev.convert('2026', { devanagariDigits: true }), '२०२६');
});

test('Krutidev converter reports text it cannot map', () => {
  const result = KrutiDev.analyze('esjk €', { repairTypos: true });
  assert.equal(result.text.includes('€'), true);
  assert.equal(result.unmapped.includes('€'), true);
});

test('sprite project validator accepts a small valid project', () => {
  const clean = PBDProject.validate({
    v: 1, w: 16, h: 16, fps: 8,
    palette: ['#112233'],
    frames: [{ pixels: Array(256).fill(null).map((v, i) => i === 0 ? '#112233' : v) }]
  });
  assert.equal(clean.w, 16);
  assert.equal(clean.frames[0].pixels[0], '#112233');
});

test('sprite project validator rejects oversized and malformed projects', () => {
  assert.throws(() => PBDProject.validate({ w: 4000, h: 4000, frames: [{ pixels: [] }] }));
  assert.throws(() => PBDProject.validate({ w: 16, h: 16, frames: [{ pixels: ['javascript:alert(1)'] }] }));
  assert.throws(() => PBDProject.validate({ w: 16, h: 16, frames: Array(121).fill({ pixels: Array(256).fill(null) }) }));
});

test('sprite project validator clamps fps and ignores invalid palette colours', () => {
  const clean = PBDProject.validate({
    w: 16, h: 16, fps: 99, palette: ['#112233', 'not-a-colour'],
    frames: [{ pixels: Array(256).fill(null) }]
  });
  assert.equal(clean.fps, 24);
  assert.deepEqual(clean.palette, ['#112233']);
});

test('GIF encoder returns a valid GIF89a data stream', () => {
  const bytes = PBDGif.encode({
    width: 2, height: 2,
    palette: [[0, 0, 0], [255, 0, 0]],
    frames: [new Uint8Array([1, 0, 0, 1]), new Uint8Array([0, 1, 1, 0])],
    delay: 100, loop: 0
  });
  assert.equal(Buffer.from(bytes.slice(0, 6)).toString('ascii'), 'GIF89a');
  assert.equal(bytes[bytes.length - 1], 0x3b);
  assert.ok(bytes.length > 50);
  assert.throws(() => PBDGif.encode({ width: 0, height: 2, palette: [[0, 0, 0]], frames: [new Uint8Array(0)] }));
});

test('typing grapheme helper keeps Devanagari matras and conjuncts together', () => {
  assert.deepEqual(TypingMetrics.graphemes('कि'), ['कि']);
  assert.deepEqual(TypingMetrics.graphemes('क्ष'), ['क्ष']);
  assert.deepEqual(TypingMetrics.fallbackGraphemes('कि'), ['कि']);
  assert.deepEqual(TypingMetrics.fallbackGraphemes('क्ष'), ['क्ष']);
  assert.deepEqual(TypingMetrics.fallbackGraphemes('कर्म'), ['क', 'र्म']);
});

test('typing metrics use elapsed time after a test finishes', () => {
  const result = TypingMetrics.calculate(300, 0, 300, 60);
  assert.equal(result.wpm, 60);
  assert.equal(result.cpm, 300);
  assert.equal(result.acc, 100);
});

test('typing metrics do not invent a zero-second completion time', () => {
  const result = TypingMetrics.calculate(50, 5, 55, 30);
  assert.equal(result.wpm, 20);
  assert.equal(result.cpm, 100);
  assert.equal(result.acc, 50 / 55 * 100);
});


test('ledger backup normalization regenerates duplicate customer and entry ids', () => {
  let n = 0;
  const makeId = () => 'new-' + (++n);
  const date = '2026-12-28';
  const clean = LedgerData.normalizeBackup({ customers: [
    { id: 'same', name: 'One', entries: [
      { id: 'entry', amount: 5, type: 'gave', date },
      { id: 'entry', amount: 3, type: 'got', date }
    ] },
    { id: 'same', name: 'Two', entries: [] }
  ] }, makeId, () => date);
  assert.notEqual(clean.customers[0].id, clean.customers[1].id);
  assert.notEqual(clean.customers[0].entries[0].id, clean.customers[0].entries[1].id);
});

test('ledger backup normalization rejects impossible dates and negative amounts', () => {
  const makeId = (() => { let n = 0; return () => 'id-' + (++n); })();
  const today = () => '2026-12-27';
  const valid = LedgerData.normalizeBackup({ customers: [{
    id: 'c1', name: '  Test Customer  ', entries: [{
      id: 'e1', amount: 125, type: 'gave', date: '2026-02-28', note: 'test'
    }]
  }] }, makeId, today);
  assert.equal(valid.customers[0].name, 'Test Customer');
  assert.equal(valid.customers[0].entries[0].amount, 125);
  assert.throws(() => LedgerData.normalizeBackup({ customers: [{
    name: 'Bad date', entries: [{ amount: 10, type: 'gave', date: '2026-02-30' }]
  }] }, makeId, today));
  assert.throws(() => LedgerData.normalizeBackup({ customers: [{
    name: 'Bad amount', entries: [{ amount: -10, type: 'gave', date: '2026-02-28' }]
  }] }, makeId, today));
});

test('CSV export quotes fields and neutralizes spreadsheet formulas', () => {
  assert.equal(LedgerData.csvCell('=1+1'), "\"'=1+1\"");
  assert.equal(LedgerData.csvCell('name, with comma'), '"name, with comma"');
  assert.equal(LedgerData.csvCell('say "hello"'), '"say ""hello"""');
});

test('CSV parser reads quoted cells, doubled quotes and a BOM', () => {
  const rows = LedgerData.parseCsv('\uFEFF"Customer","Phone"\r\n"Ram, Kirana","98765"\r\n"Say ""hi""",""\r\n');
  assert.deepEqual(rows, [['Customer', 'Phone'], ['Ram, Kirana', '98765'], ['Say "hi"', '']]);
});

test('CSV import rebuilds customers and entries from an exported file', () => {
  let n = 0;
  const makeId = () => 'id-' + (++n);
  const csv = [
    'Customer,Phone,Date,Type,Amount,Note',
    '"Ramesh Kirana","9876543210","2026-12-27","Gave udhaar","500","2 kg atta"',
    '"Ramesh Kirana","","2026-12-28","Got payment","200","cash"',
    '"Sunita Devi","","2026-12-28","Gave udhaar","1200","saman"'
  ].join('\r\n');
  const res = LedgerData.normalizeCsvImport(csv, makeId, () => '2026-12-28');
  assert.equal(res.total, 3);
  assert.equal(res.skipped, 0);
  assert.equal(res.customers.length, 2);
  assert.equal(res.customers[0].name, 'Ramesh Kirana');
  assert.equal(res.customers[0].entries.length, 2);
  assert.equal(res.customers[0].entries[0].type, 'gave');
  assert.equal(res.customers[0].entries[0].amount, 500);
  assert.equal(res.customers[0].entries[1].type, 'got');
});

test('CSV import skips rows with an impossible date, amount or type', () => {
  const makeId = (() => { let n = 0; return () => 'id-' + (++n); })();
  const csv = [
    'Customer,Phone,Date,Type,Amount,Note',
    'Good,,2026-12-28,Gave udhaar,100,ok',
    'Bad date,,2026-02-30,Gave udhaar,100,no',
    'Bad amount,,2026-12-28,Gave udhaar,-5,no',
    'Bad type,,2026-12-28,Unknown,100,no'
  ].join('\n');
  const res = LedgerData.normalizeCsvImport(csv, makeId, () => '2026-12-28');
  assert.equal(res.total, 4);
  assert.equal(res.skipped, 3);
  assert.equal(res.customers.length, 1);
  assert.equal(res.customers[0].entries.length, 1);
});

test('CSV import works without a header row and with rupee amounts', () => {
  const makeId = (() => { let n = 0; return () => 'id-' + (++n); })();
  const res = LedgerData.normalizeCsvImport('Asha,,2026-12-28,gave,"₹250",chai', makeId, () => '2026-12-28');
  assert.equal(res.skipped, 0);
  assert.equal(res.customers[0].entries[0].amount, 250);
});

test('sprite project validator keeps an optional per-frame delay within range', () => {
  const pixels = Array(256).fill(null);
  const clean = PBDProject.validate({
    w: 16, h: 16,
    frames: [{ pixels, delay: 5000 }, { pixels, delay: 10 }, { pixels }]
  });
  assert.equal(clean.frames[0].delay, 5000);
  assert.equal(clean.frames[1].delay, 20);
  assert.equal(clean.frames[2].delay, undefined);
});

test('GIF encoder writes the per-frame delays from opts.delays', () => {
  const bytes = PBDGif.encode({
    width: 2, height: 2,
    palette: [[0, 0, 0], [255, 0, 0]],
    frames: [new Uint8Array([1, 0, 0, 1]), new Uint8Array([0, 1, 1, 0])],
    delay: 100, delays: [200, 500], loop: 0
  });
  const buf = Buffer.from(bytes);
  const delays = [];
  for (let i = 0; i < buf.length - 5; i++) {
    if (buf[i] === 0x21 && buf[i + 1] === 0xf9 && buf[i + 2] === 0x04) {
      delays.push(buf[i + 4] | (buf[i + 5] << 8));
    }
  }
  assert.deepEqual(delays, [20, 50]);
});
