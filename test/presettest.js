// Saved settings in the built file (file://), headless Edge: save, match, apply, star, reload, new project, delete + undo.
// usage: node test/presettest.js [screenshot.png]
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const url = require('url').pathToFileURL(path.resolve(__dirname, '../Lithophane Studio.html')).href;
const prof = __dirname + '/out/edge-preset-' + Date.now();
const p = spawn(edge, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--remote-debugging-port=9337', '--user-data-dir=' + prof, 'about:blank']);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };
(async () => {
  let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch('http://127.0.0.1:9337/json')).json(); break; } catch (e) { await sleep(250); } }
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); let id = 0; const wait = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); if (wait[d.id]) { wait[d.id](d); delete wait[d.id]; } };
  await new Promise(r => ws.onopen = r);
  const send = (method, params) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: '(async()=>{' + expr + '})()', awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) console.log('ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result.result && r.result.result.value; };
  const ready = () => ev("for(let i=0;i<80;i++){await new Promise(r=>setTimeout(r,250)); if(/ready/.test(document.getElementById('st').textContent)) return true;} return false;");
  const setN = (k, v) => ev(`document.querySelector('[data-tab="photos"]').click(); const i=document.getElementById('n-${k}'); i.value='${v}'; i.dispatchEvent(new Event('change',{bubbles:true}));`);
  const val = k => ev(`return document.getElementById('n-${k}').value;`);
  const rows = () => ev(`return Array.from(document.querySelectorAll('#presets .pre')).map(r=>({name:r.querySelector('b').textContent, cur:r.getAttribute('aria-current'), star:r.querySelector('[data-star]').getAttribute('aria-pressed')}));`);
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url }); await sleep(2000); await ready();

  check((await rows()).length === 0, 'starts with no saved settings');
  await setN('maxT', '3.2'); await setN('minT', '0.6');
  await ev(`document.getElementById('b-psave').click(); await new Promise(r=>setTimeout(r,50)); const i=document.getElementById('pre-name'); i.value='PLA white 0.6-3.2'; document.getElementById('pre-new').requestSubmit();`);
  let r = await rows();
  check(r.length === 1 && r[0].name === 'PLA white 0.6-3.2' && r[0].cur === 'true', 'saved and marked as current');
  await setN('maxT', '2.8'); await sleep(300);
  check((await rows())[0].cur === 'false', 'no longer current after a change');
  await ev(`document.querySelector('[data-apply]').click();`); await sleep(300);
  check(await val('maxT') === '3.20' && await val('minT') === '0.60', 'applying restores 0.60 / 3.20');
  await ev(`document.querySelector('#toast button').click();`); await sleep(200);
  check(await val('maxT') === '2.80', 'undo puts the old settings back');
  await ev(`document.querySelector('[data-star]').click();`); await sleep(200);
  check((await rows())[0].star === 'true', 'starred for new projects');

  await ev(`document.querySelector('[data-gen="box"]').click();`); await sleep(400);
  check((await rows()).length === 0, 'light box has its own list');
  await ev(`document.querySelector('[data-gen="lamp"]').click();`); await sleep(400);

  await sleep(1800); // let storage settle, then reload
  await send('Page.reload', {}); await sleep(2500); await ready();
  r = await rows();
  check(r.length === 1 && r[0].star === 'true', 'kept after reopening the app');
  await ev(`const b=document.getElementById('b-new'); b.click(); b.click();`); await sleep(1200); await ready();
  check(await val('maxT') === '3.20', 'new project starts with the starred settings');

  if (process.argv[2]) { await sleep(500); const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(process.argv[2], Buffer.from(s.result.data, 'base64')); console.log('saved ' + process.argv[2]); }

  await ev(`document.querySelector('[data-del]').click();`); await sleep(200);
  check((await rows()).length === 0, 'deleted');
  await ev(`document.querySelector('#toast button').click();`); await sleep(200);
  check((await rows()).length === 1, 'undo brings it back');

  // a backup file restores into an empty list
  await ev(`const f=new File([JSON.stringify({app:'lithophane-studio-settings',version:1,presets:[{name:'Big box',gen:'box',params:{width:200,depth:150,height:180},tone:{invert:false,contrast:0.2,brightness:0}}]})],'s.json',{type:'application/json'});
    const dt=new DataTransfer(); dt.items.add(f); const fi=document.getElementById('pfile'); fi.files=dt.files; fi.dispatchEvent(new Event('change'));`); await sleep(500);
  await ev(`document.querySelector('[data-gen="box"]').click();`); await sleep(400);
  r = await rows();
  check(r.length === 1 && r[0].name === 'Big box', 'restored from a backup file');
  await ev(`document.querySelector('[data-apply]').click();`); await sleep(300);
  await ev(`document.querySelector('[data-tab="shape"]').click();`); await sleep(100);
  check(await val('width') === '200' && await val('height') === '180', 'restored box settings apply');

  console.log(fails ? fails + ' FAILED' : 'ALL GOOD');
  ws.close(); p.kill(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); p.kill(); process.exit(1); });
