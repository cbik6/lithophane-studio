/* Lithophane Studio viewer: WebGL2, Z up, renders on demand. */
(function () {
'use strict';
const VS = `#version 300 es
in vec3 aPos; in vec3 aNrm; in float aTh; in vec2 aUV;
uniform mat4 uVP; uniform vec3 uOff;
out vec3 vN; out float vTh; out vec3 vW; out vec2 vUV;
void main(){ vec3 p=aPos+uOff; vW=p; vN=aNrm; vTh=aTh; vUV=aUV; gl_Position=uVP*vec4(p,1.0); }`;
/* Lithophane faces read their thickness per pixel from the part's thickness map (export detail),
   so Backlit shows the real light transmission and Model shows the fine relief as surface detail
   on a lighter mesh. */
const FS = `#version 300 es
precision highp float;
in vec3 vN; in float vTh; in vec3 vW; in vec2 vUV;
uniform int uMode; uniform vec3 uColor; uniform float uAlpha; uniform vec3 uEye; uniform float uMinT; uniform float uK;
uniform int uHasTex; uniform sampler2D uTex; uniform vec4 uTX; uniform vec2 uTexSize;
out vec4 o;
float H(vec2 t){ return texture(uTex,t).r; }
/* Relief normal taken straight from the thickness map: the same surface the export builds, one point per
   raster pixel, lit per pixel, on the base surface under the lighter preview mesh. */
vec3 relief(vec3 n, vec3 p, vec2 uv, vec2 tc, float coarse){
  vec3 dpx=dFdx(p), dpy=dFdy(p); vec2 dux=dFdx(uv), duy=dFdy(uv);
  float det=dux.x*duy.y-duy.x*dux.y; if(abs(det)<1e-12) return n;
  vec3 Tu=(dpx*duy.y-dpy*dux.y)/det, Tv=(dpy*dux.x-dpx*duy.x)/det;
  float cx=dFdx(coarse), cy=dFdy(coarse);
  vec2 g0=vec2(cx*duy.y-cy*dux.y, cy*dux.x-cx*duy.x)/det;
  // undo the coarse mesh's own slope to recover the smooth base surface it was displaced from
  vec3 ng=normalize(cross(dpx,dpy)); if(dot(ng,n)<0.0) ng=-ng;
  vec3 nb=normalize(ng+g0.x*Tu/max(dot(Tu,Tu),1e-8)+g0.y*Tv/max(dot(Tv,Tv),1e-8));
  Tu-=g0.x*nb; Tv-=g0.y*nb; n=nb;
  // step one texel, or one screen pixel's worth of texels when zoomed out so the relief doesn't shimmer
  vec2 fw=fwidth(tc)*uTexSize; vec2 e=max(vec2(1.0),vec2(max(fw.x,fw.y)))/uTexSize;
  vec2 g=vec2((H(tc+vec2(e.x,0.0))-H(tc-vec2(e.x,0.0)))/(2.0*e.x)*uTX.x,
              (H(tc+vec2(0.0,e.y))-H(tc-vec2(0.0,e.y)))/(2.0*e.y)*uTX.z);
  return normalize(n-g.x*Tu/max(dot(Tu,Tu),1e-8)-g.y*Tv/max(dot(Tv,Tv),1e-8));
}
void main(){
  vec3 n=normalize(vN); vec3 v=normalize(uEye-vW);
  bool tex=uHasTex==1 && vUV.x>-100.0;
  float th=vTh; vec2 tc=vec2(vUV.x*uTX.x+uTX.y, vUV.y*uTX.z+uTX.w);
  if(tex){ th=H(tc); if(uMode==0) n=relief(n, vW, vUV, tc, vTh); }
  float facing=dot(n,v); if(facing<0.0){ n=-n; facing=-facing; }
  if(uMode==0){
    vec3 L1=normalize(vec3(0.45,-0.75,0.65)), L2=normalize(vec3(-0.7,0.35,0.35));
    float d=max(dot(n,L1),0.0)*0.78+max(dot(n,L2),0.0)*0.22;
    float rim=pow(1.0-facing,3.0)*0.22;
    vec3 c=mix(vec3(0.07,0.17,0.32),uColor,0.30+0.70*d)+vec3(0.55,0.68,0.85)*rim;
    o=vec4(c,uAlpha);
  } else if(th>0.0){
    // transmitted light is linear; convert it to display brightness the way a camera or eye sees it
    float tr=exp(-uK*max(th-uMinT,0.0));
    vec3 glow=vec3(1.0,0.93,0.80)*pow(0.012+0.988*tr,1.0/2.2);
    o=vec4(glow,1.0);
  } else {
    o=vec4(vec3(0.05,0.065,0.09)*(0.35+0.65*facing),uAlpha);
  }
}`;
const LVS = `#version 300 es
in vec3 aPos; uniform mat4 uVP; uniform vec3 uOff; void main(){ gl_Position=uVP*vec4(aPos+uOff,1.0); }`;
const LFS = `#version 300 es
precision mediump float; uniform vec4 uC; out vec4 o; void main(){ o=uC; }`;

function sh(gl, type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
function prog(gl, vs, fs) { const p = gl.createProgram(); gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; }

function persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), m = new Float32Array(16); m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m; }
function lookAt(e, c, u) {
  let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
  let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
}
function mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }

