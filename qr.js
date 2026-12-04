// lyricbox - Pure-JS QR Code Generator (Byte mode, ECC-L, Versions 1-4)
// Shared by server.js (Terminal ASCII) and public/connect.html (SVG).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LyricQR = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // GF(256) log/exp tables for Reed-Solomon (poly 0x11d)
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  function gfMul(a, b) {
    return a && b ? EXP[LOG[a] + LOG[b]] : 0;
  }

  function rsGenPoly(ecCount) {
    let g = [1];
    for (let i = 0; i < ecCount; i++) {
      const next = new Array(g.length + 1).fill(0);
      for (let j = 0; j < g.length; j++) {
        next[j] ^= g[j];
        next[j + 1] ^= gfMul(g[j], EXP[i]);
      }
      g = next;
    }
    return g;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGenPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Versions 1..4 (ECC-L): [size, dataBytes, ecBytes, alignPos]
  const SPECS = [
    null,
    { ver: 1, size: 21, data: 19, ec: 7,  align: [] },
    { ver: 2, size: 25, data: 34, ec: 10, align: [18] },
    { ver: 3, size: 29, data: 55, ec: 15, align: [22] },
    { ver: 4, size: 33, data: 80, ec: 20, align: [26] }
  ];

  function encodeMatrix(text) {
    const bytes = [];
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      if (c < 128) bytes.push(c);
      else bytes.push(63);
    }

    let spec = SPECS[4];
    for (let v = 1; v <= 4; v++) {
      if (bytes.length + 2 <= SPECS[v].data) { spec = SPECS[v]; break; }
    }

    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);
    const capBits = spec.data * 8;
    for (let i = 0; i < 4 && bits.length < capBits; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const padBytes = [0xec, 0x11];
    let pi = 0;
    while (bits.length < capBits) {
      pushBits(padBytes[pi++ % 2], 8);
    }

    const data = new Uint8Array(spec.data);
    for (let i = 0; i < spec.data; i++) {
      let val = 0;
      for (let b = 0; b < 8; b++) val = (val << 1) | bits[i * 8 + b];
      data[i] = val;
    }

    const ec = rsEncode(data, spec.ec);
    const allBytes = new Uint8Array(spec.data + spec.ec);
    allBytes.set(data);
    allBytes.set(ec, spec.data);

    const N = spec.size;
    const mat = Array.from({ length: N }, () => new Int8Array(N).fill(-1));
    const fixed = Array.from({ length: N }, () => new Uint8Array(N));

    const setMod = (r, c, v, isFixed) => {
      if (r < 0 || c < 0 || r >= N || c >= N) return;
      mat[r][c] = v;
      if (isFixed) fixed[r][c] = 1;
    };

    const placeFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const inB = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const v = inB && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)) ? 1 : 0;
          setMod(r0 + r, c0 + c, v, true);
        }
      }
    };
    placeFinder(0, 0);
    placeFinder(0, N - 7);
    placeFinder(N - 7, 0);

    for (let i = 8; i < N - 8; i++) {
      setMod(6, i, i % 2 === 0 ? 1 : 0, true);
      setMod(i, 6, i % 2 === 0 ? 1 : 0, true);
    }
    setMod(N - 8, 8, 1, true);

    for (const pos of spec.align) {
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          const v = (Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)) ? 1 : 0;
          setMod(pos + r, pos + c, v, true);
        }
      }
    }

    // Reserve format info
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        if (!fixed[8][i]) setMod(8, i, 0, true);
        if (!fixed[i][8]) setMod(i, 8, 0, true);
      }
    }
    for (let i = 0; i < 8; i++) {
      if (!fixed[8][N - 1 - i]) setMod(8, N - 1 - i, 0, true);
      if (!fixed[N - 1 - i][8]) setMod(N - 1 - i, 8, 0, true);
    }

    // Place data bits (mask 0: (r + c) % 2 === 0)
    let bitIdx = 0;
    const totalBits = allBytes.length * 8;
    let up = true;
    for (let col = N - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < N; step++) {
        const r = up ? N - 1 - step : step;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (fixed[r][c]) continue;
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (allBytes[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          if ((r + c) % 2 === 0) bit ^= 1; // Mask pattern 0
          mat[r][c] = bit;
        }
      }
      up = !up;
    }

    // Format info for ECC-L (01) + Mask 0 (000) -> 0x77c4 (15 bits)
    const fmt = 0x77c4;
    for (let i = 0; i < 6; i++) setMod(8, i, (fmt >> (14 - i)) & 1, true);
    setMod(8, 7, (fmt >> 8) & 1, true);
    setMod(8, 8, (fmt >> 7) & 1, true);
    setMod(7, 8, (fmt >> 6) & 1, true);
    for (let i = 0; i < 6; i++) setMod(5 - i, 8, (fmt >> (5 - i)) & 1, true);

    for (let i = 0; i < 8; i++) setMod(8, N - 1 - i, (fmt >> i) & 1, true);
    for (let i = 0; i < 7; i++) setMod(N - 1 - i, 8, (fmt >> (14 - i)) & 1, true);

    return mat;
  }

  function toASCII(text) {
    const m = encodeMatrix(text);
    const N = m.length;
    const lines = [];
    const pad = '  '.repeat(N + 2);
    lines.push(pad);
    for (let r = 0; r < N; r += 2) {
      let row = '  ';
      for (let c = 0; c < N; c++) {
        const top = m[r][c] === 1;
        const bot = (r + 1 < N) ? m[r + 1][c] === 1 : false;
        row += top && bot ? '██' : top ? '▀▀' : bot ? '▄▄' : '  ';
      }
      lines.push(row + '  ');
    }
    return lines.join('\n');
  }

  function toSVG(text) {
    const m = encodeMatrix(text);
    const N = m.length;
    let d = '';
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (m[r][c] === 1) d += `M${c},${r}h1v1h-1z`;
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 ${N + 4} ${N + 4}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${N + 4}" height="${N + 4}" fill="#ffffff"/><path d="${d}" fill="#000000"/></svg>`;
  }

  return { encodeMatrix, toASCII, toSVG };
});
