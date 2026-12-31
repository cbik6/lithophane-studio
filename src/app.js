/* Lithophane Studio app: settings, photos, builds, export, projects. */
(function () {
'use strict';
const E = window.LSEngine;
const $ = (s, r) => (r || document).querySelector(s);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const fmt = (v, step) => { const d = step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3; return (+v).toFixed(d); };
const n0 = v => Math.round(v).toLocaleString();

/* ---------- icons (authored, 1.5 stroke) ---------- */
const IC = window.LSIcons;
const ic = (n, cls) => '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>';

/* ---------- settings schema ---------- */
const num = (k, l, u, min, max, step, d, extra) => Object.assign({ k, l, u, min, max, step, d, t: 'num' }, extra || {});
const sel = (k, l, opts, d, extra) => Object.assign({ k, l, opts, d, t: 'sel' }, extra || {});
const bool = (k, l, d, extra) => Object.assign({ k, l, d, t: 'bool' }, extra || {});
const surface = (res, prev) => [
  num('minT', 'Minimum thickness', 'mm', 0.05, 2, 0.01, 0.8),
  num('maxT', 'Maximum thickness', 'mm', 0.81, 5, 0.01, 2.8),
  sel('curve', 'Thickness curve', [['linear', 'Linear'], ['light', 'Light-corrected']], 'linear', { hint: 'Light-corrected sets each thickness so the light coming through matches the photo, which keeps midtones from going muddy.' })
].concat([num('res', 'Resolution', 'mm/px', 0.05, 0.5, 0.01, res)]);
// "Size to the photos": on, the whole photo is used and one size follows
// it; off, you set that size and the photo is cropped to fit
const fitPhotos = what => bool('cropFree', 'Size to the photo' + (what === 'diameter' ? 's' : ''), true, { hint: 'On: the ' + what + ' follows the photo' + (what === 'diameter' ? 's' : '') + ', so the whole picture is used. Off: set the ' + what + ' yourself; the photo is cropped to fit.' });
const framed = p => p.frame !== 'none';

const GENS = {
  lamp: {
    name: 'Curved lamp', sub: 'Cylinder, arc or cone', icon: 'lamp',
    tabs: [['photos', 'Photos'], ['shape', 'Shape'], ['extras', 'Lid & base'], ['export', 'Export']],
    surface: surface(0.25, 0.6),
    sections: [
      { tab: 'shape', title: 'Size', fields: [
        num('height', 'Height', 'mm', 25, 500, 0.1, 127, { hint: 'The whole print, top to bottom, frame and base included.' }),
        num('angle', 'Curve', '°', 30, 360, 1, 120, { hint: 'How far round it wraps: 180° is half a circle, 360° a full cylinder.' }),
        fitPhotos('diameter'),
        num('diameter', 'Diameter', 'mm', 20, 600, 0.1, 186)
      ] },
      { tab: 'shape', title: 'Frame', fields: [
        sel('frame', 'Framed sides', [['frame', 'All four sides'], ['tb', 'Top and bottom only'], ['none', 'No frame']], 'frame'),
        num('frameH', 'Frame width', 'mm', 3, 30, 0.25, 10, { show: framed, hint: 'How wide the frame is, the same on every side. The picture starts this far in from each edge.' }),
        num('frameT', 'Frame thickness', 'mm', 1, 20, 0.25, 7, { show: framed, hint: 'From the back of the lamp to the front of the frame.' }),
        num('overhang', 'Overhang angle', '°', 30, 89.9, 1, 45, { show: framed, hint: 'The slope from the frame down to the picture. 45° prints without supports.' })
      ] },
      { tab: 'shape', title: 'Photos', fields: [
        num('sides', 'Photos side by side', '', 1, 5, 1, 1, { hint: 'Up to five, or four with a top lithophane.' }),
        num('borderW', 'Picture spacing', 'mm', 0, 20, 0.5, 3, { show: p => p.sides > 1 || p.angle >= 359.5, hint: 'The strip between photos, printed at the maximum thickness.' })
      ] },
      { tab: 'shape', title: 'Taper and waves', fields: [
        num('taper', 'Taper', 'mm', -200, 200, 0.5, 0, { hint: 'Top diameter minus bottom diameter. Below 0 the top is narrower.' }),
        num('waveN', 'Waves', '', 0, 10, 1, 0, { hint: 'Waves run up the height: 1 bulges the middle, 2 makes an S.' }),
        num('waveSize', 'Wave size', 'mm', -50, 50, 0.1, 0, { show: p => p.waveN > 0 })
      ] },
      { tab: 'extras', title: 'Top lithophane', fields: [
        bool('topDisc', 'Include top lithophane', false, { hint: 'A round lithophane that drops into a ledge in the top frame. Add its photo in the Top slot.' }),
        num('topClr', 'Top lithophane clearance', 'mm', 0.1, 3, 0.05, 0.4, { show: p => p.topDisc })
      ] },
      { tab: 'extras', title: 'Base', fields: [
        bool('base', 'Include base', false, { hint: 'A round base printed in one piece with the lamp. It counts in the height.' }),
        num('baseT', 'Base thickness', 'mm', 2, 50, 0.1, 8, { show: p => p.base }),
        bool('dowel', 'Center dowel', true, { show: p => p.base }),
        num('dowelD', 'Dowel diameter', 'mm', 0, 100, 0.1, 12, { show: p => p.base && p.dowel }),
        num('dowelH', 'Dowel height', 'mm', 0, 100, 0.1, 35, { show: p => p.base && p.dowel }),
        num('wireD', 'Wire hole diameter', 'mm', 0, 25, 0.1, 3, { show: p => p.base }),
        bool('cavity', 'Battery cavity', true, { show: p => p.base }),
        num('pocketD', 'Pocket diameter', 'mm', 1, 98, 0.1, 60, { show: p => p.base && p.cavity }),
        num('pocketDepth', 'Pocket depth', 'mm', 1, 50, 0.1, 8, { show: p => p.base && p.cavity }),
        num('lipID', 'Bottom lip inner diameter', 'mm', 0.1, 59, 0.1, 56, { show: p => p.base && p.cavity }),
        num('lipT', 'Retaining lip thickness', 'mm', 0.5, 10, 0.1, 2, { show: p => p.base && p.cavity })
      ] }
    ]
  },
  box: {
    name: 'Light box', sub: 'Four or five lit sides', icon: 'box',
    tabs: [['photos', 'Photos'], ['shape', 'Box'], ['export', 'Export']],
    surface: surface(0.25, 0.5),
    sections: [
      { tab: 'shape', title: 'Box', fields: [
        sel('type', 'Box type', [['back', 'Four sided · light on back'], ['battery', 'Five sided · battery light'], ['tunnel', 'Five sided · cable tunnel']], 'back'),
        num('width', 'Width', 'mm', 30, 300, 1, 120),
        num('depth', 'Depth', 'mm', 30, 300, 1, 120),
        num('height', 'Height', 'mm', 30, 300, 1, 120),
        num('frame', 'Frame size', 'mm', 3, 20, 0.25, 12),
        num('overhang', 'Overhang angle', '°', 15, 89.5, 1, 60)
      ] },
      { tab: 'shape', title: 'Light', show: p => p.type !== 'battery', fields: [
        num('bulbD', 'Light bulb diameter', 'mm', 5, 100, 1, 36, { show: p => p.type === 'back' }),
        num('bulbL', 'Light bulb length', 'mm', 1, 200, 1, 100, { show: p => p.type === 'back' }),
        num('socketOD', 'Socket outer diameter', 'mm', 10, 100, 0.1, 38.5, { show: p => p.type === 'back' }),
        num('lightBaseD', 'Light base diameter', 'mm', 10, 200, 0.1, 98.75, { show: p => p.type === 'tunnel' }),
        num('cableD', 'Cable hole size', 'mm', 1, 10, 0.1, 6, { show: p => p.type === 'tunnel' })
      ] },
      { tab: 'shape', title: 'Fit', fields: [
        num('lithoClr', 'Lithophane clearance', 'mm', 0.1, 3, 0.025, 0.375, { show: p => p.type === 'tunnel', hint: 'Gap in the slots the side panels slide into.' }),
        num('topClr', 'Top lithophane clearance', 'mm', 0.1, 3, 0.1, 0.5),
        num('minPost', 'Minimum post size', 'mm', 0.01, 10, 0.1, 4, { show: p => p.type === 'tunnel' }),
        num('alignClr', 'Box alignment clearance', 'mm', 0.01, 1, 0.01, 0.25, { show: p => p.type === 'tunnel' })
      ] }
    ]
  },
  tree: {
    name: 'Christmas tree', sub: 'Tea light, hanger or box', icon: 'tree',
    tabs: [['photos', 'Photo'], ['shape', 'Tree'], ['extras', 'Light'], ['export', 'Export']],
    surface: surface(0.15, 0.5),
    sections: [
      { tab: 'shape', title: 'Tree', fields: [
        fitPhotos('height'),
        num('width', 'Width', 'mm', 40, 300, 0.1, 110),
        num('height', 'Height', 'mm', 60, 400, 0.1, 140),
        num('frameW', 'Frame size', 'mm', 2, 20, 0.1, 7, { hint: 'How wide the frame is around the tree, and how deep the lip the picture sits in.' }),
        num('overhang', 'Overhang angle', '°', 30, 89.9, 1, 45)
      ] },
      { tab: 'shape', title: 'Hanging', fields: [
        bool('topHole', 'Hole at the top', false, { hint: 'Through the knob at the top, for hanging the tree from a branch. A third of the frame size across.' })
      ] },
      { tab: 'extras', title: 'Light source', fields: [
        sel('iface', 'Interface', [['none', 'None'], ['tea', 'Tea light fixture'], ['box', 'Box']], 'none'),
        num('teaD', 'Tea light diameter', 'mm', 20, 80, 0.1, 40, { show: p => p.iface === 'tea' })
      ] },
      { tab: 'extras', title: 'Classic options', show: p => p.iface === 'none', fields: [
        bool('clamp', 'Circular light clamp', false),
        num('clampID', 'Light clamp inner diameter', 'mm', 20, 60, 0.1, 28.5, { show: p => p.clamp, hint: 'About 0.5 mm less than your tea light, so it grips.' }),
        bool('reflector', 'Light reflector', false, { show: p => p.clamp })
      ] },
      { tab: 'extras', title: 'Box', show: p => p.iface === 'box', fields: [
        num('rearDepth', 'Box rear depth', 'mm', 16.1, 100, 1, 20),
        num('wallT', 'Box wall thickness', 'mm', 1.2, 5, 0.1, 2.4),
        num('pressClr', 'Press fit clearance', 'mm', -0.5, 1, 0.05, 0.3),
        num('boxClr', 'Box fit clearance', 'mm', 0.15, 1, 0.05, 0.5)
      ] },
      { tab: 'extras', title: 'Stand', show: p => p.iface === 'box', fields: [
        sel('stand', 'Back stand', [['none', 'None'], ['hinge', 'Bottom stand']], 'hinge'),
        num('angle', 'Box angle above table', '°', 10, 80, 1, 60, { show: p => p.stand !== 'none' }),
        num('standT', 'Back stand thickness', 'mm', 2, 10, 0.2, 4, { show: p => p.stand !== 'none' }),
        bool('extendStand', 'Extend desk stand', false, { show: p => p.stand !== 'none' })
      ] },
      { tab: 'extras', title: 'Inside the box', show: p => p.iface === 'box', fields: [
        bool('pegs', 'Peg array', true, { hint: 'Pegs to wind a string of LEDs around.' }),
        num('pegCols', 'Peg columns', '', 1, 10, 1, 2, { show: p => p.pegs }),
        num('pegRows', 'Peg rows', '', 1, 10, 1, 3, { show: p => p.pegs }),
        num('pegD', 'Peg diameter', 'mm', 1, 20, 0.5, 4, { show: p => p.pegs }),
        num('pegH', 'Peg height', 'mm', 0.1, 17.6, 0.5, 10, { show: p => p.pegs }),
        bool('diffuser', 'Light diffuser', true),
        num('diffT', 'Light diffuser thickness', 'mm', 0.1, 5, 0.05, 0.2, { show: p => p.diffuser }),
        bool('cableHoles', 'Rear power cable holes', true),
        num('cableD', 'Power cable hole size', 'mm', 2, 20, 0.5, 5, { show: p => p.cableHoles }),
        num('cableCount', 'Power cable hole count', '', 1, 2, 1, 2, { show: p => p.cableHoles })
      ] }
    ]
  }
};
function allFields(g) { const f = GENS[g].surface.slice(); for (const s of GENS[g].sections) f.push(...s.fields); return f; }
function defaults(g) { const p = {}; for (const f of allFields(g)) p[f.k] = f.d; return p; }

/* ---------- state ---------- */
const S = {
  gen: 'lamp', name: 'Untitled lithophane',
  params: { lamp: defaults('lamp'), box: defaults('box'), tree: defaults('tree') },
  tone: { lamp: tone0(), box: tone0(), tree: tone0() },
  photos: { lamp: {}, box: {}, tree: {} },
  tab: { lamp: 'photos', box: 'photos', tree: 'photos' },
  slot: { lamp: null, box: null, tree: null },
  hidden: { lamp: {}, box: {}, tree: {} },
  skip: { lamp: {}, box: {}, tree: {} },
  fmt: '3mf', mode: 0, explode: false, outlines: true
};
function tone0() { return { invert: false, contrast: 0, brightness: 0 }; }
const P = () => S.params[S.gen];

/* ---------- photos ---------- */
const MAXPX = 2400;
function loadImageFile(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That file is not an image this browser can read.')); };
    img.src = url;
  });
}
function loadDataURL(src) { return new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => rej(new Error('A saved photo could not be read.')); img.src = src; }); }
function toCanvas(img) {
  const s = Math.min(1, MAXPX / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round((img.naturalWidth || img.width) * s)); c.height = Math.max(1, Math.round((img.naturalHeight || img.height) * s));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
}
function photoFrom(canvas, name, crop) {
  return { src: canvas, name, crop: crop || { cx: 0.5, cy: 0.5, zoom: 1, rot: 0, flip: false }, rotCache: null, ver: 1 };
}
function rotated(ph) {
  const r = ((ph.crop.rot % 4) + 4) % 4;
  if (!r) return ph.src;
  if (ph.rotCache && ph.rotCache.r === r) return ph.rotCache.c;
  const s = ph.src, c = document.createElement('canvas'); c.width = r % 2 ? s.height : s.width; c.height = r % 2 ? s.width : s.height;
  const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(r * Math.PI / 2); x.drawImage(s, -s.width / 2, -s.height / 2);
  ph.rotCache = { r, c }; return c;
}
/* crop rectangle in rotated-image pixels, locked to the slot's aspect */
function cropRect(ph, aspect) {
  const im = rotated(ph), iw = im.width, ih = im.height;
  let cw, ch; if (iw / ih > aspect) { ch = ih; cw = ih * aspect; } else { cw = iw; ch = iw / aspect; }
  cw /= ph.crop.zoom; ch /= ph.crop.zoom;
  const cx = clamp(ph.crop.cx * iw, cw / 2, iw - cw / 2), cy = clamp(ph.crop.cy * ih, ch / 2, ih - ch / 2);
  return { im, x: cx - cw / 2, y: cy - ch / 2, w: cw, h: ch };
}
const scratch = document.createElement('canvas'), sctx = scratch.getContext('2d', { willReadFrequently: true });
function sampleSlot(ph, slot, cols, rows) {
  const r = cropRect(ph, slot.w / slot.h);
  scratch.width = cols; scratch.height = rows;
  sctx.save(); sctx.imageSmoothingQuality = 'high';
  if (ph.crop.flip) { sctx.translate(cols, 0); sctx.scale(-1, 1); }
  sctx.drawImage(r.im, r.x, r.y, r.w, r.h, 0, 0, cols, rows); sctx.restore();
  return sctx.getImageData(0, 0, cols, rows).data;
}
function toneFn(t) {
  const c = clamp(+t.contrast || 0, -1, 1), b = clamp(+t.brightness || 0, -1, 1), inv = !!t.invert;
  if (Math.abs(c) < 1e-6 && Math.abs(b) < 1e-6 && !inv) return L => L;
  return L => {
    const g = Math.round(clamp((L * 255 + b * 255 - 126) * (c + 1) + 126, 0, 255));
    return (inv ? 255 - g : g) / 255;
  };
}
function lumGrid(ph, slot, res, cap) {
  const cols = clamp(Math.floor(slot.w / res), 2, cap), rows = clamp(Math.floor(slot.h / res), 2, cap);
  const d = sampleSlot(ph, slot, cols, rows), tf = toneFn(S.tone[S.gen]), out = new Float32Array(cols * rows);
  for (let i = 0, k = 0; i < out.length; i++, k += 4) out[i] = tf((d[k] * 0.299 + d[k + 1] * 0.587 + d[k + 2] * 0.114) / 255);
  return { w: cols, h: rows, data: out };
}
/* With "Size to the photos" on (the default), the whole picture is used:
   the curved lamp's diameter follows its photos at the height you set, side photos taking widths in proportion
   to their shapes, and the tree's height follows its photo. Off, that size is yours and each photo is cropped
   to the lithophane's shape. The light box keeps fixed panels and crops. */
