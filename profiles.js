// lyricbox - Device-Independent Screen Profiles, Night/Sleep Mode & Dimmer Controller
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LyricProfiles = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEVICE_KEY = 'lyricbox_device_prefs_v1';

  const PROFILES = {
    phone: {
      id: 'phone',
      label: 'PhoneBox',
      icon: '📱',
      fontScale: 0.94,
      lineGap: 0.14,
      maxLines: 1,
      bgDensity: 0.85,
      animSpeed: 1.0,
      defaultPerf: 'balanced',
      dimmer: 0,
      warmth: 0,
      noFlash: false
    },
    monitor: {
      id: 'monitor',
      label: 'Monitor',
      icon: '🖥️',
      fontScale: 1.0,
      lineGap: 0.16,
      maxLines: 2,
      bgDensity: 0.75,
      animSpeed: 0.92,
      defaultPerf: 'high',
      dimmer: 0,
      warmth: 0,
      noFlash: false
    },
    tv: {
      id: 'tv',
      label: 'TV Screen',
      icon: '📺',
      fontScale: 1.24,
      lineGap: 0.18,
      maxLines: 1,
      bgDensity: 1.0,
      animSpeed: 0.88,
      defaultPerf: 'high',
      dimmer: 0,
      warmth: 0,
      noFlash: false
    },
    night: {
      id: 'night',
      label: 'Night / Sleep',
      icon: '🌙',
      fontScale: 0.92,
      lineGap: 0.18,
      maxLines: 1,
      bgDensity: 0.35,
      animSpeed: 0.55,
      defaultPerf: 'lite',
      dimmer: 0.5,
      warmth: 0.55,
      noFlash: true
    }
  };

  const DIMMER_LEVELS = {
    off:     { id: 'off',     label: 'Off (0%)',       value: 0 },
    low:     { id: 'low',     label: 'Low (25%)',      value: 0.25 },
    medium:  { id: 'medium',  label: 'Medium (50%)',   value: 0.50 },
    verylow: { id: 'verylow', label: 'Very Low (75%)', value: 0.75 }
  };

  function loadDevicePrefs(searchStr) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(DEVICE_KEY) || '{}'); } catch (_) {}
    const params = new URLSearchParams(searchStr || (typeof location !== 'undefined' ? location.search : ''));
    const urlProfile = params.get('profile');
    const profile = (urlProfile && PROFILES[urlProfile]) ? urlProfile : (PROFILES[saved.profile] ? saved.profile : 'monitor');
    const profObj = PROFILES[profile];
    return {
      profile,
      dimmer: typeof saved.dimmer === 'number' ? saved.dimmer : profObj.dimmer,
      warmth: typeof saved.warmth === 'number' ? saved.warmth : profObj.warmth,
      perfMode: saved.perfMode || profObj.defaultPerf
    };
  }

  function saveDevicePrefs(prefs) {
    try { localStorage.setItem(DEVICE_KEY, JSON.stringify(prefs)); } catch (_) {}
  }

  function applyProfileToDOM(prefs, extraDim) {
    if (typeof document === 'undefined') return;
    const p = PROFILES[prefs.profile] || PROFILES.monitor;
    const root = document.documentElement;
    const totalDim = Math.min(0.88, Math.max(0, (prefs.dimmer || 0) + (extraDim || 0)));
    root.style.setProperty('--prof-font-scale', String(p.fontScale));
    root.style.setProperty('--prof-line-gap', p.lineGap + 'em');
    root.style.setProperty('--prof-anim-speed', String(p.animSpeed));
    root.style.setProperty('--dim-alpha', totalDim.toFixed(2));
    root.style.setProperty('--warm-alpha', String(Math.min(0.75, Math.max(0, prefs.warmth || 0))));
    document.body.dataset.profile = p.id;
    document.body.dataset.noflash = p.noFlash ? '1' : '0';
  }

  return {
    PROFILES,
    DIMMER_LEVELS,
    loadDevicePrefs,
    saveDevicePrefs,
    applyProfileToDOM
  };
});
