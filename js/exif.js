// Minimal EXIF: read the capture date from a JPEG, and write a tiny EXIF
// block (orientation = upright, capture date) into exported JPEGs.

export async function readExifDate(file) {
  try {
    const buf = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (buf.getUint16(0) !== 0xffd8) return null;
    let o = 2;
    while (o + 4 < buf.byteLength) {
      const marker = buf.getUint16(o), len = buf.getUint16(o + 2);
      if (marker === 0xffe1 && buf.getUint32(o + 4) === 0x45786966) return parseTiff(buf, o + 10);
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) break;
      o += 2 + len;
    }
  } catch { /* ignore */ }
  return null;
}

function parseTiff(v, t) {
  const le = v.getUint16(t) === 0x4949;
  const u16 = o => v.getUint16(t + o, le), u32 = o => v.getUint32(t + o, le);
  const readIfd = (off) => {
    const n = u16(off), out = {};
    for (let i = 0; i < n; i++) {
      const e = off + 2 + i * 12;
      out[u16(e)] = { type: u16(e + 2), count: u32(e + 4), value: u32(e + 8) };
    }
    return out;
  };
  const ifd0 = readIfd(u32(4));
  let tag = null;
  if (ifd0[0x8769]) {
    const ex = readIfd(ifd0[0x8769].value);
    tag = ex[0x9003] || ex[0x9004];
  }
  tag = tag || ifd0[0x0132];
  if (!tag) return null;
  let s = '';
  for (let i = 0; i < 19; i++) s += String.fromCharCode(v.getUint8(t + tag.value + i));
  const m = s.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  return isNaN(d) || +m[1] < 1980 ? null : d;
}

// Returns APP1 payload (without marker/length) – "Exif\0\0" + TIFF
export function buildExif(date) {
  const p2 = n => String(n).padStart(2, '0');
  const ds = date
    ? `${date.getFullYear()}:${p2(date.getMonth() + 1)}:${p2(date.getDate())} ${p2(date.getHours())}:${p2(date.getMinutes())}:${p2(date.getSeconds())}\0`
    : null;
  const sw = 'MINILAB\0';
  // layout: header(8) IFD0 @8: n entries
  const n0 = ds ? 3 : 2;
  const ifd0Size = 2 + n0 * 12 + 4;
  const swOff = 8 + ifd0Size;
  const exifOff = swOff + sw.length;
  const exifSize = 2 + 12 + 4;
  const dateOff = exifOff + exifSize;
  const total = ds ? dateOff + ds.length : swOff + sw.length;
  const b = new Uint8Array(6 + total), v = new DataView(b.buffer, 6);
  b.set([0x45, 0x78, 0x69, 0x66, 0, 0]);
  v.setUint16(0, 0x4d4d); v.setUint16(2, 42); v.setUint32(4, 8);
  v.setUint16(8, n0);
  let e = 10;
  const entry = (tag, type, count, value, isShort) => {
    v.setUint16(e, tag); v.setUint16(e + 2, type); v.setUint32(e + 4, count);
    if (isShort) v.setUint16(e + 8, value); else v.setUint32(e + 8, value);
    e += 12;
  };
  entry(0x0112, 3, 1, 1, true);            // Orientation: upright
  entry(0x0131, 2, sw.length, swOff);      // Software
  if (ds) entry(0x8769, 4, 1, exifOff);    // Exif IFD
  v.setUint32(e, 0);
  for (let i = 0; i < sw.length; i++) v.setUint8(swOff + i, sw.charCodeAt(i));
  if (ds) {
    let x = exifOff;
    v.setUint16(x, 1); x += 2;
    v.setUint16(x, 0x9003); v.setUint16(x + 2, 2); v.setUint32(x + 4, ds.length); v.setUint32(x + 8, dateOff); x += 12;
    v.setUint32(x, 0);
    for (let i = 0; i < ds.length; i++) v.setUint8(dateOff + i, ds.charCodeAt(i));
  }
  return b;
}

// Put an APP1 EXIF block right after SOI of a JPEG blob (drops its APP0).
export async function injectExif(blob, app1) {
  const src = new Uint8Array(await blob.arrayBuffer());
  let rest = 2;
  if (src[2] === 0xff && src[3] === 0xe0) rest = 4 + ((src[4] << 8) | src[5]);
  const head = new Uint8Array(4 + app1.length);
  head[0] = 0xff; head[1] = 0xe1; head[2] = (app1.length + 2) >> 8; head[3] = (app1.length + 2) & 255;
  head.set(app1, 4);
  return new Blob([src.subarray(0, 2), head, src.subarray(rest)], { type: 'image/jpeg' });
}
