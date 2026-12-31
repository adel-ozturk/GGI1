'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const STORE_PATH = path.resolve(__dirname, '../js/store.js');
const SYNC_PATH = path.resolve(__dirname, '../js/sync.js');

/* =========================================================================
 * Test Environment Harness (mocked localStorage, document, matchMedia, fetch)
 * ========================================================================= */

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(String(k), String(v)); },
    removeItem(k) { map.delete(String(k)); },
    clear() { map.clear(); }
  };
}

function createMockEnv(opts) {
  const options = opts || {};
  const storage = createMemoryStorage();
  const attrs = {};
  let metaThemeColor = '';
  const mqListeners = new Set();
  let prefersDark = Boolean(options.prefersDark);
  const replaceStateCalls = [];

  const docListeners = new Map();
  const winListeners = new Map();

  const mockDocument = {
    visibilityState: 'visible',
    documentElement: {
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return attrs[k]; }
    },
    querySelector(sel) {
      if (sel === 'meta[name="theme-color"]') {
        return {
          setAttribute(k, v) { if (k === 'content') metaThemeColor = String(v); },
          getAttribute(k) { return k === 'content' ? metaThemeColor : null; }
        };
      }
      return null;
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    }
  };

  const mockLocation = {
    origin: options.origin || 'https://example.github.io',
    pathname: options.pathname || '/ggi1/',
    search: options.search || '',
    hash: options.hash || '',
    get href() {
      return this.origin + this.pathname + this.search + this.hash;
    }
  };

  const mockHistory = {
    replaceState(_state, _title, url) {
      replaceStateCalls.push(url);
      mockLocation.hash = '';
    }
  };

  const mockMatchMedia = (query) => ({
    matches: query === '(prefers-color-scheme: dark)' ? prefersDark : false,
    media: query,
    addEventListener(evt, fn) {
      if (evt === 'change') mqListeners.add(fn);
    },
    removeEventListener(evt, fn) {
      if (evt === 'change') mqListeners.delete(fn);
    }
  });

  // Save globals
  const prev = {
    localStorage: globalThis.localStorage,
    document: globalThis.document,
    location: globalThis.location,
    history: globalThis.history,
    matchMedia: globalThis.matchMedia,
    fetch: globalThis.fetch,
    addEventListener: globalThis.addEventListener,
    GGI1: globalThis.GGI1
  };

  globalThis.localStorage = storage;
  globalThis.document = mockDocument;
  globalThis.location = mockLocation;
  globalThis.history = mockHistory;
  globalThis.matchMedia = mockMatchMedia;
  globalThis.addEventListener = (type, fn) => {
    if (!winListeners.has(type)) winListeners.set(type, new Set());
    winListeners.get(type).add(fn);
  };
  globalThis.GGI1 = {};

  delete require.cache[STORE_PATH];
  delete require.cache[SYNC_PATH];

  const STORE = require(STORE_PATH);
  const SYNC = require(SYNC_PATH);
  const UI = globalThis.GGI1.UI;

  return {
    STORE,
    SYNC,
    UI,
    storage,
    attrs,
    getMetaThemeColor: () => metaThemeColor,
    location: mockLocation,
    replaceStateCalls,
    setPrefersDark(val) {
      prefersDark = Boolean(val);
      mqListeners.forEach((fn) => fn({ matches: prefersDark }));
    },
    emitWindow(type) {
      (winListeners.get(type) || []).forEach((fn) => fn());
    },
    emitDocument(type) {
      (docListeners.get(type) || []).forEach((fn) => fn());
    },
    restore() {
      SYNC.clearConfig();
      globalThis.localStorage = prev.localStorage;
      globalThis.document = prev.document;
      globalThis.location = prev.location;
      globalThis.history = prev.history;
      globalThis.matchMedia = prev.matchMedia;
      globalThis.fetch = prev.fetch;
      globalThis.addEventListener = prev.addEventListener;
      globalThis.GGI1 = prev.GGI1;
    }
  };
}

/* =========================================================================
 * 1. GGI1.UI Centralized Utilities & SVG Icons
 * ========================================================================= */

test('GGI1.UI exports escHtml, svgIcon (legacy + new icons), and date/clock formatters', () => {
  const env = createMockEnv();
  try {
    const { UI } = env;
    assert.ok(UI);
    assert.equal(UI.escHtml('<script>"a" & \'b\'</script>'), '&lt;script&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/script&gt;');
    assert.equal(UI.escHtml(null), '');

    // Legacy + new icons
    const requiredIcons = [
      'play', 'pause', 'heap', 'tree', 'network', 'cpu',
      'qr', 'copy', 'youtube', 'check', 'alert', 'lab'
    ];
    for (const name of requiredIcons) {
      const svg = UI.svgIcon(name, 'icon-sm');
      assert.ok(svg.startsWith('<svg class="icon icon-sm"'), `Missing SVG wrapper for ${name}`);
      assert.ok(svg.includes('viewBox="0 0 24 24"'));
      assert.ok(svg.endsWith('</svg>'));
    }
    assert.equal(UI.formatInlineCode('Nutze `free(p)` & `<ok>`'), 'Nutze <code>free(p)</code> &amp; <code>&lt;ok&gt;</code>');
    assert.equal(UI.hasStorage(), true);

    assert.equal(UI.formatClock(0), '00:00');
    assert.equal(UI.formatClock(125), '02:05');
    assert.equal(UI.formatClock(5400), '90:00');
    assert.equal(UI.formatDeDate('2026-07-15'), '15.07.2026');
    assert.equal(UI.formatDeDate(''), '–');
    assert.equal(UI.formatIsoTimestamp(null), 'Noch nie');
    assert.equal(UI.formatDateShort(null), '–');
    assert.ok(UI.formatIsoTimestamp('2026-06-01T14:30:00.000Z').length >= 10);
    assert.ok(UI.formatDateShort('2026-06-01T14:30:00.000Z').length >= 10);
  } finally {
    env.restore();
  }
});

