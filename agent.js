// lyricbox - step 2: Windows agent. Run in a second terminal: node agent.js
// Reads what is playing on this PC and sends it to the lyricbox server.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CMD_FILE = path.join(os.tmpdir(), 'lyricbox-cmd.txt');

let SERVER = process.env.LYRICBOX_URL || 'http://localhost:80';
const FALLBACK_SERVER = 'http://localhost:3000';
const argRoom = (process.argv.find(a => a.startsWith('--room=')) || '').split('=')[1];
const ROOM = encodeURIComponent(argRoom || process.env.LYRICBOX_ROOM || 'default');

if (process.platform !== 'win32') {
  console.error('This agent works on Windows only (step 2).');
  process.exit(1);
}

let last = null; // { key, playing, position, sentAt }

async function send(payload) {
  try {
    await fetch(SERVER + '/now?room=' + ROOM, { method: 'POST', body: JSON.stringify(payload) });
  } catch (e) {
    if (!process.env.LYRICBOX_URL && SERVER !== FALLBACK_SERVER) {
      SERVER = FALLBACK_SERVER;
      try {
        await fetch(SERVER + '/now?room=' + ROOM, { method: 'POST', body: JSON.stringify(payload) });
        return;
      } catch (_) {}
    }
    console.error('Cannot reach server at ' + SERVER + ' - is "node server.js" running?');
  }
}

function handle(m) {
  const key = m.artist + '|' + m.title;
  const now = Date.now();
  let changed = !last || last.key !== key || last.playing !== m.playing;
  if (!changed && m.playing) {
    const expected = last.position + (now - last.sentAt) / 1000;
    if (Math.abs(m.position - expected) > 1.5) changed = true; // seek
  }
  if (!changed && now - last.sentAt > 10000) changed = true; // heartbeat
  if (!changed) return;
  last = { key, playing: m.playing, position: m.position, sentAt: now };
  if (!m.title) console.log('Nothing is playing');
  else console.log((m.playing ? 'Playing: ' : 'Paused:  ') + m.artist + ' - ' + m.title + (m.source ? ' [' + m.source + ']' : ''));
  send({ ...m, cover: '' });
}

const ps = spawn('powershell.exe', [
  '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'media.ps1'),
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
    try { handle(JSON.parse(line)); } catch { /* ignore partial line */ }
  }
});
ps.stderr.on('data', d => console.error(String(d)));
ps.on('exit', code => { console.error('media.ps1 stopped (code ' + code + ')'); process.exit(1); });
process.on('SIGINT', () => { ps.kill(); process.exit(0); });

// Poll server for remote playback commands (toggle, next, prev)
setInterval(async () => {
  try {
    const r = await fetch(SERVER + '/cmd?room=' + ROOM);
    if (!r.ok) return;
    const d = await r.json();
    if (d && Array.isArray(d.cmds) && d.cmds.length) {
      fs.appendFileSync(CMD_FILE, d.cmds.join('\n') + '\n');
    }
  } catch (_) {}
}, 350);

console.log('lyricbox agent started. Play something in Spotify or a browser.');