function photoAspect(ph) { const im = rotated(ph); return im.width / im.height; }
function sideAspects(g) {
  const p = S.params[g], ph = S.photos[g];
  if (!p.cropFree) return null;
  if (g === 'tree') return ph.tree ? [photoAspect(ph.tree)] : null;
  if (g !== 'lamp') return null;
  const n = Math.max(1, Math.min(p.topDisc ? 4 : 5, p.sides | 0)), a = [];
  for (let k = 1; k <= n; k++) a.push(ph['side' + k] ? photoAspect(ph['side' + k]) : 0);
  const got = a.filter(x => x > 0); if (!got.length) return null;
  const avg = got.reduce((t, x) => t + x, 0) / got.length;
  return a.map(x => x || avg);
}
// the size that follows the photos: { k: setting, v: value }, or null when it is yours to set
function derived(g) {
  const p = S.params[g], a = sideAspects(g); if (!a) return null;
  if (g === 'lamp') return { k: 'diameter', v: clamp(E.G.lamp.fitDiameter(p, a), 20, 600) };
  const F = clamp(p.frameW, 2, 20), iw = Math.max(p.width - 2 * F, 0.001);
  return { k: 'height', v: clamp(iw / Math.min(a[0], 1.25) + 2.6 * F, Math.max(60, iw / 1.25 + 2.6 * F), 400) };
}
function syncDerived(g) {
  const d = derived(g); if (!d) return;
  const v = Math.round(d.v * 1000) / 1000, p = S.params[g];
  if (Math.abs(p[d.k] - v) < 1e-6) return;
  p[d.k] = v;
  const i = g === S.gen && $('#n-' + d.k);
  if (i) { i.value = fmt(v, 0.1); const r = i.closest('.f').querySelector('input[type=range]'); if (r) r.value = v; }
}
const prevRes = p => Math.max(p.res * 1.5, 0.3);
// the settings as the engine sees them: size from the photos, preview resolution, side photo shapes
function spec(g) { syncDerived(g); return Object.assign({}, S.params[g], { previewRes: prevRes(S.params[g]), slotAspects: sideAspects(g) }); }
/* settings saved before the curved lamp took one diameter and a taper, counted its height without the base and
   its frame height without the slope: carried over so the print comes out the same */
