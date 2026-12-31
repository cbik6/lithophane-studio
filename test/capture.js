// Stages app states in headless Edge and saves lossless PNG captures for design review.
const { spawn } = require('child_process'), fs = require('fs');
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const prof = __dirname + '/out/edge-cap-' + Date.now();
const out = __dirname + '/../.impeccable/review/';
const URL0 = 'http://127.0.0.1:4181/Lithophane%20Studio.html';
const p = spawn(edge, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--hide-scrollbars=false', '--remote-debugging-port=9335', '--user-data-dir=' + prof, 'about:blank']);
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch('http://127.0.0.1:9335/json')).json(); break; } catch (e) { await sleep(250); } }
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); let id = 0; const wait = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); if (wait[d.id]) { wait[d.id](d); delete wait[d.id]; } };
  await new Promise(r => ws.onopen = r);
  const send = (method, params) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: '(async()=>{' + expr + '})()', awaitPromise: true, returnByValue: true }); return r.result.result && r.result.result.value; };
  const metrics = (w, h, mobile) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
  const shot = async name => { await sleep(700); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(out + name, Buffer.from(r.result.data, 'base64')); console.log('saved ' + name); };
  const ready = () => ev("for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,250)); if(/ready/.test(document.getElementById('st').textContent)) return true;} return false;");
  const photos = `async function mk(seed,w,h,label){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'hsl('+(seed*70)+',35%,82%)');g.addColorStop(1,'hsl('+(seed*70+40)+',30%,45%)');x.fillStyle=g;x.fillRect(0,0,w,h);x.fillStyle='rgba(20,20,30,.85)';x.beginPath();x.ellipse(w*.5,h*.46,w*.17,h*.25,0,0,7);x.fill();x.fillStyle='#e9cfb6';x.beginPath();x.ellipse(w*.5,h*.43,w*.12,h*.18,0,0,7);x.fill();x.fillStyle='#2b3b52';x.fillRect(w*.3,h*.7,w*.4,h*.3);x.fillStyle='#fff';x.font='bold '+(h*.09|0)+'px Segoe UI';x.fillText(label,w*.06,h*.14);return new Promise(r=>c.toBlob(b=>r(new File([b],label.toLowerCase().replace(/ /g,'-')+'.jpg',{type:'image/jpeg'})),'image/jpeg',.9));}
  async function add(list){const dt=new DataTransfer();for(const f of list) dt.items.add(f);const fi=document.getElementById('file');fi.files=dt.files;fi.dispatchEvent(new Event('change'));}`;
  await metrics(1440, 900, false);
  await send('Page.navigate', { url: URL0 }); await sleep(2500); await ready();
  // curved lamp: four photos around plus the lid
  await ev(`const setN=(k,v)=>{const i=document.getElementById('n-'+k);i.value=v;i.dispatchEvent(new Event('change',{bubbles:true}));};
    document.getElementById('pname').value="Grandma's 80th lamp";document.getElementById('pname').dispatchEvent(new Event('input'));
    document.querySelector('[data-tab="shape"]').click(); setN('sides',4); setN('angle',360);
    document.querySelector('[data-tab="extras"]').click(); document.querySelector('[data-k="topDisc"] input').click();
    document.querySelector('[data-tab="photos"]').click(); ${photos}
    await add([await mk(1,1200,900,'Lake 1998'),await mk(2,1000,1300,'Ruth'),await mk(3,1200,900,'Garden'),await mk(4,1100,1100,'Dad'),await mk(5,1000,1000,'Rings')]);`);
  await sleep(1500); await ready(); await ev("document.querySelector('[data-slot=\"side1\"]').click();");
  await shot('desktop.png');
  await ev("document.querySelector('[data-part=\"base\"]').click();"); await shot('lamp-part-hidden.png'); await ev("document.querySelector('[data-part=\"base\"]').click();");
  await ev("document.querySelector('[data-mode=\"1\"]').click();"); await shot('lamp-backlit.png'); await ev("document.querySelector('[data-mode=\"0\"]').click();");
  await ev("document.querySelector('[data-tab=\"export\"]').click();"); await shot('lamp-export-tab.png'); await ev("document.querySelector('[data-tab=\"photos\"]').click();");
  await ev("document.querySelector('[data-gen=\"box\"]').click();"); await sleep(500); await ready(); await shot('box-empty-slots.png');
  await ev(`document.querySelector('[data-gen="tree"]').click(); ${photos} await add([await mk(6,900,1100,'Noel 2025')]);`);
  await sleep(800); await ready();
  await ev("document.querySelector('[data-tab=\"extras\"]').click(); const s=document.getElementById('s-iface'); s.value='box'; s.dispatchEvent(new Event('change',{bubbles:true}));");
  await sleep(500); await ready(); await ev("document.getElementById('b-explode').click();"); await shot('tree-box-light-tab.png');
  await ev("document.getElementById('b-explode').click(); document.querySelector('[data-gen=\"lamp\"]').click();"); await sleep(500); await ready();
  await metrics(390, 844, true); await sleep(800); await ev('window.scrollTo(0,0)'); await shot('mobile.png');
  ws.close(); p.kill();
})().catch(e => { console.error(e); p.kill(); process.exit(1); });
