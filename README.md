# LyricsBox

Turn old phones, tablets, 2nd monitors, and TVs into **60fps Motion-Graphics Synced Lyrics & Album Art Displays** controlled from your Windows PC — with **zero npm packages to install**.

## Features

- **101 Motion Graphics Presets:** 10 animated SVG + Canvas vector background scenes (`Synth Highway`, `Lo-Fi Notes`, `Phonk Shards`, `Cosmic Orbits`, `Kaleido Geo`, `Aurora Waves`, `Cyber Radar`, `Paint Swirl`, `Frosted Glass`, `Pitch Laser`) × 10 kinetic typography flows (`Wave`, `Diagonal`, `3D Depth`, `Omni Char`, `Spring Pop`, `Glitch Hit`, `Outline Fill`, `Shadow Hop`, `Cutout`, `Glass Echo`) + `Static`.
- **Char-by-Char & Word-by-Word Sync:** Non-linear trajectories (sine waves, diagonal staircases, 3D depth, multi-directional fly-ins, cutout stickers) synced to track timestamps.
- **All Major Players (Windows):** Automatically detects **Spotify, YouTube (Chrome/Edge/Brave), Apple Music, NetEase CloudMusic, Yandex Music, Tidal, Deezer, AIMP, foobar2000, VLC** and more, with built-in remote playback controls (`⏮ / ▶ / ⏭`).
- **4 Screen Profiles (`?profile=...`):**
  - `phone` — Compact layout for PhoneBox / horizontal phones
  - `monitor` — Balanced layout for a 2nd PC monitor
  - `tv` — Large high-contrast typography for distant viewing
  - `night` — Warm night-shift filter, brightness dimmer (`0%–75%`), and Sleep Timer (`15 / 30 / 60` min)
- **Zero-Config Access:** Built-in mDNS (`http://lyricsbox.local`), automatic port `80` (with fallback to `3000`), terminal ASCII QR code, `/connect` QR & one-tap profile page, and **PWA** (`display: fullscreen`).
- **Multi-Room (`?room=...`):** Run separate PCs/Spotify accounts on the same Wi-Fi without mixing lyrics.
- **Performance Modes:** `High`, `Balanced`, and `Lite` for older Android/iOS WebViews.

---

## Requirements

- **Windows 10 / 11** (for reading active media sessions)
- **Node.js 18+** (no `npm install` required)
- Same Wi-Fi network for PC and display devices

---

## Quick Start

1. **Clone the repository:**
   ```powershell
   git clone https://github.com/<your-username>/lyricsbox.git
   cd lyricsbox
   ```

2. **Start LyricsBox (Single Terminal — server + Windows media agent together):**
   ```powershell
   node server.js
   ```
   *(Or `npm start`.)* The terminal displays the **Dashboard URL**, `http://lyricsbox.local`, your LAN IP(s), and a scannable **QR code**.

3. **Open the UI Editor / Dashboard or Display:**
   - On your PC: open `http://localhost` (opens the **Dashboard & Live UI Editor** where you can edit styles and launch screens)
   - Pixel Clock & Date (2nd screen, pure black OLED): `http://lyricsbox.local/?mode=clock`
   - Scan the QR code in the terminal (or open `http://lyricsbox.local/connect`) to connect phones, tablets, or TVs
   - Built-in Demo mode (no music needed): `http://lyricsbox.local/?demo=1`

---

## Screen Profiles & Multi-Room URLs

| Device / Use Case | URL |
|---|---|
| Phone / PhoneBox | `http://lyricsbox.local/?profile=phone` |
| 2nd Monitor | `http://lyricsbox.local/?profile=monitor` |
| TV Screen | `http://lyricsbox.local/?profile=tv` |
| Bedside Night Mode | `http://lyricsbox.local/?profile=night` |
| Separate Room | `http://lyricsbox.local/?profile=phone&room=bedroom` |

To run the Windows agent for a specific room:
```powershell
node agent.js --room=bedroom
```

---

## Install as Fullscreen App (PWA / APK)

- **PWA (Recommended, 1 minute):** Open `http://lyricsbox.local/?profile=phone` on Android/iOS/Huawei and tap **Add to Home Screen**. It launches fullscreen without an address bar.
- **Android APK:** See [APK-GUIDE.md](APK-GUIDE.md) or run `.\scripts\build-apk.ps1` (requires JDK 17+ and Android SDK).

---

## Windows Auto-Start (Background, No Console Window)

1. Press `Win + R`, type `shell:startup`, and press **Enter**.
2. Create a shortcut to `scripts\start-hidden.vbs` inside that Startup folder.
3. Both `server.js` and `agent.js` will start silently in the background whenever Windows boots.

---

## Project Structure

| File | Purpose |
|---|---|
| `server.js` | Zero-dependency HTTP/SSE server, lyrics (`lrclib.net`), album art (`iTunes`), rooms, mDNS |
| `agent.js` / `media.ps1` | Windows media session reader & remote playback controller |
| `display.html` | Fullscreen motion-graphics display, SVG/Canvas scenes, HUD & player bar |
| `presets.js` | 101 motion presets (10 scenes × 10 typography flows + static) & smart track picker |
| `motion-engine.js` | 60fps GPU-composited char-by-char & word-by-word animation engine |
| `profiles.js` / `public/profiles.css` | Screen profiles (`phone`, `monitor`, `tv`, `night`), dimmer & sleep timer |
| `mdns.js` / `qr.js` | Pure-JS `lyricsbox.local` mDNS responder & ASCII/SVG QR generator |
| `public/connect.html` | Device connection & QR page (`/connect`) |
| `public/manifest.json` / `public/sw.js` | Fullscreen PWA manifest & service worker |
| `scripts/start-hidden.vbs` | Silent Windows startup launcher |
| `scripts/build-apk.ps1` | One-click Capacitor Android APK builder |
