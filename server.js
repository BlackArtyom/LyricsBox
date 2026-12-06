// lyricbox - step 1: server + display page (no dependencies, Node 18+)
// Run: node server.js   ->  open http://<computer-ip>:3000 on old phones/tablets
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const LyricPresets = require('./presets');
const { startMDNS, getLanIPs } = require('./mdns');
const LyricQR = require('./qr');
let activePort = Number(process.env.PORT) || 80;
const LOCAL_ROOM = (process.argv.find(a => a.startsWith('--room=')) || '').split('=')[1] || process.env.LYRICBOX_ROOM || 'default';
const CMD_FILE = path.join(os.tmpdir(), 'lyricbox-cmd.txt');

const rooms = new Map();
const lyricsCache = new Map();

function getRoom(name) {
  const key = String(name || 'default').trim().toLowerCase() || 'default';
  if (!rooms.has(key)) {
    rooms.set(key, {
      name: key,
      state: { title: '', artist: '', album: '', cover: '', duration: 0, position: 0, playing: false, ts: Date.now() },
      sharedConfig: {},
      clients: new Set(),
      pendingCmds: []
    });
  }
  return rooms.get(key);
}

function broadcast(room) {
  const msg = 'data: ' + JSON.stringify({ ...room.state, room: room.name, config: room.sharedConfig, age: Date.now() - room.state.ts }) + '\n\n';
  for (const res of room.clients) res.write(msg);
}

const cleanArtist = a => String(a || '')
  .replace(/ - Topic$/i, '')
  .replace(/VEVO$/i, '')
  .replace(/\s*Official$/i, '')
  .replace(/\s*[•·]\s*.*$/, '')
  .trim();

const cleanTitle = t => String(t || '')
  .replace(/\s*[\|\-]\s*(YouTube|Yandex Music|Apple Music|Spotify|SoundCloud|NetEase Cloud Music)$/i, '')
  .replace(/\s*[\(\[（]([^)\]）]*(official|video|audio|lyric|lyrics|hd|4k|8k|remaster|visualizer|mv|live|hq|explicit|clean|prod\.|feat\.|ft\.|radio edit|original mix|single|version|edition)[^)\]）]*)[\)\]）]/gi, '')
  .replace(/\s+-\s+(\d{4}\s+)?remaster(ed)?(\s+\d{4})?$/i, '')
  .replace(/\s+(feat\.|ft\.)\s+[^\-|]+$/i, '')
  .replace(/\s{2,}/g, ' ')
  .trim();

function parseTrack(rawArtist, rawTitle) {
  const artist = cleanArtist(rawArtist);
  let title = cleanTitle(rawTitle);
  let parsedArtist = artist;
  let parsedTitle = title;
  const sep = title.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (sep) {
    parsedArtist = cleanArtist(sep[1]);
    parsedTitle = cleanTitle(sep[2]);
  }
  return { artist, title, parsedArtist, parsedTitle };
}

async function fetchLrc(artist, title, duration) {
  if (!title) return null;
  if (artist) {
    const q = new URLSearchParams({ artist_name: artist, track_name: title });
    if (duration) q.set('duration', Math.round(duration));
    const r = await fetch('https://lrclib.net/api/get?' + q, { headers: { 'User-Agent': 'lyricbox/0.1' } });
    if (r.ok) {
      const d = await r.json();
      if (d && (d.syncedLyrics || d.plainLyrics)) return d;
    }
  }
  const query = (artist ? artist + ' ' : '') + title;
  const r = await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(query), { headers: { 'User-Agent': 'lyricbox/0.1' } });
  const list = r.ok ? await r.json() : [];
  return list.find(x => x.syncedLyrics) || list[0] || null;
}

