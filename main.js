// The window around the game. The game itself is the page in game/, the same one that runs in a browser.
const { app, BrowserWindow, protocol, ipcMain, session, shell, screen } = require('electron'), path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.join(__dirname, 'game'), TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', mp3: 'audio/mpeg', wav: 'audio/wav', woff2: 'font/woff2' };
app.setName('Sanction Demo');
app.commandLine.appendSwitch('force_high_performance_gpu'); // laptops have two graphics cards; take the strong one
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('disable-gpu-watchdog'); // a slow computer may need a while to get the shaders ready: do not take that for a crash
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([{ scheme: 'sanction', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
const own = f => path.join(app.getPath('userData'), f), load = (f, d) => { try { return JSON.parse(fs.readFileSync(own(f), 'utf8')); } catch { return d; } }, store = (f, o) => { try { fs.writeFileSync(own(f), JSON.stringify(o)); } catch { /* not important */ } };
// one file of the game, never anything outside its folder
const file = async u => { const p = path.normalize(path.join(ROOT, decodeURIComponent(u))); if (!p.startsWith(ROOT + path.sep)) return null; try { return { body: await fs.promises.readFile(p), type: TYPE[path.extname(p).slice(1)] || 'application/octet-stream' }; } catch { return null; } };

// ---- window: 'window' has a frame, 'border' fills the screen and lets others on top, 'full' fills it and goes to the taskbar when you leave it
let win = null, state = { mode: 'border' }, waiting = false, calm = 0;
const MODES = ['window', 'border', 'full'];
function setMode(m, save = true) {
  if (!win || !MODES.includes(m)) return; calm = Date.now() + 1500; win.setFullScreen(m !== 'window'); if (!save) return;
  if (m !== 'window') state.big = m; state.mode = m; store('window.json', state); win.webContents.send('mode', m);
}
function open() {
  const s = load('window.json', {}); state = { mode: MODES.includes(s.mode) ? s.mode : s.full === false ? 'window' : 'border', big: s.big === 'full' ? 'full' : 'border', at: s.at };
  const room = screen.getPrimaryDisplay().workAreaSize, fit = (w, h) => ({ width: Math.max(960, Math.min(w, room.width)), height: Math.max(540, Math.min(h, room.height)) }), k = Math.min(1600, room.width * .84, room.height * .84 * 16 / 9);
  win = new BrowserWindow({ ...(state.at ? fit(state.at.width, state.at.height) : fit(Math.round(k), Math.round(k * 9 / 16))), minWidth: 960, minHeight: 540, show: false, backgroundColor: '#24395f', fullscreen: state.mode !== 'window', autoHideMenuBar: true, title: 'Sanction', icon: path.join(__dirname, 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false } });
  win.setMenu(null); win.once('ready-to-show', () => { calm = Date.now() + 2500; win.show(); }); win.on('closed', () => { win = null; });
  win.on('close', () => { if (state.mode === 'window' && !waiting && !win.isMinimized() && !win.isFullScreen()) { const b = win.getNormalBounds(); state.at = { width: b.width, height: b.height }; store('window.json', state); } });
  win.on('focus', () => win.webContents.send('focus', true)); win.on('blur', () => win.webContents.send('focus', false));
  win.on('blur', () => { if (state.mode === 'full' && !waiting && Date.now() > calm) setTimeout(() => { if (win && !win.isFocused() && state.mode === 'full' && !waiting) win.minimize(); }, 120); });
  win.on('restore', () => { calm = Date.now() + 1000; if (state.mode !== 'window' && !waiting) win.setFullScreen(true); });
  // F11 and Alt+Enter change between the window and the last way of filling the screen. Everything else belongs to the game
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && !k.isAutoRepeat && (k.key === 'F11' || k.key === 'Enter' && k.alt)) { e.preventDefault(); if (!waiting) setMode(state.mode === 'window' ? state.big : 'window'); } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('sanction://game/')) e.preventDefault(); });
  if (process.env.SANCTION_LOG) win.webContents.on('console-message', e => console.log('[page]', e.message));
  win.loadURL('sanction://game/index.html');
}