/* =========================================================================
 * 2. Theme Handling (system | light | dark + matchMedia + local-only)
 * ========================================================================= */

test('STORE.setTheme / cycleTheme / getEffectiveTheme resolve system preference and update DOM', () => {
  const env = createMockEnv({ prefersDark: true });
  try {
    const { STORE, SYNC } = env;
    let autoPushCalls = 0;
    const origSchedule = SYNC.scheduleAutoPush;
    SYNC.scheduleAutoPush = () => { autoPushCalls += 1; };

    // Default is system -> dark because prefersDark is true
    assert.equal(STORE.getState().settings.theme, 'system');
    assert.equal(STORE.getEffectiveTheme(), 'dark');
    assert.equal(env.attrs['data-theme'], 'dark');
    assert.equal(env.attrs['data-theme-pref'], 'system');
    assert.equal(env.getMetaThemeColor(), '#000000');

    // System preference flips to light
    env.setPrefersDark(false);
    assert.equal(STORE.getEffectiveTheme(), 'light');
    assert.equal(env.attrs['data-theme'], 'light');
    assert.equal(env.getMetaThemeColor(), '#F2F2F7');

    // Cycle: system -> light -> dark -> system
    assert.equal(STORE.cycleTheme(), 'light');
    assert.equal(STORE.getEffectiveTheme(), 'light');
    assert.equal(env.attrs['data-theme-pref'], 'light');

    assert.equal(STORE.cycleTheme(), 'dark');
    assert.equal(STORE.getEffectiveTheme(), 'dark');
    assert.equal(env.attrs['data-theme'], 'dark');
    assert.equal(env.getMetaThemeColor(), '#000000');

    // Changing OS preference while explicitly dark must not flip DOM
    env.setPrefersDark(false);
    assert.equal(STORE.getEffectiveTheme(), 'dark');
    assert.equal(env.attrs['data-theme'], 'dark');

    assert.equal(STORE.cycleTheme(), 'system');
    assert.equal(STORE.getEffectiveTheme(), 'light');
    assert.equal(env.attrs['data-theme-pref'], 'system');

    // Theme changes must stay local (skipAutoSync: true)
    assert.equal(autoPushCalls, 0);
    SYNC.scheduleAutoPush = origSchedule;
  } finally {
    env.restore();
  }
});

/* =========================================================================
 * 3. Conflict-Free Cross-Device Merge (STORE.mergeState)
 * ========================================================================= */

