// Bundles src/ into one offline file: "Lithophane Studio.html". Run: node build.js
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const IC = require('./src/icons.js');
const icon = n => '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>';
// a closing script tag inside inlined code would end the script early
const safe = s => s.replace(/<\/script/gi, '<\\/script');
let html = src('index.html')
  .replace(/\{\{(\w+)\}\}/g, (m, n) => { if (!IC[n]) throw new Error('Unknown icon ' + n); return icon(n); })
  .replace('/*@STYLES@*/', () => src('styles.css'))
  .replace('/*@ENGINE@*/', () => safe(src('engine.js')))
  .replace('/*@ICONS@*/', () => safe(src('icons.js')))
  .replace('/*@VIEWER@*/', () => safe(src('viewer.js')))
  .replace('/*@APP@*/', () => safe(src('app.js')));
const out = path.join(__dirname, 'Lithophane Studio.html');
fs.writeFileSync(out, html);
console.log('Wrote ' + out + ' (' + (html.length / 1024).toFixed(0) + ' KB)');
// the same file as the GitHub Pages site
fs.mkdirSync(path.join(__dirname, 'docs'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'docs', 'index.html'), html);
// the desktop app icon used by the installer
fs.writeFileSync(path.join(__dirname, 'tools', 'app.ico'), require('./tools/icon.js').ico([16, 20, 24, 32, 40, 48, 64, 256]));