const COLORS = { litho: [0.93, 0.945, 0.93], solid: [0.62, 0.71, 0.82], ghost: [0.62, 0.71, 0.82] };

class Viewer {
  constructor(canvas) {
    this.cv = canvas;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl) throw new Error('This browser has no WebGL2.');
    this.gl = gl;
    this.p = prog(gl, VS, FS); this.lp = prog(gl, LVS, LFS);
    this.u = {}; for (const n of ['uVP', 'uOff', 'uMode', 'uColor', 'uAlpha', 'uEye', 'uMinT', 'uK', 'uHasTex', 'uTex', 'uTX', 'uTexSize']) this.u[n] = gl.getUniformLocation(this.p, n);
    this.lu = { uVP: gl.getUniformLocation(this.lp, 'uVP'), uOff: gl.getUniformLocation(this.lp, 'uOff'), uC: gl.getUniformLocation(this.lp, 'uC') };
    this.parts = []; this.mode = 0; this.outlines = true; this.explode = 0; this.explodeTo = 0; this.minT = 0.8;
    this.az = -Math.PI / 2 - 0.55; this.el = 0.32; this.dist = 300; this.target = [0, 0, 50]; this.fitR = 100;
    this.grid = null; this._dirty = true; this._fitted = false;
    this._bindInput(); this._resize();
    new ResizeObserver(() => { this._resize(); this.draw(); }).observe(canvas);
    const tick = () => {
      if (Math.abs(this.explode - this.explodeTo) > 1e-3) { this.explode += (this.explodeTo - this.explode) * 0.22; this._dirty = true; }
      else if (this.explode !== this.explodeTo) { this.explode = this.explodeTo; this._dirty = true; }
      if (this._inertia && (Math.abs(this._vaz) > 1e-4 || Math.abs(this._vel) > 1e-4)) { this.az += this._vaz; this.el = Math.max(-1.45, Math.min(1.45, this.el + this._vel)); this._vaz *= 0.9; this._vel *= 0.9; this._dirty = true; }
      if (this._goal) {
        const g = this._goal, k = 0.2;
        for (let c = 0; c < 3; c++) this.target[c] += (g.target[c] - this.target[c]) * k;
        this.dist += (g.dist - this.dist) * k;
        if (Math.abs(g.dist - this.dist) < 0.05 * Math.max(1, g.dist * 0.01)) { this.target = g.target.slice(); this.dist = g.dist; this._goal = null; }
        this._dirty = true;
      }
      if (this._dirty) { this._dirty = false; this._render(); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  draw() { this._dirty = true; }
  _resize() {
    const r = this.cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cv.width = Math.max(1, Math.round(r.width * dpr)); this.cv.height = Math.max(1, Math.round(r.height * dpr));
  }
  _bindInput() {
    const cv = this.cv; let drag = null;
    cv.addEventListener('pointerdown', e => {
      if (drag) return;
      cv.setPointerCapture(e.pointerId); cv.classList.add('drag');
      this._goal = null; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey || e.button === 1, t: performance.now() };
      this._inertia = false;
    });
    cv.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (drag.pan) {
        const s = this.dist * 0.0016, ca = Math.cos(this.az), sa = Math.sin(this.az);
        this.target[0] += (sa * dx) * s; this.target[1] += (-ca * dx) * s; this.target[2] += dy * s;
        this.target[0] += 0; this.target[1] += 0;
      } else {
        this._vaz = -dx * 0.006; this._vel = dy * 0.006;
        this.az += this._vaz; this.el = Math.max(-1.45, Math.min(1.45, this.el + this._vel));
      }
      this._dirty = true;
    });
    const end = e => { if (!drag || e.pointerId !== drag.id) return; cv.classList.remove('drag'); this._inertia = !drag.pan; drag = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => { e.preventDefault(); this._goal = null; this.dist = Math.max(this.fitR * 0.25, Math.min(this.fitR * 12, this.dist * Math.exp(e.deltaY * 0.0012))); this._dirty = true; }, { passive: false });
    cv.addEventListener('dblclick', () => this.fit(true));
  }
  setParts(list, keepView) {
    const gl = this.gl;
    for (const p of this.parts) { gl.deleteBuffer(p.vb); gl.deleteBuffer(p.nb); gl.deleteBuffer(p.tb); gl.deleteBuffer(p.ub); gl.deleteBuffer(p.lb); gl.deleteVertexArray(p.vao); if (p.tex) gl.deleteTexture(p.tex); }
    this.parts = list.map(p => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const buf = (data, loc, n) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); return b; };
      const vb = buf(p.pos, gl.getAttribLocation(this.p, 'aPos'), 3), nb = buf(p.nrm, gl.getAttribLocation(this.p, 'aNrm'), 3), tb = buf(p.th, gl.getAttribLocation(this.p, 'aTh'), 1), ub = buf(p.uv || new Float32Array(p.th.length * 2).fill(-1e3), gl.getAttribLocation(this.p, 'aUV'), 2);
      gl.bindVertexArray(null);
      const b = p.bbox, c = [[b[0], b[1], b[2]], [b[3], b[1], b[2]], [b[3], b[4], b[2]], [b[0], b[4], b[2]], [b[0], b[1], b[5]], [b[3], b[1], b[5]], [b[3], b[4], b[5]], [b[0], b[4], b[5]]];
      const E = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7], L = new Float32Array(E.length * 3);
      E.forEach((k, i) => { L[i * 3] = c[k][0]; L[i * 3 + 1] = c[k][1]; L[i * 3 + 2] = c[k][2]; });
      const lb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, lb); gl.bufferData(gl.ARRAY_BUFFER, L, gl.STATIC_DRAW);
      let tex = null;
      if (p.tex) {
        tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        // R16F filters everywhere but can't generateMipmap without a float render target, so build the levels here
        let w = p.tex.w, h = p.tex.h, d = p.tex.px, lv = 0;
        for (;;) {
          gl.texImage2D(gl.TEXTURE_2D, lv, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, d);
          if (w === 1 && h === 1) break;
          const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), n = new Float32Array(nw * nh);
          for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
            const x0 = Math.min(w - 1, x * 2), x1 = Math.min(w - 1, x * 2 + 1), y0 = Math.min(h - 1, y * 2) * w, y1 = Math.min(h - 1, y * 2 + 1) * w;
            n[y * nw + x] = (d[y0 + x0] + d[y0 + x1] + d[y1 + x0] + d[y1 + x1]) * 0.25;
          }
          w = nw; h = nh; d = n; lv++;
        }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, p.tex.wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      return { id: p.id, kind: p.kind, hidden: !!p.hidden, explode: p.explode || [0, 0, 0], count: p.pos.length / 3, bbox: p.bbox, vao, vb, nb, tb, ub, lb, tex, tx: p.tex ? p.tex.xf : null, tsz: p.tex ? [p.tex.w, p.tex.h] : null };
    });
    this._buildGrid();
    if (!keepView || !this._fitted) this.fit(false);
    this._dirty = true;
  }
  setHidden(id, h) { const p = this.parts.find(q => q.id === id); if (p) { p.hidden = h; this._dirty = true; } }
  setMode(m) { this.mode = m; this._dirty = true; }
  setExplode(on) { const t = on ? 1 : 0; if (t === this.explodeTo) return; this.explodeTo = t; if (this.parts.length) this.fit(true); }
  bounds() {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const p of this.parts) { if (p.kind === 'ghost' || p.hidden) continue; for (let c = 0; c < 3; c++) { const o = p.explode[c] * this.explodeTo; b[c] = Math.min(b[c], p.bbox[c] + o); b[c + 3] = Math.max(b[c + 3], p.bbox[c + 3] + o); } }
    return isFinite(b[0]) ? b : [-50, -50, 0, 50, 50, 100];
  }
  fit(animate) {
    const b = this.bounds(), r = Math.max(10, Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2);
    this.fitR = r;
    const target = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], dist = r / Math.sin(18 * Math.PI / 180) * 1.02;
    if (animate) { this._goal = { target, dist }; }
    else { this._goal = null; this.target = target; this.dist = dist; this.az = -Math.PI / 2 - 0.55; this.el = 0.32; }
    this._fitted = true; this._dirty = true;
  }
  _buildGrid() {
    const gl = this.gl, b = this.bounds(), z = b[2] - 0.01, step = 10;
    const ext = Math.ceil(Math.max(b[3] - b[0], b[4] - b[1]) * 0.9 / step + 3) * step, cx = Math.round((b[0] + b[3]) / 2 / step) * step, cy = Math.round((b[1] + b[4]) / 2 / step) * step;
    const L = [];
    for (let k = -ext; k <= ext; k += step) { L.push(cx + k, cy - ext, z, cx + k, cy + ext, z, cx - ext, cy + k, z, cx + ext, cy + k, z); }
    if (this.grid) gl.deleteBuffer(this.grid.b);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(L), gl.STATIC_DRAW);
    this.grid = { b: buf, n: L.length / 3 };
  }
  _render() {
    const gl = this.gl, W = this.cv.width, H = this.cv.height;
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!this.parts.length) return;
    const ce = Math.cos(this.el), eye = [this.target[0] + this.dist * ce * Math.cos(this.az), this.target[1] + this.dist * ce * Math.sin(this.az), this.target[2] + this.dist * Math.sin(this.el)];
    const vp = mul(persp(36 * Math.PI / 180, W / H, Math.max(0.5, this.dist * 0.02), this.dist * 20 + this.fitR * 10), lookAt(eye, this.target, [0, 0, 1]));
    const lit = this.mode === 1;
    gl.enable(gl.DEPTH_TEST);
    // floor grid
    if (!lit && this.grid) {
      gl.useProgram(this.lp); gl.uniformMatrix4fv(this.lu.uVP, false, vp); gl.uniform3f(this.lu.uOff, 0, 0, 0); gl.uniform4f(this.lu.uC, 0.36, 0.5, 0.7, 0.22);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      const loc = gl.getAttribLocation(this.lp, 'aPos'); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.grid.b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.LINES, 0, this.grid.n); gl.disableVertexAttribArray(loc); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    gl.useProgram(this.p);
    gl.uniformMatrix4fv(this.u.uVP, false, vp); gl.uniform3f(this.u.uEye, eye[0], eye[1], eye[2]); gl.uniform1i(this.u.uMode, lit ? 1 : 0);
    gl.uniform1f(this.u.uMinT, this.minT); gl.uniform1f(this.u.uK, 1.25);
    const off = p => { const e = this.explode; return [p.explode[0] * e, p.explode[1] * e, p.explode[2] * e]; };
    for (const pass of ['solid', 'ghost']) for (const p of this.parts) {
      if (p.hidden || (pass === 'ghost') !== (p.kind === 'ghost')) continue;
      const c = COLORS[p.kind] || COLORS.solid, o = off(p);
      gl.uniform3f(this.u.uOff, o[0], o[1], o[2]); gl.uniform3f(this.u.uColor, c[0], c[1], c[2]);
      gl.uniform1i(this.u.uHasTex, p.tex ? 1 : 0);
      if (p.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.uniform1i(this.u.uTex, 0); gl.uniform4f(this.u.uTX, p.tx[0], p.tx[1], p.tx[2], p.tx[3]); gl.uniform2f(this.u.uTexSize, p.tsz[0], p.tsz[1]); }
      if (pass === 'ghost') { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(this.u.uAlpha, lit ? 0.0 : 0.28); if (lit) continue; }
      else gl.uniform1f(this.u.uAlpha, 1);
      gl.bindVertexArray(p.vao); gl.drawArrays(gl.TRIANGLES, 0, p.count);
      if (pass === 'ghost') { gl.depthMask(true); gl.disable(gl.BLEND); }
    }
    gl.bindVertexArray(null);
    if (this.outlines && !lit) {
      gl.useProgram(this.lp); gl.uniformMatrix4fv(this.lu.uVP, false, vp); gl.uniform4f(this.lu.uC, 0.62, 0.71, 0.82, 0.38);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const loc = gl.getAttribLocation(this.lp, 'aPos');
      for (const p of this.parts) {
        if (p.hidden || p.kind === 'ghost') continue; const o = off(p);
        gl.uniform3f(this.lu.uOff, o[0], o[1], o[2]); gl.bindBuffer(gl.ARRAY_BUFFER, p.lb); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.LINES, 0, 24);
      }
      gl.disableVertexAttribArray(loc); gl.disable(gl.BLEND);
    }
  }
}
window.LSViewer = Viewer;
})();