function upgrade(g, q) {
  if (g !== 'lamp' || !q || q.topD === undefined || q.diameter !== undefined) return q;
  const d = Object.assign(defaults('lamp'), q), o = Object.assign({}, q);
  o.diameter = (d.topD + d.botD) / 2; o.taper = d.topD - d.botD;
  if (d.frame !== 'none') o.frameH = Math.min(30, d.frameH + Math.max(0, Math.max(d.frameT, d.maxT) - d.maxT) / Math.tan(clamp(d.overhang, 5, 89.9) * Math.PI / 180));
  if (d.base) { const cav = !!d.cavity, Hb = cav ? Math.max(d.baseT, d.lipT + d.pocketDepth + (d.dowel ? 2 : 0)) : d.baseT; o.height = d.height + Hb - Math.max(d.frame === 'none' ? 0 : d.frameH, 0.3); }
  delete o.topD; delete o.botD; delete o.borderT;
  return o;
}
function slotsNow() { return E.G[S.gen].slots(spec(S.gen)); }
function imgsFor(res, cap) {
  const out = {}, ph = S.photos[S.gen];
  for (const s of slotsNow()) if (ph[s.id]) out[s.id] = lumGrid(ph[s.id], s, res, cap);
  return out;
}

/* ---------- worker ---------- */
const WORKER_MAIN = `
self.onmessage = async (e) => {
  const d = e.data;
  try {
    if (d.type === 'preview') {
      const r = LSEngine.buildPreview(d.gen, d.p, d.imgs, d.res, d.texRes), tr = [];
      for (const p of r.parts) { tr.push(p.pos.buffer, p.nrm.buffer, p.th.buffer, p.uv.buffer); if (p.tex) tr.push(p.tex.px.buffer); }
      self.postMessage({ type: 'preview', id: d.id, gen: d.gen, warn: r.warn, parts: r.parts }, tr);
    } else if (d.type === 'export') {
      const r = await LSEngine.buildExport(d.gen, d.p, d.imgs, d.res, d.fmt, d.name, d.only);
      self.postMessage({ type: 'export', id: d.id, file: r.file, mime: r.mime, data: r.data, count: r.count });
    }
  } catch (err) { self.postMessage({ type: 'error', id: d.id, job: d.type, message: String(err && err.message || err) }); }
};`;
let worker = null;
const pending = new Map();
let jobId = 0;
try {
  const src = $('#engine').textContent + '\n' + WORKER_MAIN;
  worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  worker.onmessage = e => { const d = e.data, cb = pending.get(d.id); if (cb) { pending.delete(d.id); d.type === 'error' ? cb.rej(new Error(d.message)) : cb.res(d); } };
  worker.onerror = () => { worker = null; for (const [, cb] of pending) cb.rej(new Error('worker')); pending.clear(); };
} catch (e) { worker = null; }
function run(job) {
  job.id = ++jobId;
  if (worker) return new Promise((res, rej) => { pending.set(job.id, { res, rej }); worker.postMessage(job); });
  // no worker (rare): build on this thread
  return new Promise((res, rej) => setTimeout(async () => {
    try {
      if (job.type === 'preview') { const r = E.buildPreview(job.gen, job.p, job.imgs, job.res, job.texRes); res({ type: 'preview', id: job.id, gen: job.gen, warn: r.warn, parts: r.parts }); }
      else { const r = await E.buildExport(job.gen, job.p, job.imgs, job.res, job.fmt, job.name, job.only); res(Object.assign({ type: 'export', id: job.id }, r)); }
    } catch (err) { rej(err); }
  }, 16));
}

/* ---------- build scheduling ---------- */
let viewer = null, last = null, busy = false, again = false, bTimer = 0, lastGen = null;
function schedule(delay) { clearTimeout(bTimer); bTimer = setTimeout(build, delay === undefined ? 140 : delay); setStatus('busy'); }
async function build() {
  if (busy) { again = true; return; }
  busy = true; again = false;
  const gen = S.gen, p = spec(gen);
  setStatus('busy');
  try {
    const texRes = Math.min(p.res, p.previewRes);
    const r = await run({ type: 'preview', gen, p, imgs: imgsFor(texRes, 4000), res: p.previewRes, texRes });
    if (gen === S.gen) {
      last = r;
      for (const pt of r.parts) { const h = S.hidden[gen][pt.group || pt.id]; if (h !== undefined) pt.hidden = h; }
      viewer && viewer.setParts(r.parts, lastGen === gen);
      if (viewer) viewer.minT = p.minT;
      lastGen = gen;
      renderParts(); setStatus('ok');
      if (S.tab[S.gen] === 'export') renderTab();
    }
  } catch (err) { setStatus('err', err.message); }
  busy = false;
  if (again) build();
}

/* ---------- status ---------- */
function setStatus(kind, msg) {
  const dot = $('#dot'), st = $('#st'), dims = $('#dims'), w = $('#vwarn');
  dot.className = 'dot' + (kind === 'busy' ? ' busy' : kind === 'err' ? ' err' : '');
  $('#prog').classList.toggle('on', kind === 'busy');
  if (kind === 'busy') { st.textContent = 'Building preview…'; return; }
  if (kind === 'err') { st.textContent = 'Build failed: ' + msg; return; }
  if (!last) return;
  const vis = pieces().filter(p => p.kind !== 'ghost'), tris = vis.reduce((s, p) => s + p.tris, 0);
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const p of vis) for (let c = 0; c < 3; c++) { b[c] = Math.min(b[c], p.bbox[c]); b[c + 3] = Math.max(b[c + 3], p.bbox[c + 3]); }
  const round = S.gen === 'lamp' && P().angle >= 359.5 && !P().taper && !P().waveN;
  dims.innerHTML = '<b>' + (round ? '\u00d8' + n0(Math.max(b[3] - b[0], b[4] - b[1])) : n0(b[3] - b[0]) + ' × ' + n0(b[4] - b[1])) + ' × ' + n0(b[5] - b[2]) + ' mm</b> · ' + vis.length + (vis.length === 1 ? ' part' : ' parts');
  st.textContent = 'Preview ' + n0(tris) + ' triangles · ready';
  w.innerHTML = last.warn.length ? ic('warn') + '<span>' + esc(last.warn.join(' ')) + '</span>' : '';
  w.style.display = last.warn.length ? 'flex' : 'none';
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
let toastT = 0;
function toast(msg, act) {
  const t = $('#toast'); t.textContent = msg; t.classList.toggle('act', !!act);
  if (act) { const b = document.createElement('button'); b.textContent = act.label; b.onclick = () => { t.classList.remove('on', 'act'); act.fn(); }; t.appendChild(b); }
  t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on', 'act'), act ? 6000 : 3800);
}

