/* Lithophane Studio geometry engine.
   Pure functions, no DOM: runs in the page, in a Worker, and in Node for tests.
   Units are millimetres, Z is up (the print bed). */
(function (root) {
'use strict';

const TAU = Math.PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const D2R = Math.PI / 180;

/* ---------- growable indexed mesh ---------- */
class MB {
  constructor(cap) {
    cap = cap || 4096;
    this.P = new Float32Array(cap * 3); this.T = new Float32Array(cap); this.I = new Uint32Array(cap * 6);
    this.UV = new Float32Array(cap * 2).fill(-1e3);
    this.nv = 0; this.ni = 0;
  }
  _gv(n) {
    if (n <= this.T.length) return;
    let c = this.T.length * 2; while (c < n) c *= 2;
    const P = new Float32Array(c * 3); P.set(this.P); this.P = P;
    const T = new Float32Array(c); T.set(this.T); this.T = T;
    const UV = new Float32Array(c * 2).fill(-1e3); UV.set(this.UV); this.UV = UV;
  }
  _gi(n) {
    if (n <= this.I.length) return;
    let c = this.I.length * 2; while (c < n) c *= 2;
    const I = new Uint32Array(c); I.set(this.I); this.I = I;
  }
  v(x, y, z, t) {
    if (this.nv >= this.T.length) this._gv(this.nv + 1);
    const k = this.nv * 3; this.P[k] = x; this.P[k + 1] = y; this.P[k + 2] = z;
    this.T[this.nv] = t === undefined ? -1 : t;
    return this.nv++;
  }
  tri(a, b, c) {
    if (this.ni + 3 > this.I.length) this._gi(this.ni + 3);
    const I = this.I, k = this.ni; I[k] = a; I[k + 1] = b; I[k + 2] = c; this.ni += 3;
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  vol(i0) {
    let s = 0; const P = this.P, I = this.I;
    for (let k = i0; k < this.ni; k += 3) {
      const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
      s += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1])
         - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c])
         + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
    }
    return s / 6;
  }
  flip(i0) { const I = this.I; for (let k = i0; k < this.ni; k += 3) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; } }
  orient(i0) { if (this.vol(i0) < 0) this.flip(i0); }
  add(m) {
    const off = this.nv;
    this._gv(this.nv + m.nv);
    this.P.set(m.P.subarray(0, m.nv * 3), this.nv * 3); this.T.set(m.T.subarray(0, m.nv), this.nv); this.UV.set(m.UV.subarray(0, m.nv * 2), this.nv * 2); this.nv += m.nv;
    this._gi(this.ni + m.ni);
    for (let k = 0; k < m.ni; k++) this.I[this.ni + k] = m.I[k] + off;
    this.ni += m.ni;
  }
  move(dx, dy, dz, v0) {
    const P = this.P;
    for (let k = (v0 || 0) * 3; k < this.nv * 3; k += 3) { P[k] += dx; P[k + 1] += dy; P[k + 2] += dz; }
  }
  out() { return { pos: this.P.slice(0, this.nv * 3), idx: this.I.slice(0, this.ni), th: this.T.slice(0, this.nv) }; }
}

/* ---------- 2D polygons ---------- */
function area2(pts) { let s = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1]; return s / 2; }
function ccw(pts) { return area2(pts) < 0 ? pts.slice().reverse() : pts; }
function cw(pts) { return area2(pts) > 0 ? pts.slice().reverse() : pts; }
function rect(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
function circle(cx, cy, r, n) { n = n || 48; const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; }
function jit(k) { return (((k * 2654435761) >>> 0) % 1000 - 500) * 2e-9; }
function segsFor(r, res) { return clamp(Math.round(TAU * r / Math.max(0.6, res * 3)), 24, 256); }

/* signed distance to a closed polygon (negative inside) */
function sdPoly(v, px, py) {
  let d = Infinity, s = 1;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
    const ex = v[j][0] - v[i][0], ey = v[j][1] - v[i][1], wx = px - v[i][0], wy = py - v[i][1];
    const h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
    const bx = wx - ex * h, by = wy - ey * h; const dd = bx * bx + by * by; if (dd < d) d = dd;
    const c1 = py >= v[i][1], c2 = py < v[j][1], c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}

/* ---------- earcut (polygon with holes -> triangles), after mapbox/earcut ---------- */
function Node(i, x, y) { this.i = i; this.x = x; this.y = y; this.prev = null; this.next = null; this.steiner = false; }
function earcut(data, holeIndices) {
  const hasHoles = holeIndices && holeIndices.length;
  const outerLen = hasHoles ? holeIndices[0] * 2 : data.length;
  let outer = linkedList(data, 0, outerLen, true);
  const tris = [];
  if (!outer || outer.next === outer.prev) return tris;
  if (hasHoles) outer = eliminateHoles(data, holeIndices, outer);
  earcutLinked(outer, tris, 0);
  return tris;
}
function linkedList(data, start, end, clockwise) {
  let last;
  if (clockwise === (signedArea(data, start, end) > 0)) { for (let i = start; i < end; i += 2) last = insertNode(i, data[i], data[i + 1], last); }
  else { for (let i = end - 2; i >= start; i -= 2) last = insertNode(i, data[i], data[i + 1], last); }
  if (last && equals(last, last.next)) { removeNode(last); last = last.next; }
  return last;
}
function filterPoints(start, end) {
  if (!start) return start; if (!end) end = start;
  let p = start, again;
  do {
    again = false;
    if (!p.steiner && (equals(p, p.next) || area(p.prev, p, p.next) === 0)) {
      removeNode(p); p = end = p.prev; if (p === p.next) break; again = true;
    } else p = p.next;
  } while (again || p !== end);
  return end;
}
function earcutLinked(ear, tris, pass) {
  if (!ear) return;
  let stop = ear;
  while (ear.prev !== ear.next) {
    const prev = ear.prev, next = ear.next;
    if (isEar(ear)) {
      tris.push(prev.i / 2, ear.i / 2, next.i / 2);
      removeNode(ear); ear = next.next; stop = next.next; continue;
    }
    ear = next;
    if (ear === stop) {
      if (!pass) earcutLinked(filterPoints(ear), tris, 1);
      else if (pass === 1) { ear = cureLocalIntersections(filterPoints(ear), tris); earcutLinked(ear, tris, 2); }
      break;
    }
  }
}
function isEar(ear) {
  const a = ear.prev, b = ear, c = ear.next;
  if (area(a, b, c) >= 0) return false;
  let p = ear.next.next;
  while (p !== ear.prev) {
    if (pointInTriangle(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y) && area(p.prev, p, p.next) >= 0) return false;
    p = p.next;
  }
  return true;
}
function cureLocalIntersections(start, tris) {
  let p = start;
  do {
    const a = p.prev, b = p.next.next;
    if (!equals(a, b) && intersects(a, p, p.next, b) && locallyInside(a, b) && locallyInside(b, a)) {
      tris.push(a.i / 2, p.i / 2, b.i / 2); removeNode(p); removeNode(p.next); p = start = b;
    }
    p = p.next;
  } while (p !== start);
  return filterPoints(p);
}
function eliminateHoles(data, holeIndices, outer) {
  const queue = [];
  for (let i = 0; i < holeIndices.length; i++) {
    const start = holeIndices[i] * 2, end = i < holeIndices.length - 1 ? holeIndices[i + 1] * 2 : data.length;
    const list = linkedList(data, start, end, false);
    if (list === list.next) list.steiner = true;
    queue.push(getLeftmost(list));
  }
  queue.sort((a, b) => a.x - b.x);
  for (const q of queue) outer = eliminateHole(q, outer);
  return outer;
}
function eliminateHole(hole, outer) {
  const bridge = findHoleBridge(hole, outer);
  if (!bridge) return outer;
  const br = splitPolygon(bridge, hole);
  filterPoints(br, br.next);
  return filterPoints(bridge, bridge.next);
}
function findHoleBridge(hole, outer) {
  let p = outer; const hx = hole.x, hy = hole.y; let qx = -Infinity, m;
  do {
    if (hy <= p.y && hy >= p.next.y && p.next.y !== p.y) {
      const x = p.x + (hy - p.y) * (p.next.x - p.x) / (p.next.y - p.y);
      if (x <= hx && x > qx) { qx = x; m = p.x < p.next.x ? p : p.next; if (x === hx) return m; }
    }
    p = p.next;
  } while (p !== outer);
  if (!m) return null;
  const stop = m, mx = m.x, my = m.y; let tanMin = Infinity;
  p = m;
  do {
    if (hx >= p.x && p.x >= mx && hx !== p.x && pointInTriangle(hy < my ? hx : qx, hy, mx, my, hy < my ? qx : hx, hy, p.x, p.y)) {
      const tan = Math.abs(hy - p.y) / (hx - p.x);
      if (locallyInside(p, hole) && (tan < tanMin || (tan === tanMin && (p.x > m.x || (p.x === m.x && sectorContainsSector(m, p)))))) { m = p; tanMin = tan; }
    }
    p = p.next;
  } while (p !== stop);
  return m;
}
function sectorContainsSector(m, p) { return area(m.prev, m, p.prev) < 0 && area(p.next, m, m.next) < 0; }
function getLeftmost(start) { let p = start, l = start; do { if (p.x < l.x || (p.x === l.x && p.y < l.y)) l = p; p = p.next; } while (p !== start); return l; }
function pointInTriangle(ax, ay, bx, by, cx, cy, px, py) {
  return (cx - px) * (ay - py) - (ax - px) * (cy - py) >= 0 && (ax - px) * (by - py) - (bx - px) * (ay - py) >= 0 && (bx - px) * (cy - py) - (cx - px) * (by - py) >= 0;
}
function area(p, q, r) { return (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y); }
function equals(a, b) { return a.x === b.x && a.y === b.y; }
function intersects(p1, q1, p2, q2) {
  const o1 = Math.sign(area(p1, q1, p2)), o2 = Math.sign(area(p1, q1, q2)), o3 = Math.sign(area(p2, q2, p1)), o4 = Math.sign(area(p2, q2, q1));
  return o1 !== o2 && o3 !== o4;
}
function locallyInside(a, b) { return area(a.prev, a, a.next) < 0 ? area(a, b, a.next) >= 0 && area(a, a.prev, b) >= 0 : area(a, b, a.prev) < 0 || area(a, a.next, b) < 0; }
function splitPolygon(a, b) {
  const a2 = new Node(a.i, a.x, a.y), b2 = new Node(b.i, b.x, b.y), an = a.next, bp = b.prev;
  a.next = b; b.prev = a; a2.next = an; an.prev = a2; b2.next = a2; a2.prev = b2; bp.next = b2; b2.prev = bp;
  return b2;
}
function insertNode(i, x, y, last) {
  const p = new Node(i, x, y);
  if (!last) { p.prev = p; p.next = p; } else { p.next = last.next; p.prev = last; last.next.prev = p; last.next = p; }
  return p;
}
function removeNode(p) { p.next.prev = p.prev; p.prev.next = p.next; }
function signedArea(data, start, end) { let s = 0; for (let i = start, j = end - 2; i < end; i += 2) { s += (data[j] - data[i]) * (data[i + 1] + data[j + 1]); j = i; } return s; }

/* ---------- solid primitives (each one is a closed, outward-facing shell) ---------- */

/* Masked heightfield: a sheet of varying thickness laid on any surface.
   Grid nodes (nu x nv) at u0+i*du, v0+j*dv. cellIn marks which cells exist.
   T holds thickness per node. map(u,v,t,out) places a point; t=0 is the back.
   The back is filled with column strips, so it costs two triangles per column
   instead of two per cell. Optional sdf snaps boundary nodes onto a smooth outline. */
function sheet(mb, o) {
  const nu = o.nu, nv = o.nv, wrap = !!o.wrap, T = o.T, cellIn = o.cellIn, map = o.map;
  const ncu = wrap ? nu : nu - 1, ncv = nv - 1, NI = nu * nv;
  const inC = (ci, cj) => {
    if (cj < 0 || cj >= ncv) return 0;
    if (ci < 0 || ci >= ncu) { if (!wrap) return 0; ci = (ci + ncu) % ncu; }
    return cellIn[cj * ncu + ci];
  };
  const nid = (i, j) => j * nu + (wrap ? (i + nu) % nu : i);
  // cells that touch only at a corner would share one edge between four walls; fill the gap
  for (let pass = 0; pass < 4; pass++) {
    let fixed = 0;
    for (let cj = 0; cj < ncv - 1; cj++) for (let ci = 0; ci < (wrap ? ncu : ncu - 1); ci++) {
      const a = inC(ci, cj), b = inC(ci + 1, cj), c = inC(ci, cj + 1), d = inC(ci + 1, cj + 1);
      if (a === d && b === c && a !== b) {
        const i2 = (ci + 1) % ncu;
        if (a) { cellIn[cj * ncu + i2] = 1; cellIn[(cj + 1) * ncu + ci] = 1; }
        else { cellIn[cj * ncu + ci] = 1; cellIn[(cj + 1) * ncu + i2] = 1; }
        fixed++;
      }
    }
    if (!fixed) break;
  }
  const U = new Float32Array(NI), V = new Float32Array(NI), bnd = new Uint8Array(NI), used = new Uint8Array(NI);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const n = j * nu + i;
    U[n] = o.u0 + i * o.du; V[n] = o.v0 + j * o.dv;
    const c = inC(i - 1, j - 1) + inC(i, j - 1) + inC(i - 1, j) + inC(i, j);
    used[n] = c > 0 ? 1 : 0; bnd[n] = c > 0 && c < 4 ? 1 : 0;
  }
  if (o.sdf) {
    const lim = 0.75 * Math.max(o.du, o.dv), h = Math.min(o.du, o.dv) * 0.25, sdf = o.sdf;
    for (let n = 0; n < NI; n++) {
      if (!bnd[n]) continue;
      let u = U[n], v = V[n];
      for (let it = 0; it < 3; it++) {
        const s = sdf(u, v);
        if (Math.abs(s) > lim || Math.abs(s) < 1e-4) break;
        const gx = (sdf(u + h, v) - sdf(u - h, v)) / (2 * h), gy = (sdf(u, v + h) - sdf(u, v - h)) / (2 * h);
        const g2 = gx * gx + gy * gy; if (g2 < 1e-6) break;
        u -= s * gx / g2; v -= s * gy / g2;
      }
      if (Math.abs(u - U[n]) <= lim && Math.abs(v - V[n]) <= lim) { U[n] = u; V[n] = v; }
    }
  }
  const F = new Int32Array(NI).fill(-1), B = new Int32Array(NI).fill(-1), q = [0, 0, 0];
  for (let n = 0; n < NI; n++) {
    if (!used[n]) continue;
    map(U[n], V[n], T[n], q); F[n] = mb.v(q[0], q[1], q[2], T[n]);
    if (o.uv) { mb.UV[F[n] * 2] = U[n]; mb.UV[F[n] * 2 + 1] = V[n]; }
    if (bnd[n]) { map(U[n], V[n], 0, q); B[n] = mb.v(q[0], q[1], q[2], T[n]); }
  }
  const i0 = mb.ni;
  const wall = (p, qn) => mb.quad(F[qn], F[p], B[p], B[qn]);
  for (let cj = 0; cj < ncv; cj++) for (let ci = 0; ci < ncu; ci++) {
    if (!cellIn[cj * ncu + ci]) continue;
    const n00 = nid(ci, cj), n10 = nid(ci + 1, cj), n11 = nid(ci + 1, cj + 1), n01 = nid(ci, cj + 1);
    mb.tri(F[n00], F[n10], F[n11]); mb.tri(F[n00], F[n11], F[n01]);
    if (!inC(ci, cj - 1)) wall(n00, n10);
    if (!inC(ci + 1, cj)) wall(n10, n11);
    if (!inC(ci, cj + 1)) wall(n11, n01);
    if (!inC(ci - 1, cj)) wall(n01, n00);
  }
  const L = [], R = [], LJ = [], RJ = [];
  for (let ci = 0; ci < ncu; ci++) {
    let cj = 0;
    while (cj < ncv) {
      if (!cellIn[cj * ncu + ci]) { cj++; continue; }
      const j0 = cj; while (cj < ncv && cellIn[cj * ncu + ci]) cj++;
      const j1 = cj;
      L.length = R.length = LJ.length = RJ.length = 0;
      for (let j = j0; j <= j1; j++) {
        const a = B[nid(ci, j)], b = B[nid(ci + 1, j)];
        if (a >= 0) { L.push(a); LJ.push(j); }
        if (b >= 0) { R.push(b); RJ.push(j); }
      }
      let a = 0, b = 0; const m = L.length - 1, nn = R.length - 1;
      while (a < m || b < nn) {
        if (a < m && (b >= nn || LJ[a + 1] <= RJ[b + 1])) { mb.tri(L[a], L[a + 1], R[b]); a++; }
        else { mb.tri(L[a], R[b + 1], R[b]); b++; }
      }
    }
  }
  mb.orient(i0);
}

