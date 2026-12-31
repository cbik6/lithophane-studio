// Exports every generator at its real export resolution and writes the files for an outside check.
const E = require('../src/engine.js'), D = require('./defaults.js'), fs = require('fs');
const res = { lamp: 0.25, box: 0.25, tree: 0.15 };
(async () => {
  for (const [gen, variants] of Object.entries(D)) for (const [label, p] of Object.entries(variants)) {
    for (const fmt of ['3mf', 'stl']) {
      const t0 = Date.now();
      const r = await E.buildExport(gen, p, {}, res[gen], fmt, gen + '-' + label);
      fs.writeFileSync('test/out/' + r.file, Buffer.from(await r.data.arrayBuffer()));
      console.log(`${gen}/${label} ${fmt}: ${r.file} ${(r.data.size / 1048576).toFixed(1)} MB, ${r.count} parts, ${Date.now() - t0} ms`);
    }
  }
})();