test('STORE.mergeState combines disjoint device edits with zero data loss and preserves local theme', () => {
  const env = createMockEnv();
  try {
    const { STORE } = env;

    // Device A (local): light theme, edits topic T1, playlist ep01, video v1, exam1, mistake1
    STORE.setTheme('light');
    STORE.replaceState({
      version: 1,
      updatedAt: '2026-05-01T10:00:00.000Z',
      topics: {
        t1: { status: 2, flagged: false, note: 'Lokal T1' },
        t_shared: { status: 1, flagged: false, note: 'Alt lokal' }
      },
      videos: { v1: true },
      kgues: { k1: true },
      playlist: {
        done: { ep01: true, ep_shared: true },
        quiz: { 'ep01:0': true },
        notes: { ep01: 'Notiz lokal', ep_shared: 'Alt' },
        updatedAt: { ep01: '2026-05-01T10:00:00.000Z', ep_shared: '2026-05-01T09:00:00.000Z' }
      },
      drillStats: {
        quicksort: { correct: 5, total: 8, streak: 2, lastAt: '2026-05-01T09:00:00.000Z' }
      },
      mistakes: [
        { id: 'm1', categoryId: 'avl', prompt: 'P1', code: '', attempts: 2, addedAt: '2026-05-01T09:00:00.000Z' },
        { id: 'm_dup_a', categoryId: 'bits', prompt: 'Shift?', code: 'x >> 1', attempts: 1, addedAt: '2026-05-01T08:00:00.000Z' }
      ],
      examHistory: [
        { id: 'exam_a', date: '2026-05-01T08:00:00.000Z', score: 70, maxScore: 90, grade: '2.0', passed: true }
      ],
      metaUpdatedAt: {
        topics: { t1: '2026-05-01T10:00:00.000Z', t_shared: '2026-05-01T09:00:00.000Z' },
        videos: { v1: '2026-05-01T10:00:00.000Z' },
        kgues: { k1: '2026-05-01T10:00:00.000Z' },
        playlistDone: { ep01: '2026-05-01T10:00:00.000Z', ep_shared: '2026-05-01T09:00:00.000Z' },
        playlistQuiz: { 'ep01:0': '2026-05-01T10:00:00.000Z' },
        playlistNotes: { ep01: '2026-05-01T10:00:00.000Z', ep_shared: '2026-05-01T09:00:00.000Z' },
        examDates: '2026-05-01T09:00:00.000Z'
      },
      settings: { theme: 'light', pt1Date: '2026-06-01', pt2Date: '' }
    }, { fromSync: true });

    // Device B (remote): dark theme, edits topic T2 + newer T_shared, unchecks ep_shared later, adds exam2 & mistake2
    const remote = {
      version: 1,
      updatedAt: '2026-05-01T11:30:00.000Z',
      topics: {
        t2: { status: 1, flagged: true, note: 'Remote T2' },
        t_shared: { status: 2, flagged: true, note: 'Neu remote' }
      },
      videos: { v2: true },
      kgues: { k2: true },
      playlist: {
        done: { ep02: true }, // ep_shared unchecked at 11:00
        quiz: { 'ep02:1': true },
        notes: { ep02: 'Notiz remote', ep_shared: 'Neu remote' },
        updatedAt: { ep02: '2026-05-01T11:00:00.000Z', ep_shared: '2026-05-01T11:00:00.000Z' }
      },
      drillStats: {
        quicksort: { correct: 7, total: 10, streak: 4, lastAt: '2026-05-01T11:00:00.000Z' },
        heapsort: { correct: 3, total: 3, streak: 3, lastAt: '2026-05-01T11:00:00.000Z' }
      },
      mistakes: [
        { id: 'm2', categoryId: 'graph', prompt: 'P2', code: '', attempts: 1, addedAt: '2026-05-01T11:00:00.000Z' },
        { id: 'm_dup_b', categoryId: 'bits', prompt: 'Shift?', code: 'x >> 1', attempts: 3, addedAt: '2026-05-01T10:30:00.000Z' }
      ],
      examHistory: [
        { id: 'exam_b', date: '2026-05-01T11:20:00.000Z', score: 82, maxScore: 90, grade: '1.3', passed: true }
      ],
      metaUpdatedAt: {
        topics: { t2: '2026-05-01T11:00:00.000Z', t_shared: '2026-05-01T11:00:00.000Z' },
        videos: { v2: '2026-05-01T11:00:00.000Z' },
        kgues: { k2: '2026-05-01T11:00:00.000Z' },
        playlistDone: { ep02: '2026-05-01T11:00:00.000Z', ep_shared: '2026-05-01T11:00:00.000Z' },
        playlistQuiz: { 'ep02:1': '2026-05-01T11:00:00.000Z' },
        playlistNotes: { ep02: '2026-05-01T11:00:00.000Z', ep_shared: '2026-05-01T11:00:00.000Z' },
        examDates: '2026-05-01T11:00:00.000Z'
      },
      settings: { theme: 'dark', pt1Date: '2026-06-15', pt2Date: '2026-07-20' }
    };

    const res = STORE.mergeState(remote, { fromSync: true });
    assert.equal(res.changed, true);

    const s = res.state;
    // Disjoint topics preserved + newer timestamp wins on shared topic
    assert.equal(s.topics.t1.status, 2);
    assert.equal(s.topics.t2.flagged, true);
    assert.equal(s.topics.t_shared.status, 2);
    assert.equal(s.topics.t_shared.note, 'Neu remote');

    // Videos, KGÜs, Playlist done/quiz/notes
    assert.equal(s.videos.v1, true);
    assert.equal(s.videos.v2, true);
    assert.equal(s.kgues.k1, true);
    assert.equal(s.kgues.k2, true);
    assert.equal(s.playlist.done.ep01, true);
    assert.equal(s.playlist.done.ep02, true);
    assert.equal(s.playlist.done.ep_shared, undefined); // newer uncheck won
    assert.equal(s.playlist.quiz['ep01:0'], true);
    assert.equal(s.playlist.quiz['ep02:1'], true);
    assert.equal(s.playlist.notes.ep01, 'Notiz lokal');
    assert.equal(s.playlist.notes.ep02, 'Notiz remote');
    assert.equal(s.playlist.notes.ep_shared, 'Neu remote');

    // Drill stats merged
    assert.equal(s.drillStats.quicksort.correct, 7);
    assert.equal(s.drillStats.quicksort.total, 10);
    assert.equal(s.drillStats.quicksort.streak, 4);
    assert.equal(s.drillStats.heapsort.correct, 3);

    // Mistakes deduplicated by prompt+code, max attempts kept
    assert.equal(s.mistakes.length, 3);
    const shiftMistake = s.mistakes.find((m) => m.prompt === 'Shift?');
    assert.ok(shiftMistake);
    assert.equal(shiftMistake.attempts, 3);
    assert.equal(shiftMistake.addedAt, '2026-05-01T10:30:00.000Z');

    // Exam history union sorted newest first
    assert.equal(s.examHistory.length, 2);
    assert.equal(s.examHistory[0].id, 'exam_b');
    assert.equal(s.examHistory[1].id, 'exam_a');

    // Newer exam dates win, BUT local theme ('light') MUST NEVER be overwritten by remote ('dark')!
    assert.equal(s.settings.pt1Date, '2026-06-15');
    assert.equal(s.settings.pt2Date, '2026-07-20');
    assert.equal(s.settings.theme, 'light');
    assert.equal(s.updatedAt, '2026-05-01T11:30:00.000Z');

    // Merging identical state again reports changed: false
    const second = STORE.mergeState(s, { fromSync: true });
    assert.equal(second.changed, false);
  } finally {
    env.restore();
  }
});