/* Revolve a closed (r,z) profile around Z. xf(x,y,z)->[x,y,z] places it. */
function lathe(mb, prof, o) {
  o = o || {};
  const a0 = o.a0 || 0, a1 = o.a1 === undefined ? a0 + TAU : o.a1;
  const full = a1 - a0 >= TAU - 1e-9, S = o.segs || 64, ns = full ? S : S + 1, xf = o.xf, th = o.th === undefined ? -1 : o.th;
  const pr = ccw(prof), n = pr.length, ring = [];
  for (let k = 0; k < n; k++) {
    const r = pr[k][0], z = pr[k][1];
    if (r < 1e-7) { const p = xf ? xf(0, 0, z) : [0, 0, z]; ring.push(mb.v(p[0], p[1], p[2], th)); continue; }
    const first = mb.nv;
    for (let s = 0; s < ns; s++) {
      const a = a0 + (a1 - a0) * s / S, x = r * Math.cos(a), y = r * Math.sin(a);
      const p = xf ? xf(x, y, z) : [x, y, z]; mb.v(p[0], p[1], p[2], th);
    }
    ring.push(-first - 1);
  }
  const at = (k, s) => { const v = ring[k]; return v >= 0 ? v : -v - 1 + (full ? s % S : s); };
  const axis = k => ring[k] >= 0;
  const i0 = mb.ni;
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n;
    if (axis(k) && axis(k2)) continue;
    for (let s = 0; s < S; s++) {
      if (axis(k)) mb.tri(at(k, 0), at(k2, s + 1), at(k2, s));
      else if (axis(k2)) mb.tri(at(k, s), at(k, s + 1), at(k2, 0));
      else mb.quad(at(k, s), at(k, s + 1), at(k2, s + 1), at(k2, s));
    }
  }
  if (!full) {
    const flat = []; for (const p of pr) { const k = flat.length; flat.push(p[0] + jit(k), p[1] + jit(k + 1)); }
    const t = earcut(flat);
    for (let k = 0; k < t.length; k += 3) {
      let a = t[k], b = t[k + 1], c = t[k + 2];
      const ar = (pr[b][0] - pr[a][0]) * (pr[c][1] - pr[a][1]) - (pr[c][0] - pr[a][0]) * (pr[b][1] - pr[a][1]);
      if (ar < 0) { const x = b; b = c; c = x; }
      mb.tri(at(a, 0), at(b, 0), at(c, 0));
      mb.tri(at(a, S), at(c, S), at(b, S));
    }
  }
  mb.orient(i0);
}

/* Extrude a 2D outline (with optional holes) between z0 and z1. */
function extrude(mb, outer, holes, z0, z1, xf, th) {
  th = th === undefined ? -1 : th;
  const cs = [ccw(outer)].concat((holes || []).map(cw));
  const flat = [], hi = [], bot = [], top = [];
  for (let c = 0; c < cs.length; c++) {
    if (c) hi.push(flat.length / 2);
    for (const p of cs[c]) {
      // a tiny jitter on the triangulation input only breaks exact ties between holes
      const k = flat.length;
      flat.push(p[0] + jit(k), p[1] + jit(k + 1));
      const b = xf ? xf(p[0], p[1], z0) : [p[0], p[1], z0], t = xf ? xf(p[0], p[1], z1) : [p[0], p[1], z1];
      bot.push(mb.v(b[0], b[1], b[2], th)); top.push(mb.v(t[0], t[1], t[2], th));
    }
  }
  const i0 = mb.ni;
  let base = 0;
  for (const c of cs) {
    const n = c.length;
    for (let k = 0; k < n; k++) { const p = base + k, qq = base + (k + 1) % n; mb.quad(bot[p], bot[qq], top[qq], top[p]); }
    base += n;
  }
  const t = earcut(flat, hi);
  for (let k = 0; k < t.length; k += 3) {
    let a = t[k], b = t[k + 1], c = t[k + 2];
    const ar = (flat[b * 2] - flat[a * 2]) * (flat[c * 2 + 1] - flat[a * 2 + 1]) - (flat[c * 2] - flat[a * 2]) * (flat[b * 2 + 1] - flat[a * 2 + 1]);
    if (ar < 0) { const x = b; b = c; c = x; }
    mb.tri(top[a], top[b], top[c]); mb.tri(bot[a], bot[c], bot[b]);
  }
  mb.orient(i0);
}

/* Box from two corners, optionally transformed. */
function box(mb, x0, y0, z0, x1, y1, z1, xf, th) { extrude(mb, rect(x0, y0, x1, y1), null, z0, z1, xf, th); }

/* A solid through a run of convex rings (same point count each), capped at both ends. */
function loft(mb, rings) {
  const n = rings[0].length, ids = rings.map(r => r.map(q => mb.v(q[0], q[1], q[2]))), i0 = mb.ni;
  for (let j = 0; j + 1 < ids.length; j++) for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; mb.quad(ids[j][k], ids[j][k1], ids[j + 1][k1], ids[j + 1][k]); }
  const a = ids[0], b = ids[ids.length - 1];
  for (let k = 1; k + 1 < n; k++) { mb.tri(a[0], a[k + 1], a[k]); mb.tri(b[0], b[k], b[k + 1]); }
  mb.orient(i0);
}

/* ---------- solid subtraction (a small BSP after Evan Wallace's csg.js) ----------
   The light box's windows, slot and socket are cut out of a solid block.
   Solids are lists of convex polygons { vs: [[x, y, z]...], pl: { n, w } } wound counter-clockwise from outside. */
