(function (global) {
  'use strict';

  const STORAGE_KEY = 'ggi1_trainer_v1';
  const MAX_MISTAKES = 120;
  const MAX_MISTAKE_TOMBSTONES = 200;
  const MAX_EXAM_HISTORY = 40;
  const MAX_NOTE_LENGTH = 4000;
  const THEME_CYCLE = ['system', 'light', 'dark'];

  /* =========================================================================
   * Centralized Safe UI Utilities & Inline SVG Icon System (GGI1.UI)
   * ========================================================================= */

  function escHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const ICON_PATHS = {
    play: '<polygon points="6 4 20 12 6 20 6 4"/>',
    pause: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
    prev: '<polyline points="15 18 9 12 15 6"/>',
    next: '<polyline points="9 18 15 12 9 6"/>',
    first: '<polyline points="11 17 6 12 11 7"/><line x1="18" y1="6" x2="18" y2="18"/>',
    last: '<polyline points="13 17 18 12 13 7"/><line x1="6" y1="6" x2="6" y2="18"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/>',
    shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    info: '<circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
    lab: '<circle cx="12" cy="5" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M10.6 7.1L7.4 15.8"/><path d="M13.4 7.1L16.6 15.8"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    video: '<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/>',
    code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    forum: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
    'chevron-down': '<polyline points="6 9 12 15 18 9"/>',
    'chevron-up': '<polyline points="18 15 12 9 6 15"/>',
    'chevron-right': '<polyline points="9 18 15 12 9 6"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    sync: '<path d="M21 12a9 9 0 0 0-15.5-6.3L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15.5 6.3L21 16"/><path d="M16 16h5v5"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>',
    calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
    'arrow-right': '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
    sort: '<line x1="4" y1="6" x2="16" y2="6"/><line x1="4" y1="12" x2="12" y2="12"/><line x1="4" y1="18" x2="8" y2="18"/><polyline points="15 15 18 18 21 15"/><line x1="18" y1="18" x2="18" y2="10"/>',
    heap: '<circle cx="12" cy="5" r="2.2"/><circle cx="6.5" cy="12.5" r="2.2"/><circle cx="17.5" cy="12.5" r="2.2"/><circle cx="4" cy="19.5" r="2"/><circle cx="9.5" cy="19.5" r="2"/><line x1="10.6" y1="6.8" x2="7.8" y2="10.7"/><line x1="13.4" y1="6.8" x2="16.2" y2="10.7"/><line x1="5.6" y1="14.5" x2="4.6" y2="17.6"/><line x1="7.4" y1="14.5" x2="8.8" y2="17.6"/>',
    tree: '<circle cx="12" cy="5" r="2.3"/><circle cx="6" cy="13" r="2.3"/><circle cx="18" cy="13" r="2.3"/><circle cx="15" cy="20" r="2"/><line x1="10.4" y1="6.7" x2="7.5" y2="11.1"/><line x1="13.6" y1="6.7" x2="16.5" y2="11.1"/><line x1="17" y1="15" x2="15.8" y2="18.1"/>',
    network: '<circle cx="5" cy="12" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="19" cy="18" r="2.5"/><line x1="7.3" y1="11" x2="16.7" y2="7"/><line x1="7.3" y1="13" x2="16.7" y2="17"/><line x1="19" y1="8.5" x2="19" y2="15.5"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><line x1="9" y1="2" x2="9" y2="6"/><line x1="15" y1="2" x2="15" y2="6"/><line x1="9" y1="18" x2="9" y2="22"/><line x1="15" y1="18" x2="15" y2="22"/><line x1="2" y1="9" x2="6" y2="9"/><line x1="2" y1="15" x2="6" y2="15"/><line x1="18" y1="9" x2="22" y2="9"/><line x1="18" y1="15" x2="22" y2="15"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="3" height="3"/><line x1="21" y1="14" x2="21" y2="21"/><line x1="14" y1="21" x2="17" y2="21"/><line x1="18" y1="18" x2="21" y2="18"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    youtube: '<rect x="2" y="5" width="20" height="14" rx="4"/><polygon points="10 9 16 12 10 15 10 9"/>'
  };

  function svgIcon(name, sizeClass) {
    const cls = sizeClass ? 'icon ' + sizeClass : 'icon';
    const body = ICON_PATHS[name] || ICON_PATHS.info;
    return (
      '<svg class="' +
      cls +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      body +
      '</svg>'
    );
  }

  function formatClock(totalSeconds) {
    const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return String(min).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  }

  function formatDeDate(isoDate) {
    if (!isoDate) return '–';
    const parts = String(isoDate).split('-');
    if (parts.length !== 3) return String(isoDate);
    return parts[2] + '.' + parts[1] + '.' + parts[0];
  }

  function formatIsoTimestamp(iso) {
    if (!iso) return 'Noch nie';
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso);
      return d.toLocaleString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (_e) {
      return String(iso);
    }
  }

  function formatDateShort(iso) {
    if (!iso) return '–';
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
      return d.toLocaleDateString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (_e) {
      return String(iso).slice(0, 10);
    }
  }

  function formatInlineCode(str) {
    return escHtml(str || '').replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function hasStorage() {
    try {
      return typeof global.localStorage !== 'undefined' && global.localStorage !== null;
    } catch (_e) {
      return false;
    }
  }

  const UI = {
    escHtml,
    formatInlineCode,
    hasStorage,
    svgIcon,
    formatClock,
    formatDeDate,
    formatIsoTimestamp,
    formatDateShort
  };

  /* =========================================================================
   * State Structure, Normalization & Deterministic Deep Helpers
   * ========================================================================= */

  function createDefaultState() {
    return {
      version: 1,
      updatedAt: null,
      topics: {},
      videos: {},
      kgues: {},
      playlist: {
        done: {},
        quiz: {},
        notes: {},
        updatedAt: {}
      },
      mistakes: [],
      drillStats: {},
      examHistory: [],
      metaUpdatedAt: {
        topics: {},
        videos: {},
        kgues: {},
        playlistDone: {},
        playlistQuiz: {},
        playlistNotes: {},
        mistakeDeletedAt: {},
        mistakesClearedAt: null,
        examDates: null,
        resetAt: null
      },
      settings: {
        theme: 'system',
        pt1Date: '',
        pt2Date: ''
      }
    };
  }

  function deepClone(obj) {
    if (typeof global.structuredClone === 'function') {
      try {
        return global.structuredClone(obj);
      } catch (_e) {
        // Fallback for non-cloneable values
      }
    }
    return JSON.parse(JSON.stringify(obj));
  }

  function deepEqual(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    const isArrA = Array.isArray(a);
    const isArrB = Array.isArray(b);
    if (isArrA !== isArrB) return false;
    if (isArrA) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        if (!deepEqual(a[i], b[i])) return false;
      }
      return true;
    }
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    for (let i = 0; i < keysA.length; i++) {
      const k = keysA[i];
      if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
      if (!deepEqual(a[k], b[k])) return false;
    }
    return true;
  }

  function tsMs(iso) {
    if (typeof iso !== 'string' || !iso) return 0;
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? 0 : ms;
  }

  function newerIso(a, b) {
    const am = tsMs(a);
    const bm = tsMs(b);
    if (am === 0 && bm === 0) return null;
    if (bm > am) return b;
    return a || b || null;
  }

  function clampStatus(val) {
    const n = Number(val);
    if (n === 1 || n === 2) return n;
    return 0;
  }

  function normalizeTheme(val) {
    if (val === 'light' || val === 'dark' || val === 'system') return val;
    return 'system';
  }

  function normalizeTsMap(rawMap) {
    const out = {};
    if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
    Object.keys(rawMap).forEach((k) => {
      if (typeof rawMap[k] === 'string' && rawMap[k]) {
        out[k] = rawMap[k];
      }
    });
    return out;
  }

  function normalizeState(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return base;
    }

    base.version = 1;
    base.updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : null;

    if (raw.topics && typeof raw.topics === 'object' && !Array.isArray(raw.topics)) {
      Object.keys(raw.topics).forEach((topicId) => {
        const entry = raw.topics[topicId];
        if (entry && typeof entry === 'object') {
          base.topics[topicId] = {
            status: clampStatus(entry.status),
            flagged: Boolean(entry.flagged),
            note: typeof entry.note === 'string' ? entry.note.slice(0, MAX_NOTE_LENGTH) : ''
          };
        } else if (typeof entry === 'number') {
          base.topics[topicId] = {
            status: clampStatus(entry),
            flagged: false,
            note: ''
          };
        }
      });
    }

    if (raw.videos && typeof raw.videos === 'object' && !Array.isArray(raw.videos)) {
      Object.keys(raw.videos).forEach((videoId) => {
        if (raw.videos[videoId]) {
          base.videos[videoId] = true;
        }
      });
    }

    if (raw.kgues && typeof raw.kgues === 'object' && !Array.isArray(raw.kgues)) {
      Object.keys(raw.kgues).forEach((kgueId) => {
        if (raw.kgues[kgueId]) {
          base.kgues[kgueId] = true;
        }
      });
    }

    if (raw.playlist && typeof raw.playlist === 'object' && !Array.isArray(raw.playlist)) {
      if (raw.playlist.done && typeof raw.playlist.done === 'object' && !Array.isArray(raw.playlist.done)) {
        Object.keys(raw.playlist.done).forEach((epId) => {
          if (raw.playlist.done[epId]) {
            base.playlist.done[epId] = true;
          }
        });
      }
      if (raw.playlist.quiz && typeof raw.playlist.quiz === 'object' && !Array.isArray(raw.playlist.quiz)) {
        Object.keys(raw.playlist.quiz).forEach((qKey) => {
          if (raw.playlist.quiz[qKey]) {
            base.playlist.quiz[qKey] = true;
          }
        });
      }
      if (raw.playlist.notes && typeof raw.playlist.notes === 'object' && !Array.isArray(raw.playlist.notes)) {
        Object.keys(raw.playlist.notes).forEach((epId) => {
          if (typeof raw.playlist.notes[epId] === 'string' && raw.playlist.notes[epId].length > 0) {
            base.playlist.notes[epId] = raw.playlist.notes[epId].slice(0, MAX_NOTE_LENGTH);
          }
        });
      }
      base.playlist.updatedAt = normalizeTsMap(raw.playlist.updatedAt);
    }

    if (Array.isArray(raw.mistakes)) {
      base.mistakes = raw.mistakes
        .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
        .slice(0, MAX_MISTAKES)
        .map((item) => deepClone(item));
    }

    if (raw.drillStats && typeof raw.drillStats === 'object' && !Array.isArray(raw.drillStats)) {
      Object.keys(raw.drillStats).forEach((catId) => {
        const s = raw.drillStats[catId];
        if (s && typeof s === 'object') {
          base.drillStats[catId] = {
            correct: Math.max(0, Number(s.correct) || 0),
            total: Math.max(0, Number(s.total) || 0),
            streak: Math.max(0, Number(s.streak) || 0),
            lastAt: typeof s.lastAt === 'string' ? s.lastAt : null
          };
        }
      });
    }

    if (Array.isArray(raw.examHistory)) {
      base.examHistory = raw.examHistory
        .filter((item) => item && typeof item === 'object')
        .slice(0, MAX_EXAM_HISTORY)
        .map((item) => deepClone(item));
    }

    if (raw.metaUpdatedAt && typeof raw.metaUpdatedAt === 'object' && !Array.isArray(raw.metaUpdatedAt)) {
      base.metaUpdatedAt = {
        topics: normalizeTsMap(raw.metaUpdatedAt.topics),
        videos: normalizeTsMap(raw.metaUpdatedAt.videos),
        kgues: normalizeTsMap(raw.metaUpdatedAt.kgues),
        playlistDone: normalizeTsMap(raw.metaUpdatedAt.playlistDone),
        playlistQuiz: normalizeTsMap(raw.metaUpdatedAt.playlistQuiz),
        playlistNotes: normalizeTsMap(raw.metaUpdatedAt.playlistNotes),
        mistakeDeletedAt: pruneTombstones(normalizeTsMap(raw.metaUpdatedAt.mistakeDeletedAt)),
        mistakesClearedAt: typeof raw.metaUpdatedAt.mistakesClearedAt === 'string' ? raw.metaUpdatedAt.mistakesClearedAt : null,
        examDates: typeof raw.metaUpdatedAt.examDates === 'string' ? raw.metaUpdatedAt.examDates : null,
        resetAt: typeof raw.metaUpdatedAt.resetAt === 'string' ? raw.metaUpdatedAt.resetAt : null
      };
    }

    if (raw.settings && typeof raw.settings === 'object') {
      base.settings.theme = normalizeTheme(raw.settings.theme);
      if (typeof raw.settings.pt1Date === 'string' && (raw.settings.pt1Date === '' || /^\d{4}-\d{2}-\d{2}$/.test(raw.settings.pt1Date))) {
        base.settings.pt1Date = raw.settings.pt1Date;
      }
      if (typeof raw.settings.pt2Date === 'string' && (raw.settings.pt2Date === '' || /^\d{4}-\d{2}-\d{2}$/.test(raw.settings.pt2Date))) {
        base.settings.pt2Date = raw.settings.pt2Date;
      }
    }

    return base;
  }

  /* =========================================================================
   * Storage & System-Aware Theme Resolution
   * ========================================================================= */

  function loadInitialState() {
    if (!hasStorage()) {
      return createDefaultState();
    }
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      return normalizeState(JSON.parse(raw));
    } catch (_e) {
      return createDefaultState();
    }
  }

  function resolveEffectiveTheme(themePref) {
    const pref = normalizeTheme(themePref);
    if (pref === 'light' || pref === 'dark') return pref;
    if (typeof global.matchMedia === 'function') {
      try {
        return global.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      } catch (_e) {
        return 'light';
      }
    }
    return 'light';
  }

  function applyThemeToDom(themePref) {
    if (typeof document === 'undefined' || !document.documentElement) return;
    const pref = normalizeTheme(themePref);
    const effective = resolveEffectiveTheme(pref);
    document.documentElement.setAttribute('data-theme', effective);
    document.documentElement.setAttribute('data-theme-pref', pref);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', effective === 'dark' ? '#000000' : '#F2F2F7');
    }
  }

  let state = loadInitialState();
  const listeners = new Set();

  function persistState() {
    if (!hasStorage()) return;
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_e) {
      // Storage quota or private mode; state remains active in memory.
    }
  }

  function notify(meta) {
    const snapshot = deepClone(state);
    listeners.forEach((fn) => {
      try {
        fn(snapshot, meta || {});
      } catch (_err) {
        // Keep listener dispatch resilient.
      }
    });
  }

  function initSystemThemeListener() {
    if (typeof global.matchMedia !== 'function') return;
    try {
      const mq = global.matchMedia('(prefers-color-scheme: dark)');
      if (!mq) return;
      const onChange = () => {
        if (state.settings.theme === 'system') {
          applyThemeToDom('system');
          notify({ reason: 'systemTheme', fromSync: false });
        }
      };
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', onChange);
      } else if (typeof mq.addListener === 'function') {
        mq.addListener(onChange);
      }
    } catch (_e) {
      // Ignore in environments without full matchMedia support.
    }
  }

  function commit(reason, options) {
    const opts = options || {};
    if (!opts.preserveTimestamp) {
      state.updatedAt = new Date().toISOString();
    }
    persistState();
    notify({ reason: reason || 'update', fromSync: Boolean(opts.fromSync) });
    if (!opts.fromSync && !opts.skipAutoSync && global.GGI1 && global.GGI1.SYNC && typeof global.GGI1.SYNC.scheduleAutoPush === 'function') {
      global.GGI1.SYNC.scheduleAutoPush();
    }
  }

  function ensureTopic(topicId) {
    if (!state.topics[topicId]) {
      state.topics[topicId] = { status: 0, flagged: false, note: '' };
    }
    return state.topics[topicId];
  }

  function playlistQuizKey(epId, qIdx) {
    return String(epId) + ':' + String(qIdx);
  }

  function snapshotQuestionForMistake(question) {
    return {
      id: String(question.id || ('m_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7))),
      categoryId: question.categoryId || 'mixed',
      moduleId: question.moduleId || null,
      topicId: question.topicId || null,
      title: question.title || 'Aufgabe',
      type: question.type || 'text',
      prompt: question.prompt || '',
      code: question.code || null,
      options: Array.isArray(question.options) ? question.options.slice() : null,
      placeholder: question.placeholder || '',
      expected: question.expected != null ? String(question.expected) : '',
      expectedIndex: typeof question.expectedIndex === 'number' ? question.expectedIndex : null,
      acceptedFormats: Array.isArray(question.acceptedFormats) ? question.acceptedFormats.slice() : [],
      explanation: question.explanation || '',
      scriptRef: question.scriptRef || '',
      points: typeof question.points === 'number' ? question.points : 3,
      labPreset: question.labPreset ? deepClone(question.labPreset) : null,
      ...(question.codeCheck ? { codeCheck: true } : {}),
      ...(question.edgeSequenceCheck ? { edgeSequenceCheck: true } : {}),
      ...(Array.isArray(question.gaps) && question.gaps.length ? { gaps: deepClone(question.gaps) } : {}),
      ...(question.freeWrite ? { freeWrite: deepClone(question.freeWrite) } : {})
    };
  }

  function mistakeFingerprint(item) {
    if (!item || typeof item !== 'object') return '';
    return 'fp:' + String(item.categoryId || 'mixed') + '\n' + String(item.prompt || '') + '\n' + String(item.code || '');
  }

  function pruneTombstones(map) {
    const keys = Object.keys(map || {});
    if (keys.length <= MAX_MISTAKE_TOMBSTONES) return map || {};
    keys.sort((a, b) => tsMs(map[b]) - tsMs(map[a]));
    const out = {};
    keys.slice(0, MAX_MISTAKE_TOMBSTONES).forEach((k) => {
      out[k] = map[k];
    });
    return out;
  }

  function recordMistakeDeletion(item, nowIso) {
    if (!item) return;
    if (!state.metaUpdatedAt.mistakeDeletedAt) state.metaUpdatedAt.mistakeDeletedAt = {};
    if (item.id) state.metaUpdatedAt.mistakeDeletedAt[item.id] = nowIso;
    const fp = mistakeFingerprint(item);
    if (fp) state.metaUpdatedAt.mistakeDeletedAt[fp] = nowIso;
    state.metaUpdatedAt.mistakeDeletedAt = pruneTombstones(state.metaUpdatedAt.mistakeDeletedAt);
  }

  function isSameMistake(entry, question) {
    if (!entry || !question) return false;
    if (entry.id && question.id && entry.id === question.id) return true;
    return (
      entry.categoryId === question.categoryId &&
      entry.prompt === question.prompt &&
      (entry.code || '') === (question.code || '')
    );
  }

  /* =========================================================================
   * Conflict-Free Cross-Device Merge Helpers
   * ========================================================================= */

  function unionKeys() {
    const set = new Set();
    for (let i = 0; i < arguments.length; i++) {
      const obj = arguments[i];
      if (obj && typeof obj === 'object') {
        Object.keys(obj).forEach((k) => set.add(k));
      }
    }
    return Array.from(set);
  }

  function mergeBoolMap(localMap, remoteMap, localTsMap, remoteTsMap) {
    const outMap = {};
    const outTs = {};
    const keys = unionKeys(localMap, remoteMap, localTsMap, remoteTsMap);
    keys.forEach((k) => {
      const lVal = Boolean(localMap[k]);
      const rVal = Boolean(remoteMap[k]);
      const lTs = localTsMap[k] || null;
      const rTs = remoteTsMap[k] || null;
      const lMs = tsMs(lTs);
      const rMs = tsMs(rTs);

      let val;
      let ts;
      if (rMs > lMs) {
        val = rVal;
        ts = rTs;
      } else if (lMs > rMs) {
        val = lVal;
        ts = lTs;
      } else {
        val = Boolean(lVal || rVal);
        ts = lTs || rTs || null;
      }

      if (val) {
        outMap[k] = true;
      }
      if (ts) {
        outTs[k] = ts;
      }
    });
    return { map: outMap, ts: outTs };
  }

  function pruneBeforeReset(side, resetMs) {
    if (!resetMs || resetMs <= 0) return;
    const dropMap = (dataMap, tsMap) => {
      Object.keys(dataMap).forEach((k) => {
        if (tsMs(tsMap[k]) <= resetMs) delete dataMap[k];
      });
      Object.keys(tsMap).forEach((k) => {
        if (tsMs(tsMap[k]) <= resetMs) delete tsMap[k];
      });
    };
    dropMap(side.topics, side.metaUpdatedAt.topics);
    dropMap(side.videos, side.metaUpdatedAt.videos);
    dropMap(side.kgues, side.metaUpdatedAt.kgues);
    dropMap(side.playlist.done, side.metaUpdatedAt.playlistDone);
    dropMap(side.playlist.quiz, side.metaUpdatedAt.playlistQuiz);
    dropMap(side.playlist.notes, side.metaUpdatedAt.playlistNotes);
    Object.keys(side.playlist.updatedAt).forEach((k) => {
      if (tsMs(side.playlist.updatedAt[k]) <= resetMs) delete side.playlist.updatedAt[k];
    });
    Object.keys(side.drillStats).forEach((k) => {
      if (tsMs(side.drillStats[k] && side.drillStats[k].lastAt) <= resetMs) delete side.drillStats[k];
    });
    side.mistakes = side.mistakes.filter((m) => tsMs(m && m.addedAt) > resetMs);
    side.examHistory = side.examHistory.filter((e) => tsMs(e && e.date) > resetMs);
    if (tsMs(side.metaUpdatedAt.examDates) <= resetMs) {
      side.settings.pt1Date = '';
      side.settings.pt2Date = '';
      side.metaUpdatedAt.examDates = null;
    }
    if (tsMs(side.metaUpdatedAt.mistakesClearedAt) <= resetMs) {
      side.metaUpdatedAt.mistakesClearedAt = null;
    }
    Object.keys(side.metaUpdatedAt.mistakeDeletedAt || {}).forEach((k) => {
      if (tsMs(side.metaUpdatedAt.mistakeDeletedAt[k]) <= resetMs) {
        delete side.metaUpdatedAt.mistakeDeletedAt[k];
      }
    });
  }

  function computeMergedState(localRaw, remoteRaw) {
    const local = deepClone(localRaw);
    const remote = normalizeState(remoteRaw);
    const merged = createDefaultState();

    const effectiveResetIso = newerIso(local.metaUpdatedAt.resetAt, remote.metaUpdatedAt.resetAt);
    const effectiveResetMs = tsMs(effectiveResetIso);
    if (effectiveResetMs > 0) {
      pruneBeforeReset(local, effectiveResetMs);
      pruneBeforeReset(remote, effectiveResetMs);
    }

    merged.version = 1;
    merged.updatedAt = newerIso(local.updatedAt, remote.updatedAt);
    merged.metaUpdatedAt.resetAt = effectiveResetIso;

    // 1. Topics
    const topicIds = unionKeys(
      local.topics,
      remote.topics,
      local.metaUpdatedAt.topics,
      remote.metaUpdatedAt.topics
    );
    topicIds.forEach((id) => {
      const lt = local.topics[id] || null;
      const rt = remote.topics[id] || null;
      const lTs = local.metaUpdatedAt.topics[id] || null;
      const rTs = remote.metaUpdatedAt.topics[id] || null;
      const lMs = tsMs(lTs);
      const rMs = tsMs(rTs);

      if (rMs > lMs) {
        if (rt) merged.topics[id] = deepClone(rt);
        merged.metaUpdatedAt.topics[id] = rTs;
      } else if (lMs > rMs) {
        if (lt) merged.topics[id] = deepClone(lt);
        merged.metaUpdatedAt.topics[id] = lTs;
      } else {
        if (lt || rt) {
          const lNote = lt && lt.note ? lt.note : '';
          const rNote = rt && rt.note ? rt.note : '';
          merged.topics[id] = {
            status: Math.max(lt ? lt.status : 0, rt ? rt.status : 0),
            flagged: Boolean((lt && lt.flagged) || (rt && rt.flagged)),
            note: lNote || rNote
          };
        }
        const ts = lTs || rTs;
        if (ts) merged.metaUpdatedAt.topics[id] = ts;
      }
    });

    // 2. Boolean toggle maps: videos, kgues, playlist.done, playlist.quiz
    const mergedVideos = mergeBoolMap(
      local.videos,
      remote.videos,
      local.metaUpdatedAt.videos,
      remote.metaUpdatedAt.videos
    );
    merged.videos = mergedVideos.map;
    merged.metaUpdatedAt.videos = mergedVideos.ts;

    const mergedKgues = mergeBoolMap(
      local.kgues,
      remote.kgues,
      local.metaUpdatedAt.kgues,
      remote.metaUpdatedAt.kgues
    );
    merged.kgues = mergedKgues.map;
    merged.metaUpdatedAt.kgues = mergedKgues.ts;

    const mergedPlDone = mergeBoolMap(
      local.playlist.done,
      remote.playlist.done,
      local.metaUpdatedAt.playlistDone,
      remote.metaUpdatedAt.playlistDone
    );
    merged.playlist.done = mergedPlDone.map;
    merged.metaUpdatedAt.playlistDone = mergedPlDone.ts;

    const mergedPlQuiz = mergeBoolMap(
      local.playlist.quiz,
      remote.playlist.quiz,
      local.metaUpdatedAt.playlistQuiz,
      remote.metaUpdatedAt.playlistQuiz
    );
    merged.playlist.quiz = mergedPlQuiz.map;
    merged.metaUpdatedAt.playlistQuiz = mergedPlQuiz.ts;

    // 3. Playlist notes
    const noteEpIds = unionKeys(
      local.playlist.notes,
      remote.playlist.notes,
      local.metaUpdatedAt.playlistNotes,
      remote.metaUpdatedAt.playlistNotes
    );
    noteEpIds.forEach((epId) => {
      const lVal = typeof local.playlist.notes[epId] === 'string' ? local.playlist.notes[epId] : '';
      const rVal = typeof remote.playlist.notes[epId] === 'string' ? remote.playlist.notes[epId] : '';
      const lTs = local.metaUpdatedAt.playlistNotes[epId] || null;
      const rTs = remote.metaUpdatedAt.playlistNotes[epId] || null;
      const lMs = tsMs(lTs);
      const rMs = tsMs(rTs);

      let val;
      let ts;
      if (rMs > lMs) {
        val = rVal;
        ts = rTs;
      } else if (lMs > rMs) {
        val = lVal;
        ts = lTs;
      } else {
        val = lVal || rVal;
        ts = lTs || rTs || null;
      }

      if (val) {
        merged.playlist.notes[epId] = val;
      }
      if (ts) {
        merged.metaUpdatedAt.playlistNotes[epId] = ts;
      }
    });

    // Playlist episode updatedAt summary
    const plEpIds = unionKeys(
      local.playlist.updatedAt,
      remote.playlist.updatedAt,
      merged.metaUpdatedAt.playlistDone,
      merged.metaUpdatedAt.playlistNotes
    );
    plEpIds.forEach((epId) => {
      const latest = newerIso(
        newerIso(local.playlist.updatedAt[epId], remote.playlist.updatedAt[epId]),
        newerIso(merged.metaUpdatedAt.playlistDone[epId], merged.metaUpdatedAt.playlistNotes[epId])
      );
      if (latest) {
        merged.playlist.updatedAt[epId] = latest;
      }
    });

    // 4. Drill stats
    const catIds = unionKeys(local.drillStats, remote.drillStats);
    catIds.forEach((catId) => {
      const ls = local.drillStats[catId];
      const rs = remote.drillStats[catId];
      if (ls && !rs) {
        merged.drillStats[catId] = deepClone(ls);
      } else if (rs && !ls) {
        merged.drillStats[catId] = deepClone(rs);
      } else if (ls && rs) {
        const lMs = tsMs(ls.lastAt);
        const rMs = tsMs(rs.lastAt);
        const correct = Math.max(ls.correct, rs.correct);
        const total = Math.max(ls.total, rs.total, correct);
        let lastAt;
        let streak;
        if (rMs > lMs) {
          lastAt = rs.lastAt;
          streak = rs.streak;
        } else if (lMs > rMs) {
          lastAt = ls.lastAt;
          streak = ls.streak;
        } else {
          lastAt = ls.lastAt || rs.lastAt || null;
          streak = Math.max(ls.streak, rs.streak);
        }
        merged.drillStats[catId] = { correct, total, streak, lastAt };
      }
    });

    // 5. Mistakes (dedupe by id and by categoryId+prompt+code, respecting deletion tombstones)
    const mergedDelMap = {};
    const delKeys = unionKeys(local.metaUpdatedAt.mistakeDeletedAt, remote.metaUpdatedAt.mistakeDeletedAt);
    delKeys.forEach((k) => {
      const latest = newerIso(
        local.metaUpdatedAt.mistakeDeletedAt && local.metaUpdatedAt.mistakeDeletedAt[k],
        remote.metaUpdatedAt.mistakeDeletedAt && remote.metaUpdatedAt.mistakeDeletedAt[k]
      );
      if (latest) mergedDelMap[k] = latest;
    });
    merged.metaUpdatedAt.mistakeDeletedAt = pruneTombstones(mergedDelMap);
    merged.metaUpdatedAt.mistakesClearedAt = newerIso(
      local.metaUpdatedAt.mistakesClearedAt,
      remote.metaUpdatedAt.mistakesClearedAt
    );
    const clearedMs = tsMs(merged.metaUpdatedAt.mistakesClearedAt);

    const combinedMistakes = [];
    const pushOrMergeMistake = (candidate) => {
      if (!candidate || typeof candidate !== 'object' || !candidate.id) return;
      const candMs = tsMs(candidate.addedAt);
      const delMs = Math.max(
        clearedMs,
        tsMs(merged.metaUpdatedAt.mistakeDeletedAt[candidate.id]),
        tsMs(merged.metaUpdatedAt.mistakeDeletedAt[mistakeFingerprint(candidate)])
      );
      if (delMs > 0 && candMs <= delMs) return;
      const idx = combinedMistakes.findIndex((existing) => isSameMistake(existing, candidate));
      if (idx === -1) {
        combinedMistakes.push(deepClone(candidate));
      } else {
        const existing = combinedMistakes[idx];
        const eMs = tsMs(existing.addedAt);
        const base = candMs > eMs ? deepClone(candidate) : deepClone(existing);
        base.attempts = Math.max(Number(existing.attempts) || 1, Number(candidate.attempts) || 1);
        base.addedAt = newerIso(existing.addedAt, candidate.addedAt) || base.addedAt || null;
        combinedMistakes[idx] = base;
      }
    };
    local.mistakes.forEach(pushOrMergeMistake);
    remote.mistakes.forEach(pushOrMergeMistake);
    combinedMistakes.sort((a, b) => tsMs(b.addedAt) - tsMs(a.addedAt));
    merged.mistakes = combinedMistakes.slice(0, MAX_MISTAKES);

    // 6. Exam history (union deduped by id, newest date first)
    const examById = new Map();
    const addExam = (item) => {
      if (!item || typeof item !== 'object') return;
      const key = String(item.id || (item.date + '_' + item.score + '_' + item.maxScore));
      const existing = examById.get(key);
      if (!existing || tsMs(item.date) > tsMs(existing.date)) {
        examById.set(key, deepClone(item));
      }
    };
    local.examHistory.forEach(addExam);
    remote.examHistory.forEach(addExam);
    merged.examHistory = Array.from(examById.values())
      .sort((a, b) => tsMs(b.date) - tsMs(a.date))
      .slice(0, MAX_EXAM_HISTORY);

    // 7. Settings: theme ALWAYS stays local; exam dates follow newer metaUpdatedAt.examDates
    merged.settings.theme = local.settings.theme;
    const lExamTs = local.metaUpdatedAt.examDates || null;
    const rExamTs = remote.metaUpdatedAt.examDates || null;
    const lExamMs = tsMs(lExamTs);
    const rExamMs = tsMs(rExamTs);

    if (rExamMs > lExamMs) {
      merged.settings.pt1Date = remote.settings.pt1Date;
      merged.settings.pt2Date = remote.settings.pt2Date;
      merged.metaUpdatedAt.examDates = rExamTs;
    } else if (lExamMs > rExamMs) {
      merged.settings.pt1Date = local.settings.pt1Date;
      merged.settings.pt2Date = local.settings.pt2Date;
      merged.metaUpdatedAt.examDates = lExamTs;
    } else {
      merged.settings.pt1Date = local.settings.pt1Date || remote.settings.pt1Date || '';
      merged.settings.pt2Date = local.settings.pt2Date || remote.settings.pt2Date || '';
      merged.metaUpdatedAt.examDates = lExamTs || rExamTs || null;
    }

    return merged;
  }

  function applyDrillResult(question, isCorrect, now) {
    if (!question || typeof question !== 'object') {
      return { addedToMistakes: false, removedFromMistakes: false, mistakeCount: state.mistakes.length };
    }

    const catId = String(question.categoryId || 'mixed');
    if (!state.drillStats[catId]) {
      state.drillStats[catId] = { correct: 0, total: 0, streak: 0, lastAt: null };
    }
    const stat = state.drillStats[catId];
    stat.total += 1;
    stat.lastAt = now;
    if (isCorrect) {
      stat.correct += 1;
      stat.streak += 1;
    } else {
      stat.streak = 0;
    }

    let addedToMistakes = false;
    let removedFromMistakes = false;

    const existingIdx = state.mistakes.findIndex((item) => isSameMistake(item, question));

    if (isCorrect) {
      if (existingIdx !== -1) {
        const removed = state.mistakes.splice(existingIdx, 1)[0];
        recordMistakeDeletion(removed, now);
        removedFromMistakes = true;
      }
    } else {
      if (existingIdx !== -1) {
        const existing = state.mistakes[existingIdx];
        existing.attempts = (existing.attempts || 1) + 1;
        existing.addedAt = now;
      } else {
        const snap = snapshotQuestionForMistake(question);
        snap.addedAt = now;
        snap.attempts = 1;
        state.mistakes.unshift(snap);
        if (state.mistakes.length > MAX_MISTAKES) {
          state.mistakes.length = MAX_MISTAKES;
        }
        addedToMistakes = true;
      }
    }

    return {
      addedToMistakes,
      removedFromMistakes,
      mistakeCount: state.mistakes.length
    };
  }

  function buildExamHistoryEntry(result) {
    return {
      id: String(result.id || ('exam_' + Date.now())),
      date: typeof result.date === 'string' ? result.date : new Date().toISOString(),
      score: Number(result.score) || 0,
      maxScore: Number(result.maxScore) || 0,
      ratio: typeof result.ratio === 'number'
        ? result.ratio
        : (Number(result.maxScore) > 0 ? (Number(result.score) || 0) / Number(result.maxScore) : 0),
      grade: String(result.grade || '–'),
      passed: Boolean(result.passed),
      durationSec: Math.max(0, Number(result.durationSec) || 0),
      totalQuestions: Math.max(0, Number(result.totalQuestions) || 0),
      correctCount: Math.max(0, Number(result.correctCount) || 0),
      moduleBreakdown: result.moduleBreakdown ? deepClone(result.moduleBreakdown) : {}
    };
  }

  /* =========================================================================
   * Public STORE API
   * ========================================================================= */

  const STORE = {
    STORAGE_KEY,

    getState() {
      return deepClone(state);
    },

    subscribe(fn) {
      if (typeof fn !== 'function') return function () {};
      listeners.add(fn);
      return function unsubscribe() {
        listeners.delete(fn);
      };
    },

    setTopicStatus(topicId, status) {
      if (!topicId) return;
      const key = String(topicId);
      const entry = ensureTopic(key);
      const next = clampStatus(status);
      if (entry.status === next) return;
      entry.status = next;
      state.metaUpdatedAt.topics[key] = new Date().toISOString();
      commit('topicStatus');
    },

    toggleTopicFlag(topicId, forceVal) {
      if (!topicId) return false;
      const key = String(topicId);
      const entry = ensureTopic(key);
      const next = typeof forceVal === 'boolean' ? forceVal : !entry.flagged;
      if (entry.flagged === next) return next;
      entry.flagged = next;
      state.metaUpdatedAt.topics[key] = new Date().toISOString();
      commit('topicFlag');
      return next;
    },

    setTopicNote(topicId, note) {
      if (!topicId) return;
      const key = String(topicId);
      const entry = ensureTopic(key);
      const clean = String(note == null ? '' : note).slice(0, MAX_NOTE_LENGTH);
      if (entry.note === clean) return;
      entry.note = clean;
      state.metaUpdatedAt.topics[key] = new Date().toISOString();
      commit('topicNote');
    },

    toggleVideo(videoId, forceVal) {
      if (!videoId) return false;
      const key = String(videoId);
      const next = typeof forceVal === 'boolean' ? forceVal : !Boolean(state.videos[key]);
      if (next) {
        state.videos[key] = true;
      } else {
        delete state.videos[key];
      }
      state.metaUpdatedAt.videos[key] = new Date().toISOString();
      commit('video');
      return next;
    },

    toggleKgue(kgueId, forceVal) {
      if (!kgueId) return false;
      const key = String(kgueId);
      const next = typeof forceVal === 'boolean' ? forceVal : !Boolean(state.kgues[key]);
      if (next) {
        state.kgues[key] = true;
      } else {
        delete state.kgues[key];
      }
      state.metaUpdatedAt.kgues[key] = new Date().toISOString();
      commit('kgue');
      return next;
    },

    togglePlaylistDone(epId, forceVal) {
      if (!epId) return false;
      const key = String(epId);
      const next = typeof forceVal === 'boolean' ? forceVal : !Boolean(state.playlist.done[key]);
      const now = new Date().toISOString();
      if (next) {
        state.playlist.done[key] = true;
      } else {
        delete state.playlist.done[key];
      }
      state.metaUpdatedAt.playlistDone[key] = now;
      state.playlist.updatedAt[key] = now;
      commit('playlistDone');
      return next;
    },

    setPlaylistQuizSolved(epId, qIdx, solved) {
      if (!epId || qIdx === undefined || qIdx === null) return false;
      const key = playlistQuizKey(epId, qIdx);
      const epKey = String(epId);
      const next = Boolean(solved);
      const current = Boolean(state.playlist.quiz[key]);
      if (current === next && state.metaUpdatedAt.playlistQuiz[key]) {
        return next;
      }
      const now = new Date().toISOString();
      if (next) {
        state.playlist.quiz[key] = true;
      } else {
        delete state.playlist.quiz[key];
      }
      state.metaUpdatedAt.playlistQuiz[key] = now;
      state.playlist.updatedAt[epKey] = now;
      commit('playlistQuiz');
      return next;
    },

    setPlaylistNote(epId, text) {
      if (!epId) return;
      const key = String(epId);
      const clean = String(text == null ? '' : text).slice(0, MAX_NOTE_LENGTH);
      const current = typeof state.playlist.notes[key] === 'string' ? state.playlist.notes[key] : '';
      if (current === clean) return;
      const now = new Date().toISOString();
      if (clean) {
        state.playlist.notes[key] = clean;
      } else {
        delete state.playlist.notes[key];
      }
      state.metaUpdatedAt.playlistNotes[key] = now;
      state.playlist.updatedAt[key] = now;
      commit('playlistNote');
    },

    recordDrillResult(question, isCorrect) {
      const res = applyDrillResult(question, isCorrect, new Date().toISOString());
      commit('drillResult');
      return res;
    },

    removeMistake(id) {
      const idx = state.mistakes.findIndex((item) => item.id === id);
      if (idx === -1) return false;
      const removed = state.mistakes.splice(idx, 1)[0];
      recordMistakeDeletion(removed, new Date().toISOString());
      commit('removeMistake');
      return true;
    },

    clearMistakes() {
      if (state.mistakes.length === 0) return;
      state.mistakes = [];
      state.metaUpdatedAt.mistakesClearedAt = new Date().toISOString();
      commit('clearMistakes');
    },

    recordExamResult(result) {
      if (!result || typeof result !== 'object') return null;
      const entry = buildExamHistoryEntry(result);
      state.examHistory.unshift(entry);
      if (state.examHistory.length > MAX_EXAM_HISTORY) {
        state.examHistory.length = MAX_EXAM_HISTORY;
      }
      commit('examResult');
      return deepClone(entry);
    },

    recordExamSubmission(drillEntries, weakTopicIds, result) {
      const now = new Date().toISOString();
      if (Array.isArray(drillEntries)) {
        drillEntries.forEach((item) => {
          if (item && item.question) {
            applyDrillResult(item.question, Boolean(item.correct), now);
          }
        });
      }
      if (Array.isArray(weakTopicIds)) {
        weakTopicIds.forEach((topicId) => {
          if (!topicId) return;
          const key = String(topicId);
          const entry = ensureTopic(key);
          if (!entry.flagged) {
            entry.flagged = true;
            state.metaUpdatedAt.topics[key] = now;
          }
        });
      }
      let savedEntry = null;
      if (result && typeof result === 'object') {
        savedEntry = buildExamHistoryEntry(result);
        state.examHistory.unshift(savedEntry);
        if (state.examHistory.length > MAX_EXAM_HISTORY) {
          state.examHistory.length = MAX_EXAM_HISTORY;
        }
      }
      commit('examResult');
      return savedEntry ? deepClone(savedEntry) : null;
    },

    setTheme(theme) {
      const next = normalizeTheme(theme);
      state.settings.theme = next;
      applyThemeToDom(next);
      commit('theme', { skipAutoSync: true, preserveTimestamp: true });
      return next;
    },

    cycleTheme() {
      const idx = THEME_CYCLE.indexOf(normalizeTheme(state.settings.theme));
      const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
      return this.setTheme(next);
    },

    getEffectiveTheme() {
      return resolveEffectiveTheme(state.settings.theme);
    },

    setExamDates(pt1Date, pt2Date) {
      const clean1 = typeof pt1Date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(pt1Date.trim()) ? pt1Date.trim() : '';
      const clean2 = typeof pt2Date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(pt2Date.trim()) ? pt2Date.trim() : '';
      state.settings.pt1Date = clean1;
      state.settings.pt2Date = clean2;
      state.metaUpdatedAt.examDates = new Date().toISOString();
      commit('examDates');
      return { pt1Date: clean1, pt2Date: clean2 };
    },

    mergeState(remoteRaw, opts) {
      const options = opts || {};
      const merged = computeMergedState(state, remoteRaw);
      const changed = !deepEqual(state, merged);
      if (changed) {
        state = merged;
        applyThemeToDom(state.settings.theme);
        commit('mergeState', {
          fromSync: Boolean(options.fromSync),
          preserveTimestamp: true
        });
      }
      return { changed, state: deepClone(state) };
    },

    exportJson() {
      return JSON.stringify(state, null, 2);
    },

    importJson(jsonString) {
      let parsed;
      try {
        parsed = JSON.parse(String(jsonString || ''));
      } catch (_err) {
        throw new Error('Ungültiges JSON-Format. Bitte prüfe die Backup-Datei.');
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Backup-Datei enthält kein gültiges GGI-1-Zustandsobjekt.');
      }
      const hasKnownField =
        'topics' in parsed ||
        'videos' in parsed ||
        'kgues' in parsed ||
        'playlist' in parsed ||
        'mistakes' in parsed ||
        'drillStats' in parsed ||
        'examHistory' in parsed ||
        'settings' in parsed;
      if (!hasKnownField) {
        throw new Error('Die Datei enthält keine erkennbaren GGI-1-Lernstände.');
      }
      this.replaceState(parsed, { fromSync: false });
      return deepClone(state);
    },

    replaceState(nextState, options) {
      const opts = options || {};
      const prevTheme = state.settings.theme;
      state = normalizeState(nextState);
      if (opts.fromSync) {
        state.settings.theme = prevTheme;
      }
      applyThemeToDom(state.settings.theme);
      commit('replaceState', {
        fromSync: Boolean(opts.fromSync),
        preserveTimestamp: Boolean(opts.fromSync && state.updatedAt)
      });
      return deepClone(state);
    },

    resetAll() {
      const currentTheme = state.settings.theme;
      state = createDefaultState();
      state.settings.theme = currentTheme;
      state.metaUpdatedAt.resetAt = new Date().toISOString();
      applyThemeToDom(currentTheme);
      commit('reset');
      return deepClone(state);
    }
  };

  applyThemeToDom(state.settings.theme);
  initSystemThemeListener();

  global.GGI1 = global.GGI1 || {};
  global.GGI1.UI = Object.assign(global.GGI1.UI || {}, UI);
  global.GGI1.STORE = STORE;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = STORE;
  }
})(typeof window !== 'undefined' ? window : globalThis);
