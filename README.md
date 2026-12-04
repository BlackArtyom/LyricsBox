# LyricsBox

Turn old phones, tablets, 2nd monitors, and TVs into **60fps Motion-Graphics Synced Lyrics, Pixel Clock & Album Art Displays** controlled from your Windows PC — in a **single terminal** with **zero npm packages to install**.

---

## Screenshots

> Add your screenshots to `screenshots/` (`dashboard.png`, `lyrics.png`, `clock.png`) to display them here:

| Dashboard & Live UI Editor | Motion-Graphics Lyrics | Pixel Clock & Date (OLED Black) |
|---|---|---|
| ![Dashboard](screenshots/dashboard.png) | ![Lyrics](screenshots/lyrics.png) | ![Pixel Clock](screenshots/clock.png) |

---

## What's Included

- **Single-Terminal Mode:** `node server.js` runs both the HTTP/SSE server and the Windows media agent together.
- **Dashboard & Live UI Editor (`/dashboard`):** Open `http://localhost` on your PC for a live preview, playback controls, and real-time style editing synced to all connected screens.
- **101 Motion Graphics Presets:** 10 animated SVG + Canvas vector background scenes (`Synth Highway`, `Lo-Fi Notes`, `Phonk Shards`, `Cosmic Orbits`, `Kaleido Geo`, `Aurora Waves`, `Cyber Radar`, `Paint Swirl`, `Frosted Glass`, `Pitch Laser`) × 10 kinetic typography flows (`Wave`, `Diagonal`, `3D Depth`, `Omni Char`, `Spring Pop`, `Glitch Hit`, `Outline Fill`, `Shadow Hop`, `Cutout`, `Glass Echo`) + `Static`.
- **Char-by-Char & Word-by-Word Sync:** Non-linear trajectories (sine waves, diagonal staircases, 3D depth, multi-directional fly-ins, cutout stickers) synced to track timestamps.
- **Pixel Clock & Date (`?mode=clock`):** Pure `#000` black 5×7 dot-matrix LED clock with date and now-playing line. **Swipe Up/Down** on touchscreens (or press `C` / `🕰️`) to switch between Lyrics and Pixel Clock anytime.
- **All Major Players (Windows):** Automatically detects **Spotify, YouTube (Chrome/Edge/Brave), Apple Music, NetEase CloudMusic, Yandex Music, Tidal, Deezer, AIMP, foobar2000, VLC** and more, with remote playback controls (`⏮ / ▶ / ⏭`).
- **4 Screen Profiles (`?profile=...`):** `phone` (PhoneBox), `monitor`, `tv`, and `night` (warm filter, dimmer `0%–75%`, sleep timer `15 / 30 / 60` min).
- **Zero-Config Access:** Built-in mDNS (`http://lyricsbox.local`), automatic port `80` (with fallback to `3000`), terminal ASCII QR code, `/connect` QR & one-tap profile page, **PWA** (`display: fullscreen`), and **Multi-Room (`?room=...`)**.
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
   git clone https://github.com/BlackArtyom/LyricsBox.git
   cd LyricsBox
   ```

2. **Start LyricsBox (Single Terminal):**
   ```powershell
   node server.js
   ```
   *(Or `npm start`.)* The terminal displays the **Dashboard URL**, `http://lyricsbox.local`, your LAN IP(s), and a scannable **QR code**.

3. **Open on PC or Devices:**
   - **PC UI Editor / Dashboard:** `http://localhost`
   - **Phone / Tablet:** Scan the QR code in the terminal or open `http://lyricsbox.local/connect`
   - **Pixel Clock & Date:** `http://lyricsbox.local/?mode=clock` (or swipe Up/Down on any screen)
   - **Demo Mode (no music needed):** `http://lyricsbox.local/?demo=1`

---

## Touch & Keyboard Controls

| Action | Touch Gesture | Keyboard |
|---|---|---|
| Switch Lyrics ↔ Pixel Clock | Swipe Up / Down | `C` |
| Next / Previous Background Scene | Swipe Left / Right | `←` / `→` |
| Next / Previous Text Flow | — | `↑` / `↓` |
| Fullscreen + Keep Screen Awake | Tap screen | — |

---

## Screen Profiles & Multi-Room URLs

| Device / Use Case | URL |
|---|---|
| Phone / PhoneBox | `http://lyricsbox.local/?profile=phone` |
| Monitor | `http://lyricsbox.local/?profile=monitor` |
| TV Screen | `http://lyricsbox.local/?profile=tv` |
| Bedside Night Mode | `http://lyricsbox.local/?profile=night` |
| Separate Room | `http://lyricsbox.local/?profile=phone&room=bedroom` |

To run a separate Windows agent for another room/PC:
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
3. `server.js` (with built-in media agent) will start silently in the background whenever Windows boots.

---

## Project Structure

| File | Purpose |
|---|---|
| `server.js` | Single-terminal HTTP/SSE server, built-in Windows media agent, lyrics, album art, rooms, mDNS |
| `agent.js` / `media.ps1` | Windows media session reader & remote playback controller (also usable standalone for extra rooms) |
| `display.html` | Fullscreen motion-graphics display, SVG/Canvas scenes, Pixel Clock, HUD & glass player bar |
| `presets.js` | 101 motion presets (10 scenes × 10 typography flows + static) & smart track picker |
| `motion-engine.js` | 60fps GPU-composited char-by-char & word-by-word animation engine |
| `profiles.js` / `public/profiles.css` | Screen profiles (`phone`, `monitor`, `tv`, `night`), dimmer & sleep timer |
| `mdns.js` / `qr.js` | Pure-JS `lyricsbox.local` mDNS responder & ASCII/SVG QR generator |
| `public/dashboard.html` | PC UI Editor & Live Preview dashboard (`/dashboard`) |
| `public/connect.html` | Device connection & QR page (`/connect`) |
| `public/manifest.json` / `public/sw.js` | Fullscreen PWA manifest & service worker |
| `scripts/start-hidden.vbs` | Silent Windows startup launcher |
| `scripts/build-apk.ps1` | One-click Capacitor Android APK builder |
