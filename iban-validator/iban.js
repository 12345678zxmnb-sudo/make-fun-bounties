'use strict';
/**
 * Fastest Bulk IBAN Checksum Validator in Node
 *
 * Hot-path design (no BigInt, no string concatenation, no regex):
 *  - Precomputed Int8 lookup table for char -> value (digit 0-9, letter 10-35)
 *  - Single pass over charCodes in rearranged order (BBAN, then country+check)
 *  - Incremental mod-97: digit => rem*10+d, letter => rem*100+v (two digits at once)
 *  - Country length check via precomputed table indexed by two letters
 *  - Fast path assumes uppercase, no spaces; slow path normalizes otherwise
 */

// char code -> value, -1 = invalid
const VAL = new Int8Array(128).fill(-1);
for (let c = 48; c <= 57; c++) VAL[c] = c - 48;        // 0-9
for (let c = 65; c <= 90; c++) VAL[c] = c - 55;        // A=10 .. Z=35

// IBAN total length by country code (ISO 13616 registry, common subset + full EU)
const LEN = Object.create(null);
const LENGTHS = {
  AL:28, AD:24, AT:20, AZ:28, BH:22, BY:28, BE:16, BA:20, BR:29, BG:22,
  CR:22, HR:21, CY:28, CZ:24, DK:18, DO:28, TL:23, EE:20, FO:18, FI:18,
  FR:27, GE:22, DE:22, GI:23, GR:27, GL:18, GT:28, HU:28, IS:26, IQ:23,
  IE:22, IL:23, IT:27, JO:30, KZ:20, XK:20, KW:30, LV:21, LB:28, LI:21,
  LT:20, LU:20, MT:31, MR:27, MU:30, MC:27, MD:24, ME:22, NL:18, MK:19,
  NO:15, PK:24, PS:29, PL:28, PT:25, QA:29, RO:24, LC:32, SM:27, ST:25,
  SA:24, RS:22, SC:31, SK:24, SI:19, ES:24, SE:24, CH:21, TN:24, TR:26,
  UA:29, AE:23, GB:22, VG:24, DJ:27, EG:29, HN:28, LY:25, NI:32, RU:33,
  SD:18, SO:23, VA:22
};
for (const k in LENGTHS) LEN[(k.charCodeAt(0) << 7) | k.charCodeAt(1)] = LENGTHS[k];

/** Validate one IBAN (uppercase, no spaces = fast path). Returns boolean. */
function validateIBAN(s) {
  if (typeof s !== 'string') return false;
  const n = s.length;
  if (n < 15 || n > 34) {
    // maybe contains spaces / lowercase -> normalize and retry once
    if (n >= 15 && n <= 42) return validateIBAN(normalize(s));
    return false;
  }
  const c0 = s.charCodeAt(0), c1 = s.charCodeAt(1);
  // country must be letters, check digits must be digits
  if (c0 < 65 || c0 > 90 || c1 < 65 || c1 > 90) return slowOrFalse(s);
  const d2 = s.charCodeAt(2), d3 = s.charCodeAt(3);
  if (d2 < 48 || d2 > 57 || d3 < 48 || d3 > 57) return false;
  const expected = LEN[(c0 << 7) | c1];
  if (expected !== undefined && expected !== n) return slowOrFalse(s);

  let rem = 0;
  // BBAN first: indices 4..n-1, then 0..3
  for (let i = 4; i < n; i++) {
    const code = s.charCodeAt(i);
    if (code > 127) return false;
    const v = VAL[code];
    if (v < 0) return slowOrFalse(s);
    rem = v < 10 ? (rem * 10 + v) % 97 : (rem * 100 + v) % 97;
  }
  for (let i = 0; i < 4; i++) {
    const v = VAL[s.charCodeAt(i)];
    rem = v < 10 ? (rem * 10 + v) % 97 : (rem * 100 + v) % 97;
  }
  return rem === 1;
}

function normalize(s) {
  return s.replace(/[\s-]/g, '').toUpperCase();
}
function slowOrFalse(s) {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 32 || c === 45 || (c >= 97 && c <= 122)) return validateIBAN(normalize(s));
  }
  return false;
}

/** Bulk validate: returns Uint8Array of 1/0, same length as input. */
function validateBulk(list) {
  const out = new Uint8Array(list.length);
  for (let i = 0; i < list.length; i++) out[i] = validateIBAN(list[i]) ? 1 : 0;
  return out;
}

/** Bulk validate, return only the count of valid IBANs (fastest, no alloc). */
function countValid(list) {
  let count = 0;
  for (let i = 0; i < list.length; i++) if (validateIBAN(list[i])) count++;
  return count;
}

module.exports = { validateIBAN, validateBulk, countValid };