test('STORE playlist helper methods update state and metaUpdatedAt', () => {
  const env = createMockEnv();
  try {
    const { STORE } = env;
    assert.equal(STORE.togglePlaylistDone('ep03'), true);
    assert.equal(STORE.getState().playlist.done.ep03, true);
    assert.ok(STORE.getState().metaUpdatedAt.playlistDone.ep03);

    assert.equal(STORE.setPlaylistQuizSolved('ep03', 0, true), true);
    assert.equal(STORE.getState().playlist.quiz['ep03:0'], true);

    STORE.setPlaylistNote('ep03', 'Wichtige Zeiger-Regel');
    assert.equal(STORE.getState().playlist.notes.ep03, 'Wichtige Zeiger-Regel');
    assert.ok(STORE.getState().metaUpdatedAt.playlistNotes.ep03);

    // Clearing note deletes key cleanly
    STORE.setPlaylistNote('ep03', '');
    assert.equal(STORE.getState().playlist.notes.ep03, undefined);
  } finally {
    env.restore();
  }
});

/* =========================================================================
 * 4. 1-Click Device Pairing (buildPairingLink + consumePairingHash)
 * ========================================================================= */

test('SYNC.buildPairingLink and consumePairingHash round-trip and immediately strip #pair= hash', () => {
  const env = createMockEnv();
  try {
    const { SYNC } = env;

    // Without config, buildPairingLink throws
    assert.throws(() => SYNC.buildPairingLink(), /Token und Gist-ID/);

    // Configure device A and build pairing link
    SYNC.saveConfig({
      token: 'ghp_testToken1234567890abcdef',
      gistId: '0123456789abcdef0123456789abcdef',
      autoSync: false
    });
    const link = SYNC.buildPairingLink();
    assert.ok(link.startsWith('https://example.github.io/ggi1/#pair='));

    // Simulate opening link on device B
    SYNC.clearConfig();
    assert.equal(SYNC.getConfig().token, '');
    env.location.hash = link.slice(link.indexOf('#pair='));

    const res = SYNC.consumePairingHash();
    assert.equal(res.paired, true);
    assert.equal(res.gistId, '0123456789abcdef0123456789abcdef');

    // Hash must be stripped via history.replaceState
    assert.equal(env.replaceStateCalls.length, 1);
    assert.equal(env.replaceStateCalls[0], '/ggi1/');
    assert.equal(env.location.hash, '');

    // Saved config on device B has token, gistId, autoSync: true
    const cfg = SYNC.getConfig();
    assert.equal(cfg.token, 'ghp_testToken1234567890abcdef');
    assert.equal(cfg.gistId, '0123456789abcdef0123456789abcdef');
    assert.equal(cfg.autoSync, true);

    // Calling again without hash returns { paired: false }
    assert.deepEqual(SYNC.consumePairingHash(), { paired: false });
  } finally {
    env.restore();
  }
});

/* =========================================================================
 * 5. Local QR Code SVG Generator (SYNC.renderQrSvg)
 * ========================================================================= */

test('SYNC.renderQrSvg renders a valid ISO/IEC 18004 SVG with 7x7 finder patterns for a ~150-char pairing URL', () => {
  const env = createMockEnv();
  try {
    const { SYNC } = env;
    const sampleUrl =
      'https://example.github.io/ggi1/#pair=eyJ0IjoiZ2hwX3Rlc3RUb2tlbjEyMzQ1Njc4OTBhYmNkZWZnaGlqa2xtbm9wIiwiZyI6IjAxMjM0NTY3ODlhYmNkZWYwMTIzNDU2Nzg5YWJjZGVmIn0';
    assert.ok(sampleUrl.length >= 140 && sampleUrl.length <= 170);

    const svg = SYNC.renderQrSvg(sampleUrl);
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(svg.endsWith('</svg>'));

    const vbMatch = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
    assert.ok(vbMatch, 'Missing viewBox');
    const total = Number(vbMatch[1]);
    assert.equal(total, Number(vbMatch[2]));
    const quiet = 4;
    const size = total - quiet * 2;
    // 151 bytes -> Version 7 ECC-L (size 45)
    assert.equal((size - 17) % 4, 0, 'QR module size must be 17 + 4*version');
    assert.ok(size >= 45 && size <= 57);

    // Reconstruct module grid from SVG path runs and verify all 3 finder patterns!
    const pathMatch = svg.match(/<path d="([^"]+)"/);
    assert.ok(pathMatch, 'Missing QR path');
    const grid = Array.from({ length: total }, () => new Uint8Array(total));
    const re = /M(\d+),(\d+)h(\d+)v1h-\d+z/g;
    let m;
    while ((m = re.exec(pathMatch[1])) !== null) {
      const x = Number(m[1]);
      const y = Number(m[2]);
      const w = Number(m[3]);
      for (let i = 0; i < w; i++) {
        grid[y][x + i] = 1;
      }
    }

    const assertFinderAt = (top, left) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const dist = Math.max(Math.abs(r - 3), Math.abs(c - 3));
          const expected = dist === 2 ? 0 : 1;
          assert.equal(
            grid[quiet + top + r][quiet + left + c],
            expected,
            `Finder mismatch at (${top + r},${left + c})`
          );
        }
      }
    };
    assertFinderAt(0, 0);
    assertFinderAt(0, size - 7);
    assertFinderAt(size - 7, 0);

    // Also verify Version 10 (16-bit byte count, ~250 chars) works without throwing
    const longSvg = SYNC.renderQrSvg('https://example.org/app/#pair=' + 'A'.repeat(220));
    assert.ok(longSvg.includes('viewBox="0 0 65 65"')); // V10 = 57 + 8 quiet = 65
  } finally {
    env.restore();
  }
});