const CSG_EPS = 1e-5;
const v3dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function cPlane(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(n[0], n[1], n[2]) || 1;
  n[0] /= l; n[1] /= l; n[2] /= l;
  return { n, w: v3dot(n, a) };
}
function cPoly(vs, pl) {
  if (pl) return { vs, pl };
  // plane from the widest corner, so slivers still get a good normal
  let best = null, ba = -1;
  for (let i = 0; i < vs.length; i++) {
    const a = vs[i], b = vs[(i + 1) % vs.length], c = vs[(i + 2) % vs.length];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - b[0], vy = c[1] - b[1], vz = c[2] - b[2];
    const ar = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    if (ar > ba) { ba = ar; best = i; }
  }
  return { vs, pl: cPlane(vs[best], vs[(best + 1) % vs.length], vs[(best + 2) % vs.length]) };
}
const cFlip = p => ({ vs: p.vs.slice().reverse(), pl: { n: [-p.pl.n[0], -p.pl.n[1], -p.pl.n[2]], w: -p.pl.w } });
function cSplit(pl, poly, cf, cb, f, b) {
  const types = []; let all = 0;
  for (const v of poly.vs) { const t = v3dot(pl.n, v) - pl.w, ty = t < -CSG_EPS ? 2 : t > CSG_EPS ? 1 : 0; all |= ty; types.push(ty); }
  if (all === 0) (v3dot(pl.n, poly.pl.n) > 0 ? cf : cb).push(poly);
  else if (all === 1) f.push(poly);
  else if (all === 2) b.push(poly);
  else {
    const fs = [], bs = [], n = poly.vs.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ti = types[i], tj = types[j], vi = poly.vs[i], vj = poly.vs[j];
      if (ti !== 2) fs.push(vi);
      if (ti !== 1) bs.push(vi);
      if ((ti | tj) === 3) {
        const d = [vj[0] - vi[0], vj[1] - vi[1], vj[2] - vi[2]], t = (pl.w - v3dot(pl.n, vi)) / v3dot(pl.n, d);
        const v = [vi[0] + d[0] * t, vi[1] + d[1] * t, vi[2] + d[2] * t]; fs.push(v); bs.push(v);
      }
    }
    if (fs.length >= 3) f.push({ vs: fs, pl: poly.pl });
    if (bs.length >= 3) b.push({ vs: bs, pl: poly.pl });
  }
}
class CNode {
  constructor(ps) { this.pl = null; this.f = null; this.b = null; this.ps = []; if (ps) this.build(ps); }
  invert() {
    this.ps = this.ps.map(cFlip);
    if (this.pl) this.pl = { n: [-this.pl.n[0], -this.pl.n[1], -this.pl.n[2]], w: -this.pl.w };
    if (this.f) this.f.invert();
    if (this.b) this.b.invert();
    const t = this.f; this.f = this.b; this.b = t;
  }
  clip(ps) {
    if (!this.pl) return ps.slice();
    let f = [], b = [];
    for (const p of ps) cSplit(this.pl, p, f, b, f, b);
    if (this.f) f = this.f.clip(f);
    b = this.b ? this.b.clip(b) : [];
    return f.concat(b);
  }
  clipTo(t) { this.ps = t.clip(this.ps); if (this.f) this.f.clipTo(t); if (this.b) this.b.clipTo(t); }
  all() { const out = this.ps.slice(); if (this.f) out.push(...this.f.all()); if (this.b) out.push(...this.b.all()); return out; }
  build(ps) {
    if (!ps.length) return;
    if (!this.pl) this.pl = ps[0].pl;
    const f = [], b = [];
    for (const p of ps) cSplit(this.pl, p, this.ps, this.ps, f, b);
    if (f.length) (this.f || (this.f = new CNode())).build(f);
    if (b.length) (this.b || (this.b = new CNode())).build(b);
  }
}
function csgSub(a, b) {
  const A = new CNode(a), B = new CNode(b);
  A.invert(); A.clipTo(B); B.clipTo(A); B.invert(); B.clipTo(A); B.invert(); A.build(B.all()); A.invert();
  return A.all();
}
// a convex solid from its corner points and faces (any winding; each face is turned to face away from the middle)
function cConvex(pts, faces) {
  const c = [0, 1, 2].map(k => pts.reduce((s, p) => s + p[k], 0) / pts.length);
  return faces.map(f => { let p = cPoly(f.map(i => pts[i])); if (v3dot(p.pl.n, c) - p.pl.w > 0) p = cFlip(p); return p; });
}
// six-faced solid: four bottom corners then the four above them, in the same order round
const HEX = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
const cHex = pts => cConvex(pts, HEX);
const cBox = (x0, y0, z0, x1, y1, z1) => cHex([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]);
// a solid of revolution about the z axis through (cx, cy): profile [r, z] from the axis round and back to it
function cLathe(prof, n, cx, cy) {
  const ps = [];
  for (let k = 0; k + 1 < prof.length; k++) for (let j = 0; j < n; j++) {
    const a0 = j / n * TAU, a1 = (j + 1) / n * TAU, [r0, z0] = prof[k], [r1, z1] = prof[k + 1];
    const q = [[cx + r0 * Math.cos(a0), cy + r0 * Math.sin(a0), z0], [cx + r0 * Math.cos(a1), cy + r0 * Math.sin(a1), z0], [cx + r1 * Math.cos(a1), cy + r1 * Math.sin(a1), z1], [cx + r1 * Math.cos(a0), cy + r1 * Math.sin(a0), z1]];
    const vs = r0 < 1e-9 ? [q[0], q[2], q[3]] : r1 < 1e-9 ? [q[0], q[1], q[2]] : q;
    ps.push(cPoly(vs));
  }
  // wound consistently; turn the lot if it came out inside-out
  let vol = 0;
  for (const p of ps) for (let i = 1; i + 1 < p.vs.length; i++) { const a = p.vs[0], b = p.vs[i], c = p.vs[i + 1]; vol += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  return vol < 0 ? ps.map(cFlip) : ps;
}
const cMap = (ps, f) => ps.map(p => cPoly(p.vs.map(f)));
/* polygons -> closed mesh. The cuts leave T-junctions (a corner of one face sitting on another face's edge);
   those points are added to the edges they touch so every edge is shared exactly twice once welded. */
function csgMesh(mb, ps, xf) {
  // weld points closer than TOL; neighbouring cells are searched too, so two points either side of a cell edge still meet
  const TOL = 1e-4, cells = new Map(), V = [];
  const id = v => {
    const cx = Math.floor(v[0] / TOL), cy = Math.floor(v[1] / TOL), cz = Math.floor(v[2] / TOL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const l = cells.get((cx + i) + ',' + (cy + j) + ',' + (cz + k));
      if (l) for (const n of l) { const q = V[n]; if (Math.abs(q[0] - v[0]) < TOL && Math.abs(q[1] - v[1]) < TOL && Math.abs(q[2] - v[2]) < TOL) return n; }
    }
    const n = V.length, key = cx + ',' + cy + ',' + cz; V.push(v);
    (cells.get(key) || cells.set(key, []).get(key)).push(n);
    return n;
  };
  const polys = ps.map(p => { const o = []; for (const v of p.vs) { const i = id(v); if (o[o.length - 1] !== i) o.push(i); } if (o.length > 1 && o[0] === o[o.length - 1]) o.pop(); return o; }).filter(o => o.length >= 3);
  const byX = V.map((v, i) => i).sort((a, b) => V[a][0] - V[b][0]), xs = byX.map(i => V[i][0]);
  const lower = x => { let lo = 0, hi = xs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] < x) lo = m + 1; else hi = m; } return lo; };
  const onEdge = (a, b) => {
    const A = V[a], B = V[b], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L2 = v3dot(d, d), hit = [];
    if (L2 < 1e-12) return hit;
    for (let k = lower(Math.min(A[0], B[0]) - TOL); k < xs.length && xs[k] <= Math.max(A[0], B[0]) + TOL; k++) {
      const i = byX[k]; if (i === a || i === b) continue;
      const P = V[i], w = [P[0] - A[0], P[1] - A[1], P[2] - A[2]], t = v3dot(w, d) / L2;
      if (t <= 1e-7 || t >= 1 - 1e-7) continue;
      const ex = w[0] - d[0] * t, ey = w[1] - d[1] * t, ez = w[2] - d[2] * t;
      if (ex * ex + ey * ey + ez * ez < TOL * TOL) hit.push([t, i]);
    }
    return hit.sort((p, q) => p[0] - q[0]).map(h => h[1]);
  };
  const out = V.map(v => { const p = xf ? xf(v[0], v[1], v[2]) : v; return mb.v(p[0], p[1], p[2]); });
  const i0 = mb.ni;
  for (const o of polys) {
    const ring = [];
    for (let k = 0; k < o.length; k++) { ring.push(o[k]); ring.push(...onEdge(o[k], o[(k + 1) % o.length])); }
    if (ring.length === 3) { mb.tri(out[ring[0]], out[ring[1]], out[ring[2]]); continue; }
    // convex, possibly with points along its edges: fan from its middle
    const c = [0, 1, 2].map(j => o.reduce((s, i) => s + V[i][j], 0) / o.length), cp = xf ? xf(c[0], c[1], c[2]) : c, ci = mb.v(cp[0], cp[1], cp[2]);
    for (let k = 0; k < ring.length; k++) mb.tri(ci, out[ring[k]], out[ring[(k + 1) % ring.length]]);
  }
  mb.orient(i0);
}

/* ---------- image sampling and thickness ---------- */
function sampler(img) {
  if (!img) return () => 1;
  const w = img.w, h = img.h, d = img.data;
  return (x, y) => {
    const fx = clamp(x, 0, 1) * (w - 1), fy = clamp(y, 0, 1) * (h - 1);
    const ix = Math.min(w - 2, fx | 0), iy = Math.min(h - 2, fy | 0);
    if (w < 2 || h < 2) return d[0];
    const tx = fx - ix, ty = fy - iy, k = iy * w + ix;
    return lerp(lerp(d[k], d[k + 1], tx), lerp(d[k + w], d[k + w + 1], tx), ty);
  };
}
/* gray (0 white .. 1 black inverted: L is brightness, 1 = white) to thickness.
   Linear: min + (255 - gray) / 255 * (max - min).
   Light-corrected picks the thickness whose transmitted light matches the photo's brightness,
   using the same absorption the backlit preview draws with. */
const KLIGHT = 1.25;
function litT(L, p) {
  if (p.curve === 'light') {
    const r = Math.exp(-KLIGHT * (p.maxT - p.minT)), lin = Math.pow(clamp(L, 0, 1), 2.2);
    return p.minT - Math.log(r + (1 - r) * lin) / KLIGHT;
  }
  return p.minT + (1 - L) * (p.maxT - p.minT);
}
function fillT(nu, nv, du, dv, u0, v0, tf) {
  const T = new Float32Array(nu * nv);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) T[j * nu + i] = tf(u0 + i * du, v0 + j * dv);
  return T;
}
/* the preview's thickness map: the same thickness function sampled at export detail */
function makeTex(tf, u0, v0, lenU, lenV, texRes, wrap) {
  texRes = Math.max(texRes, Math.max(lenU, lenV) / 4000);
  const gu = grid(lenU, texRes, wrap), gv = grid(lenV, texRes, false), w = gu.n, h = gv.n;
  const data = fillT(w, h, gu.d, gv.d, u0, v0, tf);
  const sx = wrap ? 1 / lenU : (w - 1) / (w * lenU), ox = wrap ? 0.5 / w - u0 / lenU : (0.5 - u0 * (w - 1) / lenU) / w;
  const sy = (h - 1) / (h * lenV), oy = (0.5 - v0 * (h - 1) / lenV) / h;
  return { w, h, data, wrap: !!wrap, lenU, xf: [sx, ox, sy, oy] };
}
/* frame band of width fw and thickness ft, chamfered into the image at the overhang angle */
function bandT(e, fw, ft, tImg, ang) {
  if (e <= fw) return ft;
  const slope = Math.tan(clamp(ang, 5, 89.9) * D2R);
  return Math.max(tImg, ft - (e - fw) * slope);
}

/* ---------- rasters: every surface is one vertex per image pixel ---------- */
// raster size: floor(mm / resolution), at least 2
function rdim(mm, res) { return Math.max(2, Math.floor(mm / res)); }
// sample a photo grid with drawImage's pixel-centre convention (fx, fy in 0..1 across the photo)
function sampC(img, fx, fy) {
  if (!img) return 1;
  const s = img._s || (img._s = sampler(img));
  return s((fx * img.w - 0.5) / Math.max(1, img.w - 1), (fy * img.h - 0.5) / Math.max(1, img.h - 1));
}
// photo -> thickness raster (row 0 is the top of the picture)
function rasterT(img, cols, rows, p) {
  const T = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) T[r * cols + c] = litT(sampC(img, (c + 0.5) / cols, (r + 0.5) / rows), p);
  return T;
}
// overhang ramp: the top rows rise to max thickness, falling by tan(angle) per mm below the top edge
function topRamp(T, cols, rows, surfH, p, ang) {
  const slope = Math.tan(clamp(ang, 5, 89.9) * D2R);
  for (let r = 0; r < rows; r++) {
    const e = r / Math.max(rows - 1, 1) * surfH, S = p.maxT - e * slope;
    if (S <= p.minT) break;
    for (let c = 0; c < cols; c++) if (T[r * cols + c] < S) T[r * cols + c] = S;
  }
  return T;
}
// a raster (row 0 top) as the viewer's thickness map, addressed by 0..1 surface coordinates
function texFromT(T, cols, rows, wrap) {
  const w = wrap ? cols - 1 : cols, h = rows, data = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) data[j * w + i] = T[(rows - 1 - j) * cols + (wrap && i === 0 ? cols - 1 : i)];
  return { w, h, data, wrap: !!wrap, lenU: 1, xf: wrap ? [1, 0.5 / w, (h - 1) / h, 0.5 / h] : [(w - 1) / w, 0.5 / w, (h - 1) / h, 0.5 / h] };
}
// a raster with an optional skirt (columns and rows of max thickness reaching into a frame) as a sheet
function rasterSheet(mb, T, cols, rows, o) {
  const sk = o.skirt ? 1 : 0, nu = cols + 2 * sk - (o.wrap ? 1 : 0), nv = rows + 2 * sk, A = new Float32Array(nu * nv);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const r = rows - 1 - (j - sk), c = o.wrap && i === 0 ? cols - 1 : i - sk;
    A[j * nu + i] = r < 0 || r >= rows || c < 0 || c >= cols ? o.skirtT : T[r * cols + c];
  }
  const du = 1 / (cols - 1), dv = 1 / (rows - 1);
  sheet(mb, { nu, nv, wrap: !!o.wrap, du, dv, u0: -sk * du, v0: -sk * dv, T: A, cellIn: new Uint8Array((o.wrap ? nu : nu - 1) * (nv - 1)).fill(1), uv: true, map: o.map });
}

/* grid helper */
function grid(len, res, wrap) {
  const n = Math.max(2, Math.round(len / res));
  return wrap ? { n, d: len / n } : { n: n + 1, d: len / n };
}

/* ---------- generators ---------- */
const G = {};

/* ===== Curved lamp =====
   A flat lithophane with the same frame on all four sides,
   wrapped round with its flat back inside. Lengths round the curve are measured on that flat back. The frame
   is full thickness at the outside edge and slopes down to the relief's thickest at the overhang angle, the
   slope counted inside the frame width, so the picture starts exactly a frame width in from every edge. The
   photos sit side by side in one strip (picture spacing at the maximum thickness), one vertex per pixel. The
   height is the whole print's, frame and base included. With the base, the frame's bottom band sinks into it,
   leaving its slope above. A taper and a wave can shape the profile; the round top lithophane drops into a
   ledge cut in the top band. */