/* ---------- rail ---------- */
function renderRail() {
  $('#gens').innerHTML = Object.entries(GENS).map(([id, g]) => '<button class="gen" data-gen="' + id + '" aria-current="' + (id === S.gen) + '">' + ic(g.icon) + '<span>' + g.name + '<small>' + g.sub + '</small></span></button>').join('');
}
function pieces() {
  if (!last) return [];
  const out = [], by = {};
  for (const p of last.parts) {
    const k = p.group || p.id;
    let r = by[k];
    if (!r) { r = by[k] = { id: k, name: p.group ? p.groupName : p.name, kind: p.kind, noExport: p.noExport, members: [], tris: 0, litTris: 0, bbox: p.bbox.slice() }; out.push(r); }
    r.members.push(p); r.tris += p.tris; if (p.kind === 'litho') r.litTris += p.tris;
    for (let c = 0; c < 3; c++) { r.bbox[c] = Math.min(r.bbox[c], p.bbox[c]); r.bbox[c + 3] = Math.max(r.bbox[c + 3], p.bbox[c + 3]); }
  }
  for (const r of out) r.hidden = r.members.every(m => m.hidden);
  return out;
}
const dm = v => v < 9.95 ? (Math.round(v * 10) / 10).toString() : n0(v);
const sz = b => dm(b[3] - b[0]) + ' × ' + dm(b[4] - b[1]) + ' × ' + dm(b[5] - b[2]);
function renderParts() {
  const el = $('#parts');
  if (!last) { el.innerHTML = ''; return; }
  el.innerHTML = pieces().map(p => {
    const off = !!p.hidden;
    return '<div class="part' + (off ? ' off' : '') + '"><button class="eye" data-part="' + p.id + '" aria-label="' + (off ? 'Show ' : 'Hide ') + esc(p.name) + '" aria-pressed="' + !off + '">' + ic(off ? 'eyeOff' : 'eye') + '</button><span class="nm">' + esc(p.name) + (p.noExport ? '<span class="tag">guide</span>' : '') + '</span><span class="dim">' + sz(p.bbox) + '</span></div>';
  }).join('');
}