// ---- the game in the player's own browser. It is handed out on this computer only, and only while this program runs
let srv = null, port = 0, save = '';
const SYNC = `(()=>{const K='sanction.v1';try{const x=new XMLHttpRequest();x.open('GET','/__save',false);x.send();if(x.status===200&&x.responseText)localStorage.setItem(K,x.responseText)}catch{}let last=null;try{last=localStorage.getItem(K)}catch{}const put=()=>{try{const v=localStorage.getItem(K);if(v&&v!==last&&navigator.sendBeacon('/__save',v))last=v}catch{}};setInterval(put,2000);addEventListener('pagehide',put);document.addEventListener('visibilitychange',put)})()`;
const isSave = s => { try { const o = JSON.parse(s); return !!o && typeof o === 'object' && !Array.isArray(o); } catch { return false; } };
async function answer(q, a) {
  const me = `127.0.0.1:${port}`, end = (n, b = '', t = 'text/plain; charset=utf-8') => { a.writeHead(n, { 'content-type': t, 'content-length': Buffer.byteLength(b), 'cache-control': 'no-cache', 'cross-origin-resource-policy': 'same-origin', 'x-content-type-options': 'nosniff', 'content-security-policy': "frame-ancestors 'none'" }); a.end(q.method === 'HEAD' ? undefined : b); };
  if (q.headers.host !== me) return end(403); const u = new URL(q.url, 'http://' + me).pathname;
  // progress comes back here. Other web pages may not send any
  if (q.method === 'POST') { if (u !== '/__save' || q.headers.origin !== 'http://' + me) return end(403); const L = []; let n = 0; for await (const c of q) { if ((n += c.length) > 4e6) return end(413); L.push(c); } const s = Buffer.concat(L).toString('utf8'); if (!isSave(s)) return end(400); save = s; store('from-browser.json', { save: s }); return end(204); }
  if (q.method !== 'GET' && q.method !== 'HEAD') return end(405); if (u === '/__save') return end(200, save); if (u === '/__save.js') return end(200, SYNC, TYPE.js);
  const f = await file(u === '/' ? '/index.html' : u); if (!f) return end(404); if (u === '/' || u === '/index.html') return end(200, f.body.toString('utf8').replace('<head>', '<head><script src="/__save.js"></script>'), TYPE.html); end(200, f.body, f.type);
}
const listen = p => new Promise((ok, no) => { const s = http.createServer((q, a) => { answer(q, a).catch(() => { try { a.writeHead(500); a.end(); } catch { /* gone */ } }); }); s.once('error', no); s.listen(p, '127.0.0.1', () => { srv = s; port = s.address().port; ok(); }); });
async function toBrowser(s) {
  if (typeof s === 'string' && isSave(s)) save = s; if (!srv) for (const p of [47836, 47837, 47838, 0]) { try { await listen(p); break; } catch { /* taken: the next one */ } } if (!srv || !win) return;
  waiting = true; if (win.isFullScreen()) win.setFullScreen(false); win.loadURL('sanction://game/__wait.html'); if (!process.env.SANCTION_NOBROWSER) shell.openExternal(`http://127.0.0.1:${port}/`);
}
const WAIT = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Sanction</title><link rel="stylesheet" href="css/style.css"><style>html,body{height:100%}body{margin:0;display:grid;place-items:center;background:#0c1628;overflow:hidden}.w{max-width:560px;padding:36px 40px 34px!important;transform:rotate(-1deg)}.w h1{font:400 56px/1 var(--sten);color:#b3241a;margin:0 0 6px}.w p{font:500 21px/1.4 var(--cond);margin:12px 0 0}.w footer{margin-top:26px}</style><section class="paper w"><h1>Sanction</h1><p><b>The game is running in your browser.</b></p><p>Leave this window open while you play, because the game comes from here. Close the tab in the browser before you come back.</p><footer><button class="go" id="b">Play here again</button><button id="a">Open the tab again</button></footer></section><script>document.querySelector('#b').onclick=()=>SANCTION_APP.back();document.querySelector('#a').onclick=()=>SANCTION_APP.browser('')</script></html>`;
function back() { if (!win) return; waiting = false; calm = Date.now() + 1500; win.setFullScreen(state.mode !== 'window'); win.loadURL('sanction://game/index.html'); if (srv) { srv.close(); srv.closeAllConnections?.(); srv = null; } }

if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('sanction', async q => { const u = new URL(q.url).pathname; if (u === '/__wait.html') return new Response(WAIT, { headers: { 'content-type': TYPE.html } }); const f = await file(u); return f ? new Response(f.body, { headers: { 'content-type': f.type, 'content-length': String(f.body.length), 'cache-control': 'no-cache' } }) : new Response('', { status: 404 }); });
    // the game needs the mouse and nothing else: no camera, no microphone, no place, no messages
    session.defaultSession.setPermissionRequestHandler((w, what, ok) => ok(what === 'pointerLock' || what === 'fullscreen'));
    ipcMain.on('quit', () => app.quit()); ipcMain.handle('mode', () => state.mode); ipcMain.handle('setMode', (e, m) => { setMode(m); }); ipcMain.on('browser', (e, s) => { toBrowser(s); }); ipcMain.on('back', back);
    // what was played in the browser is put into the program's own save before the game reads it, once
    ipcMain.on('save', e => { const o = load('from-browser.json', null); e.returnValue = o && isSave(o.save) ? o.save : ''; if (o) { try { fs.unlinkSync(own('from-browser.json')); } catch { /* next time */ } } });
    open();
  });
  app.on('window-all-closed', () => app.quit());
}