function lampSizes(p) {
  const ft = p.frame === 'none' ? 1 : p.frame === 'tb' ? 2 : 0, wrap = p.angle >= 359.5;
  const c = ft === 1 ? 0 : Math.max(p.frameT, p.maxT), h = ft === 1 ? 0 : p.frameH;
  const b = ft === 1 ? 0 : Math.min(Math.max(0, c - p.maxT) / Math.tan(clamp(p.overhang, 5, 89.9) * D2R), h), f = h - b;
  const base = p.base ? lampBase(p) : null, z0 = base ? base.Hb - Math.max(f, 0.3) : 0;
  const H = Math.max(p.height - z0, 2 * h + 1), n = Math.max(1, Math.min(p.topDisc ? 4 : 5, p.sides | 0));
  const gaps = wrap && n > 1 ? n : n - 1, sideF = ft === 0 && !wrap;
  return { ft, wrap, c, h, b, f, base, z0, H, n, gaps, sideF, depth: ft === 1 ? p.maxT : c, surfH: H - 2 * h };
}
// the diameter at which the photos fill the strip at their own shapes ("size to the photos")
function lampFitDiameter(p, asp) {
  const s = lampSizes(p), A = clamp(p.angle, 10, 360) * D2R;
  const W = s.surfH * asp.reduce((t, x) => t + x, 0) + s.gaps * Math.max(p.borderW, 0);
  return 2 * ((W + (s.sideF ? 2 * s.h : 0)) / A + s.depth);
}
function lampGeom(p) {
  const s = lampSizes(p), { H, wrap, ft, c, h, b, f, n } = s, A = clamp(p.angle, 10, 360) * D2R;
  const l = Math.max(p.diameter / 2, s.depth + 1), tp = (p.taper || 0) / 2, rt = l + tp / 2, rb = l - tp / 2;
  const u = l - s.depth;                                                                // mean radius of the flat back
  const span = s.sideF ? (u * A - 2 * h) / u : A;
  const R = t => rb + (rt - rb) * t + p.waveSize * Math.sin(p.waveN * Math.PI * t);   // outer radius up the height
  const Bk = t => u * R(t) / l;                                                         // flat back of the lithophane
  const surfW = Math.max(u * span, 0.001), surfH = Math.max(s.surfH, 0.001);
  // side photos share the strip in proportion to their shapes
  const asp = p.slotAspects && p.slotAspects.length === n ? p.slotAspects.map(x => x > 0 ? x : 1) : new Array(n).fill(1), aSum = asp.reduce((t, x) => t + x, 0);
  return { H, rt, rb, l, A, wrap, ft, c, h, b, f, u, span, R, Bk, surfW, surfH, n, gaps: s.gaps, sideF: s.sideF, base: s.base, z0: s.z0, asp, aSum };
}
// the round top lithophane and the ledge it sits in
function lampLid(p, g) {
  const m = g.Bk(1), f = Math.max(Math.min(2, g.R(1) - m - 0.5), 0), x = Math.max(2 * (m + f - p.topClr), 0.001);
  const rad = x / 2, wmin = Math.max((p.previewRes || 0.25) * 2, 0.5), v = Math.min(Math.max(p.frameT, 0.001), Math.max(rad - wmin, 0.001));
  const k = Math.max(g.f, p.maxT, 0.001);
  return { ledgeIn: m, ledgeOut: m + f, depth: k, rad, rim: v, img: Math.max(x - 2 * v, 0.001) };
}
function lampBase(p) {
  const cav = !!p.cavity, top = p.lipT + p.pocketDepth, bt = p.baseT === undefined ? 8 : p.baseT;
  return { Hb: cav ? Math.max(bt, top + (p.dowel ? 2 : 0)) : bt, cavTop: top };
}
G.lamp = {
  fitDiameter: lampFitDiameter,
  slots(p) {
    const g = lampGeom(p), s = [], bw = Math.max(0, p.borderW);
    const tot = Math.max(5, g.surfW - g.gaps * bw);
    for (let k = 0; k < g.n; k++) s.push({ id: 'side' + (k + 1), label: 'Side ' + (k + 1), w: Math.max(1, tot * g.asp[k] / g.aSum), h: g.surfH });
    if (p.topDisc) { const L = lampLid(p, g); s.push({ id: 'top', label: 'Top', w: L.img, h: L.img, round: true }); }
    return s;
  },
  build(p, imgs, res, opt) {
    opt = opt || {};
    const g = lampGeom(p), parts = [], warn = [], body = { group: 'lamp', groupName: 'Curved lithophane' };
    const { H, A, wrap, ft, h, b, f, span, R, Bk, base, z0 } = g;
    // with the base, the bottom band's full-thickness part sinks into it, leaving its slope above
    const zb = base && f > 0.3 ? f - 0.3 : 0;
    const mid = -Math.PI / 2, a0 = mid - span / 2;          // faces the default camera
    // photo strip at a given resolution
    const strip = r => {
      const cols = rdim(g.surfW, r), rows = rdim(g.surfH, r), T = new Float32Array(cols * rows);
      const closed = wrap && g.n > 1, nb = closed ? g.n : g.n - 1;
      const M = Math.max(4, Math.floor(g.surfW / r / 4) * 4);
      let bpx = p.borderW > 0 ? Math.floor(p.borderW / r / 4) * 4 : 0;
      if (nb > 0) bpx = Math.max(0, Math.min(bpx, Math.floor((M - g.n) / nb)));
      // slot widths: proportional floors, the remainder handed out one by one, then whole groups of 4
      const room = Math.max(g.n, M - nb * bpx), ws = g.asp.map(a => Math.max(1, Math.floor(room * a / g.aSum)));
      for (let left = room - ws.reduce((t, x) => t + x, 0), k = 0; left > 0; left--, k++) ws[k % g.n]++;
      const segs = [];
      let x = closed ? bpx : 0;
      for (let k = 0; k < g.n; k++) { const sw = Math.max(4, Math.floor(ws[k] / 4) * 4); segs.push([x, x + sw, k]); x += sw + (k < g.n - 1 ? bpx : 0); }
      // the spacing between pictures prints at the maximum thickness, like the frame
      const wd = x;
      for (let c = 0; c < cols; c++) {
        const mx = (c + 0.5) / cols * wd, sg = segs.find(q => mx >= q[0] && mx < q[1]);
        for (let rr = 0; rr < rows; rr++) T[rr * cols + c] = sg ? litT(sampC(imgs['side' + (sg[2] + 1)], (mx - sg[0]) / (sg[1] - sg[0]), (rr + 0.5) / rows), p) : p.maxT;
      }
      return { T, cols, rows };
    };
    const S = strip(res);
    const lit = new MB(S.cols * S.rows * 2);
    rasterSheet(lit, S.T, S.cols, S.rows, { wrap, map(uu, vv, t, o) {
      const z = h + vv * g.surfH, tz = z / H, r = Bk(tz) + t, a = a0 + uu * span;
      o[0] = r * Math.cos(a); o[1] = r * Math.sin(a); o[2] = z0 + z;
    } });
    let tex = null;
    if (opt.texRes) { const St = strip(opt.texRes); tex = texFromT(St.T, St.cols, St.rows, wrap); }
    parts.push(Object.assign({ id: 'litho', name: 'Lithophane', kind: 'litho', mesh: lit, tex }, body));

    // frame: bands, chamfers, side frames; outer surface follows the profile, inner is the lithophane's back
    if (ft !== 1) {
      const fr = new MB(), segs = segsFor(g.l, res), lid = p.topDisc ? lampLid(p, g) : null, e = 0.01;
      const z4 = H - h, aA = mid - A / 2, aB = mid + A / 2;
      const clean = pr => pr.filter((q, i) => { const n = pr[(i + 1) % pr.length]; return Math.abs(q[0] - n[0]) > 1e-6 || Math.abs(q[1] - n[1]) > 1e-6; });
      const lo = clean([[Bk(zb / H), z0 + zb], [R(zb / H), z0 + zb], [R(f / H), z0 + f], [Bk(h / H) + p.maxT, z0 + h + e], [Bk(h / H), z0 + h + e]]);
      const hiTop = lid ? [[R(1), z0 + H], [lid.ledgeOut, z0 + H], [lid.ledgeOut, z0 + H - lid.depth], [Bk((H - lid.depth) / H), z0 + H - lid.depth]] : [[R(1), z0 + H], [Bk(1), z0 + H]];
      const hi = clean([[Bk(z4 / H), z0 + z4 - e], [Bk(z4 / H) + p.maxT, z0 + z4 - e], [R((H - f) / H), z0 + H - f]].concat(hiTop));
      const ang = wrap ? {} : { a0: aA, a1: aB };
      lathe(fr, lo, Object.assign({ segs }, ang)); lathe(fr, hi, Object.assign({ segs }, ang));
      if (g.sideF) {
        // side frames: the same section as the top and bottom bands, laid round the curve on the flat back
        // (the slope's width taken half way down it)
        const iu = 1 / Math.max(g.u, 1e-6), da = h * iu, db = Math.max(da - b / (g.u + (g.c + p.maxT) / 2), 0), nz = Math.max(2, Math.ceil(H / 2)), zs = zb || e;
        const sec = z => { const t = z / H, bk = Bk(t), r = R(t), s = [[0, bk], [0, r]]; if (db > 1e-6) s.push([db, r]); s.push([da + e * iu, bk + p.maxT], [da + e * iu, bk]); return s; };
        for (const end of [aA, aB]) {
          const dir = end === aA ? 1 : -1, rings = [];
          for (let i = 0; i <= nz; i++) { const z = zs + (H - e - zs) * i / nz; rings.push(sec(z).map(([q, r]) => { const an = end + dir * q; return [r * Math.cos(an), r * Math.sin(an), z0 + z]; })); }
          loft(fr, rings);
        }
      }
      parts.push(Object.assign({ id: 'frame', name: 'Frame', kind: 'solid', mesh: fr }, body));
    } else if (p.topDisc) warn.push('The top lithophane needs a frame to sit in; turn the frame on to use it.');

    if (base) {
      // a hair inside the lamp's outer wall, so no ring of the base lands on a ring of the frame when welded
      const m = new MB(); lathe(m, lampBaseProfile(p, R(0) - 0.002, base), { segs: segsFor(R(0), res) });
      parts.push(Object.assign({ id: 'base', name: 'Base', kind: 'solid', mesh: m }, body));
      if (p.cavity && p.pocketD / 2 > R(0) - 2) warn.push('Battery pocket is wider than the lamp; it was narrowed to fit.');
    }

    // round top lithophane: a rim the depth of the ledge with the picture across the middle, flat side down
    if (p.topDisc && ft !== 1) {
      const L = lampLid(p, g), ri = L.img / 2, zb = z0 + H - L.depth;
      const disc = r => {
        const cols = Math.max(8, Math.floor(L.img / r / 2) * 2), T = rasterT(imgs.top, cols, cols, p);
        topRamp(T, cols, cols, L.img, p, p.overhang);
        return { T, cols };
      };
      const D = disc(res), n = D.cols, d = L.img / (n - 1), sk = 0.4, x0 = -ri;
      const Tm = new Float32Array(n * n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) Tm[j * n + i] = D.T[(n - 1 - j) * n + i];
      const ci = new Uint8Array((n - 1) * (n - 1));
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) ci[j * (n - 1) + i] = Math.hypot(x0 + (i + 0.5) * d, x0 + (j + 0.5) * d) < ri + sk ? 1 : 0;
      const m = new MB(n * n * 2);
      sheet(m, { nu: n, nv: n, du: 1 / (n - 1), dv: 1 / (n - 1), u0: 0, v0: 0, T: Tm, cellIn: ci, uv: true, sdf: (uu, vv) => Math.hypot(x0 + uu * L.img, x0 + vv * L.img) - (ri + sk),
        map(uu, vv, t, o) { o[0] = x0 + uu * L.img; o[1] = x0 + vv * L.img; o[2] = zb + t; } });
      lathe(m, [[ri, zb + 0.01], [L.rad, zb + 0.01], [L.rad, zb + L.depth], [ri, zb + L.depth]], { segs: segsFor(L.rad, res) });
      let tex = null;
      if (opt.texRes) { const Dt = disc(opt.texRes); tex = texFromT(Dt.T, Dt.cols, Dt.cols, false); }
      parts.push({ id: 'top', name: 'Top lithophane', kind: 'litho', mesh: m, explode: [0, 0, 30], tex });
    }
    return { parts, warn };
  }
};
// base: a disc as wide as the lamp's foot; a battery pocket opens underneath behind a retaining lip,
// a dowel rises from the centre and a wire hole runs through
function lampBaseProfile(p, R0, B) {
  const rw = Math.max(0, p.wireD / 2), Hb = B.Hb;
  const cavR = Math.min(p.pocketD / 2, R0 - 2), lipR = Math.min(p.lipID / 2, cavR - 0.5), dR = Math.min(p.dowelD / 2, R0 - 2);
  const pr = [];
  // a pocket as deep as the base opens straight into the lamp: the base is a ring with a lip
  if (p.cavity && B.cavTop >= Hb - 1e-6) return [[lipR, 0], [R0, 0], [R0, Hb], [cavR, Hb], [cavR, p.lipT], [lipR, p.lipT]];
  pr.push(p.cavity ? [Math.max(lipR, rw), 0] : [rw, 0], [R0, 0], [R0, Hb]);
  if (p.dowel && dR > rw + 0.8) pr.push([dR, Hb], [dR, Hb + p.dowelH], [rw, Hb + p.dowelH]); else pr.push([rw, Hb]);
  if (p.cavity) { const top = Math.min(B.cavTop, Hb - (p.dowel ? 2 : 0)); pr.push([rw, top], [cavR, top], [cavR, p.lipT], [Math.max(lipR, rw), p.lipT]); }
  const out = [];
  for (const q of pr) { const l = out[out.length - 1]; if (!l || Math.abs(l[0] - q[0]) > 1e-6 || Math.abs(l[1] - q[1]) > 1e-6) out.push(q); }
  if (Math.abs(out[0][0] - out[out.length - 1][0]) < 1e-6 && Math.abs(out[0][1] - out[out.length - 1][1]) < 1e-6) out.pop();
  return out;
}

