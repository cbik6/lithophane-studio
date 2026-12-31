// Opens the built file from disk (file://) in headless Edge and reports whether the worker builds.
const { spawn } = require('child_process');
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const prof = __dirname + '/out/edge-cdp';
const url = process.argv[2];
const p = spawn(edge, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--remote-debugging-port=9333', '--user-data-dir=' + prof, 'about:blank']);
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch('http://127.0.0.1:9333/json')).json(); break; } catch (e) { await sleep(250); } }
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); let id = 0; const wait = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); if (wait[d.id]) { wait[d.id](d); delete wait[d.id]; } };
  await new Promise(r => ws.onopen = r);
  const send = (method, params) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.navigate', { url });
  for (let t = 0; t < 20; t++) {
    await sleep(1000);
    const r = await send('Runtime.evaluate', { expression: "(window.__w||'')+' | '+document.getElementById('st').textContent+' | '+document.getElementById('dims').textContent", returnByValue: true });
    const v = r.result.result.value; if (/ready|failed/.test(v) || t === 19) { console.log(v); break; }
  }
  ws.close(); p.kill();
})().catch(e => { console.error(e); p.kill(); });