async function getLyrics(rawArtist, rawTitle, duration) {
  const { artist, title, parsedArtist, parsedTitle } = parseTrack(rawArtist, rawTitle);
  const key = (artist + '|' + title).toLowerCase();
  if (lyricsCache.has(key)) return lyricsCache.get(key);
  let out = { synced: null, plain: null };
  try {
    let d = null;
    if (parsedTitle !== title) {
      d = await fetchLrc(parsedArtist, parsedTitle, duration);
    }
    if (!d) d = await fetchLrc(artist, title, duration);
    if (!d && artist) d = await fetchLrc('', parsedTitle || title, duration);
    if (d) out = { synced: d.syncedLyrics || null, plain: d.plainLyrics || null };
  } catch (e) { console.error('lyrics error:', e.message); }
  if (out.synced || out.plain) lyricsCache.set(key, out);
  return out;
}

const coverCache = new Map();

async function getCover(rawArtist, rawTitle) {
  const { artist, title, parsedArtist, parsedTitle } = parseTrack(rawArtist, rawTitle);
  const key = (artist + '|' + title).toLowerCase();
  if (coverCache.has(key)) return coverCache.get(key);
  let url = '';
  try {
    const term = parsedTitle !== title ? (parsedArtist + ' ' + parsedTitle) : ((artist ? artist + ' ' : '') + title);
    const q = new URLSearchParams({ term, entity: 'song', limit: '1' });
    const r = await fetch('https://itunes.apple.com/search?' + q);
    const d = await r.json();
    const a = d.results && d.results[0] && d.results[0].artworkUrl100;
    if (a) url = '/img?u=' + encodeURIComponent(a.replace(/\/\d+x\d+bb\./, '/600x600bb.'));
  } catch (e) { console.error('cover error:', e.message); }
  if (url) coverCache.set(key, url);
  return url;
}