/* ===== Light box =====
   Light on back and battery: a solid block with the inside hollowed
   out and each lithophane's window cut through its wall, the window's edges sloping out at the overhang angle on
   all four sides. The lithophanes are fused in with their flat side on the inside face and the relief outward.
   The top lithophane slides in from the back, flat side down, along grooves in the side and front walls, through
   a slot cut down the back wall; its back tab closes the slot. Two pieces. The cable tunnel type
   keeps separate slot-in panels. */
function boxOne(p) {
  const W = p.width, D = p.depth, Hh = p.height, F = Math.max(clamp(p.frame, 3, Math.min(W, D, Hh) / 3), p.maxT + 1);
  return { W, D, Hh, F, iw: W - 2 * F, id: D - 2 * F, ih: Hh - 2 * F, pd: p.maxT };
}
G.box = {
  slots(p) {
    if (p.type !== 'tunnel') {
      const o = boxOne(p), s = [{ id: 'front', label: 'Front', w: o.iw, h: o.ih }, { id: 'left', label: 'Left', w: o.id, h: o.ih }, { id: 'right', label: 'Right', w: o.id, h: o.ih }];
      if (p.type === 'battery') s.push({ id: 'back', label: 'Back', w: o.iw, h: o.ih });
      s.push({ id: 'top', label: 'Top', w: o.iw, h: o.id });
      return s;
    }
    const g = boxGeom(p), s = [
      { id: 'front', label: 'Front', w: g.pw, h: g.ph },
      { id: 'left', label: 'Left', w: g.pd, h: g.ph },
      { id: 'right', label: 'Right', w: g.pd, h: g.ph }
    ];
    if (p.type !== 'back') s.push({ id: 'back', label: 'Back', w: g.pw, h: g.ph });
    s.push({ id: 'top', label: 'Top', w: g.tw, h: g.tdp });
    return s;
  },
  build(p, imgs, res, opt) {
    return p.type === 'tunnel' ? boxSlotted(p, imgs, res, opt || {}) : boxFused(p, imgs, res, opt || {});
  }
};
function boxFused(p, imgs, res, opt) {
  const { W, D, Hh, F, iw, id, ih } = boxOne(p), parts = [], warn = [], m = p.maxT;
  if (F > p.frame + 1e-6) warn.push('The frame was widened to ' + F.toFixed(1) + ' mm so it can hold the ' + m + ' mm lithophanes.');
  // k: how far a window's edge slopes out between the relief and the outside face; c: the floor and top-slot depth
  const k = Math.min((F - m) / Math.tan(clamp(p.overhang, 5, 89.9) * D2R), F - m - 0.4), c = F - k, clr = p.topClr;
  const body = { group: 'box', groupName: 'Box' };
  // lithophanes: each window's raster, one vertex per pixel, with an overhang ramp along the top;
  // a skirt of full thickness runs into the frame around it
  const ras = (img, w, h, r) => { const cols = rdim(w, r), rows = rdim(h, r), T = rasterT(img, cols, rows, p); topRamp(T, cols, rows, h, p, p.overhang); return { T, cols, rows }; };
  const skirt = (q, len, s) => q < -1e-9 ? -s : q > 1 + 1e-9 ? len + s : q * len, ov = 0.8;
  const panel = (pid, name, w, h, img, place, extra) => {
    const Rm = ras(img, w, h, res), mb = new MB(Rm.cols * Rm.rows * 2);
    rasterSheet(mb, Rm.T, Rm.cols, Rm.rows, { skirt: true, skirtT: m, map(uu, vv, t, o) { place(skirt(uu, w, ov) + ov, skirt(vv, h, ov) + ov, t, o); } });
    if (extra) extra(mb);
    let tex = null;
    if (opt.texRes) { const Rt = ras(img, w, h, opt.texRes); tex = texFromT(Rt.T, Rt.cols, Rt.rows, false); }
    parts.push(Object.assign({ id: pid, name, kind: 'litho', mesh: mb, tex }, body));
  };
  const e0 = F - ov;
  panel('front', 'Front', iw, ih, imgs.front, (u, v, t, o) => { o[0] = e0 + u; o[1] = F - t; o[2] = e0 + v; });
  // the side panels sit 0.002 mm further out so their corners never share a point with the front and back.
  // "Right" is the box's own right: on your left when you face the front.
  panel('right', 'Right', id, ih, imgs.right, (u, v, t, o) => { o[0] = F - 0.002 - t; o[1] = D - e0 - u; o[2] = e0 + v; });
  panel('left', 'Left', id, ih, imgs.left, (u, v, t, o) => { o[0] = W - F + 0.002 + t; o[1] = e0 + u; o[2] = e0 + v; });
  if (p.type === 'battery') panel('back', 'Back', iw, ih, imgs.back, (u, v, t, o) => { o[0] = W - e0 - u; o[1] = D - F + t; o[2] = e0 + v; });

  // frame, in model axes: x across (centred), y up (centred), z from the back (0) to the front (D)
  {
    const a = W / 2, h = Hh / 2, gr = k * (F - m + 1) / (F - m);   // window growth from the relief to 1 mm past the face
    let S = cBox(-a, -h, 0, a, h, D);
    const cuts = [cBox(-(a - F), -h + c, F, a - F, h + 1, D - F)];   // the inside, open at the top
    const win = (axis, sgn, depth0) => {
      // a window through one wall: straight through the lithophane's depth, then widening to the outside face
      const A = a - F, B = h - F, s0 = depth0, s1 = depth0 + sgn * m, s2 = depth0 + sgn * (F + 1);
      const pt = (u, v, s) => axis === 'z' ? [u, v, s] : [s, v, u];
      const U = axis === 'z' ? A : D / 2 - F, uc = axis === 'z' ? 0 : D / 2;
      const r = (s, du, dv) => [pt(uc - U - du, -B - dv, s), pt(uc + U + du, -B - dv, s), pt(uc + U + du, B + dv, s), pt(uc - U - du, B + dv, s)];
      cuts.push(cHex(r(s0 - sgn, 0, 0).concat(r(s1, 0, 0))), cHex(r(s1, 0, 0).concat(r(s2, gr, gr))));
    };
    win('z', 1, D - F);                        // front
    win('x', -1, -(a - F)); win('x', 1, a - F); // right (at -x) and left
    if (p.type === 'battery') win('z', -1, F); // back
    else {
      // socket hole through the back wall: a snap ridge 1.25 mm proud, then a counterbore on the inside
      let R = p.socketOD / 2;
      const rMax = Math.min(a - F, h - c) - 2.5;
      if (R > rMax) { R = rMax; warn.push('The socket is bigger than the back wall allows; its hole was made smaller.'); }
      const zr = Math.max(F - 4, 0.5), prof = [[0, -1], [R, -1], [R, zr], [R - 1.25, zr + 1], [R, zr + 2], [R + 2, zr + 2], [R + 2, F + 1], [0, F + 1]];
      cuts.push(cLathe(F >= 5 ? prof : [[0, -1], [R, -1], [R, F + 1], [0, F + 1]], segsFor(R, res), 0, 0));
    }
    // top: the groove the lithophane's tapered edges slide along, the window above it, and the slot down the back
    const y0 = h - c, y1 = h - c + m, gw = a - F / 2, gz = D - F / 2, up = (c - m + 1) / Math.max(c - m, 1e-6);
    cuts.push(cHex([[-gw, y0, -1], [gw, y0, -1], [gw, y0, gz], [-gw, y0, gz], [-(a - F), y1, -1], [a - F, y1, -1], [a - F, y1, D - F], [-(a - F), y1, D - F]]));
    const tw = a - F + k * up, tz = D - F + k * up;
    cuts.push(cHex([[-(a - F), y1, -1], [a - F, y1, -1], [a - F, y1, D - F], [-(a - F), y1, D - F], [-tw, h + 1, -1], [tw, h + 1, -1], [tw, h + 1, tz], [-tw, h + 1, tz]]));
    const zt = Math.min(a - 0.5, D - F);
    cuts.push(cHex([[-(a + 1), y0, -1], [a + 1, y0, -1], [a - zt, y0, zt], [-(a - zt), y0, zt], [-(a + 1), h + 1, -1], [a + 1, h + 1, -1], [a - zt, h + 1, zt], [-(a - zt), h + 1, zt]]));
    for (const cut of cuts) S = csgSub(S, cut);
    const fr = new MB();
    csgMesh(fr, S, (x, y, z) => [x + a, D - z, y + h]);
    // flat faces and crisp edges in the preview (its fans would otherwise smooth across the window slopes)
    parts.unshift(Object.assign({ id: 'frame', name: 'Frame', kind: 'solid', mesh: fr, flat: true }, body));
  }
  if (p.type === 'back') {
    // the bulb's screw base (about 25 mm) sits in the socket at the back; the rest reaches inside
    const bulb = new MB(), bl = p.bulbL, br = p.bulbD / 2, Yb = D - F + 25;
    lathe(bulb, [[0, 0], [br * 0.55, 0], [br * 0.55, bl * 0.35], [br, bl * 0.62], [br * 0.8, bl * 0.92], [0, bl]], { segs: 48, xf: (x, y, z) => [W / 2 + x, Yb - z, Hh / 2 + y] });
    parts.push({ id: 'bulb', name: 'Bulb', kind: 'ghost', mesh: bulb, noExport: true });
    if (Yb - bl < F + 1) warn.push('The bulb reaches the front panel; use a shorter bulb or a deeper box.');
    if (p.bulbD > Math.min(iw, ih)) warn.push('The bulb is wider than the window.');
  }
  // top lithophane: flat side down on the groove floor, relief up toward the top window. Front and sides taper
  // to nothing at the groove's outer edge less the clearance; the back tab fills the slot, flush with the top.
  {
    const Z0 = Hh - c, s = F / 2 + clr, Rm = ras(imgs.top, iw, id, res), mb = new MB(Rm.cols * Rm.rows * 2);
    rasterSheet(mb, Rm.T, Rm.cols, Rm.rows, { skirt: true, skirtT: m, map(uu, vv, t, o) { o[0] = W - F - skirt(uu, iw, 0.2); o[1] = D - F - skirt(vv, id, 0.2); o[2] = Z0 + t; } });
    // the tapered rim is mitred at the front corners, like the groove it slides along, and the sides run
    // all the way to the back face, which it prints standing on, so nothing hangs in the air
    const wedge = [[s, Z0], [F + 0.1, Z0], [F + 0.1, Z0 + m]];
    const prism = (a, b) => {
      const i0 = mb.ni, A = a.map(q => mb.v(q[0], q[1], q[2])), B = b.map(q => mb.v(q[0], q[1], q[2]));
      mb.tri(A[0], A[1], A[2]); mb.tri(B[0], B[2], B[1]);
      for (let j = 0; j < 3; j++) mb.quad(A[(j + 1) % 3], A[j], B[j], B[(j + 1) % 3]);
      mb.orient(i0);
    };
    // the front piece reaches 0.01 mm past the mitre so the pieces overlap without sharing a point
    prism(wedge.map(([q, z]) => [q - 0.01, q, z]), wedge.map(([q, z]) => [W - q + 0.01, q, z]));
    prism(wedge.map(([q, z]) => [q, q, z]), wedge.map(([q, z]) => [q, D - 0.003, z]));
    prism(wedge.map(([q, z]) => [W - q, q, z]), wedge.map(([q, z]) => [W - q, D - 0.003, z]));
    // back tab: full slot depth at the very back, sloping down to the relief over the frame's width
    const tb = Math.max(s, F - k + clr), tab = [[D - F - 0.1, Z0], [D, Z0], [D, Hh], [D - c, Hh], [D - F - 0.1, Z0 + m]];
    extrude(mb, tab, null, tb, W - tb, (q, z, x) => [x, q, z]);
    // its corners follow the slot's 45 degree cut out to the box's sides
    const d2 = clr * Math.SQRT2;
    for (const side of [0, 1]) {
      const X = x => side ? W - x : x;
      extrude(mb, [[X(d2), D], [X(tb + 0.2), D], [X(tb + 0.2), D - Math.max(tb + 0.2 - d2, 0.1)]], null, Z0 + 0.003, Hh);
    }
    let tex = null;
    if (opt.texRes) { const Rt = ras(imgs.top, iw, id, opt.texRes); tex = texFromT(Rt.T, Rt.cols, Rt.rows, false); }
    // printed standing on its tab, front edge up
    parts.push({ id: 'top', name: 'Top', kind: 'litho', mesh: mb, explode: [0, 0, Math.max(W, D) * 0.6], standOnBack: true, tex });
  }
  for (const pt of parts) pt.mesh.move(-W / 2, -D / 2, 0);
  return { parts, warn };
}
function boxSlotted(p, imgs, res, opt) {
  {
    const g = boxGeom(p), parts = [], warn = [];
    const { W, D, F, a, b, gap, zf, Hpost, capZ } = g;
    // panels: border hidden in the slots, image in the visible window
    const panel = (id, name, w, h, img, map) => {
      const gu = grid(w, res, false), gvv = grid(h, res, false), nu = gu.n, nv = gvv.n, sm = sampler(img);
      const bs = g.hide + 1, bt = 1.5;
      const tf = (u, v) => {
        const inner = u > bs && u < w - bs && v > bt && v < h - bt;
        let t = inner ? litT(sm((u - bs) / (w - 2 * bs), 1 - (v - bt) / (h - 2 * bt)), p) : p.maxT;
        if (inner) { const e = Math.min(u - bs, w - bs - u, v - bt, h - bt - v); t = Math.max(t, bandT(e, 0, p.maxT, t, p.overhang)); }
        return t;
      };
      const T = fillT(nu, nv, gu.d, gvv.d, 0, 0, tf), m = new MB(nu * nv * 2);
      sheet(m, { nu, nv, du: gu.d, dv: gvv.d, u0: 0, v0: 0, T, cellIn: new Uint8Array((nu - 1) * (nv - 1)).fill(1), uv: true, map });
      parts.push({ id, name, kind: 'litho', mesh: m, explode: g.ex[id], tex: opt.texRes ? makeTex(tf, 0, 0, w, h, opt.texRes, false) : null });
    };
    const yIn = b - p.lithoClr, xs = b + 0.3;
    panel('front', 'Front', g.pw, g.ph, imgs.front, (u, v, t, o) => { o[0] = xs + u; o[1] = yIn - t; o[2] = zf + v; });
    panel('left', 'Left', g.pd, g.ph, imgs.left, (u, v, t, o) => { o[0] = W - yIn + t; o[1] = xs + u; o[2] = zf + v; });
    panel('right', 'Right', g.pd, g.ph, imgs.right, (u, v, t, o) => { o[0] = yIn - t; o[1] = D - xs - u; o[2] = zf + v; });
    if (p.type === 'back') {
      const m = new MB();
      const holeR = Math.min(p.socketOD / 2, g.pw / 2 - g.hide - 2, g.ph / 2 - 3);
      extrude(m, rect(0, 0, g.pw, g.ph), [circle(g.pw / 2, g.ph / 2, holeR, 64)], 0, p.maxT, (x, y, z) => [W - xs - x, D - yIn + z, zf + y]);
      parts.push({ id: 'back', name: 'Back plate', kind: 'solid', mesh: m, explode: g.ex.back });
      const bulb = new MB();
      // the bulb's screw base (about 25 mm) sits in the socket behind the back plate; the rest reaches inside
      const BASE = 25, bl = p.bulbL, br = p.bulbD / 2, back = D - yIn;
      lathe(bulb, [[0, 0], [br * 0.55, 0], [br * 0.55, bl * 0.35], [br, bl * 0.62], [br * 0.8, bl * 0.92], [0, bl]], { segs: 48, xf: (x, y, z) => [W / 2 + x, back + BASE - z, zf + g.ph / 2 + y] });
      parts.push({ id: 'bulb', name: 'Bulb', kind: 'ghost', mesh: bulb, noExport: true });
      if (p.bulbL - 25 > D - 2 * yIn - p.maxT) warn.push('The bulb reaches the front panel; use a shorter bulb or a deeper box.');
      if (p.bulbD > Math.min(W, H(p)) - 2 * F) warn.push('The bulb is wider than the window.');
    } else {
      panel('back', 'Back', g.pw, g.ph, imgs.back, (u, v, t, o) => { o[0] = W - xs - u; o[1] = D - yIn + t; o[2] = zf + v; });
    }
    // top lithophane rests on the cap's ledge, relief up
    {
      const w = g.tw, d = g.tdp, gu = grid(w, res, false), gd = grid(d, res, false), nu = gu.n, nv = gd.n, sm = sampler(imgs.top);
      const bs = g.ledge + 0.5;
      const tft = (u, v) => {
        const inner = u > bs && u < w - bs && v > bs && v < d - bs;
        let t = inner ? litT(sm((u - bs) / (w - 2 * bs), 1 - (v - bs) / (d - 2 * bs)), p) : p.maxT;
        if (inner) { const e = Math.min(u - bs, w - bs - u, v - bs, d - bs - v); t = Math.max(t, bandT(e, 0, p.maxT, t, p.overhang)); }
        return t;
      };
      const T = fillT(nu, nv, gu.d, gd.d, 0, 0, tft);
      const m = new MB(nu * nv * 2), x0 = F - g.ledge + p.topClr, y0 = F - g.ledge + p.topClr, z0 = capZ + g.capLow;
      sheet(m, { nu, nv, du: gu.d, dv: gd.d, u0: 0, v0: 0, T, cellIn: new Uint8Array((nu - 1) * (nv - 1)).fill(1), uv: true, map(u, v, t, o) { o[0] = x0 + u; o[1] = y0 + v; o[2] = z0 + t; } });
      parts.push({ id: 'top', name: 'Top', kind: 'litho', mesh: m, explode: g.ex.top, upright: true, tex: opt.texRes ? makeTex(tft, 0, 0, w, d, opt.texRes, false) : null });
    }
    // frame base: floor + four slotted corner posts
    {
      const m = new MB(), fz0 = g.floorZ, fz1 = zf;
      const holes = [];
      if (p.type === 'tunnel') holes.push(circle(W / 2, D / 2, p.cableD / 2, 32));
      extrude(m, rect(0, 0, W, D), holes, fz0, fz1);
      if (p.type !== 'back') {
        const lr = Math.min(p.lightBaseD / 2 + 0.5, Math.min(W, D) / 2 - b - 2);
        lathe(m, [[lr, fz1 - 0.2], [lr + 1.6, fz1 - 0.2], [lr + 1.6, fz1 + 3], [lr, fz1 + 3]], { segs: segsFor(lr, res), xf: (x, y, z) => [W / 2 + x, D / 2 + y, z] });
        if (p.lightBaseD / 2 + 0.5 > lr + 0.01) warn.push('The light base is wider than the floor; its ring was shrunk.');
      }
      if (p.type === 'tunnel') {
        // cable tunnel: a channel under the floor from the cable hole to the back edge
        const cw2 = p.cableD / 2 + 0.6;
        box(m, W / 2 - cw2 - 1.6, D / 2, 0, W / 2 - cw2, D, fz0 + 0.2);
        box(m, W / 2 + cw2, D / 2, 0, W / 2 + cw2 + 1.6, D, fz0 + 0.2);
      }
      const L = [[0, 0], [F, 0], [F, a], [a, a], [a, F], [0, F]];
      const pillar = rect(b, b, F, F);
      const tz = g.tenon;
      for (const [sx, sy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const xf = (x, y, z) => [sx ? W - x : x, sy ? D - y : y, z];
        extrude(m, L, null, 0, Hpost, xf);
        extrude(m, pillar, null, 0, Hpost, xf);
        extrude(m, rect(tz.x0, tz.x0, tz.x1, tz.x1), null, Hpost - 0.2, Hpost + 3, xf);
      }
      parts.push({ id: 'frame', name: 'Frame', kind: 'solid', mesh: m });
    }
    // cap: lower ring with the window and tenon sockets, upper ring holding the top lithophane
    {
      const m = new MB(), z0 = capZ, z1 = capZ + g.capLow, z2 = z1 + g.capUp;
      const tz = g.tenon, c = p.alignClr, sockets = [];
      for (const [sx, sy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const x0 = tz.x0 - c, x1 = tz.x1 + c, X0 = sx ? W - x1 : x0, X1 = sx ? W - x0 : x1, Y0 = sy ? D - x1 : x0, Y1 = sy ? D - x0 : x1;
        sockets.push(rect(X0, Y0, X1, Y1));
      }
      extrude(m, rect(0, 0, W, D), [rect(F, F, W - F, D - F)].concat(sockets), z0, z1);
      // the rings overlap a little so no edge is shared exactly once vertices are welded
      extrude(m, rect(0, 0, W, D), [rect(F - g.ledge, F - g.ledge, W - F + g.ledge, D - F + g.ledge)], z1 - 0.3, z2);
      parts.push({ id: 'cap', name: 'Cap', kind: 'solid', mesh: m, explode: g.ex.cap });
    }
    // centre the whole assembly on the origin
    for (const pt of parts) pt.mesh.move(-W / 2, -D / 2, 0);
    return { parts, warn };
  }
}
function H(p) { return p.height; }
function boxGeom(p) {
  const W = p.width, D = p.depth, F = clamp(p.frame, 3, Math.min(W, D) / 4);
  const gap = p.maxT + 2 * p.lithoClr, a = F / 2 - gap / 2, b = F / 2 + gap / 2;
  const floorZ = p.type === 'tunnel' ? p.cableD + 3 : 0, floorT = 3, zf = floorZ + floorT;
  const capLow = 3, capUp = p.maxT + 0.6, Hpost = p.height - capLow - capUp, capZ = Hpost;
  const pw = W - 2 * b - 0.6, pd = D - 2 * b - 0.6, ph = Math.max(10, Hpost - zf - 0.4);
  const hide = F - b + 0.3;
  const ledge = Math.min(F / 2, 4);
  const tw = W - 2 * (F - ledge) - 2 * p.topClr, tdp = D - 2 * (F - ledge) - 2 * p.topClr;
  const pil = F - b, ts = Math.max(pil * 0.5, Math.min(p.minPost, pil - 0.8)), cx = (b + F) / 2;
  const tenon = { x0: cx - ts / 2, x1: cx + ts / 2 };
  const e = Math.max(W, D) * 0.45;
  const ex = { front: [0, -e, 0], right: [-e, 0, 0], left: [e, 0, 0], back: [0, e, 0], top: [0, 0, e * 1.4], cap: [0, 0, e * 0.9] };
  return { W, D, F, gap, a, b, floorZ, zf, capLow, capUp, Hpost, capZ, pw, pd, ph, hide, ledge, tw, tdp, tenon, ex };
}

/* ===== Christmas tree =====
   The tree: the picture fills a (W - 2F) x (H - 2.6F) rectangle F in from the sides and bottom, cut
   to a three-tier outline (straight full-width bottom, sine-dipped sides, no trunk), one vertex per pixel,
   relief toward the front. The frame runs F wide around the outline and stands F deep, so the picture sits
   recessed inside a lip. No overhang ramp. */
function treeGeom(p) {
  const F = clamp(p.frameW, 2, 20), W = p.width, iw = Math.max(W - 2 * F, 0.001), Hmin = Math.max(60, iw / 1.25 + 2.6 * F);
  const H = Math.max(p.height, Hmin), ih = Math.max(H - 2.6 * F, 0.001);
  return { F, W, H, iw, ih, Hmin };
}
// row half-width, t from 0 at the bottom to 1 at the apex
function treeHW(t, iw) {
  const n = iw / 0.6;
  let hw = t < 0.4 ? n * (0.3 - t / 2 + 0.015 * Math.sin(Math.PI * (t - 0.4) / 0.4))
    : t < 0.7 ? n * (0.4 - t / 2 + 0.01 * Math.sin(Math.PI * (t - 0.7) / 0.3))
    : n * ((1 - t) / 3 + 0.01 * Math.sin(Math.PI * (t - 1) / 0.3));
  return Math.max(Math.round(hw * 1e6) / 1e6, 0.002);
}
// outline sampled once per pixel row (x centred, y from the bottom of the piece)
function treePoly(g, rows) {
  const L = [], R = [];
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1), y = g.F + t * g.ih, hw = r === rows - 1 ? 0 : treeHW(t, g.iw);
    if (r === rows - 1) { R.push([0, y]); continue; }
    R.push([hw, y]); L.unshift([-hw, y]);
  }
  return R.concat(L);
}
G.tree = {
  slots(p) { const g = treeGeom(p); return [{ id: 'tree', label: 'Tree', w: g.iw, h: g.ih }]; },
  outline(p) { const g = treeGeom(p); return treePoly(g, 400); },
  build(p, imgs, res, opt) {
    opt = opt || {};
    const parts = [], warn = [], g = treeGeom(p), { F, W, H, iw, ih } = g, ft = F;
    if (p.height < g.Hmin - 1e-6) warn.push('The tree was made ' + Math.round(H) + ' mm tall, the least that fits this width and frame.');
    const cols = rdim(iw, res), rows = rdim(ih, res), poly = treePoly(g, rows);
    // the frame ends in a round knob F across at the top, so the tree reaches its full height; the hanging hole
    // goes through the knob, a third of F in radius
    const knob = (x, y) => Math.hypot(x, y - (H - F)) - F, hole = p.topHole ? F / 3 : 0;
    const lift = p.iface === 'tea' ? 2.4 : 0;
    const inTree = (x, y) => sdPoly(poly, x, y);
    // the picture: raster over the image rectangle, kept inside the outline plus a little under the frame
    const T = rasterT(imgs.tree, cols, rows, p), du = iw / (cols - 1), dv = ih / (rows - 1), A = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) A[j * cols + i] = T[(rows - 1 - j) * cols + i];
    const sk = (x, y) => inTree(x, y) - 0.3, ci = new Uint8Array((cols - 1) * (rows - 1));
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) ci[j * (cols - 1) + i] = sk(-iw / 2 + (i + 0.5) * du, F + (j + 0.5) * dv) < 0 ? 1 : 0;
    const lit = new MB(cols * rows * 2);
    sheet(lit, { nu: cols, nv: rows, du, dv, u0: -iw / 2, v0: F, T: A, cellIn: ci, sdf: sk, uv: true, map(u, v, t, o) { o[0] = u; o[1] = -t; o[2] = v + lift; } });
    let tex = null;
    if (opt.texRes) {
      const c2 = rdim(iw, opt.texRes), r2 = rdim(ih, opt.texRes), t2 = texFromT(rasterT(imgs.tree, c2, r2, p), c2, r2, false), q = t2.xf;
      t2.xf = [q[0] / iw, q[1] + q[0] / 2, q[2] / ih, q[3] - q[2] * F / ih]; tex = t2;
    }
    parts.push({ id: 'tree', name: 'Tree', kind: 'litho', mesh: lit, tex, group: 'tree', groupName: 'Tree' });
    // frame: F wide around the outline and F deep, its inner wall straight up from the back at the outline
    {
      const outer = (x, y) => Math.min(inTree(x, y) - F, knob(x, y));
      const sdfF = (x, y) => { let s = Math.max(outer(x, y), -inTree(x, y)); if (hole) s = Math.max(s, -(knob(x, y) + F - hole)); return s; };
      const r = Math.max(res, 0.35), gu = grid(W + 2, r, false), gv = grid(H + 2, r, false), nu = gu.n, nv = gv.n, u0 = -W / 2 - 1, v0 = -1;
      const cf = new Uint8Array((nu - 1) * (nv - 1));
      for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) cf[j * (nu - 1) + i] = sdfF(u0 + (i + 0.5) * gu.d, v0 + (j + 0.5) * gv.d) < 0 ? 1 : 0;
      const fm = new MB(nu * nv);
      sheet(fm, { nu, nv, du: gu.d, dv: gv.d, u0, v0, T: new Float32Array(nu * nv).fill(F), cellIn: cf, sdf: sdfF, map(u, v, t, o) { o[0] = u; o[1] = -t; o[2] = v + lift; } });
      parts.push({ id: 'frame', name: 'Frame', kind: 'solid', mesh: fm, group: 'tree', groupName: 'Tree' });
    }
    const body = parts[1].mesh;
    // classic tea-light clamp and reflector behind the foot of the tree
    if (p.clamp && p.iface !== 'box') {
      const ri = p.clampID / 2, ro = ri + 2, cy = ro - 0.8, acc = new MB();
      lathe(acc, [[ri, 0], [ro, 0], [ro, 10], [ri, 10]], { segs: segsFor(ro, res), xf: (x, y, z) => [x, cy + y, z + lift] });
      if (p.reflector) {
        const rr = ro + 6, a0 = Math.asin(clamp(-cy / rr, -1, 1)) - 0.06;
        lathe(acc, [[rr, 0], [rr + 1.6, 0], [rr + 1.6, H * 0.45], [rr, H * 0.45]], { a0, a1: Math.PI - a0, segs: 72, xf: (x, y, z) => [x, cy + y, z + lift] });
      }
      body.add(acc);
    }
    if (p.iface === 'tea') {
      const ri = p.teaD / 2 + 0.3, ro = ri + 1.6, cy = ro + 1, acc = new MB();
      extrude(acc, roundRect(-ro - 3, -ft - 1, ro + 3, 2 * ro + 4, 4), null, 0, lift);
      lathe(acc, [[ri, lift - 0.2], [ro, lift - 0.2], [ro, lift + 8], [ri, lift + 8]], { segs: segsFor(ro, res), xf: (x, y, z) => [x, cy + y, z] });
      body.add(acc);
    }
    if (p.iface === 'box') buildTreeBox(p, parts, poly, null, res, ft, warn);
    return { parts, warn };
  }
};
function roundRect(x0, y0, x1, y1, r) {
  const pts = [], n = 6;
  const cs = [[x1 - r, y0 + r, -Math.PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]];
  for (const [cx, cy, a0] of cs) for (let k = 0; k <= n; k++) { const a = a0 + k / n * Math.PI / 2; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return pts;
}
function buildTreeBox(p, parts, poly, sdf, res, ft, warn) {
  const W = p.width, Ht = treeGeom(p).H, wt = p.wallT, pc = p.pressClr, depth = p.rearDepth;
  const r = Math.max(res, 0.35), out = pc + wt, pad = out + 1;
  const holes = [];
  if (p.cableHoles) {
    const n = clamp(p.cableCount | 0, 1, 2), y = Ht * 0.06 + p.cableD;
    for (let k = 0; k < n; k++) holes.push({ x: n === 1 ? 0 : (k ? 1 : -1) * W * 0.04, y, r: p.cableD / 2 });
  }
  // the tray wraps the tree's frame (outline + F); pegs stay behind the picture
  const pic = (x, y) => sdPoly(poly, x, y), sdfT = (x, y) => Math.min(pic(x, y) - ft, Math.hypot(x, y - (Ht - ft)) - ft);
  const outer = (x, y) => {
    let s = sdfT(x, y) - out;
    for (const h of holes) s = Math.max(s, -(Math.hypot(x - h.x, y - h.y) - h.r));
    return s;
  };
  const gu = grid(W + 2 * pad, r, false), gv = grid(Ht + 2 * pad, r, false), nu = gu.n, nv = gv.n, u0 = -W / 2 - pad, v0 = -pad;
  const T = new Float32Array(nu * nv), Yb = depth + wt;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const x = u0 + i * gu.d, y = v0 + j * gv.d, s = sdfT(x, y);
    T[j * nu + i] = s > pc ? Yb + ft : wt;
  }
  const ncu = nu - 1, ncv = nv - 1, ci = new Uint8Array(ncu * ncv);
  for (let j = 0; j < ncv; j++) for (let i = 0; i < ncu; i++) ci[j * ncu + i] = outer(u0 + (i + 0.5) * gu.d, v0 + (j + 0.5) * gv.d) < 0 ? 1 : 0;
  const tray = new MB(nu * nv);
  sheet(tray, { nu, nv, du: gu.d, dv: gv.d, u0, v0, T, cellIn: ci, sdf: outer, map(u, v, t, o) { o[0] = u; o[1] = Yb - t; o[2] = v; } });
  if (p.pegs) {
    // rows spread up the canopy; each row's pegs spread across the tree's width at that height
    const cols = clamp(p.pegCols | 0, 1, 10), rows = clamp(p.pegRows | 0, 1, 10), ph = Math.min(p.pegH, depth - 1), pr = p.pegD / 2;
    let placed = 0;
    for (let rI = 0; rI < rows; rI++) {
      const y = Ht * (rows === 1 ? 0.45 : 0.2 + 0.55 * rI / (rows - 1));
      let hw = 0; for (let x = 0; x < W / 2; x += 0.5) { if (pic(x, y) < -(pr + 3)) hw = x; }
      for (let cI = 0; cI < cols; cI++) {
        const x = cols === 1 ? 0 : -hw + 2 * hw * cI / (cols - 1);
        if (pic(x, y) > -pr - 3) continue;
        lathe(tray, [[0, 0], [pr, 0], [pr, ph + 0.4], [0, ph + 0.4]], { segs: segsFor(pr, res), xf: (a, b, z) => [x + a, depth + 0.4 - z, y + b] });
        placed++;
      }
    }
    if (placed < cols * rows) warn.push((cols * rows - placed) + ' pegs did not fit inside the tree and were skipped.');
    if (p.pegH > depth - 1) warn.push('Pegs were shortened to fit the box depth.');
  }
  if (p.stand === 'hinge') {
    // receiver: two ridges on the back that hold the stand plate
    const st = p.standT, rx = st / 2 + p.boxClr, zt = Ht * 0.55;
    box(tray, -rx - 1.6, Yb - 0.2, 0, -rx, Yb + 6, zt);
    box(tray, rx, Yb - 0.2, 0, rx + 1.6, Yb + 6, zt);
    const beta = (90 - clamp(p.angle, 10, 89)) * D2R, len = zt, foot = len * Math.sin(Math.max(beta, 0.2)) + 20 + (p.extendStand ? 35 : 0);
    const yF = -ft, dirY = Math.cos(beta), dirZ = -Math.sin(beta);
    const F1 = [Yb + 1, -(Yb + 1 - yF) * Math.tan(beta)], C = [F1[0] + dirY * foot, F1[1] + dirZ * foot];
    const prof = [[Yb + 1, 0], [Yb + 1, zt], [Yb + 6 + 2, zt], [C[0], C[1]], [F1[0], F1[1]]];
    const stand = new MB();
    extrude(stand, prof, null, -st / 2, st / 2, (y, z, x) => [x, y, z]);
    parts.push({ id: 'stand', name: 'Stand', kind: 'solid', mesh: stand, explode: [0, 70, 0], layFlat: true });
  }
  parts.push({ id: 'tray', name: 'Box', kind: 'solid', mesh: tray, explode: [0, 45, 0] });
  if (p.diffuser) {
    const s2 = (x, y) => sdfT(x, y) - (pc - p.boxClr);
    const gu2 = grid(W + 2, Math.max(r, 0.5), false), gv2 = grid(Ht + 2, Math.max(r, 0.5), false), n2 = gu2.n, m2 = gv2.n, T2 = new Float32Array(n2 * m2).fill(p.diffT);
    const c2 = new Uint8Array((n2 - 1) * (m2 - 1));
    for (let j = 0; j < m2 - 1; j++) for (let i = 0; i < n2 - 1; i++) c2[j * (n2 - 1) + i] = s2(-W / 2 - 1 + (i + 0.5) * gu2.d, -1 + (j + 0.5) * gv2.d) < 0 ? 1 : 0;
    const d = new MB();
    sheet(d, { nu: n2, nv: m2, du: gu2.d, dv: gv2.d, u0: -W / 2 - 1, v0: -1, T: T2, cellIn: c2, sdf: s2, map(u, v, t, o) { o[0] = u; o[1] = 0.05 + t; o[2] = v; } });
    parts.push({ id: 'diffuser', name: 'Diffuser', kind: 'litho', mesh: d, explode: [0, 22, 0], layFlat: true });
  }
}

