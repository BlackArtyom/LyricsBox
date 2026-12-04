# LyricsBox — Android / Huawei (PhoneBox) APK və PWA Quraşdırma Bələdçisi

## 1. Ən Sürətli Yol: PWA (1 dəqiqədə tam ekran tətbiq)
Huawei P40 Lite (Google Play olmadan belə) və bütün Android/iOS telefonlarda əlavə proqram yığmadan işləyir:
1. Telefon və kompüteri eyni Wi-Fi şəbəkəsinə qoşun.
2. Brauzerdə (Chrome, Edge və ya Huawei Browser) açın:
   - `http://lyricsbox.local/?profile=phone` (və ya terminalda çıxan LAN IP, məs: `http://192.168.1.100/?profile=phone`)
3. Brauzer menyusundan **Add to Home screen / Ana ekrana əlavə et** seçin.
4. Ana ekrandakı **LyricsBox** ikonuna kliklədikdə ünvan sətri olmadan tam ekran açılacaq (`manifest.json` -> `"display": "fullscreen"`).

---

## 2. Real `.apk` Faylı Yığmaq (Bir kliklə `scripts\build-apk.ps1` / Capacitor)
Əgər köhnə cihazda brauzer köhnədirsə və ya sırf `.apk` faylı quraşdırmaq istəyirsinizsə:

### Tələblər (APK yığmaq üçün)
- **Node.js 18+** (artıq quraşdırılıbsa hazır)
- **JDK 17+** (`JAVA_HOME` və ya `winget install EclipseAdoptium.Temurin.17.JDK`)
- **Android SDK** (Android Studio və ya Command-line Tools; `%LOCALAPPDATA%\Android\Sdk` və ya `C:\Android\Sdk`)

> **Qeyd:** Əgər JDK 17+ və ya Android SDK hələ quraşdırılmayıbsa, skript hansı komponentin çatışmadığını bir sətirdə göstərəcək.

### Bir kliklə yığma
PowerShell-də layihə qovluğundan işə salın:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-apk.ps1
```
Skript avtomatik olaraq `lyricsbox-apk\` qovluğunda Capacitor + Android layihəsi yaradır, `http://lyricsbox.local/?profile=phone` ünvanını (`cleartext: true` və `android:usesCleartextTraffic="true"` ilə) konfiqurasiya edir və `lyricsbox-apk\android\app\build\outputs\apk\debug\app-debug.apk` faylını yığır.

- Köhnə Android `.local` (mDNS) dəstəkləmirsə, kompüterin LAN IP-sini ötürün:
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\scripts\build-apk.ps1 -ServerUrl "http://192.168.1.100/?profile=phone"
  ```
- SDK olmadan yalnız Capacitor layihəsini hazırlamaq üçün `-ScaffoldOnly` əlavə edin:
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\scripts\build-apk.ps1 -ScaffoldOnly
  ```

### Əl ilə addımlar (istəyə bağlı)
1. Yeni bir qovluqda Capacitor layihəsi yaradın:
   ```powershell
   mkdir lyricsbox-apk
   cd lyricsbox-apk
   npm init -y
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap init LyricsBox com.lyricbox.app
   npx cap add android
   ```
2. `capacitor.config.json` faylında server URL-ni lokal serverinizə yönəldin:
   ```json
   {
     "appId": "com.lyricbox.app",
     "appName": "LyricsBox",
     "webDir": "www",
     "server": {
       "url": "http://lyricsbox.local/?profile=phone",
       "cleartext": true
     }
   }
   ```
   *(Əgər köhnə Android `.local` mDNS dəstəkləmirsə, `lyricsbox.local` əvəzinə kompüterin sabit LAN IP-sini yazın.)*
3. `android/app/src/main/AndroidManifest.xml` faylında `<application ...>` teqinə lokal HTTP üçün əlavə edin:
   ```xml
   android:usesCleartextTraffic="true"
   ```
4. `npx cap sync android` işə salın və `android` qovluğunda `.\gradlew.bat assembleDebug` (və ya Android Studio ilə `Build -> Build APK(s)`) edin (`app-debug.apk` birbaşa Huawei/Android-ə quraşdırıla bilər).

---

## 3. Eyni Evdə Bir Neçə Kompüter / Otaq (`?room=...`)
Eyni Wi-Fi-da iki fərqli kompüterdə fərqli Spotify oxuyursa, hər birinə ayrı otaq adı verin:
- **1-ci otaq (standart):** `node agent.js` → ekranda `http://lyricsbox.local/?profile=phone`
- **2-ci otaq:** `node agent.js --room=yataq` (və ya `LYRICBOX_URL=http://192.168.1.100`) → ekranda `http://lyricsbox.local/?profile=night&room=yataq`
- QR və hazır linkləri `/connect` səhifəsindən otaq adını yazaraq birbaşa yarada bilərsiniz.
