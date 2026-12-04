// lyricbox - Pure-JS mDNS (.local) Responder (no external packages)
// Responds to A-record queries for lyricsbox.local on 224.0.0.251:5353.
const dgram = require('dgram');
const os = require('os');

function getLanIPs() {
  const ips = [];
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push(iface.address);
      }
    }
  }
  return ips;
}

function encodeName(host) {
  const parts = host.replace(/\.$/, '').split('.');
  const bufs = [];
  for (const p of parts) {
    const b = Buffer.from(p, 'utf8');
    bufs.push(Buffer.from([b.length]), b);
  }
  bufs.push(Buffer.from([0]));
  return Buffer.concat(bufs);
}

function parseQueryName(buf, offset) {
  const labels = [];
  let i = offset;
  while (i < buf.length) {
    const len = buf[i++];
    if (len === 0) break;
    if ((len & 0xc0) === 0xc0) break;
    if (i + len > buf.length) break;
    labels.push(buf.slice(i, i + len).toString('utf8'));
    i += len;
  }
  return labels.join('.').toLowerCase();
}

function buildResponse(hostname, ip) {
  const nameBuf = encodeName(hostname);
  const header = Buffer.from([
    0x00, 0x00, // ID
    0x84, 0x00, // Flags: Standard query response, Authoritative
    0x00, 0x00, // Questions: 0
    0x00, 0x01, // Answers: 1
    0x00, 0x00, // Authority
    0x00, 0x00  // Additional
  ]);
  const ipBytes = ip.split('.').map(n => parseInt(n, 10) & 0xff);
  const rrMeta = Buffer.from([
    0x00, 0x01,             // Type A
    0x80, 0x01,             // Class IN + cache-flush
    0x00, 0x00, 0x00, 0x78, // TTL 120s
    0x00, 0x04,             // RDLENGTH 4
    ipBytes[0], ipBytes[1], ipBytes[2], ipBytes[3]
  ]);
  return Buffer.concat([header, nameBuf, rrMeta]);
}

function startMDNS(hostname = 'lyricsbox.local') {
  const target = hostname.toLowerCase();
  const ips = getLanIPs();
  if (!ips.length) return null;

  try {
    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    sock.on('error', err => {
      console.warn('[mDNS] Disabled (' + err.message + '). Use LAN IP directly.');
      try { sock.close(); } catch (_) {}
    });

    sock.on('message', msg => {
      if (msg.length < 13) return;
      const flags = msg.readUInt16BE(2);
      if ((flags & 0x8000) !== 0) return; // ignore responses
      const qname = parseQueryName(msg, 12);
      if (qname === target) {
        const currentIps = getLanIPs();
        for (const ip of currentIps) {
          const resp = buildResponse(target, ip);
          sock.send(resp, 0, resp.length, 5353, '224.0.0.251', () => {});
        }
      }
    });

    sock.bind(5353, () => {
      try {
        sock.addMembership('224.0.0.251');
        sock.setMulticastTTL(255);
        // Announce once on startup
        for (const ip of ips) {
          const resp = buildResponse(target, ip);
          sock.send(resp, 0, resp.length, 5353, '224.0.0.251', () => {});
        }
      } catch (_) {}
    });
    return sock;
  } catch (e) {
    console.warn('[mDNS] Could not start:', e.message);
    return null;
  }
}

module.exports = { startMDNS, getLanIPs };