/* ---------- output: viewer buffers, STL, 3MF ---------- */

/* flat-shaded where creased, smooth elsewhere; de-indexed for the viewer */
function viewBuffers(m, tex, flat) {
  const P = m.P, I = m.I, ni = m.ni, nv = m.nv, Tt = m.T, UV = m.UV;
  const vn = new Float32Array(nv * 3), fn = new Float32Array(ni);
  for (let k = 0; k < ni; k += 3) {
    const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    fn[k] = nx; fn[k + 1] = ny; fn[k + 2] = nz;
    for (const q of [a, b, c]) { vn[q] += nx; vn[q + 1] += ny; vn[q + 2] += nz; }
  }
  const pos = new Float32Array(ni * 3), nrm = new Float32Array(ni * 3), th = new Float32Array(ni);
  for (let k = 0; k < ni; k += 3) {
    let nx = fn[k], ny = fn[k + 1], nz = fn[k + 2]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (let c = 0; c < 3; c++) {
      const vi = I[k + c], q = vi * 3, o = (k + c) * 3;
      pos[o] = P[q]; pos[o + 1] = P[q + 1]; pos[o + 2] = P[q + 2]; th[k + c] = Tt[vi];
      let ax = vn[q], ay = vn[q + 1], az = vn[q + 2]; const la = Math.hypot(ax, ay, az) || 1; ax /= la; ay /= la; az /= la;
      if (!flat && ax * nx + ay * ny + az * nz > 0.82) { nrm[o] = ax; nrm[o + 1] = ay; nrm[o + 2] = az; } else { nrm[o] = nx; nrm[o + 1] = ny; nrm[o + 2] = nz; }
    }
  }
  // surface coordinates per corner: a triangle with any corner off the photo surface gets none,
  // and triangles across the seam of a full cylinder are unwrapped so the map repeats cleanly
  const uv = new Float32Array(ni * 2);
  for (let k = 0; k < ni; k += 3) {
    const a = I[k], b = I[k + 1], c = I[k + 2];
    let ua = UV[a * 2], ub = UV[b * 2], uc = UV[c * 2];
    const ok = ua > -100 && ub > -100 && uc > -100;
    if (ok && tex && tex.wrap) {
      const lo = Math.min(ua, ub, uc), hi = Math.max(ua, ub, uc);
      if (hi - lo > tex.lenU / 2) { const mid = (lo + hi) / 2; if (ua < mid) ua += tex.lenU; if (ub < mid) ub += tex.lenU; if (uc < mid) uc += tex.lenU; }
    }
    uv[k * 2] = ok ? ua : -1e3; uv[k * 2 + 1] = ok ? UV[a * 2 + 1] : -1e3;
    uv[k * 2 + 2] = ok ? ub : -1e3; uv[k * 2 + 3] = ok ? UV[b * 2 + 1] : -1e3;
    uv[k * 2 + 4] = ok ? uc : -1e3; uv[k * 2 + 5] = ok ? UV[c * 2 + 1] : -1e3;
  }
  return { pos, nrm, th, uv };
}
function bbox(P, n) {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let k = 0; k < n * 3; k += 3) for (let c = 0; c < 3; c++) { const v = P[k + c]; if (v < b[c]) b[c] = v; if (v > b[c + 3]) b[c + 3] = v; }
  return b;
}
/* orient a part for printing: lithophanes stand upright, flat parts lie down; then sit it on z=0 */
function printReady(part) {
  const m = part.mesh, P = m.P.slice(0, m.nv * 3), I = m.I.slice(0, m.ni), n = m.nv;
  if (part.flip) for (let k = 0; k < n * 3; k += 3) { P[k + 1] = -P[k + 1]; P[k + 2] = -P[k + 2]; }
  if (part.upright) for (let k = 0; k < n * 3; k += 3) { const y = P[k + 1], z = P[k + 2]; P[k + 1] = -z; P[k + 2] = y; }
  // stood on its back edge, front edge up (the light box's sliding top)
  if (part.standOnBack) for (let k = 0; k < n * 3; k += 3) { const y = P[k + 1], z = P[k + 2]; P[k + 1] = z; P[k + 2] = -y; }
  if (part.layFlat) {
    // lay the thinnest axis along Z
    const b = bbox(P, n), sx = b[3] - b[0], sy = b[4] - b[1];
    if (sx <= sy) for (let k = 0; k < n * 3; k += 3) { const x = P[k], z = P[k + 2]; P[k] = z; P[k + 2] = -x; }
    else for (let k = 0; k < n * 3; k += 3) { const y = P[k + 1], z = P[k + 2]; P[k + 1] = z; P[k + 2] = -y; }
  }
  const b = bbox(P, n), cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2;
  for (let k = 0; k < n * 3; k += 3) { P[k] -= cx; P[k + 1] -= cy; P[k + 2] -= b[2]; }
  return { pos: P, idx: I, n, size: [b[3] - b[0], b[4] - b[1], b[5] - b[2]] };
}
function toSTL(m, name) {
  const P = m.pos, I = m.idx, nt = I.length / 3, buf = new ArrayBuffer(84 + nt * 50), dv = new DataView(buf);
  const hdr = ('Lithophane Studio ' + (name || '')).slice(0, 80);
  for (let i = 0; i < hdr.length; i++) dv.setUint8(i, hdr.charCodeAt(i) & 127);
  dv.setUint32(80, nt, true);
  let o = 84;
  for (let k = 0; k < I.length; k += 3) {
    const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1;
    dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true); o += 12;
    for (const q of [a, b, c]) { dv.setFloat32(o, P[q], true); dv.setFloat32(o + 4, P[q + 1], true); dv.setFloat32(o + 8, P[q + 2], true); o += 12; }
    o += 2;
  }
  return new Uint8Array(buf);
}

