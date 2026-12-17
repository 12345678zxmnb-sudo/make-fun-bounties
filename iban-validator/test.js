'use strict';
const assert = require('node:assert');
const { validateIBAN, validateBulk, countValid } = require('./iban');

const valid = [
  'GB29NWBK60161331926819',
  'DE89370400440532013000',
  'FR1420041010050500013M02606',
  'CH9300762011623852957',
  'IT60X0542811101000000123456',
  'ES9121000418450200051332',
  'NL91ABNA0417164300',
  'BE68539007547034',
  'NO9386011117947',
  'PL61109010140000071219812874',
];
const invalid = [
  'GB29NWBK60161331926818', // wrong last digit
  'DE89370400440532013001',
  'FR1420041010050500013M02607',
  'GB29NWBK6016133192681',  // too short for GB
  'XX29NWBK60161331926819', // unknown country / bad checksum
  'GB2ANWBK60161331926819', // check digits not numeric
  '',
  'GB29',
  null, undefined, 12345,
];

for (const s of valid) assert.strictEqual(validateIBAN(s), true, `should be valid: ${s}`);
for (const s of invalid) assert.strictEqual(validateIBAN(s), false, `should be invalid: ${s}`);
// normalization slow path
assert.strictEqual(validateIBAN('GB29 NWBK 6016 1331 9268 19'), true);
assert.strictEqual(validateIBAN('gb29nwbk60161331926819'), true);

// bulk
const bulk = [...valid, ...invalid.slice(0, 5)];
const res = validateBulk(bulk);
assert.strictEqual(res.length, bulk.length);
assert.strictEqual(countValid(bulk), valid.length);
console.log('All tests passed ✔');

// ---- benchmark ----
const N = 200000;
const data = new Array(N);
for (let i = 0; i < N; i++) data[i] = i % 3 === 0 ? invalid[i % 5] : valid[i % valid.length];
// warmup
countValid(data.slice(0, 10000));
const t0 = process.hrtime.bigint();
const validCount = countValid(data);
const t1 = process.hrtime.bigint();
const ms = Number(t1 - t0) / 1e6;
console.log(`Benchmark: ${N} IBANs in ${ms.toFixed(1)} ms ` +
  `(${(N / ms * 1000 / 1e6).toFixed(2)}M/sec, ${(ms * 1e6 / N).toFixed(0)} ns each), valid=${validCount}`);
