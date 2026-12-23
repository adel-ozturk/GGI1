(function (global) {
  'use strict';

  const STORAGE_KEY = 'ggi1_trainer_v1';
  const MAX_MISTAKES = 120;
  const MAX_EXAM_HISTORY = 40;
  const MAX_NOTE_LENGTH = 4000;

  function createDefaultState() {
    return {
      version: 1,
      updatedAt: null,
      topics: {},
      videos: {},
      kgues: {},
      mistakes: [],
      drillStats: {},
      examHistory: [],
      settings: {
        theme: 'light',
        pt1Date: '',
        pt2Date: ''
      }
    };
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function clampStatus(val) {
    const n = Number(val);
    if (n === 1 || n === 2) return n;
    return 0;
  }

  function normalizeTheme(val) {
    return val === 'dark' ? 'dark' : 'light';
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

  function hasStorage() {
    try {
      return typeof global.localStorage !== 'undefined' && global.localStorage !== null;
    } catch (_e) {
      return false;
    }
  }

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

  function applyThemeToDom(theme) {
    if (typeof document === 'undefined' || !document.documentElement) return;
    const normalized = normalizeTheme(theme);
    document.documentElement.setAttribute('data-theme', normalized);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', normalized === 'dark' ? '#080C12' : '#13202D');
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
      labPreset: question.labPreset ? deepClone(question.labPreset) : null
    };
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
      const entry = ensureTopic(String(topicId));
      const next = clampStatus(status);
      if (entry.status === next) return;
      entry.status = next;
      commit('topicStatus');
    },

    toggleTopicFlag(topicId, forceVal) {
      if (!topicId) return false;
      const entry = ensureTopic(String(topicId));
      const next = typeof forceVal === 'boolean' ? forceVal : !entry.flagged;
      if (entry.flagged === next) return next;
      entry.flagged = next;
      commit('topicFlag');
      return next;
    },

    setTopicNote(topicId, note) {
      if (!topicId) return;
      const entry = ensureTopic(String(topicId));
      const clean = String(note == null ? '' : note).slice(0, MAX_NOTE_LENGTH);
      if (entry.note === clean) return;
      entry.note = clean;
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
      commit('kgue');
      return next;
    },

    recordDrillResult(question, isCorrect) {
      if (!question || typeof question !== 'object') {
        return { addedToMistakes: false, removedFromMistakes: false, mistakeCount: state.mistakes.length };
      }

      const catId = String(question.categoryId || 'mixed');
      const now = new Date().toISOString();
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
          state.mistakes.splice(existingIdx, 1);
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

      commit('drillResult');
      return {
        addedToMistakes,
        removedFromMistakes,
        mistakeCount: state.mistakes.length
      };
    },

    removeMistake(id) {
      const idx = state.mistakes.findIndex((item) => item.id === id);
      if (idx === -1) return false;
      state.mistakes.splice(idx, 1);
      commit('removeMistake');
      return true;
    },

    clearMistakes() {
      if (state.mistakes.length === 0) return;
      state.mistakes = [];
      commit('clearMistakes');
    },

    recordExamResult(result) {
      if (!result || typeof result !== 'object') return null;
      const entry = {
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
      state.examHistory.unshift(entry);
      if (state.examHistory.length > MAX_EXAM_HISTORY) {
        state.examHistory.length = MAX_EXAM_HISTORY;
      }
      commit('examResult');
      return deepClone(entry);
    },

    setTheme(theme) {
      const next = normalizeTheme(theme);
      state.settings.theme = next;
      applyThemeToDom(next);
      commit('theme', { skipAutoSync: true });
      return next;
    },

    setExamDates(pt1Date, pt2Date) {
      const clean1 = typeof pt1Date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(pt1Date.trim()) ? pt1Date.trim() : '';
      const clean2 = typeof pt2Date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(pt2Date.trim()) ? pt2Date.trim() : '';
      state.settings.pt1Date = clean1;
      state.settings.pt2Date = clean2;
      commit('examDates');
      return { pt1Date: clean1, pt2Date: clean2 };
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
      state = normalizeState(nextState);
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
      applyThemeToDom(currentTheme);
      commit('reset');
      return deepClone(state);
    }
  };

  applyThemeToDom(state.settings.theme);

  global.GGI1 = global.GGI1 || {};
  global.GGI1.STORE = STORE;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = STORE;
  }
})(typeof window !== 'undefined' ? window : globalThis);