/* ---------- settings column ---------- */
function fieldHTML(f, p) {
  if (f.show && !f.show(p)) return '';
  let hint = f.hint ? '<p class="hint">' + f.hint + '</p>' : '';
  if (f.t === 'num') {
    const d = derived(S.gen), auto = !!d && d.k === f.k, dis = auto ? ' disabled' : '';
    if (auto) hint = '<p class="hint">Set by the photo' + (S.gen === 'lamp' && p.sides > 1 ? 's' : '') + ', so the whole picture is used. Turn off Size to the photo' + (S.gen === 'lamp' ? 's' : '') + ' to set it yourself.</p>';
    const pct = ((p[f.k] - f.min) / (f.max - f.min) * 100).toFixed(1);
    return '<div class="f" data-k="' + f.k + '"><div class="fl"><label for="n-' + f.k + '">' + f.l + '</label><span class="nb"><input id="n-' + f.k + '" type="number" inputmode="decimal" min="' + f.min + '" max="' + f.max + '" step="' + f.step + '" value="' + fmt(p[f.k], f.step) + '"' + dis + '>' + (f.u ? '<span class="u">' + f.u + '</span>' : '') + '</span></div><input type="range" aria-label="' + f.l + '" min="' + f.min + '" max="' + f.max + '" step="' + f.step + '" value="' + p[f.k] + '" style="--p:' + pct + '%"' + dis + '>' + hint + '</div>';
  }
  if (f.t === 'sel') return '<div class="f" data-k="' + f.k + '"><div class="fl"><label for="s-' + f.k + '">' + f.l + '</label></div><div class="sel"><select id="s-' + f.k + '">' + f.opts.map(o => '<option value="' + o[0] + '"' + (o[0] === p[f.k] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' + ic('chev') + '</div>' + hint + '</div>';
  return '<div class="f" data-k="' + f.k + '"><label class="tg"><span>' + f.l + '</span><input type="checkbox"' + (p[f.k] ? ' checked' : '') + '><i class="sw"></i></label>' + hint + '</div>';
}
function rampHTML(p) { return '<div class="ramp" aria-hidden="true"><div class="ramp-bar"></div><div class="ramp-l"><span>' + fmt(p.minT, 0.01) + ' mm · most light</span><span>' + fmt(p.maxT, 0.01) + ' mm · least light</span></div></div>'; }
function renderTabs() {
  const g = GENS[S.gen];
  $('#tabs').innerHTML = g.tabs.map(([id, l]) => '<button class="tab" role="tab" data-tab="' + id + '" aria-selected="' + (S.tab[S.gen] === id) + '">' + l + '</button>').join('');
}
function renderTab() {
  const g = GENS[S.gen], p = P(), tab = S.tab[S.gen], el = $('#pane');
  let h = '';
  if (tab === 'photos') {
    h += '<div class="sec" id="photos-sec">' + photosHTML() + '</div>';
    const t = S.tone[S.gen];
    h += '<div class="sec"><div class="sh">Tone</div>' +
      '<div class="f" data-tone="invert"><label class="tg"><span>Invert grayscale</span><input type="checkbox"' + (t.invert ? ' checked' : '') + '><i class="sw"></i></label></div>' +
      toneField('contrast', 'Image contrast', t.contrast) + toneField('brightness', 'Image brightness', t.brightness) + '</div>';
    h += '<div class="sec"><div class="sh">Thickness</div>' + g.surface.slice(0, 2).map(f => fieldHTML(f, p)).join('') + rampHTML(p) + fieldHTML(g.surface[2], p) + '</div>';
    h += '<div class="sec"><div class="sh">Resolution</div>' + g.surface.slice(3).map(f => fieldHTML(f, p)).join('') + '<p class="hint">Size of each pixel in the printed file. The 3D preview uses a slightly coarser mesh so it stays quick, with the picture drawn at full detail.</p><div id="reswarn">' + resWarn(p) + '</div></div>';
  } else if (tab === 'export') {
    h += exportHTML();
  } else {
    for (const s of g.sections) {
      if (s.tab !== tab || (s.show && !s.show(p))) continue;
      h += '<div class="sec"><div class="sh">' + s.title + '</div>' + s.fields.map(f => fieldHTML(f, p)).join('') + '</div>';
    }
  }
  el.innerHTML = h;
  if (tab === 'photos') { drawThumbs(); drawCrop(); }
}
function toneField(k, l, v) {
  const pct = ((v + 1) / 2 * 100).toFixed(1);
  return '<div class="f" data-tone="' + k + '"><div class="fl"><label for="t-' + k + '">' + l + '</label><span class="nb"><input id="t-' + k + '" type="number" min="-1" max="1" step="0.01" value="' + fmt(v, 0.01) + '"></span></div><input type="range" aria-label="' + l + '" min="-1" max="1" step="0.01" value="' + v + '" style="--p:' + pct + '%"></div>';
}

/* photo slots + crop editor */
function photosHTML() {
  const slots = slotsNow(), ph = S.photos[S.gen];
  if (!S.slot[S.gen] || !slots.find(s => s.id === S.slot[S.gen])) S.slot[S.gen] = slots[0].id;
  const sel = S.slot[S.gen], cur = ph[sel], curSlot = slots.find(s => s.id === sel);
  const n = Math.max(3, slots.length);
  let h = '<div class="sh">' + (slots.length > 1 ? 'Photos' : 'Photo') + '<span>' + (Object.keys(ph).filter(k => slots.find(s => s.id === k)).length) + ' of ' + slots.length + ' added</span></div>';
  h += '<div class="slots" style="--n:' + n + '">' + slots.map(s => {
    const has = !!ph[s.id], ar = (s.w / s.h).toFixed(4);
    return '<button class="slot' + (has ? ' has' : ' empty') + (s.round ? ' round' : '') + '" data-slot="' + s.id + '" aria-selected="' + (s.id === sel) + '" aria-label="' + s.label + (has ? ': ' + esc(ph[s.id].name) : ': empty, choose a photo') + '" style="--ar:' + ar + '">' + (has ? '<canvas data-thumb="' + s.id + '"></canvas>' : ic('plus')) + '<span class="lab">' + s.label + '</span></button>';
  }).join('') + '</div>';
  if (cur) {
    h += '<div class="crop"><div class="crop-stage" id="stage"><canvas id="cropc"></canvas></div>' +
      '<div class="crop-bar"><button class="ib" data-act="rotL" aria-label="Rotate left">' + ic('rotL') + '</button><button class="ib" data-act="rotR" aria-label="Rotate right">' + ic('rotR') + '</button><button class="ib" data-act="flip" aria-label="Mirror">' + ic('flip') + '</button>' +
      '<input type="range" id="zoom" aria-label="Zoom" min="1" max="6" step="0.01" value="' + cur.crop.zoom + '" style="--p:' + ((cur.crop.zoom - 1) / 5 * 100).toFixed(1) + '%">' +
      '<button class="ib" data-act="replace" aria-label="Replace photo">' + ic('swap') + '</button><button class="ib" data-act="remove" aria-label="Remove photo">' + ic('trash') + '</button></div>' +
      '<p class="crop-name">' + esc(cur.name) + ' · ' + n0(curSlot.w) + ' × ' + n0(curSlot.h) + ' mm face</p><p class="hint">Drag the frame to place it, scroll to zoom. Shown in the gray the print will use.</p></div>';
  } else {
    h += '<p class="hint">Click a slot or drop photos anywhere. Empty slots print as plain lithophane. ' + (curSlot ? curSlot.label + ' face is ' + n0(curSlot.w) + ' × ' + n0(curSlot.h) + ' mm.' : '') + '</p>';
  }
  return h;
}
/* the one thickness ramp: thin (light) is paper, thick (dark) is Prussian blue.
   The CSS --ramp gradient is written from these same stops. */
const RAMP = [[0, [22, 50, 92]], [0.30, [46, 90, 143]], [0.65, [157, 179, 204]], [1, [238, 241, 238]]];
const RAMP_LUT = (() => {
  const l = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const L = i / 255; let k = 1; while (k < RAMP.length - 1 && L > RAMP[k][0]) k++;
    const a = RAMP[k - 1], b = RAMP[k], t = (L - a[0]) / (b[0] - a[0]);
    for (let c = 0; c < 3; c++) l[i * 3 + c] = a[1][c] + (b[1][c] - a[1][c]) * t;
  }
  return l;
})();
function expose(d, w, h) {
  const tf = toneFn(S.tone[S.gen]), im = new ImageData(w, h), o = im.data;
  for (let k = 0; k < d.length; k += 4) {
    const q = (tf((d[k] * 0.299 + d[k + 1] * 0.587 + d[k + 2] * 0.114) / 255) * 255 | 0) * 3;
    o[k] = RAMP_LUT[q]; o[k + 1] = RAMP_LUT[q + 1]; o[k + 2] = RAMP_LUT[q + 2]; o[k + 3] = 255;
  }
  return im;
}
function grayOf(d, w, h) {
  const tf = toneFn(S.tone[S.gen]), im = new ImageData(w, h), o = im.data;
  for (let k = 0; k < d.length; k += 4) {
    const g = Math.round(tf((d[k] * 0.299 + d[k + 1] * 0.587 + d[k + 2] * 0.114) / 255) * 255);
    o[k] = o[k + 1] = o[k + 2] = g; o[k + 3] = 255;
  }
  return im;
}
document.documentElement.style.setProperty('--ramp', 'linear-gradient(90deg,' + RAMP.slice().reverse().map(r => 'rgb(' + r[1].join(',') + ') ' + Math.round((1 - r[0]) * 100) + '%').join(',') + ')');
function drawThumbs(develop) {
  const slots = slotsNow(), ph = S.photos[S.gen];
  for (const s of slots) {
    const c = document.querySelector('canvas[data-thumb="' + s.id + '"]'); if (!c || !ph[s.id]) continue;
    const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(8, Math.round(r.width * dpr)), h = Math.max(8, Math.round(r.height * dpr));
    const d = sampleSlot(ph[s.id], s, w, h);
    c.width = w; c.height = h; c.getContext('2d').putImageData(expose(d, w, h), 0, 0);
    if (develop === s.id) { c.classList.remove('develop'); void c.offsetWidth; c.classList.add('develop'); }
  }
}
let cropView = null;
function drawCrop() {
  const c = $('#cropc'); if (!c) return;
  const ph = S.photos[S.gen][S.slot[S.gen]], slot = slotsNow().find(s => s.id === S.slot[S.gen]); if (!ph || !slot) return;
  const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
  const x = c.getContext('2d'), cr = cropRect(ph, slot.w / slot.h), im = cr.im;
  const pad = 10 * dpr, s = Math.min((c.width - 2 * pad) / im.width, (c.height - 2 * pad) / im.height), ox = (c.width - im.width * s) / 2, oy = (c.height - im.height * s) / 2;
  cropView = { s: s / dpr, im };
  // the whole photo drawn as its exposure, so tone changes show here too
  const ew = Math.max(1, Math.round(im.width * s)), eh = Math.max(1, Math.round(im.height * s));
  scratch.width = ew; scratch.height = eh; sctx.save(); if (ph.crop.flip) { sctx.translate(ew, 0); sctx.scale(-1, 1); }
  sctx.drawImage(im, 0, 0, ew, eh); sctx.restore();
  x.putImageData(grayOf(sctx.getImageData(0, 0, ew, eh).data, ew, eh), Math.round(ox), Math.round(oy));
  const fx = ph.crop.flip ? c.width - (ox + (cr.x + cr.w) * s) : ox + cr.x * s, fy = oy + cr.y * s, fw = cr.w * s, fh = cr.h * s;
  x.fillStyle = 'rgba(11,26,51,.62)';
  x.beginPath(); x.rect(0, 0, c.width, c.height);
  if (slot.round) { x.moveTo(fx + fw, fy + fh / 2); x.ellipse(fx + fw / 2, fy + fh / 2, fw / 2, fh / 2, 0, 0, Math.PI * 2, true); }
  else { x.moveTo(fx, fy); x.lineTo(fx, fy + fh); x.lineTo(fx + fw, fy + fh); x.lineTo(fx + fw, fy); x.closePath(); }
  x.fill('evenodd');
  x.strokeStyle = 'rgba(238,241,238,.95)'; x.lineWidth = 1;
  if (slot.round) { x.beginPath(); x.ellipse(fx + fw / 2, fy + fh / 2, fw / 2 - .5, fh / 2 - .5, 0, 0, Math.PI * 2); x.stroke(); }
  else x.strokeRect(fx + .5, fy + .5, fw - 1, fh - 1);
  x.strokeStyle = '#c9d63c'; x.lineWidth = 2 * dpr; const t = 10 * dpr;
  for (const [ax, ay, dx, dy] of [[fx, fy, 1, 1], [fx + fw, fy, -1, 1], [fx, fy + fh, 1, -1], [fx + fw, fy + fh, -1, -1]]) { x.beginPath(); x.moveTo(ax + dx * t, ay); x.lineTo(ax, ay); x.lineTo(ax, ay + dy * t); x.stroke(); }
}
// finer than 0.1 mm/px adds triangles a 0.4 mm nozzle can't print
function resWarn(p) {
  if (p.res >= 0.1) return '';
  return '<p class="warn">' + ic('warn') + '<span>Finer than 0.1 mm/px makes about ' + (r => fmt(r, r >= 2 ? 1 : 0.1))(Math.pow(0.1 / p.res, 2)) + '× the triangles of 0.1, with no detail a 0.4 mm nozzle can print. Expect a much bigger file and slow slicing.</span></p>';
}
function exportHTML() {
  const p = P(), parts = pieces().filter(q => !q.noExport);
  const ratio = Math.pow(prevRes(p) / p.res, 2), litTris = parts.filter(q => !S.skip[S.gen][q.id]).reduce((s, q) => s + q.tris + q.litTris * (ratio - 1), 0);
  const mb = S.fmt === 'stl' ? litTris * 50 / 1048576 : litTris * 0.5 * 60 / 1048576 * 0.35;
  let h = '<div class="sec"><div class="sh">File</div><div class="f"><div class="fl"><label for="fname">File name</label></div><input class="txt" id="fname" value="' + esc(S.name) + '"></div>' +
    '<div class="f"><div class="fl"><label>Format</label></div><div class="seg" role="group" aria-label="Format"><button data-fmt="3mf" aria-pressed="' + (S.fmt === '3mf') + '">3MF · all parts in one file</button><button data-fmt="stl" aria-pressed="' + (S.fmt === 'stl') + '">STL</button></div></div>' +
    '<p class="hint">' + (S.fmt === 'stl' ? 'One STL per part, bundled in a zip when there is more than one.' : '3MF keeps each part as its own object, laid out on one plate.') + ' Lithophanes are stood upright for printing; the lid is flipped flat side down.</p></div>';
  h += '<div class="sec"><div class="sh">Parts<span>' + parts.filter(q => !S.skip[S.gen][q.id]).length + ' of ' + parts.length + '</span></div>' +
    parts.map(q => '<label class="chk"><input type="checkbox" data-skip="' + q.id + '"' + (S.skip[S.gen][q.id] ? '' : ' checked') + '>' + esc(q.name) + '<span class="dim">' + sz(q.bbox) + '</span></label>').join('') +
    '<p class="hint">At ' + fmt(p.res, 0.01) + ' mm/px: about ' + n0(litTris) + ' triangles, roughly ' + (mb < 1 ? '<1' : n0(mb)) + ' MB.</p>' + resWarn(p) +
    '<button class="btn-go wide" data-export>' + ic('down') + 'Export ' + (S.fmt === '3mf' ? '3MF' : 'STL') + '</button></div>';
  return h;
}

/* ---------- events: settings ---------- */
function setParam(k, v) {
  const p = P(), f = allFields(S.gen).find(q => q.k === k);
  if (f && f.t === 'num') { v = parseFloat(v); if (!isFinite(v)) return false; v = clamp(v, f.min, f.max); }
  if (p[k] === v) return false;
  p[k] = v;
  if (k === 'minT' && p.maxT <= v) p.maxT = Math.min(5, v + 0.1);
  if (k === 'maxT' && p.minT >= v) p.minT = Math.max(0.05, v - 0.1);
  return true;
}
function structural(k) { return ['curve', 'sides', 'topDisc', 'type', 'frame', 'iface', 'stand', 'pegs', 'diffuser', 'cableHoles', 'clamp', 'topHole', 'base', 'dowel', 'cavity', 'waveN', 'minT', 'maxT'].indexOf(k) >= 0; }
function onPane(e) {
  const t = e.target, f = t.closest('.f');
  if (f && f.dataset.k) {
    const k = f.dataset.k;
    let v = t.type === 'checkbox' ? t.checked : t.value;
    if (t.tagName === 'SELECT') v = t.value;
    if (!setParam(k, v)) return;
    if (t.type === 'range') { const n = f.querySelector('input[type=number]'); const fd = allFields(S.gen).find(q => q.k === k); n.value = fmt(P()[k], fd.step); t.style.setProperty('--p', ((P()[k] - fd.min) / (fd.max - fd.min) * 100).toFixed(1) + '%'); }
    if (t.type === 'number' && e.type === 'change') { const r = f.querySelector('input[type=range]'); r.value = P()[k]; }
    if (structural(k) || t.tagName === 'SELECT' || t.type === 'checkbox' || e.type === 'change') { if (e.type === 'change' || t.type !== 'range') { renderTab(); } }
    if (k === 'res' && $('#reswarn')) $('#reswarn').innerHTML = resWarn(P());
    if ((k === 'minT' || k === 'maxT') && t.type === 'range') { const r = $('.ramp-l'); if (r) r.innerHTML = '<span>' + fmt(P().minT, 0.01) + ' mm · most light</span><span>' + fmt(P().maxT, 0.01) + ' mm · least light</span>'; }
    schedule(t.type === 'range' && e.type === 'input' ? 220 : 60); autosave(); markPresets();
    return;
  }
  if (f && f.dataset.tone) {
    const k = f.dataset.tone, tn = S.tone[S.gen];
    if (k === 'invert') tn.invert = t.checked;
    else { const v = clamp(parseFloat(t.value), -1, 1); if (!isFinite(v)) return; tn[k] = v; if (t.type === 'range') { f.querySelector('input[type=number]').value = fmt(v, 0.01); t.style.setProperty('--p', ((v + 1) / 2 * 100).toFixed(1) + '%'); } else f.querySelector('input[type=range]').value = v; }
    drawThumbs(); drawCrop(); schedule(200); autosave(); markPresets();
  }
  if (t.id === 'zoom') {
    const ph = S.photos[S.gen][S.slot[S.gen]]; if (!ph) return;
    ph.crop.zoom = parseFloat(t.value); t.style.setProperty('--p', ((ph.crop.zoom - 1) / 5 * 100).toFixed(1) + '%');
    drawCrop(); drawThumbs(); schedule(200); autosave();
  }
  if (t.id === 'fname') { S.name = t.value || 'lithophane'; $('#pname').value = S.name; autosave(); }
  if (t.dataset.skip) { S.skip[S.gen][t.dataset.skip] = !t.checked; renderTab(); }
}

/* ---------- photo actions ---------- */
let pickTarget = null;
function pickFor(slotId) { pickTarget = slotId; $('#file').click(); }
async function addPhotos(files, startSlot) {
  const imgs = Array.from(files).filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
  if (!imgs.length) return;
  const slots = slotsNow(), ph = S.photos[S.gen];
  let order = slots.map(s => s.id);
  if (startSlot) order = [startSlot].concat(order.filter(id => id !== startSlot && !ph[id]));
  else order = order.filter(id => !ph[id]);
  if (!order.length) order = [S.slot[S.gen] || slots[0].id];
  let first = null;
  for (let i = 0; i < imgs.length && i < order.length; i++) {
    try {
      const img = await loadImageFile(imgs[i]);
      ph[order[i]] = photoFrom(toCanvas(img), imgs[i].name);
      if (!first) first = order[i];
    } catch (err) { toast(err.message); }
  }
  if (imgs.length > order.length) toast((imgs.length - order.length) + ' photo' + (imgs.length - order.length > 1 ? 's were' : ' was') + ' left out: every slot is full.');
  if (first) { S.slot[S.gen] = first; S.tab[S.gen] = 'photos'; renderTabs(); renderTab(); drawThumbs(first); schedule(0); autosave(); }
}
function cropAct(act) {
  const ph = S.photos[S.gen][S.slot[S.gen]]; if (!ph && act !== 'replace') return;
  if (act === 'rotL') ph.crop.rot = (ph.crop.rot + 3) % 4;
  if (act === 'rotR') ph.crop.rot = (ph.crop.rot + 1) % 4;
  if (act === 'flip') ph.crop.flip = !ph.crop.flip;
  if (act === 'replace') return pickFor(S.slot[S.gen]);
  if (act === 'remove') { delete S.photos[S.gen][S.slot[S.gen]]; renderTab(); schedule(0); autosave(); return; }
  drawCrop(); drawThumbs(); schedule(0); autosave();
}
function bindCrop() {
  let d = null;
  document.addEventListener('pointerdown', e => {
    const st = e.target.closest('#stage'); if (!st || d) return;
    const ph = S.photos[S.gen][S.slot[S.gen]]; if (!ph || !cropView) return;
    st.setPointerCapture(e.pointerId); st.classList.add('drag');
    d = { id: e.pointerId, x: e.clientX, y: e.clientY, st };
  });
  document.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    const ph = S.photos[S.gen][S.slot[S.gen]], slot = slotsNow().find(s => s.id === S.slot[S.gen]); if (!ph || !slot) return;
    const im = cropView.im, dx = (e.clientX - d.x) / cropView.s * (ph.crop.flip ? -1 : 1), dy = (e.clientY - d.y) / cropView.s; d.x = e.clientX; d.y = e.clientY;
    const cr = cropRect(ph, slot.w / slot.h);
    ph.crop.cx = clamp((cr.x + cr.w / 2 + dx) / im.width, 0, 1); ph.crop.cy = clamp((cr.y + cr.h / 2 + dy) / im.height, 0, 1);
    drawCrop();
  });
  const up = e => { if (!d || e.pointerId !== d.id) return; d.st.classList.remove('drag'); d = null; drawThumbs(); schedule(0); autosave(); };
  document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  document.addEventListener('wheel', e => {
    if (!e.target.closest('#stage')) return; e.preventDefault();
    const ph = S.photos[S.gen][S.slot[S.gen]]; if (!ph) return;
    ph.crop.zoom = clamp(ph.crop.zoom * Math.exp(-e.deltaY * 0.0015), 1, 6);
    const z = $('#zoom'); if (z) { z.value = ph.crop.zoom; z.style.setProperty('--p', ((ph.crop.zoom - 1) / 5 * 100).toFixed(1) + '%'); }
    drawCrop(); clearTimeout(bindCrop.t); bindCrop.t = setTimeout(() => { drawThumbs(); schedule(0); autosave(); }, 180);
  }, { passive: false });
}