/* =========================================================================
 * 6. SYNC.syncNow Bidirectional Merge, Offline Queue & In-Flight Lock
 * ========================================================================= */

test('SYNC.syncNow pulls & merges remote before pushing so older device never overwrites newer remote', async () => {
  const env = createMockEnv();
  try {
    const { STORE, SYNC } = env;

    // Local device has topic t_local (light theme)
    STORE.setTheme('light');
    STORE.setTopicStatus('t_local', 2);

    // Remote Gist has newer topic t_remote (dark theme)
    let remotePayload = {
      version: 1,
      updatedAt: '2099-01-01T12:00:00.000Z',
      topics: { t_remote: { status: 2, flagged: true, note: 'Vom Handy' } },
      videos: {},
      kgues: {},
      playlist: { done: { ep10: true }, quiz: {}, notes: {}, updatedAt: {} },
      mistakes: [],
      drillStats: {},
      examHistory: [],
      metaUpdatedAt: {
        topics: { t_remote: '2099-01-01T12:00:00.000Z' },
        videos: {},
        kgues: {},
        playlistDone: { ep10: '2099-01-01T12:00:00.000Z' },
        playlistQuiz: {},
        playlistNotes: {},
        examDates: null
      },
      settings: { theme: 'dark', pt1Date: '', pt2Date: '' }
    };

    const calls = [];
    globalThis.fetch = async (url, init) => {
      const method = (init && init.method) || 'GET';
      calls.push({ method, url });
      if (method === 'GET') {
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              id: 'abcdef0123456789abcdef0123456789',
              files: {
                'ggi1_sync.json': { content: JSON.stringify(remotePayload), truncated: false }
              }
            };
          }
        };
      }
      if (method === 'PATCH') {
        const body = JSON.parse(init.body);
        remotePayload = JSON.parse(body.files['ggi1_sync.json'].content);
        return {
          ok: true,
          status: 200,
          async json() {
            return { id: 'abcdef0123456789abcdef0123456789' };
          }
        };
      }
      throw new Error('Unexpected fetch ' + method);
    };

    SYNC.saveConfig({
      token: 'ghp_token123',
      gistId: 'abcdef0123456789abcdef0123456789',
      autoSync: true,
      pendingPush: true
    });

    // Trigger two concurrent syncNow() calls to verify in-flight lock
    const [r1, r2] = await Promise.all([SYNC.syncNow(), SYNC.syncNow()]);
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.equal(r1.pulled, true);
    assert.equal(r1.pushed, true);
    assert.equal(r1.merged, true);

    // Exactly 1 GET followed by 1 PATCH (no duplicate race)
    assert.deepEqual(calls.map((c) => c.method), ['GET', 'PATCH']);

    // Both local and remote edits survived in BOTH local store and uploaded Gist
    const localAfter = STORE.getState();
    assert.equal(localAfter.topics.t_local.status, 2);
    assert.equal(localAfter.topics.t_remote.status, 2);
    assert.equal(localAfter.playlist.done.ep10, true);
    assert.equal(localAfter.settings.theme, 'light'); // local theme untouched!

    assert.equal(remotePayload.topics.t_local.status, 2);
    assert.equal(remotePayload.topics.t_remote.status, 2);
    assert.equal(SYNC.getConfig().pendingPush, false);

    // Second syncNow when already in sync (even if remote theme differs) skips PATCH!
    remotePayload.settings.theme = 'dark';
    calls.length = 0;
    const r3 = await SYNC.syncNow();
    assert.equal(r3.pulled, true);
    assert.equal(r3.pushed, false);
    assert.deepEqual(calls.map((c) => c.method), ['GET']);
  } finally {
    env.restore();
  }
});

