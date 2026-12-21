// One-time recovery codes: 16 characters of Crockford base32 (80 random
// bits), shown as XXXX-XXXX-XXXX-XXXX. The alphabet leaves out I, L, O and U
// so codes are easy to copy by hand; typing them in any case, with or
// without dashes and spaces, works.

import { randomBytes } from './crypto.js';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const CODE_COUNT = 8;
const LENGTH = 16;

export function generateCode() {
  const bytes = randomBytes(LENGTH);
  let code = '';
  for (const b of bytes) code += ALPHABET[b & 31]; // 256 is a multiple of 32, so no bias
  return formatCode(code);
}

export function generateCodes(n = CODE_COUNT) {
  const codes = new Set();
  while (codes.size < n) codes.add(generateCode());
  return [...codes];
}

/** Uppercase, drop spaces and dashes, and read look-alike letters as digits. */
export function normalizeCode(text) {
  return String(text ?? '')
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

export function formatCode(text) {
  return normalizeCode(text).match(/.{1,4}/g)?.join('-') ?? '';
}

export function looksLikeCode(text) {
  const n = normalizeCode(text);
  return n.length === LENGTH && [...n].every((c) => ALPHABET.includes(c));
}
