// Draws the Lithophane Studio mark (the same shapes as the in-app logo) into a Windows .ico with 16-256 px images.
// Run by build.js; writes tools/app.ico.
const fs = require('fs'), zlib = require('zlib'), path = require('path');

const PRUS = [22, 50, 92], EDGE = [40, 73, 122], PAPER = [238, 241, 238], MID = [157, 179, 204], DEEP = [46, 90, 143];
// the 22-unit logo: rounded square, a lit disc, its lower half shaded, a darker sliver at the bottom
function colour(x, y, px) {
  const r = 5, cx = Math.min(Math.max(x, r), 22 - r), cy = Math.min(Math.max(y, r), 22 - r);
  const dSq = Math.hypot(x - cx, y - cy) - r; // signed distance to the rounded square
  if (dSq > 0) return null;
  const inDisc = Math.hypot(x - 11, y - 11) <= 6;
  if (inDisc) return y >= 14.5 ? DEEP : y >= 11 ? MID : PAPER;
  return px >= 32 && dSq > -0.6 ? EDGE : PRUS;
}
function raster(size) {
  const ss = 6, out = Buffer.alloc(size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let v = 0; v < ss; v++) for (let u = 0; u < ss; u++) {
      const c = colour((i + (u + 0.5) / ss) / size * 22, (j + (v + 0.5) / ss) / size * 22, size);
      if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
    }
    const k = (j * size + i) * 4, n = ss * ss;
    if (a) { out[k] = r / a; out[k + 1] = g / a; out[k + 2] = b / a; }
    out[k + 3] = Math.round(a / n * 255);
  }
  return out;
}
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4), t = Buffer.from(type), c = Buffer.alloc(4);
  len.writeUInt32BE(data.length); c.writeUInt32BE(crc(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, c]);
}
function png(size) {
  const px = raster(size), rows = Buffer.alloc(size * (size * 4 + 1));
  for (let j = 0; j < size; j++) px.copy(rows, j * (size * 4 + 1) + 1, j * size * 4, (j + 1) * size * 4);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function ico(sizes) {
  const imgs = sizes.map(png), head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let off = head.length;
  sizes.forEach((s, i) => {
    const e = 6 + 16 * i;
    head[e] = s >= 256 ? 0 : s; head[e + 1] = s >= 256 ? 0 : s; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(imgs[i].length, e + 8); head.writeUInt32LE(off, e + 12); off += imgs[i].length;
  });
  return Buffer.concat([head].concat(imgs));
}
module.exports = { ico, png };
if (require.main === module || process.argv.includes('--write')) {
  const out = path.join(__dirname, 'app.ico');
  fs.writeFileSync(out, ico([16, 20, 24, 32, 40, 48, 64, 256]));
  console.log('Wrote ' + out);
}