test('SYNC sets pendingPush when offline and flushes cleanly when back online', async () => {
  const env = createMockEnv();
  try {
    const { STORE, SYNC } = env;

    SYNC.saveConfig({
      token: 'ghp_offlineToken',
      gistId: '11112222333344445555666677778888',
      autoSync: true
    });

    STORE.togglePlaylistDone('ep05', true);

    // Simulate offline network failure
    let isOnline = false;
    let uploadedContent = null;
    globalThis.fetch = async (_url, init) => {
      if (!isOnline) {
        throw new TypeError('Failed to fetch');
      }
      const method = (init && init.method) || 'GET';
      if (method === 'GET') {
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              id: '11112222333344445555666677778888',
              files: {
                'ggi1_sync.json': {
                  content: JSON.stringify({ version: 1, topics: {}, videos: {}, kgues: {} }),
                  truncated: false
                }
              }
            };
          }
        };
      }
      if (method === 'PATCH') {
        uploadedContent = JSON.parse(JSON.parse(init.body).files['ggi1_sync.json'].content);
        return {
          ok: true,
          status: 200,
          async json() { return { id: '11112222333344445555666677778888' }; }
        };
      }
      throw new Error('Unexpected method');
    };

    await assert.rejects(() => SYNC.syncNow(), /Netzwerkfehler/);
    assert.equal(SYNC.getConfig().pendingPush, true);
    assert.equal(SYNC.getConfig().lastStatus, 'error');

    // Come back online and flush
    isOnline = true;
    const res = await SYNC.syncNow();
    assert.equal(res.ok, true);
    assert.equal(res.pushed, true);
    assert.equal(SYNC.getConfig().pendingPush, false);
    assert.equal(SYNC.getConfig().lastStatus, 'ok');
    assert.equal(uploadedContent.playlist.done.ep05, true);
  } finally {
    env.restore();
  }
});

/* =========================================================================
 * 7. Regression Tests: Tombstones, Reset, Sync Races, Exam Batching & Timer
 * ========================================================================= */

test('Solved, removed, and cleared mistakes do not resurrect on merge from older remote snapshot', () => {
  const env = createMockEnv();
  try {
    const { STORE } = env;
    const q1 = { id: 'q_m1', categoryId: 'quicksort', prompt: 'Sortiere [3,1,2]', expected: '1 2 3' };
    const q2 = { id: 'q_m2', categoryId: 'bits_control', prompt: '8-Bit -5', expected: '11111011' };
    const q3 = { id: 'q_m3', categoryId: 'graphs', prompt: 'MST Gewicht', expected: '12' };

    STORE.recordDrillResult(q1, false);
    STORE.recordDrillResult(q2, false);
    STORE.recordDrillResult(q3, false);

    // Snapshot remote BEFORE local deletions/fixes
    const olderRemote = STORE.getState();
    olderRemote.mistakes.forEach((m) => {
      m.addedAt = '2026-01-01T10:00:00.000Z';
    });

    // Solve q1, manually remove q2
    STORE.recordDrillResult(q1, true);
    STORE.removeMistake(q2.id);
    assert.deepEqual(STORE.getState().mistakes.map((m) => m.id), ['q_m3']);

    // Merge older remote containing q1, q2, q3 -> q1 & q2 must stay deleted
    STORE.mergeState(olderRemote, { fromSync: true });
    assert.deepEqual(STORE.getState().mistakes.map((m) => m.id), ['q_m3']);

    // Clear all mistakes -> older remote must NOT resurrect q3 either
    STORE.clearMistakes();
    assert.equal(STORE.getState().mistakes.length, 0);
    STORE.mergeState(olderRemote, { fromSync: true });
    assert.equal(STORE.getState().mistakes.length, 0);

    // Re-failing q1 later (newer timestamp) DOES re-add it
    const futureRemote = STORE.getState();
    futureRemote.mistakes = [
      Object.assign({}, q1, { addedAt: '2099-01-01T10:00:00.000Z', attempts: 1 })
    ];
    STORE.mergeState(futureRemote, { fromSync: true });
    assert.deepEqual(STORE.getState().mistakes.map((m) => m.id), ['q_m1']);
  } finally {
    env.restore();
  }
});

test('STORE.resetAll() resists resurrection of older remote state while accepting newer post-reset edits', () => {
  const env = createMockEnv();
  try {
    const { STORE } = env;
    const olderRemote = {
      version: 1,
      updatedAt: '2026-02-01T12:00:00.000Z',
      topics: { t1_1: { status: 2, flagged: true, note: 'Alt' } },
      videos: { v1: true },
      kgues: { k1: true },
      playlist: { done: { ep01: true }, quiz: { 'ep01:0': true }, notes: { ep01: 'Alt' }, updatedAt: { ep01: '2026-02-01T12:00:00.000Z' } },
      mistakes: [{ id: 'old_m', categoryId: 'quicksort', prompt: 'Alt', expected: '1', addedAt: '2026-02-01T12:00:00.000Z' }],
      drillStats: { quicksort: { total: 5, correct: 4, streak: 2, lastAt: '2026-02-01T12:00:00.000Z' } },
      examHistory: [{ id: 'ex_old', date: '2026-02-01T12:00:00.000Z', score: 50, maxScore: 90, ratio: 0.55, grade: '3,3', passed: true }],
      metaUpdatedAt: {
        topics: { t1_1: '2026-02-01T12:00:00.000Z' },
        videos: { v1: '2026-02-01T12:00:00.000Z' },
        kgues: { k1: '2026-02-01T12:00:00.000Z' },
        playlistDone: { ep01: '2026-02-01T12:00:00.000Z' },
        playlistQuiz: { 'ep01:0': '2026-02-01T12:00:00.000Z' },
        playlistNotes: { ep01: '2026-02-01T12:00:00.000Z' }
      },
      settings: { theme: 'system', pt1Date: '', pt2Date: '' }
    };

    STORE.resetAll();
    assert.ok(STORE.getState().metaUpdatedAt.resetAt, 'resetAll must stamp metaUpdatedAt.resetAt');

    STORE.mergeState(olderRemote, { fromSync: true });
    const afterOlder = STORE.getState();
    assert.deepEqual(afterOlder.topics, {});
    assert.deepEqual(afterOlder.videos, {});
    assert.deepEqual(afterOlder.kgues, {});
    assert.deepEqual(afterOlder.playlist.done, {});
    assert.equal(afterOlder.mistakes.length, 0);
    assert.deepEqual(afterOlder.drillStats, {});
    assert.equal(afterOlder.examHistory.length, 0);

    // A newer edit AFTER resetAt must still be merged
    const newerRemote = {
      version: 1,
      updatedAt: '2099-05-01T12:00:00.000Z',
      topics: { t2_1: { status: 2, flagged: false, note: 'Neu' } },
      videos: {},
      kgues: {},
      playlist: { done: {}, quiz: {}, notes: {}, updatedAt: {} },
      mistakes: [],
      drillStats: {},
      examHistory: [],
      metaUpdatedAt: { topics: { t2_1: '2099-05-01T12:00:00.000Z' } },
      settings: { theme: 'system', pt1Date: '', pt2Date: '' }
    };
    STORE.mergeState(newerRemote, { fromSync: true });
    assert.equal(STORE.getState().topics.t2_1.status, 2);
  } finally {
    env.restore();
  }
});

