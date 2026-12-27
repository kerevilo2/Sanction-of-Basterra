// The window around the game. The game itself is the page in game/, the same one that runs in a browser.
const { app, BrowserWindow, protocol, ipcMain, session } = require('electron'), path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, 'game'), TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', mp3: 'audio/mpeg', wav: 'audio/wav', woff2: 'font/woff2' };
app.setName('Sanction Demo');
app.commandLine.appendSwitch('force_high_performance_gpu'); // laptops have two graphics cards; take the strong one
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('disable-gpu-watchdog'); // a slow computer may need a while to get the shaders ready: do not take that for a crash
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([{ scheme: 'sanction', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
let win = null;
// full screen or a window: remembered from the last time
const KEEP = () => path.join(app.getPath('userData'), 'window.json'), read = () => { try { return JSON.parse(fs.readFileSync(KEEP(), 'utf8')); } catch { return { full: true }; } }, keep = o => { try { fs.writeFileSync(KEEP(), JSON.stringify(o)); } catch { /* not important */ } };
const full = on => { if (!win) return; win.setFullScreen(on); keep({ full: on }); };
function open() {
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 540, show: false, backgroundColor: '#24395f', fullscreen: read().full, autoHideMenuBar: true, title: 'Sanction', icon: path.join(__dirname, 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false } });
  win.setMenu(null); win.once('ready-to-show', () => win.show()); win.on('closed', () => { win = null; });
  // F11 and Alt+Enter change between the two. Everything else belongs to the game
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && !k.isAutoRepeat && (k.key === 'F11' || k.key === 'Enter' && k.alt)) { e.preventDefault(); full(!win.isFullScreen()); } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('sanction://game/')) e.preventDefault(); });
  if (process.env.SANCTION_LOG) win.webContents.on('console-message', e => console.log('[page]', e.message));
  win.loadURL('sanction://game/index.html');
}
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('sanction', async q => {
      const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(q.url).pathname))); if (p !== ROOT && !p.startsWith(ROOT + path.sep)) return new Response('', { status: 403 });
      try { const b = await fs.promises.readFile(p); return new Response(b, { headers: { 'content-type': TYPE[path.extname(p).slice(1)] || 'application/octet-stream', 'content-length': String(b.length), 'cache-control': 'no-cache' } }); } catch { return new Response('', { status: 404 }); }
    });
    // the game needs the mouse and nothing else: no camera, no microphone, no place, no messages
    session.defaultSession.setPermissionRequestHandler((w, what, ok) => ok(what === 'pointerLock' || what === 'fullscreen')); ipcMain.on('quit', () => app.quit()); ipcMain.on('full', (e, on) => full(!!on)); ipcMain.handle('isFull', () => !!win?.isFullScreen()); open();
  });
  app.on('window-all-closed', () => app.quit());
}
