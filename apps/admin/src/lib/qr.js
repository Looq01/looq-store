/**
 * Tiny self-contained QR Code encoder (ISO 18004): byte mode, error correction level L, versions 1-10
 * (up to 271 bytes). Enough for short links such as a Telegram deep link. No dependencies.
 * `qrMatrix(text)` -> boolean[][] (true = dark module) without the quiet zone, or null when the text is too long.
 */

/* version -> [ecc codewords per block, [blockCount, dataCodewords][]] (level L) */
const L_TABLE = [
  null,
  [7, [[1, 19]]],
  [10, [[1, 34]]],
  [15, [[1, 55]]],
  [20, [[1, 80]]],
  [26, [[1, 108]]],
  [18, [[2, 68]]],
  [20, [[2, 78]]],
  [24, [[2, 97]]],
  [30, [[2, 116]]],
  [18, [[2, 68], [2, 69]]],
];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

/* ---- GF(256) + Reed-Solomon ---- */
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();
const gmul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

function rsGenerator(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gmul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly; // highest degree first, leading coefficient 1
}

function rsRemainder(data, degree) {
  const gen = rsGenerator(degree);
  const rem = new Array(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem.shift();
    rem.push(0);
    if (factor !== 0) for (let i = 0; i < degree; i++) rem[i] ^= gmul(gen[i + 1], factor);
  }
  return rem;
}

/* ---- data encoding ---- */
const utf8 = (s) => Array.from(new TextEncoder().encode(s));

function dataCapacity(version) {
  const [, blocks] = L_TABLE[version];
  return blocks.reduce((n, [count, data]) => n + count * data, 0);
}

function buildCodewords(bytes, version) {
  const capacity = dataCapacity(version);
  const bits = [];
  const push = (value, len) => { for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  push(0b0100, 4); // byte mode
  push(bytes.length, version <= 9 ? 8 : 16);
  bytes.forEach((b) => push(b, 8));
  const totalBits = capacity * 8;
  push(0, Math.min(4, totalBits - bits.length)); // terminator
  while (bits.length % 8) bits.push(0);
  const out = [];
  for (let i = 0; i < bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let pad = 0xec; out.length < capacity; pad ^= 0xec ^ 0x11) out.push(pad);

  // split into blocks, add ECC, interleave
  const [eccLen, groups] = L_TABLE[version];
  const dataBlocks = [];
  let pos = 0;
  groups.forEach(([count, size]) => { for (let i = 0; i < count; i++) { dataBlocks.push(out.slice(pos, pos + size)); pos += size; } });
  const eccBlocks = dataBlocks.map((b) => rsRemainder(b, eccLen));
  const result = [];
  const maxData = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxData; i++) dataBlocks.forEach((b) => { if (i < b.length) result.push(b[i]); });
  for (let i = 0; i < eccLen; i++) eccBlocks.forEach((b) => result.push(b[i]));
  return result;
}

/* ---- BCH helpers ---- */
function formatBits(mask) {
  const data = (0b01 << 3) | mask; // level L = 01
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}
function versionBits(version) {
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  return (version << 12) | rem;
}

/* ---- matrix construction ---- */
function makeBase(version) {
  const size = version * 4 + 17;
  const mod = Array.from({ length: size }, () => new Array(size).fill(false));
  const fn = Array.from({ length: size }, () => new Array(size).fill(false)); // function-pattern mask
  const set = (x, y, dark) => { mod[y][x] = dark; fn[y][x] = true; };

  const finder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx; const y = cy + dy;
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      set(x, y, d !== 2 && d !== 4);
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);

  for (let i = 8; i < size - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); } // timing

  const pos = ALIGN[version];
  pos.forEach((cy, i) => pos.forEach((cx, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));

  // reserve format areas (drawn later) + dark module
  for (let i = 0; i < 9; i++) { fn[8][i] = true; fn[i][8] = true; }
  for (let i = 0; i < 8; i++) { fn[8][size - 1 - i] = true; fn[size - 1 - i][8] = true; }
  set(8, size - 8, true);

  if (version >= 7) {
    const v = versionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = ((v >>> i) & 1) === 1;
      const a = Math.floor(i / 3); const b = (i % 3) + size - 11;
      set(b, a, bit); set(a, b, bit);
    }
  }
  return { size, mod, fn, set };
}

