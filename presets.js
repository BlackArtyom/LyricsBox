// lyricbox - 101 Unique Motion Graphics Presets (10 Vector BG Scenes x 10 Kinetic Typography Forms + Static)
// Shared module for both Node.js (server.js) and Browser (display.html)

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LyricPresets = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BG_SCENES = [
    { id: 'synthwave', label: 'Synth Highway',   mood: 'retro',   palette: ['#070b24', '#ffd000', '#ff2a6d', '#05d9e8'] },
    { id: 'lofi',      label: 'Lo-Fi Notes',     mood: 'chill',   palette: ['#1a1423', '#f4a261', '#e76f51', '#2a9d8f'] },
    { id: 'phonk',     label: 'Phonk Shards',    mood: 'energy',  palette: ['#0d070c', '#ff1e56', '#ffac41', '#8b0036'] },
    { id: 'cosmos',    label: 'Cosmic Orbits',   mood: 'dreamy',  palette: ['#050714', '#7b2cbf', '#4cc9f0', '#f72585'] },
    { id: 'kaleido',   label: 'Kaleido Geo',     mood: 'groovy',  palette: ['#120822', '#f7b801', '#7678ed', '#f35b04'] },
    { id: 'aurora',    label: 'Aurora Waves',    mood: 'smooth',  palette: ['#08141c', '#00f5d4', '#00bbf9', '#9b5de5'] },
    { id: 'cyber',     label: 'Cyber Radar',     mood: 'tech',    palette: ['#041014', '#00ff9f', '#00b8ff', '#d600ff'] },
    { id: 'collage',   label: 'Paint Swirl',     mood: 'chaotic', palette: ['#0f6b3e', '#d9269d', '#e05a1b', '#f3efe2'] },
    { id: 'frosted',   label: 'Frosted Glass',   mood: 'minimal', palette: ['#cfd6d4', '#111111', '#4a5568', '#e2e8f0'], light: true },
    { id: 'pitch',     label: 'Pitch Laser',     mood: 'dark',    palette: ['#000000', '#ffffff', '#ff2a6d', '#7209b7'] }
  ];

  const TYPO_FORMS = [
    { id: 'wave_char',   label: 'Wave',        unit: 'char' },
    { id: 'diag_step',   label: 'Diagonal',    unit: 'word' },
    { id: 'persp_3d',    label: '3D Depth',    unit: 'word' },
    { id: 'omni_char',   label: 'Omni Char',   unit: 'char' },
    { id: 'spring_pop',  label: 'Spring Pop',  unit: 'word' },
    { id: 'glitch_hit',  label: 'Glitch Hit',  unit: 'char' },
    { id: 'stroke_fill', label: 'Outline Fill',unit: 'word' },
    { id: 'shadow_hop',  label: 'Shadow Hop',  unit: 'word' },
    { id: 'sticker_cut', label: 'Cutout',      unit: 'word' },
    { id: 'glass_echo',  label: 'Glass Echo',  unit: 'word' }
  ];

  const PRESETS = {};
  const PRESET_LIST = [];

  // Build 10 x 10 = 100 unique motion combinations
  for (let bi = 0; bi < BG_SCENES.length; bi++) {
    const bg = BG_SCENES[bi];
    for (let ti = 0; ti < TYPO_FORMS.length; ti++) {
      const tp = TYPO_FORMS[ti];
      const id = bg.id + '_' + tp.id;
      const item = {
        id,
        index: PRESET_LIST.length + 1,
        name: bg.label + ' · ' + tp.label,
        bg: bg.id,
        typo: tp.id,
        defaultUnit: tp.unit,
        mood: bg.mood,
        light: !!bg.light,
        palette: bg.palette
      };
      PRESETS[id] = item;
      PRESET_LIST.push(item);
    }
  }

  // Fallback Static preset (101st)
  const staticPreset = {
    id: 'static',
    index: PRESET_LIST.length + 1,
    name: 'Static · Clean Text',
    bg: 'aurora',
    typo: 'static',
    defaultUnit: 'word',
    mood: 'static',
    light: false,
    palette: ['#0a090e', '#ffffff', '#888888', '#444444']
  };
  PRESETS.static = staticPreset;
  PRESET_LIST.push(staticPreset);

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // Smart mood & tempo-based preset selector across all 100 motion presets
  function pickPresetForTrack(artist, title, duration) {
    const text = (String(artist || '') + ' ' + String(title || '')).toLowerCase();
    const h = hashStr(text || 'default');

    let targetMoods = null;
    if (/phonk|drift|rage|trap|metal|rock|hard|bass|remix|club|24k|magic|aye|god/.test(text)) {
      targetMoods = ['energy', 'chaotic', 'tech', 'dark'];
    } else if (/lofi|lo-fi|chill|sleep|rain|piano|acoustic|sad|ambient|study|jazz|slow/.test(text)) {
      targetMoods = ['chill', 'smooth', 'dreamy', 'minimal'];
    } else if (/night|neon|synth|retro|80s|blind|light|star|space|moon|sky|cosmos|horizon/.test(text)) {
      targetMoods = ['retro', 'dreamy', 'groovy'];
    } else if (duration && duration > 0 && duration < 165) {
      targetMoods = ['energy', 'chaotic', 'groovy'];
    }

    const pool = targetMoods
      ? PRESET_LIST.filter(p => targetMoods.includes(p.mood))
      : PRESET_LIST.filter(p => p.id !== 'static');

    return pool[h % pool.length] || PRESET_LIST[0];
  }

  return {
    BG_SCENES,
    TYPO_FORMS,
    PRESETS,
    PRESET_LIST,
    pickPresetForTrack,
    hashStr
  };
});