function readBody(req) {
  return new Promise(resolve => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); } });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET' && url.pathname === '/') {
    const host = String(req.headers.host || '').split(':')[0].toLowerCase();
    const isLocalPC = (host === 'localhost' || host === '127.0.0.1') && !url.search;
    if (isLocalPC) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.readFileSync(path.join(__dirname, 'public', 'dashboard.html')));
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'display.html')));
  }
  if (req.method === 'GET' && url.pathname === '/dashboard') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'public', 'dashboard.html')));
  }
  if (req.method === 'GET' && url.pathname === '/motion-engine.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'motion-engine.js')));
  }
  if (req.method === 'GET' && url.pathname === '/presets.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'presets.js')));
  }
  if (req.method === 'GET' && url.pathname === '/profiles.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'profiles.js')));
  }
  if (req.method === 'GET' && url.pathname === '/qr.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'qr.js')));
  }
  if (req.method === 'GET' && url.pathname === '/public/profiles.css') {
    res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'public', 'profiles.css')));
  }
  if (req.method === 'GET' && url.pathname === '/manifest.json') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'public', 'manifest.json')));
  }
  if (req.method === 'GET' && url.pathname === '/icon.svg') {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'public', 'icon.svg')));
  }
  if (req.method === 'GET' && url.pathname === '/sw.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'public', 'sw.js')));
  }
  if (req.method === 'GET' && url.pathname === '/connect') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'public', 'connect.html')));
  }
  if (req.method === 'GET' && url.pathname === '/network-info') {
    const suffix = activePort === 80 ? '' : ':' + activePort;
    const ips = getLanIPs();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      port: activePort,
      localUrl: 'http://lyricsbox.local' + suffix,
      ipUrls: ips.map(ip => 'http://' + ip + suffix)
    }));
  }
  if (req.method === 'GET' && url.pathname === '/presets') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ count: LyricPresets.PRESET_LIST.length, presets: LyricPresets.PRESET_LIST }));
  }
  if (req.method === 'GET' && url.pathname === '/control') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(CONTROL_HTML);
  }
  if (req.method === 'GET' && url.pathname === '/rooms') {
    const list = [...rooms.values()].map(r => ({ room: r.name, title: r.state.title, artist: r.state.artist, playing: r.state.playing, clients: r.clients.size }));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ rooms: list }));
  }
  if (req.method === 'GET' && url.pathname === '/events') {
    const room = getRoom(url.searchParams.get('room'));
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('data: ' + JSON.stringify({ ...room.state, room: room.name, config: room.sharedConfig, age: Date.now() - room.state.ts }) + '\n\n');
    room.clients.add(res);
    const ping = setInterval(() => res.write(': ping\n\n'), 20000);
    req.on('close', () => { clearInterval(ping); room.clients.delete(res); });
    return;
  }
  if (req.method === 'GET' && url.pathname === '/cover') {
    const u = await getCover(url.searchParams.get('artist'), url.searchParams.get('title'));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ url: u }));
  }
  if (req.method === 'GET' && url.pathname === '/img') {
    try {
      const target = new URL(url.searchParams.get('u'));
      if (!target.hostname.endsWith('mzstatic.com')) throw new Error('host not allowed');
      const r = await fetch(target);
      const buf = Buffer.from(await r.arrayBuffer());
      res.writeHead(200, { 'Content-Type': r.headers.get('content-type') || 'image/jpeg', 'Cache-Control': 'max-age=86400' });
      return res.end(buf);
    } catch (e) { res.writeHead(404); return res.end('no image'); }
  }
  if (req.method === 'GET' && url.pathname === '/lyrics') {
    const data = await getLyrics(url.searchParams.get('artist') || '', url.searchParams.get('title') || '', +url.searchParams.get('duration') || 0);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(data));
  }
  if (req.method === 'POST' && url.pathname === '/now') {
    const body = await readBody(req);
    const room = getRoom(url.searchParams.get('room') || body.room);
    const suggested = LyricPresets.pickPresetForTrack(body.artist || '', body.title || '', body.duration || 0);
    room.state = { ...room.state, ...body, suggestedPreset: suggested.id, ts: Date.now() };
    broadcast(room);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end('{"ok":true}');
  }
  if (req.method === 'POST' && url.pathname === '/cmd') {
    const body = await readBody(req);
    const room = getRoom(url.searchParams.get('room') || body.room);
    if (body && ['toggle', 'next', 'prev'].includes(body.action)) {
      if (localAgentActive && room.name === LOCAL_ROOM.toLowerCase()) {
        try { fs.appendFileSync(CMD_FILE, body.action + '\n'); } catch (_) {}
      } else {
        room.pendingCmds.push(body.action);
      }
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end('{"ok":true}');
  }
  if (req.method === 'POST' && url.pathname === '/config') {
    const body = await readBody(req);
    const room = getRoom(url.searchParams.get('room') || body.room);
    if (body && typeof body === 'object') {
      room.sharedConfig = { ...room.sharedConfig, ...body };
      broadcast(room);
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end('{"ok":true}');
  }
  if (req.method === 'GET' && url.pathname === '/cmd') {
    const room = getRoom(url.searchParams.get('room'));
    const cmds = room.pendingCmds.splice(0, room.pendingCmds.length);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ cmds }));
  }
  res.writeHead(404); res.end('not found');
});

function printBanner(port) {
  activePort = port;
  const suffix = port === 80 ? '' : ':' + port;
  const ips = getLanIPs();
  const localUrl = 'http://lyricsbox.local' + suffix;
  const primaryUrl = ips.length ? ('http://' + ips[0] + suffix) : localUrl;

  console.log('\n========================================');
  console.log('  LyricsBox running on port ' + port + ' (Single-Terminal Mode)');
  console.log('========================================');
  console.log('  Dashboard : http://localhost' + suffix + '/dashboard');
  console.log('  mDNS      : ' + localUrl);
  ips.forEach(ip => console.log('  LAN IP    : http://' + ip + suffix));
  console.log('  Connect   : ' + localUrl + '/connect');
  console.log('  Clock     : ' + localUrl + '/?mode=clock');
  console.log('----------------------------------------');
  console.log('  Scan QR to open on phone (' + primaryUrl + '/?profile=phone):');
  console.log(LyricQR.toASCII(primaryUrl + '/?profile=phone'));
  console.log('========================================\n');

  if (process.argv.includes('--open') || process.env.LYRICBOX_OPEN === '1') {
    const openUrl = 'http://localhost' + suffix;
    try {
      spawn('cmd', ['/c', 'start', '', openUrl], { detached: true, stdio: 'ignore' }).unref();
    } catch (_) {}
  }
}

