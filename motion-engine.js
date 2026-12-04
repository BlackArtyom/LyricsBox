// lyricbox - 60fps Char-by-Char & Word-by-Word Kinetic Typography Engine
// GPU-composited properties only (transform, opacity).

(function (global) {
  'use strict';

  const STORAGE_KEY = 'lyricbox_motion_cfg_v2';

  const DEFAULT_CONFIG = {
    preset: 'auto',      // 'auto' | 'shuffle' | any id from LyricPresets.PRESETS
    bgMode: 'auto',      // 'auto' | any BG_SCENES id
    typoMode: 'auto',    // 'auto' | any TYPO_FORMS id | 'static'
    unit: 'preset',      // 'preset' | 'char' | 'word' | 'chunk'
    staggerMs: 95,
    amplitude: 1.0,
    fontScale: 1.0,
    align: 'center',     // 'left' | 'center' | 'right'
    perfMode: 'high'     // 'high' | 'balanced' | 'lite'
  };

  const DEMO_TRACK = {
    title: 'Midnight Horizon (Demo)',
    artist: 'MorningBlues Motion',
    duration: 44,
    lrc: [
      '[00:00.40] Lights fade down across the room',
      '[00:03.60] Every single letter starts to move',
      '[00:07.10] Floating on the rhythm of the night',
      '[00:10.80] Built for old screens shining bright',
      '[00:14.40] Smooth at sixty frames per second now',
      '[00:18.00] Watch the vectors pulse and come alive',
      '[00:21.70] Top to bottom, left to right we glide',
      '[00:25.40] Every beat is locked in perfect time',
      '[00:29.00] Diagonal waves and neon lights',
      '[00:32.80] Turn your tablet into living art',
      '[00:36.60] Ready for the next song to begin'
    ].join('\n')
  };

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function loadConfig() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch (_) {}
    const params = new URLSearchParams(global.location.search);
    const P = global.LyricPresets;
    const urlPatch = {};
    if (params.has('preset')) {
      const p = params.get('preset');
      if (p === 'auto' || p === 'shuffle' || (P && P.PRESETS[p])) urlPatch.preset = p;
    }
    if (params.has('bg')) urlPatch.bgMode = params.get('bg');
    if (params.has('align') && ['left', 'center', 'right'].includes(params.get('align'))) urlPatch.align = params.get('align');
    if (params.has('unit') && ['preset', 'char', 'word', 'chunk'].includes(params.get('unit'))) urlPatch.unit = params.get('unit');
    if (params.has('perf') && ['high', 'balanced', 'lite'].includes(params.get('perf'))) urlPatch.perfMode = params.get('perf');
    return { ...DEFAULT_CONFIG, ...saved, ...urlPatch };
  }

  function saveConfig(cfg) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg)); } catch (_) {}
  }

  class MotionEngine {
    constructor(stageEl, nextEl) {
      this.stageEl = stageEl;
      this.nextEl = nextEl;
      this.config = loadConfig();
      this.reducedMotion = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
      this.activePresetObj = this.resolvePreset('', '', 0);
      this.currentLineEl = null;
      this.tokenEls = [];
      this.lastActiveIdx = -1;
      this.applyVisualVars();
    }

    getPresets() {
      return global.LyricPresets;
    }

    isStatic() {
      return this.resolveTypo() === 'static';
    }

    isLite() {
      return this.config.perfMode === 'lite' || this.isStatic();
    }

    resolveTypo() {
      if (this.config.typoMode && this.config.typoMode !== 'auto') return this.config.typoMode;
      return this.activePresetObj.typo || 'wave_char';
    }

    resolveBgMode() {
      if (this.config.bgMode !== 'auto') return this.config.bgMode;
      return this.activePresetObj.bg || 'aurora';
    }

    applyVisualVars() {
      const root = document.documentElement;
      const P = this.getPresets();
      const bgId = this.resolveBgMode();
      const typoId = this.resolveTypo();
      const bgObj = P && P.BG_SCENES ? P.BG_SCENES.find(b => b.id === bgId) : null;
      const palette = (bgObj && bgObj.palette) || this.activePresetObj.palette;
      const isLight = bgObj ? !!bgObj.light : !!this.activePresetObj.light;

      root.style.setProperty('--mg-scale', String(this.config.fontScale));
      root.style.setProperty('--mg-align', this.config.align);
      const justify = this.config.align === 'left' ? 'flex-start' : this.config.align === 'right' ? 'flex-end' : 'center';
      root.style.setProperty('--mg-justify', justify);

      if (palette && palette.length >= 4) {
        root.style.setProperty('--bg0', palette[0]);
        root.style.setProperty('--c1', palette[1]);
        root.style.setProperty('--c2', palette[2]);
        root.style.setProperty('--c3', palette[3]);
        const tm = document.querySelector('meta[name="theme-color"]');
        if (tm) tm.setAttribute('content', palette[0]);
      }

      document.body.dataset.typo = typoId;
      document.body.dataset.bg = bgId;
      document.body.dataset.light = isLight ? '1' : '0';
      document.body.dataset.perf = this.config.perfMode;
    }

    resolvePreset(artist, title, duration, serverSuggestedId) {
      const P = this.getPresets();
      if (!P) return { id: 'static', name: 'Static', bg: 'aurora', typo: 'static', defaultUnit: 'word', palette: ['#0a090e', '#fff', '#888', '#444'] };
      if (this.config.preset === 'auto') {
        if (this.reducedMotion) return P.PRESETS.static;
        if (serverSuggestedId && P.PRESETS[serverSuggestedId]) return P.PRESETS[serverSuggestedId];
        return P.pickPresetForTrack(artist, title, duration);
      }
      if (this.config.preset === 'shuffle') {
        const list = P.PRESET_LIST.filter(x => x.id !== 'static');
        const idx = Math.floor(Math.random() * list.length);
        return list[idx] || P.PRESET_LIST[0];
      }
      return P.PRESETS[this.config.preset] || P.PRESET_LIST[0];
    }

    setTrack(artist, title, duration, serverSuggestedId) {
      this.activePresetObj = this.resolvePreset(artist, title, duration, serverSuggestedId);
      this.clear();
      this.applyVisualVars();
    }

    updateConfig(patch, trackInfo, currentLineText, nextLineText) {
      this.config = { ...this.config, ...patch };
      saveConfig(this.config);
      const t = trackInfo || {};
      this.activePresetObj = this.resolvePreset(t.artist, t.title, t.duration, t.suggestedPreset);
      this.applyVisualVars();
      if (currentLineText !== undefined) {
        this.renderLine(currentLineText, nextLineText, 0, false);
      }
    }

    clear() {
      this.stageEl.innerHTML = '';
      if (this.nextEl) this.nextEl.textContent = '';
      this.currentLineEl = null;
      this.tokenEls = [];
      this.lastActiveIdx = -1;
    }

    _effectiveUnit(wordCount) {
      const P = this.getPresets();
      const typoId = this.resolveTypo();
      const tObj = P && P.TYPO_FORMS ? P.TYPO_FORMS.find(t => t.id === typoId) : null;
      let u = this.config.unit === 'preset' ? ((tObj && tObj.unit) || this.activePresetObj.defaultUnit || 'word') : this.config.unit;
      // In Lite mode on long lines, fall back from char to word to protect old phones
      if (this.isLite() && u === 'char' && wordCount > 6) u = 'word';
      return u;
    }

    _tokenOffset(typo, idx, total) {
      const amp = Math.round(52 * this.config.amplitude);
      if (typo === 'static') return { dx: '0px', dy: '0px', sc: '1', rot: '0deg', sk: '0deg', wy: '0px' };

      if (typo === 'wave_char') {
        const wy = Math.round(Math.sin(idx * 0.55) * 18 * this.config.amplitude) + 'px';
        return { dx: '0px', dy: Math.round(amp * 0.85) + 'px', sc: '0.75', rot: '0deg', sk: '0deg', wy };
      }
      if (typo === 'diag_step') {
        const step = Math.min(12, Math.round(72 / Math.max(1, total)));
        const wy = Math.round((idx - (total - 1) / 2) * step * this.config.amplitude) + 'px';
        return { dx: (-Math.round(amp * 0.8)) + 'px', dy: Math.round(amp * 0.6) + 'px', sc: '0.88', rot: '-4deg', sk: '0deg', wy };
      }
      if (typo === 'persp_3d') {
        return { dx: '0px', dy: Math.round(amp * 0.4) + 'px', sc: '0.42', rot: '0deg', sk: '-6deg', wy: '0px' };
      }
      if (typo === 'omni_char') {
        const dir = idx % 4;
        const rot = ((idx % 2 === 0 ? -1 : 1) * 14) + 'deg';
        if (dir === 0) return { dx: '0px', dy: (-amp) + 'px', sc: '0.65', rot, sk: '0deg', wy: '0px' };
        if (dir === 1) return { dx: '0px', dy: amp + 'px', sc: '0.65', rot, sk: '0deg', wy: '0px' };
        if (dir === 2) return { dx: (-amp) + 'px', dy: '0px', sc: '0.7', rot, sk: '0deg', wy: '0px' };
        return { dx: amp + 'px', dy: '0px', sc: '0.7', rot, sk: '0deg', wy: '0px' };
      }
      if (typo === 'spring_pop') {
        return { dx: '0px', dy: Math.round(amp * 0.35) + 'px', sc: '0.32', rot: ((idx % 2 === 0 ? -1 : 1) * 7) + 'deg', sk: '0deg', wy: '0px' };
      }
      if (typo === 'glitch_hit') {
        const dir = idx % 2 === 0 ? -1 : 1;
        return { dx: (dir * Math.round(amp * 0.9)) + 'px', dy: '0px', sc: '1.15', rot: '0deg', sk: (dir * 14) + 'deg', wy: '0px' };
      }
      if (typo === 'stroke_fill') {
        return { dx: '0px', dy: Math.round(amp * 0.65) + 'px', sc: '0.94', rot: '0deg', sk: '0deg', wy: '0px' };
      }
      if (typo === 'shadow_hop') {
        return { dx: '0px', dy: Math.round(amp * 1.05) + 'px', sc: '0.86', rot: '0deg', sk: '0deg', wy: '0px' };
      }
      if (typo === 'sticker_cut') {
        const dir = idx % 2 === 0 ? -1 : 1;
        const rot = ((hashStr(String(idx)) % 15) - 7) + 'deg';
        return { dx: (dir * Math.round(amp * 0.5)) + 'px', dy: Math.round(amp * 0.7) + 'px', sc: '0.48', rot, sk: '0deg', wy: '0px' };
      }
      if (typo === 'glass_echo') {
        const dir = idx % 2 === 0 ? -1 : 1;
        return { dx: (dir * Math.round(amp * 1.4)) + 'px', dy: '0px', sc: '0.92', rot: '0deg', sk: '0deg', wy: '0px' };
      }
      return { dx: '0px', dy: amp + 'px', sc: '0.85', rot: '0deg', sk: '0deg', wy: '0px' };
    }

    renderLine(text, nextText, lineIndex, instant) {
      const typo = this.resolveTypo();
      if (this.currentLineEl) {
        const old = this.currentLineEl;
        if (instant || this.isStatic()) {
          old.remove();
        } else {
          old.classList.remove('active', 'enter');
          old.classList.add('exit');
          const exitWait = typo === 'glass_echo' ? 920 : typo === 'sticker_cut' ? 680 : 420;
          setTimeout(() => { if (old.parentNode) old.remove(); }, exitWait);
        }
      }

      if (this.nextEl) {
        this.nextEl.textContent = nextText || '';
        this.nextEl.classList.toggle('show', !!nextText);
      }

      this.currentLineEl = null;
      this.tokenEls = [];
      this.lastActiveIdx = -1;
      if (!text) return;

      const words = String(text || '♪').trim().split(/\s+/).filter(Boolean);
      const unit = this._effectiveUnit(words.length);
      document.body.dataset.lineAlt = String((lineIndex || 0) % 4);

      const lineEl = document.createElement('div');
      lineEl.className = 'mg-line' +
        (words.length <= 3 ? ' short' : words.length >= 9 ? ' long' : '') +
        (instant || this.isStatic() ? ' active' : ' enter');

      if (typo === 'sticker_cut') {
        lineEl.style.setProperty('--cam-rot', ((lineIndex || 0) % 2 === 0 ? -2.2 : 2.2) + 'deg');
      }

      const frag = document.createDocumentFragment();
      const cardTypes = ['c-cream', 'c-black', 'c-green', 'c-bare'];

      if (unit === 'char') {
        // Wrap each word so words wrap naturally at spaces while every char animates independently
        const totalChars = words.join('').length;
        let charCounter = 0;
        words.forEach((word, wi) => {
          const wWrap = document.createElement('span');
          wWrap.className = 'mg-word-wrap' + (word.length >= 7 || wi === words.length - 1 ? ' emph' : '');
          for (let ci = 0; ci < word.length; ci++) {
            const ch = word[ci];
            const sp = document.createElement('span');
            sp.className = 'mg-w' + (this.isStatic() ? ' in done' : '');
            sp.textContent = ch;
            sp.setAttribute('data-text', ch);
            const off = this._tokenOffset(typo, charCounter, totalChars);
            sp.style.setProperty('--dx', off.dx);
            sp.style.setProperty('--dy', off.dy);
            sp.style.setProperty('--sc', off.sc);
            sp.style.setProperty('--rot', off.rot);
            sp.style.setProperty('--sk', off.sk);
            sp.style.setProperty('--wy', off.wy);
            wWrap.appendChild(sp);
            this.tokenEls.push(sp);
            charCounter++;
          }
          frag.appendChild(wWrap);
        });
      } else {
        const tokens = unit === 'chunk' && words.length > 2
          ? words.reduce((acc, w, idx) => (idx % 2 === 0 ? acc.push(w) : (acc[acc.length - 1] += ' ' + w), acc), [])
          : words;

        tokens.forEach((tok, wi) => {
          const sp = document.createElement('span');
          let extra = '';
          if (typo === 'sticker_cut') {
            const h = hashStr(tok + wi + (lineIndex || 0));
            extra = ' ' + cardTypes[h % cardTypes.length];
            sp.style.setProperty('--trot', ((h % 13) - 6) + 'deg');
            sp.style.setProperty('--jy', ((h % 17) - 8) + 'px');
          } else if (tok.length >= 7 || wi === tokens.length - 1) {
            extra = ' emph';
          }
          sp.className = 'mg-w' + (this.isStatic() ? ' in done' : '') + extra;
          sp.textContent = tok;
          sp.setAttribute('data-text', tok);
          const offsetIdx = (typo === 'diag_step' || typo === 'wave_char') ? wi : (wi + (lineIndex || 0));
          const off = this._tokenOffset(typo, offsetIdx, tokens.length);
          sp.style.setProperty('--dx', off.dx);
          sp.style.setProperty('--dy', off.dy);
          sp.style.setProperty('--sc', off.sc);
          sp.style.setProperty('--rot', off.rot);
          sp.style.setProperty('--sk', off.sk);
          sp.style.setProperty('--wy', off.wy);
          frag.appendChild(sp);
          this.tokenEls.push(sp);
        });
      }

      lineEl.appendChild(frag);
      this.stageEl.appendChild(lineEl);
      this.currentLineEl = lineEl;

      if (!instant && !this.isStatic()) {
        requestAnimationFrame(() => {
          lineEl.classList.remove('enter');
          lineEl.classList.add('active');
        });
      }
    }

    updateProgress(progress) {
      const n = this.tokenEls.length;
      if (!n || this.isStatic()) return;

      const span = 0.92;
      const effectiveProg = Math.min(1, progress / span);
      const activeIdx = Math.min(n - 1, Math.floor(effectiveProg * n));
      const allDone = progress >= 0.98;

      if (activeIdx === this.lastActiveIdx && !allDone) return;
      this.lastActiveIdx = activeIdx;

      for (let i = 0; i < n; i++) {
        const el = this.tokenEls[i];
        const reached = allDone || i <= activeIdx;
        const isCur = !allDone && i === activeIdx;
        el.classList.toggle('in', reached);
        el.classList.toggle('done', allDone || i < activeIdx);
        el.classList.toggle('cur', isCur);
      }
    }
  }

  global.LyricMotion = {
    DEFAULT_CONFIG,
    DEMO_TRACK,
    MotionEngine
  };
})(window);