/* ---------- export ---------- */
let exporting = false;
async function doExport() {
  if (exporting) return;
  const gen = S.gen, p = spec(gen);
  const parts = last ? [].concat(...pieces().filter(q => !q.noExport && !S.skip[gen][q.id]).map(q => q.members.map(m => m.id))) : null;
  if (parts && !parts.length) { toast('Pick at least one part to export.'); return; }
  exporting = true; document.querySelectorAll('[data-export]').forEach(b => { b.disabled = true; b.lastChild.textContent = 'Exporting…'; });
  $('#prog').classList.add('on'); $('#st').textContent = 'Building export at ' + fmt(p.res, 0.01) + ' mm/px…'; $('#dot').className = 'dot busy';
  try {
    await new Promise(r => setTimeout(r, 30));
    const r = await run({ type: 'export', gen, p, imgs: imgsFor(p.res, 4000), res: p.res, fmt: S.fmt, name: S.name, only: parts });
    const blob = new Blob([r.data], { type: r.mime }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = r.file; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Saved ' + r.file + ' to Downloads · ' + r.count + (r.count === 1 ? ' part, ' : ' parts, ') + (blob.size / 1048576).toFixed(1) + ' MB');
  } catch (err) { toast('Export failed: ' + err.message); }
  exporting = false;
  document.querySelectorAll('[data-export]').forEach(b => { b.disabled = false; b.lastChild.textContent = 'Export ' + (S.fmt === '3mf' ? '3MF' : 'STL'); });
  setStatus('ok');
}

/* ---------- projects: save, open, autosave ---------- */
function serialize() {
  const photos = {};
  for (const g of Object.keys(S.photos)) {
    photos[g] = {};
    for (const [id, ph] of Object.entries(S.photos[g])) photos[g][id] = { name: ph.name, crop: ph.crop, data: ph.data || (ph.data = ph.src.toDataURL('image/jpeg', 0.92)) };
  }
  return { app: 'lithophane-studio', version: 1, name: S.name, gen: S.gen, params: S.params, tone: S.tone, photos, hidden: S.hidden, skip: S.skip, fmt: S.fmt };
}
async function restore(o) {
  if (!o || o.app !== 'lithophane-studio') throw new Error('That file is not a Lithophane Studio project.');
  S.name = o.name || 'Untitled lithophane'; S.gen = GENS[o.gen] ? o.gen : 'lamp'; S.fmt = o.fmt === 'stl' ? 'stl' : '3mf';
  for (const g of Object.keys(GENS)) {
    S.params[g] = Object.assign(defaults(g), upgrade(g, (o.params || {})[g]) || {});
    S.tone[g] = Object.assign(tone0(), (o.tone || {})[g] || {});
    S.hidden[g] = (o.hidden || {})[g] || {}; S.skip[g] = (o.skip || {})[g] || {};
    S.photos[g] = {};
    for (const [id, ph] of Object.entries((o.photos || {})[g] || {})) {
      try { const img = await loadDataURL(ph.data), p = photoFrom(toCanvas(img), ph.name, ph.crop); p.data = ph.data; S.photos[g][id] = p; } catch (e) { /* skip unreadable photo */ }
    }
  }
  lastGen = null; last = null;
  $('#pname').value = S.name; renderRail(); renderPresets(); renderTabs(); renderTab(); schedule(0);
}
let fileHandle = null;
async function saveProject(as) {
  const json = JSON.stringify(serialize()), name = (S.name || 'lithophane').replace(/[\\/:*?"<>|]+/g, '-') + '.litho';
  try {
    if (window.showSaveFilePicker) {
      if (!fileHandle || as) fileHandle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Lithophane Studio project', accept: { 'application/json': ['.litho'] } }] });
      const w = await fileHandle.createWritable(); await w.write(json); await w.close();
      toast('Saved ' + fileHandle.name); markSaved('Saved ' + timeNow()); return;
    }
  } catch (err) { if (err && err.name === 'AbortError') return; fileHandle = null; }
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Downloaded ' + name); markSaved('Saved ' + timeNow());
}
async function openProjectFile(file) {
  try {
    const o = JSON.parse(await file.text());
    if (o && o.app === 'lithophane-studio-settings') return importPresets(o);
    await restore(o); toast('Opened ' + file.name); autosave();
  }
  catch (err) { toast(err.message.indexOf('Lithophane') >= 0 ? err.message : 'That file could not be opened as a project.'); }
}
async function openProject() {
  try {
    if (window.showOpenFilePicker) {
      const [h] = await window.showOpenFilePicker({ types: [{ description: 'Lithophane Studio project', accept: { 'application/json': ['.litho', '.json'] } }] });
      fileHandle = h; return openProjectFile(await h.getFile());
    }
  } catch (err) { if (err && err.name === 'AbortError') return; }
  $('#pfile').click();
}
const timeNow = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function markSaved(t) { $('#saved').textContent = t; }
function idb() {
  return new Promise((res, rej) => { try { const r = indexedDB.open('lithophane-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
}
let asT = 0;
function autosave() {
  clearTimeout(asT);
  asT = setTimeout(async () => {
    try { const db = await idb(), tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(serialize(), 'last'); tx.oncomplete = () => markSaved('Autosaved ' + timeNow()); }
    catch (e) { markSaved('Autosave unavailable'); }
  }, 1200);
}
async function loadAutosave() {
  try {
    const db = await idb();
    const o = await new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get('last'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    if (o) { await restore(o); markSaved('Restored your last session'); return true; }
  } catch (e) { /* first run or storage blocked */ }
  return false;
}
/* ---------- saved settings: a generator's settings and tone, reusable on any photo ---------- */
let presets = [], presetNaming = false;
function kvGet(key) { return idb().then(db => new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get(key); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); }
function kvPut(key, v) { return idb().then(db => new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); })); }
function storePresets() { kvPut('presets', presets).catch(() => toast('Saved settings could not be stored in this browser.')); }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// a height that follows the photo, and the old preview resolution, don't make settings differ
const presetKeys = (pr, g) => Object.keys(pr.params).filter(k => k !== 'previewRes' && !(derived(g) && derived(g).k === k));
function presetMatches(pr) { const p = P(), t = S.tone[S.gen]; return presetKeys(pr, S.gen).every(k => same(pr.params[k], p[k])) && same(Object.assign(tone0(), pr.tone), t); }
function presetSummary(pr) {
  const q = Object.assign(defaults(pr.gen), pr.params), th = fmt(q.minT, 0.01) + '–' + fmt(q.maxT, 0.01) + ' mm';
  if (pr.gen === 'lamp') return th + ' · Ø' + n0(q.diameter) + ' × ' + n0(q.height);
  if (pr.gen === 'box') return th + ' · ' + n0(q.width) + ' × ' + n0(q.depth) + ' × ' + n0(q.height);
  return th + ' · ' + n0(q.width) + ' × ' + n0(q.height);
}
function markPresets() {
  clearTimeout(markPresets.t);
  markPresets.t = setTimeout(() => { const rows = document.querySelectorAll('#presets .pre'), list = presets.filter(pr => pr.gen === S.gen); rows.forEach((r, i) => list[i] && r.setAttribute('aria-current', String(presetMatches(list[i])))); }, 120);
}
function renderPresets() {
  const list = presets.filter(pr => pr.gen === S.gen);
  let h = presetNaming ? '<form class="pre-new" id="pre-new"><input id="pre-name" maxlength="60" placeholder="Name these settings" aria-label="Name for the saved settings" autocomplete="off"><button type="submit">Save</button></form>' : '';
  h += list.map(pr => '<div class="pre" aria-current="' + presetMatches(pr) + '"><button class="pre-apply" data-apply="' + pr.id + '" title="Use these settings"><b>' + esc(pr.name) + '</b><small>' + presetSummary(pr) + '</small></button>' +
    '<button class="pre-ic" data-star="' + pr.id + '" aria-pressed="' + !!pr.def + '" title="' + (pr.def ? 'New projects start with these' : 'Start new projects with these') + '" aria-label="Start new projects with ' + esc(pr.name) + '">' + ic('star') + '</button>' +
    '<button class="pre-ic" data-del="' + pr.id + '" title="Delete" aria-label="Delete ' + esc(pr.name) + '">' + ic('trash') + '</button></div>').join('');
  if (!list.length && !presetNaming) h += '<p class="pre-note">Save these settings to use them again with other photos.</p>';
  h += '<div class="pre-foot"><button data-pexport title="Save all your saved settings to a file">' + ic('down') + ' Back up</button><button data-pimport title="Load saved settings from a backup file">' + ic('upload') + ' Restore</button></div>';
  $('#presets').innerHTML = h;
  if (presetNaming) { const i = $('#pre-name'); i.focus(); }
}
function applyPreset(pr, quiet) {
  const g = pr.gen, before = { params: S.params[g], tone: S.tone[g] };
  S.params[g] = Object.assign(defaults(g), pr.params); S.tone[g] = Object.assign(tone0(), pr.tone);
  if (g !== S.gen) return;
  renderTab(); renderPresets(); schedule(0); autosave();
  if (!quiet) toast('Using ' + pr.name, { label: 'Undo', fn: () => { S.params[g] = before.params; S.tone[g] = before.tone; renderTab(); renderPresets(); schedule(0); autosave(); } });
}
function savePreset(name) {
  name = name.trim(); if (!name) return;
  const old = presets.find(pr => pr.gen === S.gen && pr.name.toLowerCase() === name.toLowerCase());
  const pr = { id: old ? old.id : 'p' + Date.now().toString(36), name, gen: S.gen, params: (q => { delete q.previewRes; return q; })(JSON.parse(JSON.stringify(P()))), tone: Object.assign({}, S.tone[S.gen]), def: old ? old.def : false, t: Date.now() };
  presets = presets.filter(q => q !== old).concat(pr);
  presetNaming = false; storePresets(); renderPresets();
  toast(old ? 'Updated ' + name : 'Saved settings as ' + name);
}
function presetAct(e) {
  const b = e.target.closest('button'); if (!b) return;
  const find = id => presets.find(pr => pr.id === id);
  if (b.dataset.apply) return applyPreset(find(b.dataset.apply));
  if (b.dataset.star) {
    const pr = find(b.dataset.star), on = !pr.def;
    for (const q of presets) if (q.gen === pr.gen) q.def = false;
    pr.def = on; storePresets(); renderPresets();
    return toast(on ? 'New ' + GENS[pr.gen].name.toLowerCase() + ' projects start with ' + pr.name : 'New projects use the standard settings again');
  }
  if (b.dataset.del) {
    const pr = find(b.dataset.del), at = presets.indexOf(pr);
    presets.splice(at, 1); storePresets(); renderPresets();
    return toast('Deleted ' + pr.name, { label: 'Undo', fn: () => { presets.splice(at, 0, pr); storePresets(); renderPresets(); } });
  }
  if (b.hasAttribute('data-pexport')) return exportPresets();
  if (b.hasAttribute('data-pimport')) return openProject();
}
function exportPresets() {
  if (!presets.length) return toast('There are no saved settings to back up yet.');
  const json = JSON.stringify({ app: 'lithophane-studio-settings', version: 1, presets }, null, 1), a = document.createElement('a'), url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.href = url; a.download = 'Lithophane Studio settings.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Downloaded Lithophane Studio settings.json');
}
function importPresets(o) {
  let n = 0;
  for (const pr of o.presets || []) {
    if (!pr || !GENS[pr.gen] || !pr.name || !pr.params) continue;
    const old = presets.find(q => q.gen === pr.gen && q.name.toLowerCase() === String(pr.name).toLowerCase());
    const clean = { id: old ? old.id : 'p' + Date.now().toString(36) + n, name: String(pr.name).slice(0, 60), gen: pr.gen, params: upgrade(pr.gen, pr.params), tone: pr.tone || tone0(), def: old ? old.def : false, t: pr.t || Date.now() };
    presets = presets.filter(q => q !== old).concat(clean); n++;
  }
  storePresets(); renderPresets();
  toast(n ? 'Restored ' + n + (n === 1 ? ' saved setting' : ' saved settings') : 'No saved settings were found in that file.');
}
async function loadPresets() { try { presets = ((await kvGet('presets')) || []).map(pr => Object.assign({}, pr, { params: upgrade(pr.gen, pr.params) })); } catch (e) { presets = []; } renderPresets(); }
function applyDefaultPresets() { for (const pr of presets) if (pr.def) { S.params[pr.gen] = Object.assign(defaults(pr.gen), pr.params); S.tone[pr.gen] = Object.assign(tone0(), pr.tone); } }

let newArmed = 0;
function newProject(btn) {
  if (!newArmed) { newArmed = setTimeout(() => { newArmed = 0; btn.lastChild.textContent = 'New'; }, 3000); btn.lastChild.textContent = 'Clear all?'; return; }
  clearTimeout(newArmed); newArmed = 0; btn.lastChild.textContent = 'New';
  fileHandle = null;
  restore({ app: 'lithophane-studio', name: 'Untitled lithophane', gen: S.gen }).then(() => {
    applyDefaultPresets(); renderTab(); renderPresets(); schedule(0); autosave();
    toast(presets.some(pr => pr.def && pr.gen === S.gen) ? 'Started a new project with your saved settings' : 'Started a new project');
  });
}

/* ---------- wiring ---------- */
function setGen(g) {
  if (g === S.gen) return;
  S.gen = g; presetNaming = false; renderRail(); renderPresets(); renderTabs(); renderTab(); schedule(0); autosave();
  const ex = $('#b-explode'); ex.style.display = '';
}
function hairline() { document.documentElement.style.setProperty('--hair', (1 / (window.devicePixelRatio || 1)) + 'px'); }
function init() {
  hairline(); window.addEventListener('resize', hairline);
  $('#gens').addEventListener('click', e => { const b = e.target.closest('[data-gen]'); if (b) setGen(b.dataset.gen); });
  $('#parts').addEventListener('click', e => {
    const b = e.target.closest('[data-part]'); if (!b || !last) return;
    const p = pieces().find(q => q.id === b.dataset.part), h = !p.hidden; S.hidden[S.gen][p.id] = h;
    for (const m of p.members) { m.hidden = h; viewer && viewer.setHidden(m.id, h); }
    renderParts(); autosave();
  });
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; S.tab[S.gen] = b.dataset.tab; renderTabs(); renderTab(); $('#pane').parentElement.scrollTop = 0; });
  const pane = $('#pane');
  pane.addEventListener('input', onPane); pane.addEventListener('change', onPane);
  pane.addEventListener('click', e => {
    const s = e.target.closest('[data-slot]');
    if (s) { const id = s.dataset.slot; if (!S.photos[S.gen][id]) return pickFor(id); S.slot[S.gen] = id; $('#photos-sec').innerHTML = photosHTML(); drawThumbs(); drawCrop(); return; }
    const a = e.target.closest('[data-act]'); if (a) return cropAct(a.dataset.act);
    const fm = e.target.closest('[data-fmt]'); if (fm) { S.fmt = fm.dataset.fmt; syncFmt(); renderTab(); autosave(); return; }
    if (e.target.closest('[data-export]')) doExport();
  });
  pane.addEventListener('dragover', e => { const s = e.target.closest('[data-slot]'); document.querySelectorAll('.slot.drop').forEach(x => x !== s && x.classList.remove('drop')); if (s) s.classList.add('drop'); });
  $('#file').addEventListener('change', e => { addPhotos(e.target.files, pickTarget); pickTarget = null; e.target.value = ''; });
  $('#pfile').addEventListener('change', e => { if (e.target.files[0]) openProjectFile(e.target.files[0]); e.target.value = ''; });
  $('#pname').addEventListener('input', e => { S.name = e.target.value; const f = $('#fname'); if (f) f.value = S.name; autosave(); });
  $('#b-new').addEventListener('click', e => newProject(e.currentTarget));
  $('#b-psave').addEventListener('click', () => { presetNaming = !presetNaming; renderPresets(); });
  $('#presets').addEventListener('click', presetAct);
  $('#presets').addEventListener('submit', e => { e.preventDefault(); savePreset($('#pre-name').value); });
  $('#presets').addEventListener('keydown', e => { if (e.key === 'Escape' && presetNaming) { presetNaming = false; renderPresets(); $('#b-psave').focus(); } });
  $('#b-open').addEventListener('click', openProject);
  $('#b-save').addEventListener('click', () => saveProject(false));
  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { S.mode = +b.dataset.mode; syncView(); }));
  $('#b-outline').addEventListener('click', () => { S.outlines = !S.outlines; syncView(); });
  $('#b-explode').addEventListener('click', () => { S.explode = !S.explode; syncView(); });
  $('#b-fit').addEventListener('click', () => viewer && viewer.fit(false));
  document.querySelectorAll('#fmt [data-fmt]').forEach(b => b.addEventListener('click', () => { S.fmt = b.dataset.fmt; syncFmt(); if (S.tab[S.gen] === 'export') renderTab(); autosave(); }));
  $('#b-export').addEventListener('click', doExport);
  // drop anywhere: photos fill empty slots, a .litho opens
  let dragN = 0;
  window.addEventListener('dragenter', e => { if (e.dataTransfer && Array.from(e.dataTransfer.types).indexOf('Files') >= 0) { dragN++; $('#dropcover').classList.add('on'); } });
  window.addEventListener('dragleave', () => { dragN = Math.max(0, dragN - 1); if (!dragN) { $('#dropcover').classList.remove('on'); document.querySelectorAll('.slot.drop').forEach(x => x.classList.remove('drop')); } });
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => {
    e.preventDefault(); dragN = 0; $('#dropcover').classList.remove('on'); document.querySelectorAll('.slot.drop').forEach(x => x.classList.remove('drop'));
    const files = Array.from(e.dataTransfer.files || []), proj = files.find(f => /\.(litho|json)$/i.test(f.name));
    if (proj) return openProjectFile(proj);
    const s = e.target.closest && e.target.closest('[data-slot]');
    addPhotos(files, s ? s.dataset.slot : null);
  });
  window.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 's') { e.preventDefault(); saveProject(e.shiftKey); }
    else if (k === 'o') { e.preventDefault(); openProject(); }
    else if (k === 'e') { e.preventDefault(); doExport(); }
  });
  window.addEventListener('resize', () => { clearTimeout(init.rt); init.rt = setTimeout(() => { drawThumbs(); drawCrop(); }, 120); });
  bindCrop();
  try { viewer = new window.LSViewer($('#gl')); } catch (err) { $('#st').textContent = 'The 3D preview needs WebGL2: ' + err.message; }
  renderRail(); renderTabs(); renderTab(); syncView(); syncFmt();
  // never let a slow storage engine hold up the first preview
  let started = false; const start = () => { if (!started) { started = true; schedule(0); } };
  const guard = setTimeout(start, 1500);
  loadPresets().then(() => loadAutosave()).then(ok => {
    clearTimeout(guard);
    if (!ok) { applyDefaultPresets(); renderTab(); renderPresets(); start(); }
  });
}
function syncView() {
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.mode === S.mode)));
  $('#b-outline').setAttribute('aria-pressed', String(S.outlines)); $('#b-explode').setAttribute('aria-pressed', String(S.explode));
  $('.view').classList.toggle('lit', S.mode === 1);
  if (viewer) { viewer.setMode(S.mode); viewer.outlines = S.outlines; viewer.setExplode(S.explode); viewer.draw(); }
}
function syncFmt() {
  document.querySelectorAll('#fmt [data-fmt]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fmt === S.fmt)));
  $('#b-export').lastChild.textContent = 'Export ' + (S.fmt === '3mf' ? '3MF' : 'STL');
}
document.addEventListener('DOMContentLoaded', init);
})();