/* zip writer (deflate via CompressionStream when available) */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8, c) { c = c === undefined ? 0xffffffff : c; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return c; }
// a big buffer in 1 MB pieces, so it streams through the compressor
function* pieces(u8) { for (let o = 0; o < u8.length; o += 1 << 20) yield u8.subarray(o, Math.min(o + (1 << 20), u8.length)); }
// compress one file's chunks as they come; only the compressed chunks are kept
async function deflateChunks(chunks) {
  let crc = 0xffffffff, len = 0;
  const out = [];
  if (typeof CompressionStream === 'undefined') {
    for (const c of chunks) { crc = crc32(c, crc); len += c.length; out.push(c.slice()); }
    return { out, crc: (crc ^ 0xffffffff) >>> 0, len, method: 0 };
  }
  const cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter(), r = cs.readable.getReader();
  const reading = (async () => { for (;;) { const { done, value } = await r.read(); if (done) break; out.push(value); } })();
  for (const c of chunks) { crc = crc32(c, crc); len += c.length; await w.write(c); }
  await w.close(); await reading;
  return { out, crc: (crc ^ 0xffffffff) >>> 0, len, method: 8 };
}
// files: [{ name, chunks() }], each chunks() giving that file's bytes as Uint8Arrays. Returns a Blob, so the
// whole archive is never copied into one block of memory.
async function zip(files) {
  const enc = new TextEncoder(), body = [], central = []; let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), z = await deflateChunks(f.chunks()), clen = z.out.reduce((s, a) => s + a.length, 0);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, z.method, true);
    lh.setUint32(14, z.crc, true); lh.setUint32(18, clen, true); lh.setUint32(22, z.len, true); lh.setUint16(26, name.length, true);
    body.push(new Uint8Array(lh.buffer), name, new Blob(z.out));
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, z.method, true);
    ch.setUint32(16, z.crc, true); ch.setUint32(20, clen, true); ch.setUint32(24, z.len, true); ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + clen;
  }
  const cdLen = central.reduce((s, a) => s + a.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdLen, true); end.setUint32(16, offset, true);
  return new Blob(body.concat(central, [new Uint8Array(end.buffer)]));
}
function esc(s) { return String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])); }
async function to3MF(items, title) {
  const enc = new TextEncoder(), f = v => (Math.round(v * 10000) / 10000).toString();
  // lay parts out in a row on the plate
  let x = 0; const placed = [];
  items.forEach((it, k) => { placed.push(x + it.size[0] / 2); x += it.size[0] + 10; });
  const shift = x / 2;
  // the model text, 1 MB at a time, straight into the compressor: it is never held whole
  function* model() {
    let s = '<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n<metadata name="Title">' + esc(title || 'Lithophane') + '</metadata>\n<metadata name="Application">Lithophane Studio</metadata>\n<resources>\n';
    for (let k = 0; k < items.length; k++) {
      const it = items[k], P = it.pos, I = it.idx;
      s += '<object id="' + (k + 1) + '" name="' + esc(it.name) + '" type="model"><mesh><vertices>\n';
      for (let q = 0; q < it.n * 3; q += 3) {
        s += '<vertex x="' + f(P[q]) + '" y="' + f(P[q + 1]) + '" z="' + f(P[q + 2]) + '"/>\n';
        if (s.length > 1 << 20) { yield enc.encode(s); s = ''; }
      }
      s += '</vertices><triangles>\n';
      for (let q = 0; q < I.length; q += 3) {
        s += '<triangle v1="' + I[q] + '" v2="' + I[q + 1] + '" v3="' + I[q + 2] + '"/>\n';
        if (s.length > 1 << 20) { yield enc.encode(s); s = ''; }
      }
      s += '</triangles></mesh></object>\n';
    }
    s += '</resources>\n<build>\n';
    items.forEach((it, k) => { s += '<item objectid="' + (k + 1) + '" transform="1 0 0 0 1 0 0 0 1 ' + f(placed[k] - shift) + ' 0 0"/>\n'; });
    yield enc.encode(s + '</build>\n</model>\n');
  }
  const ct = '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
  const rels = '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
  // per-object settings Bambu Studio and Orca read on import: every part prints with 3 walls
  const cfg = '<?xml version="1.0" encoding="UTF-8"?>\n<config>\n' + items.map((it, k) => '  <object id="' + (k + 1) + '">\n    <metadata key="name" value="' + esc(it.name) + '"/>\n    <metadata key="wall_loops" value="3"/>\n    <part id="1" subtype="normal_part">\n      <metadata key="name" value="' + esc(it.name) + '"/>\n    </part>\n  </object>\n').join('') + '</config>\n';
  const text = t => () => [enc.encode(t)];
  return zip([{ name: '[Content_Types].xml', chunks: text(ct) }, { name: '_rels/.rels', chunks: text(rels) }, { name: '3D/3dmodel.model', chunks: model }, { name: 'Metadata/model_settings.config', chunks: text(cfg) }]);
}