const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x, y) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function placeData(base, codewords) {
  const { size, mod, fn } = base;
  const bits = [];
  codewords.forEach((c) => { for (let i = 7; i >= 0; i--) bits.push((c >>> i) & 1); });
  let k = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let n = 0; n < size; n++) {
      const y = upward ? size - 1 - n : n;
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        if (fn[y][x]) continue;
        mod[y][x] = k < bits.length ? bits[k] === 1 : false;
        k++;
      }
    }
    upward = !upward;
  }
}

function applyMask(base, mask) {
  const { size, mod, fn } = base;
  const out = mod.map((row) => row.slice());
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && MASKS[mask](x, y)) out[y][x] = !out[y][x];
  // format information (two copies)
  const f = formatBits(mask);
  const bit = (i) => ((f >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) out[i][8] = bit(i);
  out[7][8] = bit(6); out[8][8] = bit(7); out[8][7] = bit(8);
  for (let i = 9; i < 15; i++) out[8][14 - i] = bit(i);
  for (let i = 0; i < 8; i++) out[8][size - 1 - i] = bit(i);
  for (let i = 8; i < 15; i++) out[size - 15 + i][8] = bit(i);
  out[size - 8][8] = true;
  return out;
}

function penalty(m) {
  const n = m.length;
  let score = 0;
  const runScore = (get) => {
    for (let a = 0; a < n; a++) {
      let run = 1;
      for (let b = 1; b < n; b++) {
        if (get(a, b) === get(a, b - 1)) run++;
        else { if (run >= 5) score += run - 2; run = 1; }
      }
      if (run >= 5) score += run - 2;
    }
  };
  runScore((y, x) => m[y][x]);
  runScore((x, y) => m[y][x]);
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
    const c = m[y][x];
    if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) score += 3;
  }
  const pat = [true, false, true, true, true, false, true];
  const finderLike = (get) => {
    for (let a = 0; a < n; a++) for (let b = 0; b + 6 < n; b++) {
      if (!pat.every((v, i) => get(a, b + i) === v)) continue;
      const before = [1, 2, 3, 4].every((i) => b - i >= 0 && !get(a, b - i));
      const after = [7, 8, 9, 10].every((i) => b + i < n && !get(a, b + i));
      if (before || after) score += 40;
    }
  };
  finderLike((y, x) => m[y][x]);
  finderLike((x, y) => m[y][x]);
  let dark = 0;
  m.forEach((r) => r.forEach((v) => { if (v) dark++; }));
  score += Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
  return score;
}

export function qrMatrix(text) {
  const bytes = utf8(String(text));
  let version = 0;
  for (let v = 1; v <= 10; v++) {
    const headerBits = 4 + (v <= 9 ? 8 : 16);
    if (Math.ceil((headerBits + bytes.length * 8) / 8) <= dataCapacity(v)) { version = v; break; }
  }
  if (!version) return null;
  const base = makeBase(version);
  placeData(base, buildCodewords(bytes, version));
  let best = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const m = applyMask(base, mask);
    const s = penalty(m);
    if (s < bestScore) { bestScore = s; best = m; }
  }
  return best;
}

/** SVG path data (one rect per horizontal run of dark modules) for a matrix, with `quiet` modules of margin. */
export function qrPath(matrix, quiet = 4) {
  const parts = [];
  matrix.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) { x++; continue; }
      let end = x;
      while (end < row.length && row[end]) end++;
      parts.push(`M${x + quiet} ${y + quiet}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  });
  return parts.join("");
}
