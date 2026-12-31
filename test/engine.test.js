// Builds every generator with blank photos and checks each part is a closed, consistently wound solid.
const E = require('../src/engine.js');
const defaults = require('./defaults.js');
function check(mesh) {
  const I = mesh.I, ni = mesh.ni, edges = new Map();
  let bad = 0;
  for (let k = 0; k < ni; k += 3) for (let c = 0; c < 3; c++) {
    const a = I[k + c], b = I[k + (c + 1) % 3];
    const key = a + ',' + b;
    edges.set(key, (edges.get(key) || 0) + 1);
  }
  for (const [key, n] of edges) { const [a, b] = key.split(','); if (n !== 1 || edges.get(b + ',' + a) !== 1) bad++; }
  return { tris: ni / 3, badEdges: bad, vol: mesh.vol(0) };
}
let fail = 0;
for (const [gen, variants] of Object.entries(defaults)) for (const [label, p] of Object.entries(variants)) {
  const t0 = Date.now();
  const r = E.G[gen].build(p, {}, 1.0);
  for (const part of r.parts) {
    const c = check(part.mesh);
    const ok = c.badEdges === 0 && c.vol > 0;
    if (!ok) fail++;
    console.log((ok ? 'ok  ' : 'FAIL') + ` ${gen}/${label}/${part.id}: ${c.tris} tris, open/odd edges ${c.badEdges}, vol ${c.vol.toFixed(0)} mm3`);
  }
  if (r.warn.length) console.log('     warnings: ' + r.warn.join(' | '));
  console.log(`     ${Date.now() - t0} ms`);
}
process.exit(fail ? 1 : 0);