/* ---------- entry points ---------- */
function buildPreview(gen, p, imgs, res, texRes) {
  const r = G[gen].build(p, imgs, res, { texRes });
  return {
    warn: r.warn,
    parts: r.parts.map(pt => {
      const vb = viewBuffers(pt.mesh, pt.tex, pt.flat), b = bbox(pt.mesh.P, pt.mesh.nv);
      let tex = null;
      if (pt.tex) {
        // full float thickness: fine enough that relief normals taken from neighbouring texels don't band
        const px = Float32Array.from(pt.tex.data);
        tex = { w: pt.tex.w, h: pt.tex.h, px, xf: pt.tex.xf, wrap: pt.tex.wrap };
      }
      return { id: pt.id, name: pt.name, group: pt.group || null, groupName: pt.groupName || null, kind: pt.kind, hidden: !!pt.hidden, noExport: !!pt.noExport, explode: pt.explode || [0, 0, 0], tris: pt.mesh.ni / 3, bbox: b, pos: vb.pos, nrm: vb.nrm, th: vb.th, uv: vb.uv, tex };
    })
  };
}
/* parts that print as one object (a light box frame with its fused lithophanes) leave as one mesh */
function mergeGroups(list) {
  const out = [], seen = {};
  for (const pt of list) {
    if (!pt.group) { out.push(pt); continue; }
    if (seen[pt.group]) { seen[pt.group].mesh.add(pt.mesh); continue; }
    const m = new MB(); m.add(pt.mesh);
    out.push(seen[pt.group] = { id: pt.group, name: pt.groupName || pt.name, mesh: m });
  }
  return out;
}
async function buildExport(gen, p, imgs, res, fmt, name, only) {
  const r = G[gen].build(p, imgs, res);
  const items = mergeGroups(r.parts.filter(pt => !pt.noExport && (!only || only.indexOf(pt.id) >= 0))).map(pt => Object.assign(printReady(pt), { name: pt.name, id: pt.id }));
  const base = (name || 'lithophane').replace(/[\\/:*?"<>|]+/g, '-');
  if (fmt === '3mf') return { file: base + '.3mf', mime: 'model/3mf', data: await to3MF(items, name), count: items.length };
  if (items.length === 1) return { file: base + '.stl', mime: 'model/stl', data: new Blob([toSTL(items[0], name)]), count: 1 };
  // each STL is made only when the zip gets to it
  const files = items.map(it => ({ name: base + ' - ' + it.name + '.stl', chunks: () => pieces(toSTL(it, it.name)) }));
  return { file: base + ' (STL parts).zip', mime: 'application/zip', data: await zip(files), count: items.length };
}

const API = { MB, sheet, lathe, extrude, box, earcut, sdPoly, G, buildPreview, buildExport, printReady, toSTL, to3MF, zip, crc32, viewBuffers, bbox };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
root.LSEngine = API;
})(typeof self !== 'undefined' ? self : this);
