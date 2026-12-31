// Loads a real photo into the built file (file://) in headless Edge and saves preview captures.
// usage: node test/photoshot.js <outDir> [photo] [lamp|box|tree]
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const outDir = process.argv[2], photo = process.argv[3] || path.join(__dirname, 'photos/img14.jpg'), gen = process.argv[4] || 'lamp';
const url = require('url').pathToFileURL(path.resolve(__dirname, '../Lithophane Studio.html')).href;
const prof = __dirname + '/out/edge-shot-' + Date.now();
const p = spawn(edge, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--remote-debugging-port=9336', '--user-data-dir=' + prof, 'about:blank']);
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch('http://127.0.0.1:9336/json')).json(); break; } catch (e) { await sleep(250); } }
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); let id = 0; const wait = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); if (wait[d.id]) { wait[d.id](d); delete wait[d.id]; } };
  await new Promise(r => ws.onopen = r);
  const send = (method, params) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: '(async()=>{' + expr + '})()', awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) console.log('ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result.result && r.result.result.value; };
  const shot = async (name, clip) => { await sleep(900); const r = await send('Page.captureScreenshot', { format: 'png', clip }); fs.writeFileSync(path.join(outDir, (gen === 'lamp' ? '' : gen + '-') + name), Buffer.from(r.result.data, 'base64')); console.log('saved ' + name); };
  const ready = () => ev("for(let i=0;i<120;i++){await new Promise(r=>setTimeout(r,250)); if(/ready/.test(document.getElementById('st').textContent)) return document.getElementById('st').textContent;} return 'timeout '+document.getElementById('st').textContent;");
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url }); await sleep(2500); console.log(await ready());
  if (gen !== 'lamp') { await ev("document.querySelector('[data-gen=\"" + gen + "\"]').click();"); await sleep(800); await ready(); }
  const b64 = fs.readFileSync(photo).toString('base64');
  await ev(`localStorage.clear(); const bin=atob('${b64}'), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
    const f=new File([u],'photo.jpg',{type:'image/jpeg'}); const dt=new DataTransfer(); dt.items.add(f); const fi=document.getElementById('file'); fi.files=dt.files; fi.dispatchEvent(new Event('change'));`);
  await sleep(1500); console.log(await ready());
  console.log(await ev("document.querySelector('[data-tab=\"shape\"]').click(); await new Promise(r=>setTimeout(r,200)); const q=k=>{const i=document.getElementById('n-'+k); return i?k+' '+i.value+(i.disabled?' (set by photo)':' (editable)'):''}; const out=document.getElementById('dims').textContent+' | '+q('height')+' '+q('diameter'); document.querySelector('[data-tab=\"photos\"]').click(); return out;"));
  if (process.env.CROPOFF) {
    // turn "Size to the photos" off: the size it set becomes editable and keeps its value
    console.log(await ev("document.querySelector('[data-tab=\"shape\"]').click(); await new Promise(r=>setTimeout(r,200)); const c=document.querySelector('[data-k=\"cropFree\"] input'); c.click(); await new Promise(r=>setTimeout(r,300)); const q=k=>{const i=document.getElementById('n-'+k); return i?k+' '+i.value+(i.disabled?' (set by photo)':' (editable)'):''}; const out='size to photos '+c.checked+' | '+q('height')+' '+q('diameter'); document.querySelector('[data-tab=\"photos\"]').click(); return out;"));
    await sleep(500); console.log(await ready());
  }
  const gl = await ev("const r=document.getElementById('gl').getBoundingClientRect(); return [r.x,r.y,r.width,r.height];");
  const clip = { x: gl[0], y: gl[1], width: gl[2], height: gl[3], scale: 1 };
  const zoom = async n => ev(`const c=document.getElementById('gl'); for(let i=0;i<${n};i++) c.dispatchEvent(new WheelEvent('wheel',{deltaY:-100,bubbles:true,cancelable:true}));`);
  if (process.env.BOXTYPE) { await ev("document.querySelector('[data-tab=\"shape\"]').click(); const s=document.getElementById('s-type'); s.value='" + process.env.BOXTYPE + "'; s.dispatchEvent(new Event('change',{bubbles:true}));"); await sleep(500); console.log(await ready()); }
  await shot('model.png', clip);
  // turn the model half way round to see its back
  const turn = async dx => {
    const x = clip.x + clip.width / 2, y = clip.y + clip.height / 2, m = (type, X, extra) => send('Input.dispatchMouseEvent', Object.assign({ type, x: X, y, button: 'left' }, extra || {}));
    await m('mousePressed', x, { clickCount: 1, buttons: 1 });
    for (let k = 1; k <= 20; k++) await m('mouseMoved', x + dx * k / 20, { buttons: 1 });
    await m('mouseMoved', x + dx, { buttons: 1 }); // a still move last, so the view doesn't coast
    await m('mouseReleased', x + dx, { clickCount: 1 });
  };
  if (process.env.BACK) { await turn(524); await sleep(1500); await shot('model-back.png', clip); await turn(-524); await sleep(1500); }
  await ev("document.querySelector('[data-mode=\"1\"]').click();"); await shot('backlit.png', clip);
  await zoom(9); await shot('backlit-zoom.png', clip);
  await ev("document.querySelector('[data-mode=\"0\"]').click();"); await shot('model-zoom.png', clip);
  ws.close(); p.kill();
})().catch(e => { console.error(e); p.kill(); process.exit(1); });