/* Built-in Windows Media Agent (no second terminal needed!) */
let localAgentActive = false;
function startLocalAgent() {
  if (process.platform !== 'win32') return;
  if (process.argv.includes('--no-agent') || process.env.LYRICBOX_NO_AGENT === '1') return;

  localAgentActive = true;
  let last = null;
  const ps = spawn('powershell.exe', [
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'media.ps1')
  ]);

  let buf = '';
  ps.stdout.setEncoding('utf8');
  ps.stdout.on('data', chunk => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      try {
        const m = JSON.parse(line);
        const key = m.artist + '|' + m.title;
        const now = Date.now();
        let changed = !last || last.key !== key || last.playing !== m.playing;
        if (!changed && m.playing) {
          const expected = last.position + (now - last.sentAt) / 1000;
          if (Math.abs(m.position - expected) > 1.5) changed = true;
        }
        if (!changed && now - last.sentAt > 10000) changed = true;
        if (!changed) continue;
        last = { key, playing: m.playing, position: m.position, sentAt: now };
        if (!m.title) console.log('[Media] Nothing is playing');
        else console.log('[Media] ' + (m.playing ? 'Playing: ' : 'Paused:  ') + m.artist + ' - ' + m.title + (m.source ? ' [' + m.source + ']' : ''));
        const room = getRoom(LOCAL_ROOM);
        const suggested = LyricPresets.pickPresetForTrack(m.artist || '', m.title || '', m.duration || 0);
        room.state = { ...room.state, ...m, cover: '', suggestedPreset: suggested.id, ts: Date.now() };
        broadcast(room);
      } catch (_) {}
    }
  });
  ps.stderr.on('data', d => {
    const msg = String(d).trim();
    if (msg) console.error('[Media]', msg);
  });
  ps.on('exit', code => {
    localAgentActive = false;
    console.warn('[Media] media.ps1 stopped (code ' + code + ')');
  });
  process.on('SIGINT', () => { try { ps.kill(); } catch (_) {} process.exit(0); });
}

startMDNS('lyricsbox.local');
startLocalAgent();

server.on('error', err => {
  if ((err.code === 'EACCES' || err.code === 'EADDRINUSE') && activePort === 80 && !process.env.PORT) {
    console.warn('[Server] Port 80 unavailable (' + err.code + '), falling back to port 3000...');
    activePort = 3000;
    server.listen(3000, '0.0.0.0', () => printBanner(3000));
  } else {
    console.error('[Server] Fatal error:', err.message);
    process.exit(1);
  }
});

server.listen(activePort, '0.0.0.0', () => printBanner(activePort));

const CONTROL_HTML = `<!doctype html><html lang="az"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>lyricbox control</title>
<style>
body{font:16px system-ui,sans-serif;background:#14110f;color:#f1e9dc;margin:0;padding:20px;max-width:480px}
label{display:block;margin:14px 0 4px;color:#b9ad9b}
input{width:100%;box-sizing:border-box;padding:12px;border-radius:8px;border:1px solid #3a322b;background:#1f1a16;color:inherit;font:inherit}
button{margin:16px 8px 0 0;padding:12px 18px;border:0;border-radius:8px;background:#e8c27a;color:#1a140d;font:inherit;font-weight:600}
button.alt{background:#3a322b;color:#f1e9dc}
</style></head><body>
<h1>Test paneli</h1>
<label>Artist</label><input id="artist" value="Queen">
<label>Mahnı</label><input id="title" value="Bohemian Rhapsody">
<label>Albom şəkli (URL, ixtiyari)</label><input id="cover" placeholder="https://...">
<button onclick="send(true)">Başlat</button><button class="alt" onclick="send(false)">Dayandır</button>
<script>
async function send(play){
  await fetch('/now',{method:'POST',body:JSON.stringify({
    artist:artist.value,title:title.value,cover:cover.value,position:0,playing:play})});
}
</script></body></html>`;
