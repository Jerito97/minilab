// Small streaming baseline JPEG encoder (4:4:4).
// Used for big prints: iOS Safari cannot hold canvases over ~16.7 MP,
// so large photos are rendered in strips and encoded here instead.

const ZZ = [0, 1, 5, 6, 14, 15, 27, 28, 2, 4, 7, 13, 16, 26, 29, 42, 3, 8, 12, 17, 25, 30, 41, 43, 9, 11, 18, 24, 31, 40, 44, 53,
  10, 19, 23, 32, 39, 45, 52, 54, 20, 22, 33, 38, 46, 51, 55, 60, 21, 34, 37, 47, 50, 56, 59, 61, 35, 36, 48, 49, 57, 58, 62, 63];
const YQT = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const CQT = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99];

const DC_L_N = [0, 0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
const DC_L_V = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const AC_L_N = [0, 0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d];
const AC_L_V = [
  0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07,
  0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08, 0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0,
  0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28,
  0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49,
  0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69,
  0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89,
  0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7,
  0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5,
  0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2,
  0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8,
  0xf9, 0xfa];
const DC_C_N = [0, 0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0];
const DC_C_V = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const AC_C_N = [0, 0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77];
const AC_C_V = [
  0x00, 0x01, 0x02, 0x03, 0x11, 0x04, 0x05, 0x21, 0x31, 0x06, 0x12, 0x41, 0x51, 0x07, 0x61, 0x71,
  0x13, 0x22, 0x32, 0x81, 0x08, 0x14, 0x42, 0x91, 0xa1, 0xb1, 0xc1, 0x09, 0x23, 0x33, 0x52, 0xf0,
  0x15, 0x62, 0x72, 0xd1, 0x0a, 0x16, 0x24, 0x34, 0xe1, 0x25, 0xf1, 0x17, 0x18, 0x19, 0x1a, 0x26,
  0x27, 0x28, 0x29, 0x2a, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48,
  0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68,
  0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87,
  0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5,
  0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3,
  0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda,
  0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8,
  0xf9, 0xfa];

function huff(nr, vals) {
  const codes = new Int32Array(256), lens = new Uint8Array(256);
  let code = 0, k = 0;
  for (let l = 1; l <= 16; l++) {
    for (let j = 0; j < nr[l]; j++) { codes[vals[k]] = code; lens[vals[k]] = l; k++; code++; }
    code <<= 1;
  }
  return { codes, lens };
}
const HT = {
  dcL: huff(DC_L_N, DC_L_V), acL: huff(AC_L_N, AC_L_V),
  dcC: huff(DC_C_N, DC_C_V), acC: huff(AC_C_N, AC_C_V),
};

const AASF = [1.0, 1.387039845, 1.306562965, 1.175875602, 1.0, 0.785694958, 0.541196100, 0.275899379];

function tables(quality) {
  quality = Math.min(100, Math.max(1, quality));
  const sf = quality < 50 ? Math.floor(5000 / quality) : Math.floor(200 - quality * 2);
  const yt = new Uint8Array(64), ct = new Uint8Array(64); // zigzag order
  for (let i = 0; i < 64; i++) {
    yt[ZZ[i]] = Math.min(255, Math.max(1, Math.floor((YQT[i] * sf + 50) / 100)));
    ct[ZZ[i]] = Math.min(255, Math.max(1, Math.floor((CQT[i] * sf + 50) / 100)));
  }
  const fy = new Float32Array(64), fc = new Float32Array(64);
  for (let r = 0, k = 0; r < 8; r++) for (let c = 0; c < 8; c++, k++) {
    fy[k] = 1 / (yt[ZZ[k]] * AASF[r] * AASF[c] * 8);
    fc[k] = 1 / (ct[ZZ[k]] * AASF[r] * AASF[c] * 8);
  }
  return { yt, ct, fy, fc };
}

function fdct(d) {
  for (let o = 0; o < 64; o += 8) {
    const t0 = d[o] + d[o + 7], t7 = d[o] - d[o + 7], t1 = d[o + 1] + d[o + 6], t6 = d[o + 1] - d[o + 6];
    const t2 = d[o + 2] + d[o + 5], t5 = d[o + 2] - d[o + 5], t3 = d[o + 3] + d[o + 4], t4 = d[o + 3] - d[o + 4];
    let t10 = t0 + t3; const t13 = t0 - t3; let t11 = t1 + t2; let t12 = t1 - t2;
    d[o] = t10 + t11; d[o + 4] = t10 - t11;
    const z1 = (t12 + t13) * 0.707106781; d[o + 2] = t13 + z1; d[o + 6] = t13 - z1;
    t10 = t4 + t5; t11 = t5 + t6; t12 = t6 + t7;
    const z5 = (t10 - t12) * 0.382683433, z2 = 0.5411961 * t10 + z5, z4 = 1.306562965 * t12 + z5, z3 = t11 * 0.707106781;
    const z11 = t7 + z3, z13 = t7 - z3;
    d[o + 5] = z13 + z2; d[o + 3] = z13 - z2; d[o + 1] = z11 + z4; d[o + 7] = z11 - z4;
  }
  for (let o = 0; o < 8; o++) {
    const t0 = d[o] + d[o + 56], t7 = d[o] - d[o + 56], t1 = d[o + 8] + d[o + 48], t6 = d[o + 8] - d[o + 48];
    const t2 = d[o + 16] + d[o + 40], t5 = d[o + 16] - d[o + 40], t3 = d[o + 24] + d[o + 32], t4 = d[o + 24] - d[o + 32];
    let t10 = t0 + t3; const t13 = t0 - t3; let t11 = t1 + t2; let t12 = t1 - t2;
    d[o] = t10 + t11; d[o + 32] = t10 - t11;
    const z1 = (t12 + t13) * 0.707106781; d[o + 16] = t13 + z1; d[o + 48] = t13 - z1;
    t10 = t4 + t5; t11 = t5 + t6; t12 = t6 + t7;
    const z5 = (t10 - t12) * 0.382683433, z2 = 0.5411961 * t10 + z5, z4 = 1.306562965 * t12 + z5, z3 = t11 * 0.707106781;
    const z11 = t7 + z3, z13 = t7 - z3;
    d[o + 40] = z13 + z2; d[o + 24] = z13 - z2; d[o + 8] = z11 + z4; d[o + 56] = z11 - z4;
  }
}

export class JpegEncoder {
  constructor(width, height, quality = 92, app1 = null) {
    this.w = width; this.h = height;
    this.t = tables(quality);
    this.chunks = []; this.buf = new Uint8Array(1 << 20); this.pos = 0;
    this.bitBuf = 0; this.bitCnt = 0;
    this.dc = [0, 0, 0];
    this.blk = new Float32Array(64); this.du = new Int32Array(64);
    this.Y = new Float32Array(width * 8); this.U = new Float32Array(width * 8); this.V = new Float32Array(width * 8);
    this.rowsIn = 0; this.lineBuf = 0; // lines in the current 8-row band
    this._header(app1);
  }
  _byte(b) {
    if (this.pos === this.buf.length) { this.chunks.push(this.buf); this.buf = new Uint8Array(1 << 20); this.pos = 0; }
    this.buf[this.pos++] = b;
  }
  _word(w) { this._byte(w >> 8 & 255); this._byte(w & 255); }
  _bytes(a) { for (let i = 0; i < a.length; i++) this._byte(a[i]); }
  _bits(code, len) {
    this.bitBuf = (this.bitBuf << len) | (code & ((1 << len) - 1));
    this.bitCnt += len;
    while (this.bitCnt >= 8) {
      const b = (this.bitBuf >> (this.bitCnt - 8)) & 255;
      this._byte(b); if (b === 0xff) this._byte(0);
      this.bitCnt -= 8;
    }
    this.bitBuf &= (1 << this.bitCnt) - 1;
  }
  _header(app1) {
    this._word(0xffd8);
    if (app1) { this._word(0xffe1); this._word(app1.length + 2); this._bytes(app1); }
    else { this._word(0xffe0); this._word(16); this._bytes([0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]); }
    this._word(0xffdb); this._word(132);
    this._byte(0); this._bytes(this.t.yt); this._byte(1); this._bytes(this.t.ct);
    this._word(0xffc0); this._word(17); this._byte(8);
    this._word(this.h); this._word(this.w); this._byte(3);
    this._bytes([1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1]);
    this._word(0xffc4); this._word(0x01a2);
    for (const [cls, n, v] of [[0x00, DC_L_N, DC_L_V], [0x10, AC_L_N, AC_L_V], [0x01, DC_C_N, DC_C_V], [0x11, AC_C_N, AC_C_V]]) {
      this._byte(cls); for (let i = 1; i <= 16; i++) this._byte(n[i]); this._bytes(v);
    }
    this._word(0xffda); this._word(12); this._byte(3);
    this._bytes([1, 0, 2, 0x11, 3, 0x11, 0, 0x3f, 0]);
  }
  _put(v, ht, lenPrefix) { // write magnitude category + bits
    const a = v < 0 ? -v : v;
    let cat = 0; for (let x = a; x; x >>= 1) cat++;
    const sym = lenPrefix + cat;
    this._bits(ht.codes[sym], ht.lens[sym]);
    if (cat) this._bits(v < 0 ? v + (1 << cat) - 1 : v, cat);
  }
  _block(ci, fdtbl, dcT, acT) {
    const d = this.blk, du = this.du;
    fdct(d);
    for (let i = 0; i < 64; i++) {
      const q = d[i] * fdtbl[i];
      du[ZZ[i]] = q > 0 ? (q + 0.5) | 0 : (q - 0.5) | 0;
    }
    const diff = du[0] - this.dc[ci]; this.dc[ci] = du[0];
    this._put(diff, dcT, 0);
    let end = 63; while (end > 0 && du[end] === 0) end--;
    for (let i = 1; i <= end; i++) {
      let run = 0;
      while (du[i] === 0) { run++; i++; }
      while (run >= 16) { this._bits(acT.codes[0xf0], acT.lens[0xf0]); run -= 16; }
      this._put(du[i], acT, run << 4);
    }
    if (end !== 63) this._bits(acT.codes[0], acT.lens[0]);
  }
  _flushBand() {
    const W = this.w, n = this.lineBuf;
    for (let r = n; r < 8; r++) { // pad by repeating the last line
      this.Y.copyWithin(r * W, (n - 1) * W, n * W); this.U.copyWithin(r * W, (n - 1) * W, n * W); this.V.copyWithin(r * W, (n - 1) * W, n * W);
    }
    const t = this.t, d = this.blk;
    for (let bx = 0; bx < W; bx += 8) {
      for (const [plane, ci] of [[this.Y, 0], [this.U, 1], [this.V, 2]]) {
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
          const x = Math.min(bx + c, W - 1);
          d[r * 8 + c] = plane[r * W + x];
        }
        if (ci === 0) this._block(0, t.fy, HT.dcL, HT.acL);
        else this._block(ci, t.fc, HT.dcC, HT.acC);
      }
    }
    this.lineBuf = 0;
  }
  // rgba: rows of width*4 bytes, `rows` lines
  addRows(rgba, rows) {
    const W = this.w;
    for (let r = 0; r < rows; r++) {
      const o = this.lineBuf * W;
      for (let x = 0, i = r * W * 4; x < W; x++, i += 4) {
        const R = rgba[i], G = rgba[i + 1], B = rgba[i + 2];
        this.Y[o + x] = 0.299 * R + 0.587 * G + 0.114 * B - 128;
        this.U[o + x] = -0.16874 * R - 0.33126 * G + 0.5 * B;
        this.V[o + x] = 0.5 * R - 0.41869 * G - 0.08131 * B;
      }
      this.lineBuf++; this.rowsIn++;
      if (this.lineBuf === 8) this._flushBand();
    }
  }
  finish() {
    if (this.lineBuf) this._flushBand();
    if (this.bitCnt > 0) this._bits((1 << (8 - this.bitCnt)) - 1, 8 - this.bitCnt);
    this._word(0xffd9);
    this.chunks.push(this.buf.subarray(0, this.pos));
    return new Blob(this.chunks, { type: 'image/jpeg' });
  }
}
