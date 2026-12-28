'use strict';

// Verified Kruti Dev 010 → Unicode corpus.
// Every pair was checked against the public Kruti Dev 010 character chart:
// the left side is what a Kruti Dev 010 document stores, the right side is
// the Unicode Devanagari it should produce. Keep additions verified by hand.
const test = require('node:test');
const assert = require('node:assert/strict');
const KrutiDev = require('../tools/lekh/krutidev.js');

const OPTIONS = { devanagariDigits: true, repairTypos: true };

const CORPUS = [
  ['esjk uke jke gS', 'मेरा नाम राम है'],
  ['Hkkjr', 'भारत'],
  ['fganh', 'हिंदी'],
  ['vki', 'आप'],
  ['ge', 'हम'],
  ['dk;Z', 'कार्य'],
  ['laLFkk', 'संस्था'],
  ['jkT;', 'राज्य'],
  ['fo|ky;', 'विद्यालय'],
  ['Nk=', 'छात्र'],
  ['LokLF;', 'स्वास्थ्य'],
  ['iz/kkuea=h', 'प्रधानमंत्री'],
  ['tUe', 'जन्म'],
  ['/kU;okn', 'धन्यवाद'],
  ['uke', 'नाम'],
  ['iqLrd', 'पुस्तक'],
  ['fe=', 'मित्र'],
  ['ns\'k', 'देश'],
  ['dEI;wVj', 'कम्प्यूटर'],
  ['yksx', 'लोग'],
  ['le;', 'समय'],
  ['ikuh', 'पानी'],
  ['vPNk', 'अच्छा'],
  ['d`i;k', 'कृपया'],
  ['jktHkk"kk', 'राजभाषा']
];

test('Krutidev verified corpus: every known word converts exactly', () => {
  for (const [legacy, expected] of CORPUS) {
    assert.equal(KrutiDev.convert(legacy, OPTIONS), expected, legacy + ' should convert to ' + expected);
  }
});

test('Krutidev corpus covers the order quirks: ि, reph, ्र and nukta', () => {
  // ि typed before its letter
  assert.equal(KrutiDev.convert('fnu', OPTIONS), 'दिन');
  // reph typed after the syllable
  assert.equal(KrutiDev.convert('dk;Z', OPTIONS), 'कार्य');
  // ्र below the letter
  assert.equal(KrutiDev.convert('iz', OPTIONS), 'प्र');
  // half letter + k = the full letter
  assert.equal(KrutiDev.convert('[k', OPTIONS), 'ख');
  assert.equal(KrutiDev.convert('Hk', OPTIONS), 'भ');
  // nukta
  assert.equal(KrutiDev.convert('[k+', OPTIONS), 'ख़');
});

test('Krutidev corpus keeps unmapped characters visible in analyze()', () => {
  const res = KrutiDev.analyze('esjk € uke', OPTIONS);
  assert.equal(res.text.includes('€'), true);
  assert.equal(res.unmapped.includes('€'), true);
});
