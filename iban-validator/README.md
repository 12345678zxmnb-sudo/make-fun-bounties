# Fastest Bulk IBAN Checksum Validator in Node

High-performance IBAN (ISO 13616) mod-97 checksum validation for bulk inputs.
Zero dependencies, no BigInt in the hot path.

## Usage

```js
const { validateIBAN, validateBulk, countValid } = require('./iban');

validateIBAN('GB29NWBK60161331926819');        // true
validateIBAN('GB29 NWBK 6016 1331 9268 19');   // true (normalized)
validateBulk(['DE89370400440532013000', 'bad']); // Uint8Array [1, 0]
countValid(listOfIbans);                          // number valid, no allocation
```

## How it's fast

- **Precomputed lookup table** (`Int8Array(128)`): char code → value
  (digits 0–9, letters A=10…Z=35), `-1` for invalid.
- **Incremental mod-97 in one pass**: digits fold as `rem*10+d`,
  letters fold two decimal digits at once as `rem*100+v`. The remainder
  never exceeds ~9696, so plain number arithmetic is exact — no BigInt,
  no giant intermediate strings.
- **Rearrangement without copying**: iterate indices `4..n-1` then `0..3`
  directly on the original string; no slice/concat/regex.
- **Country length table** indexed by the two country letters packed into
  one integer key, rejecting wrong-length IBANs before the checksum loop.
- **Fast/slow path split**: uppercase, space-free input (the bulk case)
  never touches normalization; spaced/lowercase input falls back to a
  one-time normalize-and-retry.
- `countValid` allocates nothing per item.

## Test & benchmark

```bash
node test.js
```

Covers known-valid IBANs from 10 countries, mutated/invalid cases,
normalization, bulk APIs, then benchmarks 200k mixed IBANs.