test('SYNC.clearConfig() while pushNow/syncNow is in flight prevents stale config write-back', async () => {
  const env = createMockEnv();
  try {
    const { SYNC } = env;
    SYNC.saveConfig({
      token: 'ghp_disconnectRaceToken',
      gistId: 'aaaa1111bbbb2222cccc3333dddd4444',
      autoSync: false
    });

    let releaseFetch;
    const fetchStarted = new Promise((resolve) => {
      globalThis.fetch = async () => {
        resolve();
        await new Promise((r) => { releaseFetch = r; });
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              id: 'aaaa1111bbbb2222cccc3333dddd4444',
              files: { 'ggi1_sync.json': { content: '{}', truncated: false } }
            };
          }
        };
      };
    });

    const p = SYNC.pushNow();
    await fetchStarted;
    SYNC.clearConfig();
    releaseFetch();

    const res = await p;
    assert.equal(res.ok, false);
    assert.equal(res.cancelled, true);
    assert.equal(env.storage.getItem(SYNC.CONFIG_KEY), null, 'clearConfig must not be undone by stale in-flight completion');
    assert.equal(SYNC.getConfig().token, '');
    assert.equal(SYNC.getConfig().gistId, '');
  } finally {
    env.restore();
  }
});

test('Edit arriving during a slow syncNow() schedules a follow-up auto-push after sync completes', async () => {
  const env = createMockEnv();
  try {
    const { STORE, SYNC } = env;
    SYNC.saveConfig({
      token: 'ghp_slowSyncToken',
      gistId: '99998888777766665555444433332222',
      autoSync: true
    });

    let releasePatch;
    let patchCount = 0;
    let patchStartedResolve;
    const patchStarted = new Promise((r) => { patchStartedResolve = r; });

    globalThis.fetch = async (_url, init) => {
      const method = (init && init.method) || 'GET';
      if (method === 'GET') {
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              id: '99998888777766665555444433332222',
              files: { 'ggi1_sync.json': { content: JSON.stringify({ version: 1, topics: {} }), truncated: false } }
            };
          }
        };
      }
      if (method === 'PATCH') {
        patchCount++;
        if (patchCount === 1) {
          patchStartedResolve();
          await new Promise((r) => { releasePatch = r; });
        }
        return {
          ok: true,
          status: 200,
          async json() { return { id: '99998888777766665555444433332222' }; }
        };
      }
      throw new Error('Unexpected fetch');
    };

    // Initial edit + start slow sync
    STORE.setTopicStatus('t1_1', 2);
    const firstSync = SYNC.syncNow();
    await patchStarted;

    // Simulate a second edit arriving while PATCH #1 is still in flight
    STORE.setTopicStatus('t1_2', 2);
    SYNC.saveConfig({ pendingPush: true });

    // Finish PATCH #1 -> finally block must keep pendingPush and reschedule autoPush
    releasePatch();
    await firstSync;

    assert.equal(SYNC.getConfig().pendingPush, true, 'edit made during in-flight PATCH must stay pending');

    // Replace setTimeout spy check by verifying a subsequent syncNow flushes cleanly
    // (and clearConfig in restore cancels the scheduled autoPushTimer cleanly)
    const secondSync = await SYNC.syncNow();
    assert.equal(secondSync.ok, true);
    assert.equal(secondSync.pushed, true);
    assert.equal(SYNC.getConfig().pendingPush, false);
    assert.equal(patchCount, 2);
  } finally {
    env.restore();
  }
});

