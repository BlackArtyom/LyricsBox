# LyricsBox

Turn old phones, tablets, extra monitors, or TVs into synced lyrics, album art, and pixel clock displays controlled from your Windows PC. Everything runs locally on Node.js with zero external packages.

## Screenshots

| Dashboard & Live Editor | Lyrics Display | Pixel Clock & Date |
|---|---|---|
| ![Dashboard](screenshots/dashboard.png) | ![Lyrics](screenshots/lyrics.png) | ![Pixel Clock](screenshots/clock.png) |

## Quick Start (App Mode)

1. Make sure **Node.js 18+** is installed on Windows.
2. Download or clone this repository:
   ```powershell
   git clone https://github.com/BlackArtyom/LyricsBox.git
   cd LyricsBox
   ```
3. Double-click **`LyricsBox.vbs`**:
   - Starts the server and Windows media reader silently in the background (no terminal window).
   - Asks once if you want LyricsBox to start automatically when Windows boots.
   - Opens the Dashboard (`http://localhost`) directly in your browser.

If you prefer running it manually in a terminal:
```powershell
node server.js
```

## Connecting Phones, Monitors & TVs

Make sure your devices are on the same Wi-Fi network:

- **PC Dashboard / Editor:** `http://localhost`
- **Phone / Tablet:** Open `http://lyricsbox.local/connect` (or scan the QR code printed in the terminal / `/connect` page)
- **Demo Mode (test without music):** `http://lyricsbox.local/?demo=1`

### Screen Profiles

Add `?profile=...` to the URL or switch from the top-right menu on any device:

| Profile | URL | Best for |
|---|---|---|
| Phone | `http://lyricsbox.local/?profile=phone` | Phones & horizontal PhoneBox cases |
| Monitor | `http://lyricsbox.local/?profile=monitor` | Second PC monitor |
| TV | `http://lyricsbox.local/?profile=tv` | Living room TVs (larger text) |
| Night | `http://lyricsbox.local/?profile=night` | Bedside use (warm filter, dimmer & sleep timer) |

Each device keeps its own profile, dimmer level, and performance mode (`High`, `Balanced`, `Lite`), while staying synced to the same song.

## Controls & Gestures

- **Swipe Up / Down** (or press `C`): Switch between **Lyrics** and **Pixel Clock**
- **Swipe Left / Right** (or `←` / `→`): Change the background scene
- **`↑` / `↓` keys**: Change the text animation flow
- **Tap anywhere**: Toggle fullscreen and keep the screen awake

## Supported Players

Works out of the box with **Spotify, YouTube (Chrome/Edge/Brave), Apple Music, NetEase CloudMusic, Yandex Music, Tidal, Deezer, AIMP, foobar2000, and VLC**, including play/pause/next/previous controls from the display bar.

## Multi-Room Setup (`?room=...`)

If you have multiple PCs on the same Wi-Fi, give each one its own room name:

```powershell
node agent.js --room=bedroom
```

Then open `http://lyricsbox.local/?profile=night&room=bedroom` on that room's screen.

## Install on Phone (PWA / APK)

- **PWA:** Open `http://lyricsbox.local/?profile=phone` on Android, Huawei, or iOS and choose **Add to Home Screen** to run it fullscreen without an address bar.
- **Android APK:** See [APK-GUIDE.md](APK-GUIDE.md) or run `.\scripts\build-apk.ps1` (requires JDK 17+ and Android SDK).