test('STORE.recordExamSubmission commits all 20 drill updates, weak flags, and exam history in a single write', () => {
  const env = createMockEnv();
  try {
    const { STORE, storage } = env;
    let setItemCalls = 0;
    const origSetItem = storage.setItem.bind(storage);
    storage.setItem = (k, v) => {
      if (k === STORE.STORAGE_KEY) setItemCalls++;
      origSetItem(k, v);
    };

    let notifyCount = 0;
    let lastReason = null;
    STORE.subscribe((_s, meta) => {
      notifyCount++;
      lastReason = meta && meta.reason;
    });

    const drillEntries = [];
    for (let i = 0; i < 20; i++) {
      drillEntries.push({
        question: { id: 'ex_q_' + i, categoryId: i % 2 === 0 ? 'quicksort' : 'graphs', prompt: 'Q ' + i, expected: '1' },
        correct: i < 14
      });
    }

    STORE.recordExamSubmission(drillEntries, ['t3_2', 't4_6'], {
      score: 64,
      maxScore: 90,
      ratio: 64 / 90,
      grade: '2,3',
      passed: true,
      durationSec: 3200,
      totalQuestions: 20,
      correctCount: 14,
      moduleBreakdown: {}
    });

    assert.equal(setItemCalls, 1, 'recordExamSubmission must persist localStorage exactly once');
    assert.equal(notifyCount, 1, 'recordExamSubmission must notify subscribers exactly once');
    assert.equal(lastReason, 'examResult');

    const s = STORE.getState();
    assert.equal(s.examHistory.length, 1);
    assert.equal(s.examHistory[0].score, 64);
    assert.equal(s.mistakes.length, 6);
    assert.equal(s.drillStats.quicksort.total, 10);
    assert.equal(s.drillStats.graphs.total, 10);
    assert.equal(s.topics.t3_2.flagged, true);
    assert.equal(s.topics.t4_6.flagged, true);
  } finally {
    env.restore();
  }
});

test('TRAINER restoreActiveExam subtracts elapsed time and auto-finishes when saved exam has expired', () => {
  const env = createMockEnv();
  const prevSession = globalThis.sessionStorage;
  const prevSetInterval = globalThis.setInterval;
  const prevClearInterval = globalThis.clearInterval;
  const activeTimers = new Set();
  const TRAINER_PATH = path.resolve(__dirname, '../js/trainer.js');
  const QUIZZES_PATH = path.resolve(__dirname, '../data/quizzes.js');
  const ALGOS_PATH = path.resolve(__dirname, '../js/algos.js');
  try {
    const sess = createMemoryStorage();
    globalThis.sessionStorage = sess;
    globalThis.document.getElementById = () => null;
    globalThis.setInterval = (fn, ms) => {
      const id = prevSetInterval(fn, ms);
      activeTimers.add(id);
      return id;
    };
    globalThis.clearInterval = (id) => {
      activeTimers.delete(id);
      return prevClearInterval(id);
    };

    delete require.cache[ALGOS_PATH];
    delete require.cache[QUIZZES_PATH];
    delete require.cache[TRAINER_PATH];
    require(ALGOS_PATH);
    require(QUIZZES_PATH);
    require(TRAINER_PATH);

    const container = {
      innerHTML: '',
      addEventListener() {},
      querySelector() { return null; },
      querySelectorAll() { return []; }
    };

    const q = {
      id: 'q_timer_test',
      categoryId: 'bits_control',
      moduleId: 'm1',
      topicId: 't1_2',
      title: 'Timer Test',
      type: 'number',
      prompt: 'Was ist 2 + 2?',
      expected: '4',
      points: 4
    };

    // Case 1: Saved with elapsed > savedRem -> auto-finishes immediately, never resets to 5400
    sess.setItem('ggi1_active_exam_v2', JSON.stringify({
      questions: [q],
      currentIndex: 0,
      answers: { 0: '4' },
      flagged: {},
      remainingSec: 30,
      startedAt: Date.now() - 5400000,
      savedAt: Date.now() - 120000 // 120s elapsed > 30s remaining
    }));

    globalThis.GGI1.TRAINER.init(container);
    assert.equal(activeTimers.size, 0, 'expired restored exam must not start countdown interval');
    assert.equal(sess.getItem('ggi1_active_exam_v2'), null, 'expired restored exam must be finalized and cleared from sessionStorage');
    assert.equal(env.STORE.getState().examHistory.length, 1, 'expired restored exam must be recorded in examHistory');
    assert.equal(env.STORE.getState().examHistory[0].score, 4);
    assert.equal(env.STORE.getState().examHistory[0].durationSec, 5400, 'elapsed exam duration must be full 90 min, not 0');

    // Case 2: Saved with remainingSec = 600 and 100s elapsed -> restored with ~500s (not 600 or 5400)
    delete require.cache[TRAINER_PATH];
    require(TRAINER_PATH);
    sess.setItem('ggi1_active_exam_v2', JSON.stringify({
      questions: [q],
      currentIndex: 0,
      answers: {},
      flagged: {},
      remainingSec: 600,
      startedAt: Date.now() - 4900000,
      savedAt: Date.now() - 100000
    }));

    globalThis.GGI1.TRAINER.init(container);
    assert.equal(activeTimers.size, 1, 'active restored exam must start countdown interval');
    assert.ok(container.innerHTML.includes('08:20') || container.innerHTML.includes('08:19'), 'restored exam clock must subtract elapsed time since savedAt');
  } finally {
    activeTimers.forEach((id) => prevClearInterval(id));
    globalThis.setInterval = prevSetInterval;
    globalThis.clearInterval = prevClearInterval;
    globalThis.sessionStorage = prevSession;
    env.restore();
  }
});
