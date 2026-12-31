(function (global) {
  'use strict';

  const GGI1 = (global.GGI1 = global.GGI1 || {});

  const VIEW_TITLES = {
    overview: 'Übersicht',
    course: 'Video-Kurs',
    syllabus: 'Lernplan',
    lab: 'Algorithmen-Labor',
    trainer: 'Dynexite-Trainer'
  };

  const uiState = {
    activeView: 'overview',

    // Video-Kurs state
    courseBlock: 'all',
    courseEpId: null,
    courseVideoIdx: Object.create(null),
    courseSubTab: 'script', // 'script' | 'quiz' | 'notes'
    courseQuizDraft: Object.create(null), // key "epId:qIdx" -> { userAnswer, selectedIdx, result }

    // Syllabus state (3-way segmented: topics | kgue | reference)
    sylSegment: 'topics',
    sylModule: 'all',
    sylMastery: 'all', // 'all' | '0' | '1' | '2' | 'flagged'
    sylQuery: '',
    sylOpenNotes: new Set(),
    sylHighlightedTopic: null,
    sylHighlightTimer: null,

    // Reference sub-state (inside Lernplan 3rd segment)
    refTab: 'traps', // 'traps' | 'matrix'
    trapModule: 'all',
    trapSeverity: 'all', // 'all' | 'kritisch'
    matrixCategory: 'all',
    matrixLearnMode: false,
    matrixRevealed: new Set(),

    // Focus Timer state
    timerMinutes: 25,
    timerRemainingSec: 25 * 60,
    timerRunning: false,
    timerInterval: null,

    // Sync dialog state
    syncConfirmReset: false,
    syncBusy: false,
    syncShowQr: false,
    syncImportText: ''
  };

  const noteDebounceTimers = Object.create(null);
  let skipNextCourseRerender = false;

  /* =========================================================================
   * Helpers: Dates, Formatting, Metrics, Playlist Lookup, Toasts, Sound
   * ========================================================================= */

  function daysUntil(isoDate) {
    if (!isoDate) return null;
    const parts = String(isoDate).split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    const now = new Date();
    const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const targetUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
    return Math.ceil((targetUtc - todayUtc) / 86400000);
  }

  function formatInlineCode(str) {
    return GGI1.UI.formatInlineCode(str);
  }

  function getAllTopics() {
    const syl = GGI1.SYLLABUS;
    if (!syl || !Array.isArray(syl.modules)) return [];
    const list = [];
    syl.modules.forEach((mod) => {
      (mod.topics || []).forEach((t) => list.push(t));
    });
    return list;
  }

  function getTopicById(topicId) {
    const all = getAllTopics();
    return all.find((t) => t.id === topicId) || null;
  }

  function getTopicRecord(storeState, topicId) {
    const raw = storeState && storeState.topics ? storeState.topics[topicId] : null;
    return {
      status: raw ? Number(raw.status) || 0 : 0,
      flagged: Boolean(raw && raw.flagged),
      note: raw && typeof raw.note === 'string' ? raw.note : ''
    };
  }

  function getPlaylistBlocks() {
    return GGI1.PLAYLIST && Array.isArray(GGI1.PLAYLIST.BLOCKS) ? GGI1.PLAYLIST.BLOCKS : [];
  }

  function getPlaylistEpisodes() {
    return GGI1.PLAYLIST && Array.isArray(GGI1.PLAYLIST.EPISODES) ? GGI1.PLAYLIST.EPISODES : [];
  }

  function getEpisodesForTopic(topicId) {
    return getPlaylistEpisodes().filter(
      (ep) => Array.isArray(ep.topicIds) && ep.topicIds.indexOf(topicId) !== -1
    );
  }

  function getVideoId(videoObj) {
    if (!videoObj) return '';
    return String(videoObj.vid || videoObj.videoId || videoObj.id || '').trim();
  }

  function formatExamPoints(val) {
    if (val === null || val === undefined || val === '') return '';
    if (typeof val === 'number') return '~' + val + ' P.';
    return String(val);
  }

  function getVideoLabel(videoObj, index) {
    if (!videoObj) return 'Quelle ' + (index + 1);
    const lang = videoObj.lang ? String(videoObj.lang).toUpperCase() : '';
    if (videoObj.label) {
      const lbl = String(videoObj.label);
      return lang && !lbl.toUpperCase().startsWith(lang) ? lang + ' · ' + lbl : lbl;
    }
    const parts = [];
    if (lang) parts.push(lang);
    if (videoObj.channel) parts.push(String(videoObj.channel));
    else if (videoObj.title) parts.push(String(videoObj.title));
    return parts.length ? parts.join(' · ') : 'Quelle ' + (index + 1);
  }

  function normalizeCourseQuestion(q, epId, qIdx) {
    const type = q.type || (Array.isArray(q.options) ? 'mc' : 'text');
    const prompt = q.prompt || q.q || q.question || '';
    const explanation = q.explanation || q.explain || '';
    let expected = q.expected;
    let expectedIndex = q.expectedIndex;
    if (type === 'mc' && Array.isArray(q.options)) {
      if (typeof expectedIndex !== 'number' && typeof q.answer === 'number') {
        expectedIndex = q.answer;
      }
      if (expected === undefined) {
        if (typeof expectedIndex === 'number' && q.options[expectedIndex] !== undefined) {
          expected = q.options[expectedIndex];
        } else if (typeof q.answer === 'string') {
          expected = q.answer;
        }
      }
    } else if (expected === undefined && q.answer !== undefined) {
      expected = String(q.answer);
    }
    return Object.assign({}, q, {
      id: q.id || epId + '_q' + qIdx,
      type,
      prompt,
      explanation,
      expected,
      expectedIndex
    });
  }

  function computeReadiness(storeState) {
    const syl = GGI1.SYLLABUS;
    const modules = syl && Array.isArray(syl.modules) ? syl.modules : [];
    let total = 0;
    let s0 = 0;
    let s1 = 0;
    let s2 = 0;
    let flaggedCount = 0;
    let videosTotal = 0;
    let videosWatched = 0;
    const seenVideos = new Set();

    const perModule = modules.map((mod) => {
      let m0 = 0;
      let m1 = 0;
      let m2 = 0;
      let mFlag = 0;
      const topics = mod.topics || [];
      topics.forEach((t) => {
        const rec = getTopicRecord(storeState, t.id);
        total++;
        if (rec.status === 2) {
          s2++;
          m2++;
        } else if (rec.status === 1) {
          s1++;
          m1++;
        } else {
          s0++;
          m0++;
        }
        if (rec.flagged) {
          flaggedCount++;
          mFlag++;
        }
        (t.videos || []).forEach((v) => {
          if (!seenVideos.has(v.id)) {
            seenVideos.add(v.id);
            videosTotal++;
            if (storeState.videos && storeState.videos[v.id]) {
              videosWatched++;
            }
          }
        });
      });
      const mTotal = topics.length;
      const pct = mTotal > 0 ? Math.round(((m2 + m1 * 0.5) / mTotal) * 100) : 0;
      return { module: mod, total: mTotal, s0: m0, s1: m1, s2: m2, flagged: mFlag, pct };
    });

    const kgues = syl && Array.isArray(syl.kgues) ? syl.kgues : [];
    const kgueAvailable = kgues.filter((k) => k.status === 'available').length;
    const kgueDone = kgues.filter((k) => storeState.kgues && storeState.kgues[k.id]).length;

    const episodes = getPlaylistEpisodes();
    const plDoneMap = (storeState.playlist && storeState.playlist.done) || {};
    const epTotal = episodes.length;
    const epDone = episodes.filter((ep) => Boolean(plDoneMap[ep.id])).length;
    const epPct = epTotal > 0 ? Math.round((epDone / epTotal) * 100) : 0;

    const drillStats = storeState.drillStats || {};
    let drillTotal = 0;
    let drillCorrect = 0;
    Object.keys(drillStats).forEach((k) => {
      drillTotal += drillStats[k].total || 0;
      drillCorrect += drillStats[k].correct || 0;
    });
    const drillRatio = drillTotal > 0 ? drillCorrect / drillTotal : 0;

    const topicRatio = total > 0 ? (s2 + s1 * 0.5) / total : 0;
    const courseRatio = epTotal > 0 ? epDone / epTotal : 0;
    const kgueRatio = kgueAvailable > 0 ? kgueDone / kgueAvailable : 0;

    // Unified readiness: Topics (45%) + Video-Kurs (30%) + KGÜ (15%) + Drill (10%)
    const weighted =
      epTotal > 0
        ? topicRatio * 0.45 + courseRatio * 0.30 + kgueRatio * 0.15 + drillRatio * 0.10
        : topicRatio * 0.70 + kgueRatio * 0.20 + drillRatio * 0.10;
    const overallPct = Math.round(weighted * 100);

    return {
      total,
      s0,
      s1,
      s2,
      flaggedCount,
      overallPct,
      epTotal,
      epDone,
      epPct,
      videosTotal,
      videosWatched,
      kgueTotal: kgues.length,
      kgueAvailable,
      kgueDone,
      drillTotal,
      drillCorrect,
      drillPct: drillTotal > 0 ? Math.round(drillRatio * 100) + ' %' : '–',
      perModule
    };
  }

  function prefersReducedMotion() {
    return Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function toast(message, variant) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const v = variant || 'info';
    const iconName = v === 'ok' ? 'check' : v === 'danger' ? 'x' : v === 'warn' ? 'alert' : 'info';
    const el = document.createElement('div');
    el.className = 'toast toast--' + v;
    el.setAttribute('role', 'status');
    el.innerHTML = GGI1.UI.svgIcon(iconName, 'icon--sm') + '<span>' + GGI1.UI.escHtml(message) + '</span>';
    root.appendChild(el);
    setTimeout(() => {
      el.classList.add('is-leaving');
      setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 240);
    }, 3400);
  }

  function playChime() {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [523.25, 659.25].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.16);
        gain.gain.setValueAtTime(0.08, now + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.16);
        osc.stop(now + i * 0.16 + 0.46);
      });
      setTimeout(() => {
        try {
          if (typeof ctx.close === 'function') ctx.close();
        } catch (_e) {}
      }, 800);
    } catch (_e) {
      // Autoplay restriction or unsupported AudioContext
    }
  }

  /* =========================================================================
   * Shell Chrome Updates (Badges, Countdown, Theme, Timer)
   * ========================================================================= */

  function updateChrome(storeState) {
    const mistakesCount = Array.isArray(storeState.mistakes) ? storeState.mistakes.length : 0;

    ['nav-badge-mistakes', 'tab-badge-mistakes'].forEach((id) => {
      const badge = document.getElementById(id);
      if (badge) {
        badge.textContent = String(mistakesCount);
        badge.hidden = mistakesCount === 0;
      }
    });

    const settings = (storeState && storeState.settings) || {};

    // Theme toggle (System -> Hell -> Dunkel)
    const themePref =
      settings.theme === 'light' || settings.theme === 'dark' || settings.theme === 'system'
        ? settings.theme
        : 'system';
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      const labelMap = { system: 'Auto', light: 'Hell', dark: 'Dunkel' };
      const ariaMap = {
        system: 'Erscheinungsbild: Auto (System) – wechseln zu Hell',
        light: 'Erscheinungsbild: Hell – wechseln zu Dunkel',
        dark: 'Erscheinungsbild: Dunkel – wechseln zu Auto (System)'
      };
      themeBtn.setAttribute('aria-label', ariaMap[themePref]);
      themeBtn.setAttribute('data-theme-pref', themePref);
      const label = themeBtn.querySelector('.theme-toggle-label');
      if (label) label.textContent = labelMap[themePref];
    }
  }

  function renderFocusTimer() {
    const wrap = document.querySelector('.rail-timer');
    const disp = document.getElementById('timer-display');
    const btnToggle = document.getElementById('timer-toggle');
    const btn25 = document.getElementById('timer-mode-25');
    const btn90 = document.getElementById('timer-mode-90');
    if (wrap) wrap.classList.toggle('is-running', uiState.timerRunning);
    if (disp) disp.textContent = GGI1.UI.formatClock(uiState.timerRemainingSec);
    if (btnToggle) btnToggle.textContent = uiState.timerRunning ? 'Pause' : 'Start';
    if (btn25) {
      btn25.classList.toggle('is-active', uiState.timerMinutes === 25);
      btn25.setAttribute('aria-pressed', uiState.timerMinutes === 25 ? 'true' : 'false');
    }
    if (btn90) {
      btn90.classList.toggle('is-active', uiState.timerMinutes === 90);
      btn90.setAttribute('aria-pressed', uiState.timerMinutes === 90 ? 'true' : 'false');
    }
    if (wrap) syncSegmented(wrap);
  }

  function stopFocusTimer() {
    if (uiState.timerInterval) {
      clearInterval(uiState.timerInterval);
      uiState.timerInterval = null;
    }
    uiState.timerRunning = false;
  }

  function setFocusTimerMode(minutes) {
    stopFocusTimer();
    uiState.timerMinutes = minutes === 90 ? 90 : 25;
    uiState.timerRemainingSec = uiState.timerMinutes * 60;
    renderFocusTimer();
  }

  function toggleFocusTimer() {
    if (uiState.timerRunning) {
      stopFocusTimer();
      renderFocusTimer();
      return;
    }
    if (uiState.timerRemainingSec <= 0) {
      uiState.timerRemainingSec = uiState.timerMinutes * 60;
    }
    uiState.timerRunning = true;
    renderFocusTimer();
    uiState.timerInterval = setInterval(() => {
      uiState.timerRemainingSec = Math.max(0, uiState.timerRemainingSec - 1);
      if (uiState.timerRemainingSec <= 0) {
        stopFocusTimer();
        playChime();
        toast('Fokus-Block (' + uiState.timerMinutes + ' Min.) abgeschlossen!', 'ok');
      }
      renderFocusTimer();
    }, 1000);
  }

  function resetFocusTimer() {
    stopFocusTimer();
    uiState.timerRemainingSec = uiState.timerMinutes * 60;
    renderFocusTimer();
  }

  /* =========================================================================
   * View 1: Overview (#view-overview)
   * ========================================================================= */

  function renderOverview() {
    const el = document.getElementById('view-overview');
    if (!el || !GGI1.STORE || !GGI1.SYLLABUS) return;

    const storeState = GGI1.STORE.getState();
    const metrics = computeReadiness(storeState);
    const settings = (storeState && storeState.settings) || {};
    const pt1 = settings.pt1Date || '';
    const pt2 = settings.pt2Date || '';
    const pt1Days = daysUntil(pt1);
    const pt2Days = daysUntil(pt2);
    const mistakeCount = (storeState.mistakes || []).length;

    // Mastery Spectrum Ribbon (all 30 syllabus topics)
    const ribbonGroupsHtml = metrics.perModule
      .map((pm) => {
        const mod = pm.module;
        const cells = (mod.topics || [])
          .map((t) => {
            const rec = getTopicRecord(storeState, t.id);
            const stateLabel = rec.status === 2 ? 'Klausursicher' : rec.status === 1 ? 'Verstanden' : 'Offen';
            const tip =
              t.chapter +
              ' · ' +
              t.title +
              ': ' +
              stateLabel +
              (rec.flagged ? ' (markiert)' : '');
            return (
              '<button type="button" class="spectrum-seg spectrum-seg--s' +
              rec.status +
              (rec.flagged ? ' spectrum-seg--flagged' : '') +
              '" data-action="open-topic" data-topic-id="' +
              GGI1.UI.escHtml(t.id) +
              '" title="' +
              GGI1.UI.escHtml(tip) +
              '" aria-label="' +
              GGI1.UI.escHtml(tip) +
              '"></button>'
            );
          })
          .join('');
        return (
          '<div class="spectrum-group" style="flex:' +
          Math.max(1, pm.total) +
          ' 1 0;">' +
          '<div class="spectrum-group-label">' +
          '<strong>' +
          GGI1.UI.escHtml(mod.short) +
          '</strong>' +
          '<span>' +
          pm.s2 +
          '/' +
          pm.total +
          ' sicher · ' +
          pm.pct +
          ' %</span>' +
          '</div>' +
          '<div class="spectrum-group-cells">' +
          cells +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    // Next unwatched Video-Kurs episode + priority topics ("Als Nächstes dran")
    const episodes = getPlaylistEpisodes();
    const plDone = (storeState.playlist && storeState.playlist.done) || {};
    const nextEp = episodes.find((ep) => !plDone[ep.id]) || null;

    const allTopics = getAllTopics();
    const flaggedTopics = allTopics.filter((t) => getTopicRecord(storeState, t.id).flagged);
    const focusTopics =
      flaggedTopics.length > 0
        ? flaggedTopics.slice(0, 4)
        : allTopics
            .filter((t) => t.examFocus === 'kritisch' && getTopicRecord(storeState, t.id).status < 2)
            .slice(0, 4);

    const focusHeading =
      flaggedTopics.length > 0
        ? 'Markierte Schwachstellen (' + flaggedTopics.length + ')'
        : 'Kritische Klausurthemen (Priorität)';

    const focusListHtml = focusTopics.length
      ? '<ul class="triage-list">' +
        focusTopics
          .map((t) => {
            const rec = getTopicRecord(storeState, t.id);
            const badgeText = rec.status === 2 ? 'Sicher' : rec.status === 1 ? 'Verstanden' : 'Offen';
            const badgeCls = rec.status === 2 ? 'badge--ok' : rec.status === 1 ? 'badge--info' : 'badge--neutral';
            return (
              '<li class="triage-list-item">' +
              '<button type="button" class="triage-link" data-action="open-topic" data-topic-id="' +
              GGI1.UI.escHtml(t.id) +
              '">' +
              GGI1.UI.escHtml(t.chapter + ' · ' + t.title) +
              '</button>' +
              '<span class="badge ' +
              badgeCls +
              '">' +
              badgeText +
              '</span>' +
              '</li>'
            );
          })
          .join('') +
        '</ul>'
      : '<p class="field-hint">Alle kritischen Themen sind bereits klausursicher.</p>';

    const nextUpCardHtml =
      '<section class="next-up-card" aria-label="Als Nächstes im Video-Kurs">' +
      '<div class="next-up-body">' +
      (nextEp
        ? '<h2 class="next-up-title">Weiter mit Episode ' +
          String(nextEp.num).padStart(2, '0') +
          ': ' +
          GGI1.UI.escHtml(nextEp.title) +
          '</h2>' +
          '<div class="next-up-meta">' +
          (nextEp.chapter ? '<span>' + GGI1.UI.escHtml(nextEp.chapter) + '</span>' : '') +
          (nextEp.duration ? '<span>· ' + GGI1.UI.escHtml(nextEp.duration) + '</span>' : '') +
          (nextEp.examPoints ? '<span>· ' + GGI1.UI.escHtml(formatExamPoints(nextEp.examPoints)) + '</span>' : '') +
          '<span>· Kurs ' +
          metrics.epDone +
          '/' +
          metrics.epTotal +
          '</span>' +
          '</div>'
        : '<h2 class="next-up-title">Video-Kurs abgeschlossen (' +
          metrics.epTotal +
          '/' +
          metrics.epTotal +
          ')</h2>' +
          '<div class="next-up-meta"><span>Wiederhole gezielt im Labor oder starte eine 90-Minuten-Simulation.</span></div>') +
      '</div>' +
      '<div class="next-up-actions">' +
      (nextEp
        ? '<button type="button" class="btn btn--primary btn--sm" data-action="open-episode" data-ep-id="' +
          GGI1.UI.escHtml(nextEp.id) +
          '">' +
          GGI1.UI.svgIcon('play', 'icon--sm') +
          ' Weitersehen</button>' +
          (nextEp.drillCategory
            ? '<button type="button" class="btn btn--secondary btn--sm" data-action="start-drill" data-cat="' +
              GGI1.UI.escHtml(nextEp.drillCategory) +
              '">' +
              GGI1.UI.svgIcon('target', 'icon--sm') +
              ' Drillen</button>'
            : '')
        : '<button type="button" class="btn btn--secondary btn--sm" data-action="nav-course">Zum Video-Kurs</button>') +
      '</div>' +
      '</section>';

    // Module Readiness Table
    const moduleRowsHtml = metrics.perModule
      .map((pm) => {
        const mod = pm.module;
        const firstDrillCat =
          (mod.topics || []).find((t) => t.drillCategory)?.drillCategory || 'all';
        const weightCls =
          mod.weight && mod.weight.toLowerCase().includes('extrem')
            ? 'badge--danger'
            : mod.weight && mod.weight.toLowerCase().includes('sehr')
              ? 'badge--warn'
              : 'badge--info';
        return (
          '<tr>' +
          '<td><strong>' +
          GGI1.UI.escHtml(mod.short + ' · ' + mod.title) +
          '</strong></td>' +
          '<td class="mono-cell">' +
          GGI1.UI.escHtml(mod.chapters) +
          '</td>' +
          '<td class="mono-cell">' +
          pm.s0 +
          ' / ' +
          pm.s1 +
          ' / ' +
          pm.s2 +
          '</td>' +
          '<td style="min-width:140px;">' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
          '<div class="progress-bar">' +
          '<div class="progress-fill" style="width:' +
          (pm.total ? Math.round((pm.s2 / pm.total) * 100) : 0) +
          '%;"></div>' +
          '<div class="progress-fill progress-fill--info" style="width:' +
          (pm.total ? Math.round((pm.s1 / pm.total) * 100) : 0) +
          '%;"></div>' +
          '</div>' +
          '<span class="mono" style="font-size:0.78rem;min-width:38px;text-align:right;">' +
          pm.pct +
          ' %</span>' +
          '</div>' +
          '</td>' +
          '<td><span class="badge ' +
          weightCls +
          '">' +
          GGI1.UI.escHtml(mod.weight) +
          '</span></td>' +
          '<td>' +
          '<div class="action-bar">' +
          '<button type="button" class="btn btn--xs btn--secondary" data-action="open-module" data-mod="' +
          GGI1.UI.escHtml(mod.id) +
          '">Lernplan</button>' +
          '<button type="button" class="btn btn--xs btn--ghost" data-action="start-drill" data-cat="' +
          GGI1.UI.escHtml(firstDrillCat) +
          '">Drillen</button>' +
          '</div>' +
          '</td>' +
          '</tr>'
        );
      })
      .join('');

    // Recent exam simulations
    const recentExams = (storeState.examHistory || []).slice(0, 3);
    const examsHtml = recentExams.length
      ? '<ul class="triage-list">' +
        recentExams
          .map(
            (ex) =>
              '<li class="triage-list-item">' +
              '<span>' +
              GGI1.UI.escHtml(GGI1.UI.formatIsoTimestamp(ex.date).slice(0, 10)) +
              ' · ' +
              ex.score +
              '/' +
              ex.maxScore +
              ' P.</span>' +
              '<span class="badge ' +
              (ex.passed ? 'badge--ok' : 'badge--danger') +
              '">' +
              GGI1.UI.escHtml(ex.grade) +
              ' (' +
              Math.round((ex.ratio || 0) * 100) +
              ' %)</span>' +
              '</li>'
          )
          .join('') +
        '</ul>'
      : '<p class="field-hint">Noch keine 90-Minuten-Simulation abgeschlossen.</p>';

    const countdownLabel = !pt1 && !pt2
      ? 'Klausurtermin eintragen'
      : pt1Days !== null && pt1Days > 0
        ? '1. PT in ' + pt1Days + ' Tagen · ' + GGI1.UI.formatDeDate(pt1)
        : pt1Days === 0
          ? '1. PT ist heute!'
          : pt2
            ? '2. PT · ' + GGI1.UI.formatDeDate(pt2)
            : '1. PT · ' + GGI1.UI.formatDeDate(pt1);

    const topicsSecurePct = metrics.total > 0 ? Math.round((metrics.s2 / metrics.total) * 100) : 0;
    const kguePct = metrics.kgueAvailable > 0 ? Math.round((metrics.kgueDone / metrics.kgueAvailable) * 100) : 0;
    const drillNumPct = metrics.drillTotal > 0 ? Math.round((metrics.drillCorrect / metrics.drillTotal) * 100) : 0;

    el.innerHTML =
      '<div class="view-stack">' +
      '<section class="sheet hero-card" aria-label="Gesamtfortschritt und Klausurtermin">' +
      '<div class="hero-top">' +
      '<div class="hero-heading-group">' +
      '<h2 class="hero-title">Klausurbereitschaft · GGI 1</h2>' +
      '<button type="button" class="hero-countdown" data-action="open-sync" title="Klausurtermine bearbeiten">' +
      GGI1.UI.svgIcon('calendar', 'icon--xs') +
      '<span>' +
      GGI1.UI.escHtml(countdownLabel) +
      '</span>' +
      '</button>' +
      '</div>' +
      '<div class="hero-pct-wrap">' +
      '<span class="hero-pct">' +
      metrics.overallPct +
      ' %</span>' +
      '<span class="hero-pct-label">Gesamtfortschritt</span>' +
      '</div>' +
      '</div>' +
      '<div class="progress-bar progress-bar--hero" role="progressbar" aria-valuenow="' +
      metrics.overallPct +
      '" aria-valuemin="0" aria-valuemax="100" aria-label="Gesamtfortschritt ' +
      metrics.overallPct +
      ' Prozent">' +
      '<div class="progress-fill progress-fill--info" style="width:' +
      metrics.overallPct +
      '%;"></div>' +
      '</div>' +
      '</section>' +
      '<section class="readiness-hero" aria-label="Fortschritts-Kennzahlen">' +
      '<div class="readiness-metric">' +
      '<span class="readiness-metric-label">Video-Kurs</span>' +
      '<span class="readiness-metric-val">' +
      metrics.epDone +
      ' / ' +
      metrics.epTotal +
      '</span>' +
      '<div class="kpi-bar"><div class="kpi-bar-fill kpi-bar-fill--accent" style="width:' +
      metrics.epPct +
      '%;"></div></div>' +
      '</div>' +
      '<div class="readiness-metric">' +
      '<span class="readiness-metric-label">Themen sicher</span>' +
      '<span class="readiness-metric-val">' +
      metrics.s2 +
      ' / ' +
      metrics.total +
      '</span>' +
      '<div class="kpi-bar"><div class="kpi-bar-fill kpi-bar-fill--ok" style="width:' +
      topicsSecurePct +
      '%;"></div></div>' +
      '</div>' +
      '<div class="readiness-metric">' +
      '<span class="readiness-metric-label">KGÜ erledigt</span>' +
      '<span class="readiness-metric-val">' +
      metrics.kgueDone +
      ' / ' +
      metrics.kgueAvailable +
      '</span>' +
      '<div class="kpi-bar"><div class="kpi-bar-fill kpi-bar-fill--ok" style="width:' +
      kguePct +
      '%;"></div></div>' +
      '</div>' +
      '<div class="readiness-metric">' +
      '<span class="readiness-metric-label">Drill-Quote</span>' +
      '<span class="readiness-metric-val">' +
      metrics.drillPct +
      '</span>' +
      '<div class="kpi-bar"><div class="kpi-bar-fill kpi-bar-fill--accent" style="width:' +
      drillNumPct +
      '%;"></div></div>' +
      '</div>' +
      '</section>' +
      '<section class="sheet" aria-label="Beherrschungs-Spektrum nach Modul">' +
      '<div class="spectrum-header">' +
      '<h2>Modul-Fortschritt</h2>' +
      '<span class="spectrum-stat">' +
      metrics.s2 +
      ' von ' +
      metrics.total +
      ' sicher</span>' +
      '</div>' +
      '<div class="spectrum-ribbon" role="group" aria-label="Alle 30 Klausurthemen nach Modul und Lernstand">' +
      ribbonGroupsHtml +
      '</div>' +
      '<div class="spectrum-legend">' +
      '<div class="spectrum-legend-grid">' +
      '<span class="spectrum-legend-item"><span class="spectrum-swatch spectrum-swatch--s0"></span> Offen (' +
      metrics.s0 +
      ')</span>' +
      '<span class="spectrum-legend-item"><span class="spectrum-swatch spectrum-swatch--s1"></span> Verstanden (' +
      metrics.s1 +
      ')</span>' +
      '<span class="spectrum-legend-item"><span class="spectrum-swatch spectrum-swatch--s2"></span> Klausursicher (' +
      metrics.s2 +
      ')</span>' +
      '<span class="spectrum-legend-item"><span class="spectrum-swatch spectrum-swatch--flagged"></span> Markiert (' +
      metrics.flaggedCount +
      ')</span>' +
      '</div>' +
      '<p class="spectrum-hint">Tippe auf ein Segment, um direkt zum Thema zu springen.</p>' +
      '</div>' +
      '</section>' +
      '<section class="quick-actions-section" aria-label="Schnellstart">' +
      '<button type="button" id="primary-drill-btn" class="btn btn--primary btn--cta" data-action="start-drill" data-cat="all">' +
      GGI1.UI.svgIcon('target', 'icon--sm') +
      ' Dynexite-Drill starten</button>' +
      '<div class="ios-list" role="group" aria-label="Weitere Trainingsmodi">' +
      '<button type="button" class="ios-row" data-action="start-exam">' +
      '<span class="ios-row-icon ios-row-icon--blue" aria-hidden="true">' +
      GGI1.UI.svgIcon('clock', 'icon--sm') +
      '</span>' +
      '<span class="ios-row-body">' +
      '<span class="ios-row-title">90-Min-Simulation</span>' +
      '<span class="ios-row-sub">20 Aufgaben · Teil 1 &amp; Teil 2 (~90 P.)</span>' +
      '</span>' +
      '<span class="ios-row-chevron" aria-hidden="true">' +
      GGI1.UI.svgIcon('chevron-right', 'icon--sm') +
      '</span>' +
      '</button>' +
      '<button type="button" class="ios-row" data-action="open-qs-lab">' +
      '<span class="ios-row-icon ios-row-icon--orange" aria-hidden="true">' +
      GGI1.UI.svgIcon('lab', 'icon--sm') +
      '</span>' +
      '<span class="ios-row-body">' +
      '<span class="ios-row-title">Quicksort 7.2 Labor</span>' +
      '<span class="ios-row-sub">Hoare/Sedgewick-Spur vs. Lomuto-Falle</span>' +
      '</span>' +
      '<span class="ios-row-chevron" aria-hidden="true">' +
      GGI1.UI.svgIcon('chevron-right', 'icon--sm') +
      '</span>' +
      '</button>' +
      '<button type="button" class="ios-row" data-action="start-mistakes">' +
      '<span class="ios-row-icon ' +
      (mistakeCount > 0 ? 'ios-row-icon--red' : 'ios-row-icon--gray') +
      '" aria-hidden="true">' +
      GGI1.UI.svgIcon('alert', 'icon--sm') +
      '</span>' +
      '<span class="ios-row-body">' +
      '<span class="ios-row-title">Fehler-Queue</span>' +
      '<span class="ios-row-sub">' +
      (mistakeCount > 0 ? 'Offene Schwachstellen gezielt abarbeiten' : 'Aktuell keine offenen Fehler') +
      '</span>' +
      '</span>' +
      (mistakeCount > 0
        ? '<span class="ios-row-count">' + mistakeCount + '</span>'
        : '') +
      '<span class="ios-row-chevron" aria-hidden="true">' +
      GGI1.UI.svgIcon('chevron-right', 'icon--sm') +
      '</span>' +
      '</button>' +
      '</div>' +
      '</section>' +
      nextUpCardHtml +
      '<section class="sheet sheet--flush" aria-label="Modul-Bereitschaft">' +
      '<div class="sheet-header">' +
      '<h2>Modul-Bereitschaft (4 Prüfungsmodule)</h2>' +
      '<button type="button" class="btn btn--xs btn--ghost" data-action="nav-syllabus">Alle 30 Themen &amp; KGÜ 01–12 ' +
      GGI1.UI.svgIcon('arrow-right', 'icon--xs') +
      '</button>' +
      '</div>' +
      '<div class="table-wrap">' +
      '<table class="data-table">' +
      '<thead><tr><th>Modul</th><th>Kapitel</th><th>Offen / Verst. / Sicher</th><th>Fortschritt</th><th>Gewicht</th><th>Aktionen</th></tr></thead>' +
      '<tbody>' +
      moduleRowsHtml +
      '</tbody>' +
      '</table>' +
      '</div>' +
      '</section>' +
      '<section class="triage-strip" id="overview-triage" aria-label="Klausurtermine, Video-Kurs und Simulationen">' +
      '<div class="triage-col">' +
      '<h3>Klausurtermine (lokal)</h3>' +
      (pt1
        ? '<div class="metric-pair">' +
          '<span>1. PT · ' +
          GGI1.UI.escHtml(GGI1.UI.formatDeDate(pt1)) +
          '</span>' +
          '<span class="badge badge--info">' +
          (pt1Days !== null && pt1Days >= 0 ? 'noch ' + pt1Days + ' Tage' : 'absolviert') +
          '</span>' +
          '</div>'
        : '') +
      (pt2
        ? '<div class="metric-pair">' +
          '<span>2. PT · ' +
          GGI1.UI.escHtml(GGI1.UI.formatDeDate(pt2)) +
          '</span>' +
          '<span class="badge badge--neutral">' +
          (pt2Days !== null && pt2Days >= 0 ? 'noch ' + pt2Days + ' Tage' : 'absolviert') +
          '</span>' +
          '</div>'
        : '') +
      (!pt1 && !pt2
        ? '<p class="field-hint">Noch kein Termin eingetragen. Termine bleiben lokal im Browser.</p>'
        : '') +
      '<div style="margin-top:8px;">' +
      '<button type="button" class="btn btn--xs btn--secondary" data-action="open-sync">' +
      (pt1 || pt2 ? 'Termine ändern' : 'Termin eintragen') +
      '</button>' +
      '</div>' +
      '</div>' +
      '<div class="triage-col">' +
      '<h3>' +
      GGI1.UI.escHtml(focusHeading) +
      '</h3>' +
      focusListHtml +
      '</div>' +
      '<div class="triage-col">' +
      '<h3>Trainer-Bilanz &amp; Simulationen</h3>' +
      '<div class="metric-pair">' +
      '<span>Fokus-Drill Quote</span>' +
      '<strong>' +
      metrics.drillPct +
      ' (' +
      metrics.drillCorrect +
      '/' +
      metrics.drillTotal +
      ')</strong>' +
      '</div>' +
      examsHtml +
      '</div>' +
      '</section>' +
      '</div>';
  }

  /* =========================================================================
   * View 2: Video-Kurs (#view-course)
   * ========================================================================= */

  function ensureActiveEpisode(storeState) {
    const episodes = getPlaylistEpisodes();
    if (episodes.length === 0) return null;
    if (uiState.courseEpId) {
      const found = episodes.find((e) => e.id === uiState.courseEpId);
      if (found) return found;
    }
    const doneMap = (storeState.playlist && storeState.playlist.done) || {};
    const firstOpen = episodes.find((e) => !doneMap[e.id]) || episodes[0];
    uiState.courseEpId = firstOpen.id;
    return firstOpen;
  }

  function renderCoursePlayerHtml(ep, activeVideo) {
    const vid = getVideoId(activeVideo);
    const isFileProtocol = global.location && global.location.protocol === 'file:';

    if (!vid) {
      return (
        '<div class="video-wrap">' +
        '<div class="empty-state" style="height:100%;justify-content:center;color:#ffffff;">' +
        '<div class="empty-state-title">Keine Video-Quelle hinterlegt</div>' +
        '</div>' +
        '</div>'
      );
    }

    if (isFileProtocol) {
      return (
        '<div class="video-wrap">' +
        '<a class="video-poster" href="https://youtu.be/' +
        GGI1.UI.escHtml(vid) +
        '" target="_blank" rel="noopener noreferrer">' +
        '<img src="https://i.ytimg.com/vi/' +
        GGI1.UI.escHtml(vid) +
        '/hqdefault.jpg" alt="Vorschaubild: ' +
        GGI1.UI.escHtml(ep.title) +
        '">' +
        '<div class="video-poster-scrim"></div>' +
        '<div class="video-poster-content">' +
        '<span class="video-play-glass">' +
        GGI1.UI.svgIcon('play', 'icon--lg') +
        '</span>' +
        '<span class="video-poster-label">Auf YouTube ansehen</span>' +
        '<span class="video-poster-sub">Lokale Datei-Vorschau · öffnet im neuen Tab</span>' +
        '</div>' +
        '</a>' +
        '</div>'
      );
    }

    return (
      '<div class="video-wrap">' +
      '<iframe src="https://www.youtube-nocookie.com/embed/' +
      GGI1.UI.escHtml(vid) +
      '?rel=0&amp;modestbranding=1" title="' +
      GGI1.UI.escHtml(ep.title) +
      '" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>' +
      '</div>'
    );
  }

  function renderCourseSubPanel(ep, storeState) {
    const playlist = storeState.playlist || { done: {}, quiz: {}, notes: {} };

    if (uiState.courseSubTab === 'script') {
      const summaryHtml = Array.isArray(ep.summary)
        ? '<ul class="course-summary-list">' +
          ep.summary.map((item) => '<li>' + formatInlineCode(item) + '</li>').join('') +
          '</ul>'
        : ep.summary
          ? '<p>' + formatInlineCode(ep.summary) + '</p>'
          : '';

      const codeHtml = ep.code
        ? '<div>' +
          '<div class="field-label" style="margin-bottom:6px;">Code-Kern aus dem RWTH-Skript</div>' +
          '<pre class="course-code-block"><code>' +
          GGI1.UI.escHtml(ep.code) +
          '</code></pre>' +
          '</div>'
        : '';

      let trapHtml = '';
      if (ep.trap) {
        const trapTitle =
          typeof ep.trap === 'object' && ep.trap.title
            ? ep.trap.title
            : 'RWTH-Prüfungsfalle';
        const trapBody =
          typeof ep.trap === 'string'
            ? ep.trap
            : ep.trap.text || ep.trap.summary || ep.trap.rule || '';
        trapHtml =
          '<div class="callout-trap">' +
          '<div class="callout-trap-head"><span class="callout-trap-title">' +
          GGI1.UI.svgIcon('alert', 'icon--sm') +
          ' ' +
          GGI1.UI.escHtml(trapTitle) +
          '</span></div>' +
          '<p>' +
          formatInlineCode(trapBody) +
          '</p>' +
          '</div>';
      }

      const linkedTopics = (ep.topicIds || [])
        .map((tId) => getTopicById(tId))
        .filter(Boolean);

      const topicsHtml = linkedTopics.length
        ? '<div>' +
          '<div class="field-label" style="margin-bottom:8px;">Verknüpfte Lernplan-Themen</div>' +
          '<div class="resource-links">' +
          linkedTopics
            .map((t) => {
              const rec = getTopicRecord(storeState, t.id);
              const stLabel = rec.status === 2 ? 'Sicher' : rec.status === 1 ? 'Verstanden' : 'Offen';
              return (
                '<button type="button" class="resource-link" data-action="open-topic" data-topic-id="' +
                GGI1.UI.escHtml(t.id) +
                '">' +
                GGI1.UI.svgIcon('book', 'icon--xs') +
                '<span>' +
                GGI1.UI.escHtml(t.chapter + ' · ' + t.title) +
                '</span>' +
                '<span class="badge ' +
                (rec.status === 2 ? 'badge--ok' : rec.status === 1 ? 'badge--info' : 'badge--neutral') +
                '">' +
                stLabel +
                '</span>' +
                '</button>'
              );
            })
            .join('') +
          '</div>' +
          '</div>'
        : '';

      return (
        '<div class="course-panel">' +
        '<h3>Kurz-Skript &amp; Kernpunkte</h3>' +
        summaryHtml +
        codeHtml +
        trapHtml +
        topicsHtml +
        '</div>'
      );
    }

    if (uiState.courseSubTab === 'quiz') {
      const quizList = Array.isArray(ep.quiz) ? ep.quiz : [];
      if (quizList.length === 0) {
        return (
          '<div class="course-panel">' +
          '<div class="empty-state">' +
          '<div class="empty-state-title">Kein Mini-Quiz für diese Episode</div>' +
          '<p class="empty-state-text">Übe das Thema direkt im Dynexite-Trainer oder im Algorithmen-Labor.</p>' +
          '</div>' +
          '</div>'
        );
      }

      const cardsHtml = quizList
        .map((rawQ, qIdx) => {
          const q = normalizeCourseQuestion(rawQ, ep.id, qIdx);
          const key = ep.id + ':' + qIdx;
          const draft = uiState.courseQuizDraft[key] || null;
          const solvedPersisted = Boolean(playlist.quiz && playlist.quiz[key]);
          const result = draft ? draft.result : null;
          const checked = Boolean(result);

          let inputHtml = '';
          if (q.type === 'mc' && Array.isArray(q.options)) {
            const expectedIdx =
              typeof q.expectedIndex === 'number'
                ? q.expectedIndex
                : q.options.indexOf(String(q.expected));
            inputHtml =
              '<div class="course-quiz-options" role="group" aria-label="Antwortoptionen">' +
              q.options
                .map((opt, optIdx) => {
                  const cls = ['course-quiz-opt'];
                  if (checked) {
                    if (optIdx === expectedIdx) cls.push('is-correct');
                    else if (draft && optIdx === draft.selectedIdx && !result.correct) cls.push('is-wrong');
                  } else if (solvedPersisted && optIdx === expectedIdx) {
                    cls.push('is-correct');
                  }
                  return (
                    '<button type="button" class="' +
                    cls.join(' ') +
                    '" data-action="course-quiz-mc" data-ep-id="' +
                    GGI1.UI.escHtml(ep.id) +
                    '" data-q-idx="' +
                    qIdx +
                    '" data-opt-idx="' +
                    optIdx +
                    '">' +
                    '<span class="kbd">' +
                    String.fromCharCode(65 + optIdx) +
                    '</span>' +
                    '<span>' +
                    formatInlineCode(opt) +
                    '</span>' +
                    '</button>'
                  );
                })
                .join('') +
              '</div>';
          } else {
            const isCode = q.type === 'code';
            const neutralPlaceholder =
              q.placeholder ||
              (isCode
                ? 'C-Ausdruck eingeben'
                : q.type === 'number'
                  ? 'Zahl eingeben'
                  : 'Antwort eingeben …');
            inputHtml =
              '<form class="answer-row" data-action="course-quiz-submit" data-ep-id="' +
              GGI1.UI.escHtml(ep.id) +
              '" data-q-idx="' +
              qIdx +
              '">' +
              '<label class="sr-only" for="course-q-' +
              GGI1.UI.escHtml(ep.id) +
              '-' +
              qIdx +
              '">Antwort zu Frage ' +
              (qIdx + 1) +
              '</label>' +
              '<input id="course-q-' +
              GGI1.UI.escHtml(ep.id) +
              '-' +
              qIdx +
              '" name="answer" type="text" class="text-input text-input--mono' +
              (isCode ? ' code-gap-input' : '') +
              '" value="' +
              GGI1.UI.escHtml(draft ? draft.userAnswer : '') +
              '" placeholder="' +
              GGI1.UI.escHtml(neutralPlaceholder) +
              '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">' +
              '<button type="submit" class="btn btn--primary btn--sm">Prüfen</button>' +
              '</form>';
          }

          let feedbackHtml = '';
          if (checked) {
            feedbackHtml =
              '<div class="course-quiz-feedback ' +
              (result.correct ? 'is-ok' : 'is-bad') +
              '" role="status">' +
              '<strong>' +
              (result.correct ? 'Richtig gelöst!' : 'Nicht korrekt.') +
              '</strong>' +
              (!result.correct
                ? ' Erwartet: <code class="mono">' + GGI1.UI.escHtml(result.expectedDisplay) + '</code>.'
                : '') +
              (q.explanation ? '<div style="margin-top:6px;">' + formatInlineCode(q.explanation) + '</div>' : '') +
              '</div>';
          } else if (solvedPersisted) {
            feedbackHtml =
              '<div class="course-quiz-feedback is-ok" role="status">' +
              '<strong>Bereits gelöst.</strong>' +
              (q.explanation ? ' ' + formatInlineCode(q.explanation) : '') +
              '</div>';
          }

          return (
            '<div class="course-quiz-card">' +
            '<div class="course-quiz-meta">' +
            '<span>Frage ' +
            (qIdx + 1) +
            ' von ' +
            quizList.length +
            '</span>' +
            (solvedPersisted
              ? '<span class="badge badge--ok">Gelöst</span>'
              : '<span class="badge badge--neutral">Offen</span>') +
            '</div>' +
            '<div class="course-quiz-q">' +
            formatInlineCode(q.prompt) +
            '</div>' +
            (q.code
              ? '<pre class="course-code-block"><code>' + GGI1.UI.escHtml(q.code) + '</code></pre>'
              : '') +
            inputHtml +
            feedbackHtml +
            '</div>'
          );
        })
        .join('');

      return (
        '<div class="course-panel">' +
        '<h3>Mini-Quiz zur Episode</h3>' +
        cardsHtml +
        '</div>'
      );
    }

    // Notes sub-tab
    const noteText =
      playlist.notes && typeof playlist.notes[ep.id] === 'string' ? playlist.notes[ep.id] : '';

    return (
      '<div class="course-panel">' +
      '<div class="sheet-header" style="margin-bottom:0;">' +
      '<div>' +
      '<h3>Eigene Notizen</h3>' +
      '<p class="sheet-subtitle">Speichert automatisch lokal und synchronisiert über GitHub Gist.</p>' +
      '</div>' +
      '<span class="mono" id="course-note-len" style="font-size:0.78rem;color:var(--label-2);">' +
      noteText.length +
      ' Zeichen</span>' +
      '</div>' +
      '<label class="sr-only" for="course-note-input">Notizen zu Episode ' +
      GGI1.UI.escHtml(ep.num) +
      '</label>' +
      '<textarea id="course-note-input" class="course-notes-area" data-action="course-note" data-ep-id="' +
      GGI1.UI.escHtml(ep.id) +
      '" placeholder="Merksätze, Zeitstempel, offene Fragen …">' +
      GGI1.UI.escHtml(noteText) +
      '</textarea>' +
      '</div>'
    );
  }

  function renderCourse() {
    const el = document.getElementById('view-course');
    if (!el || !GGI1.STORE) return;

    const episodes = getPlaylistEpisodes();
    const blocks = getPlaylistBlocks();
    if (episodes.length === 0) {
      el.innerHTML =
        '<div class="sheet"><div class="empty-state">' +
        '<div class="empty-state-title">Video-Kurs-Daten nicht geladen</div>' +
        '<p class="empty-state-text">Stelle sicher, dass <code>data/playlist.js</code> eingebunden ist.</p>' +
        '</div></div>';
      return;
    }

    const storeState = GGI1.STORE.getState();
    const playlist = storeState.playlist || { done: {}, quiz: {}, notes: {} };
    const doneMap = playlist.done || {};
    const epDoneCount = episodes.filter((e) => Boolean(doneMap[e.id])).length;
    const epPct = Math.round((epDoneCount / episodes.length) * 100);

    const activeEp = ensureActiveEpisode(storeState);
    const activeIdx = episodes.findIndex((e) => e.id === activeEp.id);
    const activeBlock = blocks.find((b) => b.id === activeEp.blockId) || { title: 'Video-Kurs' };
    const isDone = Boolean(doneMap[activeEp.id]);

    const videos = Array.isArray(activeEp.videos) ? activeEp.videos : [];
    const selectedVidIdx = Math.min(
      Math.max(0, Number(uiState.courseVideoIdx[activeEp.id]) || 0),
      Math.max(0, videos.length - 1)
    );
    const activeVideo = videos[selectedVidIdx] || videos[0] || null;
    const activeVidId = getVideoId(activeVideo);

    const quizList = Array.isArray(activeEp.quiz) ? activeEp.quiz : [];
    const quizSolvedCount = quizList.filter((_, idx) =>
      Boolean(playlist.quiz && playlist.quiz[activeEp.id + ':' + idx])
    ).length;
    const hasNote = Boolean(playlist.notes && String(playlist.notes[activeEp.id] || '').trim());

    // Block filter chips
    const blockChipsHtml =
      '<button type="button" class="chip' +
      (uiState.courseBlock === 'all' ? ' is-active' : '') +
      '" data-action="course-block" data-block="all">Alle (' +
      episodes.length +
      ')</button>' +
      blocks
        .map((b, idx) => {
          const shortLabel = b.short || 'Block ' + (idx + 1);
          return (
            '<button type="button" class="chip' +
            (uiState.courseBlock === b.id ? ' is-active' : '') +
            '" data-action="course-block" data-block="' +
            GGI1.UI.escHtml(b.id) +
            '" title="' +
            GGI1.UI.escHtml(b.title) +
            '">' +
            GGI1.UI.escHtml(shortLabel) +
            '</button>'
          );
        })
        .join('');

    // Sidebar grouped episodes
    const visibleBlocks =
      uiState.courseBlock === 'all'
        ? blocks
        : blocks.filter((b) => b.id === uiState.courseBlock);

    const blocksHtml = visibleBlocks
      .map((block) => {
        const blockEps = episodes.filter((ep) => ep.blockId === block.id);
        const blockDone = blockEps.filter((ep) => Boolean(doneMap[ep.id])).length;
        const rowsHtml = blockEps
          .map((ep) => {
            const epIsDone = Boolean(doneMap[ep.id]);
            const epIsActive = ep.id === activeEp.id;
            return (
              '<button type="button" class="course-ep-row' +
              (epIsActive ? ' is-active' : '') +
              (epIsDone ? ' is-done' : '') +
              '" data-action="course-select" data-ep-id="' +
              GGI1.UI.escHtml(ep.id) +
              '"' +
              (epIsActive ? ' aria-current="true"' : '') +
              '>' +
              '<span class="course-ep-check' +
              (epIsDone ? ' is-done' : '') +
              '">' +
              (epIsDone ? GGI1.UI.svgIcon('check', 'icon--xs') : String(ep.num).padStart(2, '0')) +
              '</span>' +
              '<span class="course-ep-info">' +
              '<span class="course-ep-title">' +
              GGI1.UI.escHtml(ep.title) +
              '</span>' +
              '<span class="course-ep-meta">' +
              (ep.chapter ? '<span>' + GGI1.UI.escHtml(ep.chapter) + '</span>' : '') +
              (ep.duration ? '<span>· ' + GGI1.UI.escHtml(ep.duration) + '</span>' : '') +
              (ep.examPoints ? '<span>· ' + GGI1.UI.escHtml(formatExamPoints(ep.examPoints)) + '</span>' : '') +
              '</span>' +
              '</span>' +
              '</button>'
            );
          })
          .join('');

        return (
          '<div class="course-block">' +
          '<div class="course-block-header">' +
          '<span>' +
          GGI1.UI.escHtml(block.title) +
          '</span>' +
          '<span>' +
          blockDone +
          '/' +
          blockEps.length +
          '</span>' +
          '</div>' +
          '<div class="course-ep-list">' +
          rowsHtml +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    const sourcePillsHtml =
      videos
        .map(
          (v, idx) =>
            '<button type="button" class="chip' +
            (idx === selectedVidIdx ? ' is-active' : '') +
            '" data-action="course-source" data-vid-idx="' +
            idx +
            '">' +
            GGI1.UI.svgIcon('youtube', 'icon--xs') +
            ' ' +
            GGI1.UI.escHtml(getVideoLabel(v, idx)) +
            '</button>'
        )
        .join('') +
      (activeVidId
        ? '<a class="chip" href="https://youtu.be/' +
          GGI1.UI.escHtml(activeVidId) +
          '" target="_blank" rel="noopener noreferrer">' +
          GGI1.UI.svgIcon('external', 'icon--xs') +
          ' Auf YouTube öffnen</a>'
        : '');

    const playerKey = activeEp.id + ':' + activeVidId;
    const sidebarInnerHtml =
      '<div class="course-progress">' +
      '<div class="course-progress-head">' +
      '<strong>Video-Kurs</strong>' +
      '<span class="course-progress-count">' +
      epDoneCount +
      ' / ' +
      episodes.length +
      ' erledigt (' +
      epPct +
      ' %)</span>' +
      '</div>' +
      '<div class="progress-bar"><div class="progress-fill" style="width:' +
      epPct +
      '%;"></div></div>' +
      '<div class="filter-bar" role="group" aria-label="Block filtern">' +
      blockChipsHtml +
      '</div>' +
      '</div>' +
      '<div class="course-ep-scroll">' +
      blocksHtml +
      '</div>';

    const subtabsInnerHtml =
      '<button type="button" role="tab" class="segmented-btn' +
      (uiState.courseSubTab === 'script' ? ' is-active' : '') +
      '" aria-selected="' +
      (uiState.courseSubTab === 'script' ? 'true' : 'false') +
      '" data-action="course-subtab" data-tab="script">' +
      GGI1.UI.svgIcon('book', 'icon--sm') +
      ' Kurz-Skript &amp; Falle</button>' +
      '<button type="button" role="tab" class="segmented-btn' +
      (uiState.courseSubTab === 'quiz' ? ' is-active' : '') +
      '" aria-selected="' +
      (uiState.courseSubTab === 'quiz' ? 'true' : 'false') +
      '" data-action="course-subtab" data-tab="quiz">' +
      GGI1.UI.svgIcon('target', 'icon--sm') +
      ' Mini-Quiz (' +
      quizSolvedCount +
      '/' +
      quizList.length +
      ')</button>' +
      '<button type="button" role="tab" class="segmented-btn' +
      (uiState.courseSubTab === 'notes' ? ' is-active' : '') +
      '" aria-selected="' +
      (uiState.courseSubTab === 'notes' ? 'true' : 'false') +
      '" data-action="course-subtab" data-tab="notes">' +
      GGI1.UI.svgIcon('note', 'icon--sm') +
      ' Notizen' +
      (hasNote ? ' •' : '') +
      '</button>';

    const subPanelHtml = renderCourseSubPanel(activeEp, storeState);
    const existingPlayer = el.querySelector('#course-player-card');
    if (existingPlayer && existingPlayer.getAttribute('data-player-key') === playerKey) {
      const sidebarHost = el.querySelector('#course-sidebar-host');
      if (sidebarHost) sidebarHost.innerHTML = sidebarInnerHtml;
      const doneBadge = el.querySelector('#course-done-badge');
      if (doneBadge) {
        doneBadge.className = 'badge ' + (isDone ? 'badge--ok' : 'badge--neutral');
        doneBadge.textContent = isDone ? 'Gesehen' : 'Offen';
      }
      const doneBtn = el.querySelector('#course-done-btn');
      if (doneBtn) {
        doneBtn.className = 'btn btn--sm ' + (isDone ? 'btn--ok' : 'btn--primary');
        doneBtn.setAttribute('aria-pressed', isDone ? 'true' : 'false');
        doneBtn.innerHTML = GGI1.UI.svgIcon('check', 'icon--sm') + ' ' + (isDone ? 'Gesehen ✓' : 'Als gesehen abhaken');
      }
      const subtabsHost = el.querySelector('#course-subtabs-host');
      if (subtabsHost) subtabsHost.innerHTML = subtabsInnerHtml;
      const subpanelHost = el.querySelector('#course-subpanel-host');
      if (subpanelHost) subpanelHost.innerHTML = subPanelHtml;
      syncSegmented(el);
      return;
    }

    el.innerHTML =
      '<div class="course-layout">' +
      '<aside id="course-sidebar-host" class="course-sidebar" aria-label="Episodenliste">' +
      sidebarInnerHtml +
      '</aside>' +
      '<div class="course-stage">' +
      '<div class="course-ep-header">' +
      '<span class="course-ep-kicker">Episode ' +
      String(activeEp.num).padStart(2, '0') +
      ' · ' +
      GGI1.UI.escHtml(activeBlock.title) +
      '</span>' +
      '<h2>' +
      GGI1.UI.escHtml(activeEp.title) +
      '</h2>' +
      '<div class="course-ep-badges">' +
      (activeEp.chapter ? '<span class="badge badge--neutral">' + GGI1.UI.escHtml(activeEp.chapter) + '</span>' : '') +
      (activeEp.duration ? '<span class="badge badge--neutral">' + GGI1.UI.escHtml(activeEp.duration) + '</span>' : '') +
      (activeEp.examPoints ? '<span class="badge badge--info">' + GGI1.UI.escHtml(formatExamPoints(activeEp.examPoints)) + '</span>' : '') +
      '<span id="course-done-badge" class="badge ' +
      (isDone ? 'badge--ok' : 'badge--neutral') +
      '">' +
      (isDone ? 'Gesehen' : 'Offen') +
      '</span>' +
      '</div>' +
      '</div>' +
      '<div id="course-player-card" class="course-player-card" data-player-key="' +
      GGI1.UI.escHtml(playerKey) +
      '">' +
      renderCoursePlayerHtml(activeEp, activeVideo) +
      '<div class="video-footer">' +
      '<div class="video-sources" role="group" aria-label="Video-Quelle wählen">' +
      sourcePillsHtml +
      '</div>' +
      '<div class="video-actions">' +
      '<div class="action-bar">' +
      '<button id="course-done-btn" type="button" class="btn btn--sm ' +
      (isDone ? 'btn--ok' : 'btn--primary') +
      '" data-action="course-toggle-done" data-ep-id="' +
      GGI1.UI.escHtml(activeEp.id) +
      '" aria-pressed="' +
      (isDone ? 'true' : 'false') +
      '">' +
      GGI1.UI.svgIcon('check', 'icon--sm') +
      ' ' +
      (isDone ? 'Gesehen ✓' : 'Als gesehen abhaken') +
      '</button>' +
      (activeEp.labPreset
        ? '<button type="button" class="btn btn--sm btn--secondary" data-action="course-open-lab" data-ep-id="' +
          GGI1.UI.escHtml(activeEp.id) +
          '">' +
          GGI1.UI.svgIcon('lab', 'icon--sm') +
          ' Im Labor öffnen</button>'
        : '') +
      (activeEp.drillCategory
        ? '<button type="button" class="btn btn--sm btn--secondary" data-action="course-start-drill" data-cat="' +
          GGI1.UI.escHtml(activeEp.drillCategory) +
          '">' +
          GGI1.UI.svgIcon('target', 'icon--sm') +
          ' Kategorie drillen</button>'
        : '') +
      '</div>' +
      '<div class="video-nav">' +
      '<button type="button" class="btn btn--sm btn--secondary" data-action="course-prev"' +
      (activeIdx <= 0 ? ' disabled' : '') +
      '>' +
      GGI1.UI.svgIcon('prev', 'icon--sm') +
      ' Vorherige</button>' +
      '<button type="button" class="btn btn--sm btn--secondary" data-action="course-next"' +
      (activeIdx >= episodes.length - 1 ? ' disabled' : '') +
      '>Nächste ' +
      GGI1.UI.svgIcon('next', 'icon--sm') +
      '</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div id="course-subtabs-host" class="segmented segmented--full" role="tablist" aria-label="Episoden-Bereiche" data-seg-id="course-subtab">' +
      subtabsInnerHtml +
      '</div>' +
      '<div id="course-subpanel-host">' +
      subPanelHtml +
      '</div>' +
      '</div>' +
      '</div>';
    syncSegmented(el);
  }

  /* =========================================================================
   * View 3: Lernplan (#view-syllabus · 3-way: Themen | KGÜ | Fallen & Matrix)
   * ========================================================================= */

  function resourceIcon(type) {
    if (type === 'code') return 'code';
    if (type === 'slides') return 'book';
    if (type === 'forum') return 'forum';
    return 'external';
  }

  function updateSyllabusCountsOnly() {
    if (!GGI1.STORE) return;
    const storeState = GGI1.STORE.getState();
    const metrics = computeReadiness(storeState);

    const voBadge = document.getElementById('syllabus-vo-count');
    if (voBadge) {
      voBadge.textContent = 'VO-Videos: ' + metrics.videosWatched + ' / ' + metrics.videosTotal;
    }
    const kgueBadge = document.getElementById('syllabus-kgue-count');
    if (kgueBadge) {
      kgueBadge.textContent = metrics.kgueDone + ' / ' + metrics.kgueAvailable + ' erledigt';
    }

    const chipLabels = {
      '0': 'Offen (' + metrics.s0 + ')',
      '1': 'Verstanden (' + metrics.s1 + ')',
      '2': 'Klausursicher (' + metrics.s2 + ')',
      flagged: 'Markiert (' + metrics.flaggedCount + ')'
    };
    Object.keys(chipLabels).forEach((key) => {
      const chip = document.querySelector('[data-action="syl-mastery"][data-mastery="' + key + '"]');
      if (chip) chip.textContent = chipLabels[key];
    });
  }

  function renderSyllabusTopicsOnly() {
    const host = document.getElementById('syllabus-topics-host');
    if (!host || !GGI1.STORE || !GGI1.SYLLABUS) return;

    const storeState = GGI1.STORE.getState();
    const modules = GGI1.SYLLABUS.modules || [];
    const qLower = uiState.sylQuery.trim().toLowerCase();

    const filteredTopics = [];
    modules.forEach((mod) => {
      if (uiState.sylModule !== 'all' && mod.id !== uiState.sylModule) return;
      (mod.topics || []).forEach((t) => {
        const rec = getTopicRecord(storeState, t.id);
        if (uiState.sylMastery === 'flagged' && !rec.flagged) return;
        if (
          (uiState.sylMastery === '0' || uiState.sylMastery === '1' || uiState.sylMastery === '2') &&
          rec.status !== Number(uiState.sylMastery)
        ) {
          return;
        }
        if (qLower) {
          const hay = (
            t.title +
            ' ' +
            t.chapter +
            ' ' +
            t.summary +
            ' ' +
            mod.short +
            ' ' +
            mod.title +
            ' ' +
            rec.note
          ).toLowerCase();
          if (!hay.includes(qLower)) return;
        }
        filteredTopics.push({ topic: t, mod, rec });
      });
    });

    const countEl = document.getElementById('syllabus-filtered-count');
    if (countEl) {
      countEl.textContent = filteredTopics.length + ' von ' + getAllTopics().length + ' Themen';
    }

    if (filteredTopics.length === 0) {
      host.innerHTML =
        '<div class="empty-state">' +
        GGI1.UI.svgIcon('search', 'icon') +
        '<div class="empty-state-title">Keine Themen für diese Filterauswahl</div>' +
        '<p class="empty-state-text">Setze Filter oder Suchbegriff zurück, um wieder alle 30 Themen aus Kap. 1–11 + 9.4 zu sehen.</p>' +
        '<button type="button" class="btn btn--secondary btn--sm" data-action="syl-reset-filters">Filter zurücksetzen</button>' +
        '</div>';
      return;
    }

    const plDone = (storeState.playlist && storeState.playlist.done) || {};

    host.innerHTML =
      '<div class="topic-list">' +
      filteredTopics
        .map(({ topic: t, mod, rec }) => {
          const isNoteOpen = uiState.sylOpenNotes.has(t.id);
          const isHl = uiState.sylHighlightedTopic === t.id;
          const focusCls =
            t.examFocus === 'kritisch'
              ? 'badge--danger'
              : t.examFocus === 'sehr hoch'
                ? 'badge--warn'
                : 'badge--neutral';

          const courseChipsHtml = getEpisodesForTopic(t.id)
            .map((ep) => {
              const epDone = Boolean(plDone[ep.id]);
              return (
                '<button type="button" class="resource-link resource-link--course" data-action="open-episode" data-ep-id="' +
                GGI1.UI.escHtml(ep.id) +
                '" title="Im Video-Kurs öffnen: ' +
                GGI1.UI.escHtml(ep.title) +
                '">' +
                GGI1.UI.svgIcon(epDone ? 'check' : 'play', 'icon--xs') +
                '<span>Kurs Ep. ' +
                String(ep.num).padStart(2, '0') +
                '</span>' +
                '</button>'
              );
            })
            .join('');

          const videosHtml = (t.videos || [])
            .map((v) => {
              const watched = Boolean(storeState.videos && storeState.videos[v.id]);
              return (
                '<span class="resource-link resource-link--video' +
                (watched ? ' is-watched' : '') +
                '">' +
                '<button type="button" class="video-check-btn" data-action="toggle-video" data-video-id="' +
                GGI1.UI.escHtml(v.id) +
                '" aria-pressed="' +
                (watched ? 'true' : 'false') +
                '" title="' +
                (watched ? 'Als ungesehen markieren' : 'Als gesehen abhaken') +
                '">' +
                GGI1.UI.svgIcon(watched ? 'check' : 'video', 'icon--xs') +
                '</button>' +
                '<a class="video-open-link" href="' +
                GGI1.UI.escHtml(v.url) +
                '" target="_blank" rel="noopener noreferrer">' +
                GGI1.UI.escHtml(v.label) +
                '</a>' +
                '</span>'
              );
            })
            .join('');

          const resourcesHtml = (t.resources || [])
            .map((r) => {
              const extraCls = r.type === 'forum' ? ' resource-link--forum' : '';
              return (
                '<a class="resource-link' +
                extraCls +
                '" href="' +
                GGI1.UI.escHtml(r.url) +
                '" target="_blank" rel="noopener noreferrer">' +
                GGI1.UI.svgIcon(resourceIcon(r.type), 'icon--xs') +
                '<span>' +
                GGI1.UI.escHtml(r.label) +
                '</span>' +
                '</a>'
              );
            })
            .join('');

          return (
            '<article id="topic-row-' +
            GGI1.UI.escHtml(t.id) +
            '" class="topic-row' +
            (rec.flagged ? ' is-flagged' : '') +
            (isHl ? ' is-highlighted' : '') +
            '">' +
            '<div class="topic-top">' +
            '<div class="topic-main">' +
            '<div class="topic-head">' +
            '<span class="badge badge--info">' +
            GGI1.UI.escHtml(mod.short) +
            '</span>' +
            '<span class="topic-title">' +
            GGI1.UI.escHtml(t.title) +
            '</span>' +
            '<span class="badge ' +
            focusCls +
            '">Fokus: ' +
            GGI1.UI.escHtml(t.examFocus) +
            '</span>' +
            '</div>' +
            '<div class="topic-meta">' +
            '<span class="mono">' +
            GGI1.UI.escHtml(t.chapter) +
            '</span>' +
            '<span>·</span>' +
            '<span class="mono">' +
            GGI1.UI.escHtml(t.slides) +
            '</span>' +
            '</div>' +
            '<p class="topic-summary">' +
            GGI1.UI.escHtml(t.summary) +
            '</p>' +
            '</div>' +
            '<div class="topic-actions">' +
            '<div class="mastery-group" role="group" aria-label="Lernstand für ' +
            GGI1.UI.escHtml(t.title) +
            '" data-seg-id="mastery-' +
            GGI1.UI.escHtml(t.id) +
            '">' +
            [
              { val: 0, label: 'Offen' },
              { val: 1, label: 'Verstanden' },
              { val: 2, label: 'Klausursicher' }
            ]
              .map(
                (st) =>
                  '<button type="button" class="mastery-btn mastery-btn--s' +
                  st.val +
                  (rec.status === st.val ? ' is-active' : '') +
                  '" data-action="set-mastery" data-topic-id="' +
                  GGI1.UI.escHtml(t.id) +
                  '" data-status="' +
                  st.val +
                  '" aria-pressed="' +
                  (rec.status === st.val ? 'true' : 'false') +
                  '">' +
                  st.label +
                  '</button>'
              )
              .join('') +
            '</div>' +
            '<button type="button" class="flag-btn' +
            (rec.flagged ? ' is-flagged' : '') +
            '" data-action="toggle-flag" data-topic-id="' +
            GGI1.UI.escHtml(t.id) +
            '" aria-pressed="' +
            (rec.flagged ? 'true' : 'false') +
            '">' +
            GGI1.UI.svgIcon('flag', 'icon--xs') +
            (rec.flagged ? ' Markiert' : ' Markieren') +
            '</button>' +
            '<button type="button" class="btn btn--xs btn--secondary" data-action="toggle-note" data-topic-id="' +
            GGI1.UI.escHtml(t.id) +
            '" aria-expanded="' +
            (isNoteOpen ? 'true' : 'false') +
            '">' +
            GGI1.UI.svgIcon('note', 'icon--xs') +
            ' Notiz' +
            (rec.note.trim() ? ' (aktiv)' : '') +
            '</button>' +
            (t.labId
              ? '<button type="button" class="btn btn--xs btn--secondary" data-action="open-lab" data-lab-id="' +
                GGI1.UI.escHtml(t.labId) +
                '">' +
                GGI1.UI.svgIcon('lab', 'icon--xs') +
                ' Im Labor</button>'
              : '') +
            (t.drillCategory
              ? '<button type="button" class="btn btn--xs btn--primary" data-action="start-drill" data-cat="' +
                GGI1.UI.escHtml(t.drillCategory) +
                '">' +
                GGI1.UI.svgIcon('target', 'icon--xs') +
                ' Drillen</button>'
              : '') +
            '</div>' +
            '</div>' +
            (courseChipsHtml || videosHtml || resourcesHtml
              ? '<div class="resource-links">' + courseChipsHtml + videosHtml + resourcesHtml + '</div>'
              : '') +
            (isNoteOpen
              ? '<div class="note-box">' +
                '<label class="field-label" for="note-' +
                GGI1.UI.escHtml(t.id) +
                '">Eigene Lernnotiz zu ' +
                GGI1.UI.escHtml(t.chapter) +
                '</label>' +
                '<textarea id="note-' +
                GGI1.UI.escHtml(t.id) +
                '" class="textarea" data-action="topic-note" data-topic-id="' +
                GGI1.UI.escHtml(t.id) +
                '" placeholder="Stichpunkte, offene Fragen, typische Fehlerquellen …">' +
                GGI1.UI.escHtml(rec.note) +
                '</textarea>' +
                '<div class="note-box-foot">' +
                '<span>Wird automatisch lokal gespeichert</span>' +
                '<span class="mono" data-note-len="' +
                GGI1.UI.escHtml(t.id) +
                '">' +
                rec.note.length +
                ' Zeichen</span>' +
                '</div>' +
                '</div>'
              : '') +
            '</article>'
          );
        })
        .join('') +
      '</div>';
    syncSegmented(host);
  }

  function renderKgueListHtml(storeState) {
    const kgues = (GGI1.SYLLABUS && GGI1.SYLLABUS.kgues) || [];
    return kgues
      .map((k) => {
        const isUpcoming = k.status === 'upcoming';
        const checked = Boolean(storeState.kgues && storeState.kgues[k.id]);
        const links = [];
        if (k.sectionUrl) {
          links.push(
            '<a class="resource-link" href="' +
              GGI1.UI.escHtml(k.sectionUrl) +
              '" target="_blank" rel="noopener noreferrer">' +
              GGI1.UI.svgIcon('external', 'icon--xs') +
              ' Moodle</a>'
          );
        }
        if (k.sheetUrl) {
          links.push(
            '<a class="resource-link" href="' +
              GGI1.UI.escHtml(k.sheetUrl) +
              '" target="_blank" rel="noopener noreferrer">' +
              GGI1.UI.svgIcon('book', 'icon--xs') +
              ' Blatt</a>'
          );
        }
        if (k.solutionUrl) {
          links.push(
            '<a class="resource-link" href="' +
              GGI1.UI.escHtml(k.solutionUrl) +
              '" target="_blank" rel="noopener noreferrer">' +
              GGI1.UI.svgIcon('check', 'icon--xs') +
              ' Lösung</a>'
          );
        }
        if (k.codeUrl) {
          links.push(
            '<a class="resource-link" href="' +
              GGI1.UI.escHtml(k.codeUrl) +
              '" target="_blank" rel="noopener noreferrer">' +
              GGI1.UI.svgIcon('code', 'icon--xs') +
              ' Quellcode</a>'
          );
        }

        return (
          '<div class="kgue-row' +
          (isUpcoming ? ' kgue-row--upcoming' : '') +
          '">' +
          '<div class="kgue-left">' +
          '<input type="checkbox" class="kgue-check" id="chk-' +
          GGI1.UI.escHtml(k.id) +
          '" data-action="toggle-kgue" data-kgue-id="' +
          GGI1.UI.escHtml(k.id) +
          '"' +
          (checked ? ' checked' : '') +
          (isUpcoming ? ' disabled' : '') +
          ' aria-label="' +
          GGI1.UI.escHtml(k.title) +
          ' als bearbeitet markieren">' +
          '<div>' +
          '<div class="topic-head">' +
          '<label class="kgue-title" for="chk-' +
          GGI1.UI.escHtml(k.id) +
          '">' +
          GGI1.UI.escHtml(k.title) +
          '</label>' +
          '<span class="badge badge--neutral">' +
          GGI1.UI.escHtml((k.moduleId || '').toUpperCase()) +
          '</span>' +
          (isUpcoming
            ? '<span class="badge badge--warn">Folgt in Moodle</span>'
            : checked
              ? '<span class="badge badge--ok">Bearbeitet</span>'
              : '<span class="badge badge--info">Verfügbar</span>') +
          '</div>' +
          (k.tasks ? '<p class="kgue-desc">' + GGI1.UI.escHtml(k.tasks) + '</p>' : '') +
          (k.note && !isUpcoming
            ? '<p class="field-hint" style="margin-top:3px;">' + GGI1.UI.escHtml(k.note) + '</p>'
            : '') +
          '</div>' +
          '</div>' +
          '<div class="resource-links">' +
          links.join('') +
          '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  function renderReferenceSegmentHtml() {
    if (!GGI1.CHEATSHEET) return '';
    const cs = GGI1.CHEATSHEET;
    const traps = cs.traps || [];
    const complexity = cs.complexity || [];

    const subTabsHtml =
      '<div class="lab-toolbar">' +
      '<div class="segmented" role="tablist" aria-label="Nachschlagewerk wählen" data-seg-id="ref-tab">' +
      '<button type="button" role="tab" class="segmented-btn' +
      (uiState.refTab === 'traps' ? ' is-active' : '') +
      '" aria-selected="' +
      (uiState.refTab === 'traps' ? 'true' : 'false') +
      '" data-action="ref-tab" data-tab="traps">' +
      GGI1.UI.svgIcon('alert', 'icon--sm') +
      ' Top-' +
      traps.length +
      ' Prüfungsfallen</button>' +
      '<button type="button" role="tab" class="segmented-btn' +
      (uiState.refTab === 'matrix' ? ' is-active' : '') +
      '" aria-selected="' +
      (uiState.refTab === 'matrix' ? 'true' : 'false') +
      '" data-action="ref-tab" data-tab="matrix">' +
      GGI1.UI.svgIcon('book', 'icon--sm') +
      ' Komplexitäts-Matrix (' +
      complexity.length +
      ')</button>' +
      '</div>' +
      '</div>';

    if (uiState.refTab === 'traps') {
      const filteredTraps = traps.filter((t) => {
        if (uiState.trapModule !== 'all' && t.moduleId !== uiState.trapModule) return false;
        if (uiState.trapSeverity === 'kritisch' && t.severity !== 'kritisch') return false;
        return true;
      });

      const trapCardsHtml = filteredTraps
        .map((t) => {
          const sevCls = t.severity === 'kritisch' ? 'badge--danger' : 'badge--warn';
          return (
            '<article class="trap-item">' +
            '<div class="trap-item-head">' +
            '<div class="trap-title-wrap">' +
            '<span class="trap-num">#' +
            GGI1.UI.escHtml(t.num) +
            '</span>' +
            '<h3>' +
            GGI1.UI.escHtml(t.title) +
            '</h3>' +
            '</div>' +
            '<span class="badge ' +
            sevCls +
            '">' +
            GGI1.UI.escHtml(t.severity === 'kritisch' ? 'Kritisch' : 'Hoch') +
            '</span>' +
            '</div>' +
            '<p class="trap-summary">' +
            GGI1.UI.escHtml(t.summary) +
            '</p>' +
            '<div class="code-compare">' +
            '<div class="code-compare-col code-compare-col--wrong">' +
            '<div class="code-compare-label">Falsch / Typische Falle</div>' +
            '<pre class="code-compare-pre"><code>' +
            GGI1.UI.escHtml(t.wrongCode) +
            '</code></pre>' +
            '</div>' +
            '<div class="code-compare-col code-compare-col--right">' +
            '<div class="code-compare-label">Richtig (RWTH-Skript)</div>' +
            '<pre class="code-compare-pre"><code>' +
            GGI1.UI.escHtml(t.rightCode) +
            '</code></pre>' +
            '</div>' +
            '</div>' +
            '<div class="trap-rule"><strong>Merkregel:</strong> ' +
            GGI1.UI.escHtml(t.rule) +
            '</div>' +
            '<div class="trap-foot">' +
            '<div class="filter-bar">' +
            '<span class="badge badge--neutral">' +
            GGI1.UI.escHtml((t.moduleId || '').toUpperCase()) +
            '</span>' +
            '<span class="badge badge--neutral">' +
            GGI1.UI.escHtml(t.chapter) +
            '</span>' +
            '</div>' +
            (t.labPreset
              ? '<button type="button" class="btn btn--xs btn--secondary" data-action="trap-open-lab" data-trap-id="' +
                GGI1.UI.escHtml(t.id) +
                '">' +
                GGI1.UI.svgIcon('lab', 'icon--xs') +
                ' Im Labor prüfen</button>'
              : '') +
            '</div>' +
            '</article>'
          );
        })
        .join('');

      return (
        subTabsHtml +
        '<div class="sheet">' +
        '<div class="sheet-header">' +
        '<div>' +
        '<h2>Top-' +
        traps.length +
        ' Prüfungsfallen in GGI 1</h2>' +
        '<p class="sheet-subtitle">Direkter Falsch-vs.-Richtig-Vergleich der häufigsten Fehlerquellen aus dem Skript.</p>' +
        '</div>' +
        '</div>' +
        '<div class="filter-bar">' +
        ['all', 'm1', 'm2', 'm3', 'm4']
          .map(
            (m) =>
              '<button type="button" class="chip' +
              (uiState.trapModule === m ? ' is-active' : '') +
              '" data-action="trap-mod" data-mod="' +
              m +
              '">' +
              (m === 'all' ? 'Alle Module (' + traps.length + ')' : m.toUpperCase()) +
              '</button>'
          )
          .join('') +
        '<button type="button" class="chip' +
        (uiState.trapSeverity === 'kritisch' ? ' is-active' : '') +
        '" data-action="trap-sev">Nur kritische Fallen</button>' +
        '</div>' +
        '</div>' +
        '<div class="trap-grid">' +
        (trapCardsHtml ||
          '<div class="sheet"><div class="empty-state">Keine Prüfungsfallen für diesen Filter.</div></div>') +
        '</div>'
      );
    }

    // Complexity Matrix with Active-Recall Mask Mode
    const categories = ['all'];
    complexity.forEach((row) => {
      if (row.category && categories.indexOf(row.category) === -1) {
        categories.push(row.category);
      }
    });

    const filteredRows =
      uiState.matrixCategory === 'all'
        ? complexity
        : complexity.filter((r) => r.category === uiState.matrixCategory);

    const quizCols = ['best', 'avg', 'worst', 'space', 'stable'];

    const rowsHtml = filteredRows
      .map((row) => {
        const cells = quizCols
          .map((col) => {
            const val = row[col] || '–';
            if (!uiState.matrixLearnMode) {
              return '<td class="mono-cell">' + GGI1.UI.escHtml(val) + '</td>';
            }
            const key = row.id + ':' + col;
            const revealed = uiState.matrixRevealed.has(key);
            return (
              '<td>' +
              '<button type="button" class="matrix-cell ' +
              (revealed ? 'is-revealed' : 'is-masked') +
              '" data-action="matrix-reveal" data-cell-key="' +
              GGI1.UI.escHtml(key) +
              '" aria-pressed="' +
              (revealed ? 'true' : 'false') +
              '" title="' +
              (revealed ? 'Wieder verdecken' : 'Klicken zum Aufdecken') +
              '">' +
              (revealed ? GGI1.UI.escHtml(val) : '?') +
              '</button>' +
              '</td>'
            );
          })
          .join('');

        return (
          '<tr>' +
          '<td><strong>' +
          GGI1.UI.escHtml(row.name) +
          '</strong><div class="field-hint">' +
          GGI1.UI.escHtml(row.scriptRef) +
          '</div></td>' +
          cells +
          '<td style="max-width:290px;font-size:0.81rem;color:var(--label-2);">' +
          GGI1.UI.escHtml(row.note) +
          '</td>' +
          '</tr>'
        );
      })
      .join('');

    return (
      subTabsHtml +
      '<div class="sheet sheet--flush">' +
      '<div class="sheet-header">' +
      '<div>' +
      '<h2>Komplexitäts-Matrix (Kap. 6–10)</h2>' +
      '<p class="sheet-subtitle">Alle klausurrelevanten Laufzeiten, Zusatzspeicher und Stabilitäten. Im Lernmodus kannst du einzelne Zellen zum aktiven Abfragen anklicken.</p>' +
      '</div>' +
      '<div class="matrix-toolbar">' +
      '<button type="button" class="btn btn--sm ' +
      (uiState.matrixLearnMode ? 'btn--primary' : 'btn--secondary') +
      '" data-action="matrix-toggle-learn" aria-pressed="' +
      (uiState.matrixLearnMode ? 'true' : 'false') +
      '">' +
      GGI1.UI.svgIcon(uiState.matrixLearnMode ? 'eye-off' : 'eye', 'icon--sm') +
      ' Lernmodus: Zellen abdecken</button>' +
      (uiState.matrixLearnMode
        ? '<button type="button" class="btn btn--xs btn--secondary" data-action="matrix-reveal-all">Alle aufdecken</button>' +
          '<button type="button" class="btn btn--xs btn--ghost" data-action="matrix-hide-all">Alle verdecken</button>'
        : '') +
      '</div>' +
      '</div>' +
      '<div style="padding:12px 20px;border-bottom:0.5px solid var(--separator);">' +
      '<div class="filter-bar">' +
      categories
        .map(
          (cat) =>
            '<button type="button" class="chip' +
            (uiState.matrixCategory === cat ? ' is-active' : '') +
            '" data-action="matrix-cat" data-cat="' +
            GGI1.UI.escHtml(cat) +
            '">' +
            GGI1.UI.escHtml(cat === 'all' ? 'Alle Kategorien' : cat) +
            '</button>'
        )
        .join('') +
      '</div>' +
      '</div>' +
      '<div class="table-wrap">' +
      '<table class="data-table">' +
      '<thead><tr><th>Algorithmus / Datenstruktur</th><th>Best</th><th>Average</th><th>Worst</th><th>Speicher</th><th>Stabil</th><th>Hinweis</th></tr></thead>' +
      '<tbody>' +
      rowsHtml +
      '</tbody>' +
      '</table>' +
      '</div>' +
      '</div>'
    );
  }

  function renderSyllabus() {
    const el = document.getElementById('view-syllabus');
    if (!el || !GGI1.STORE || !GGI1.SYLLABUS) return;

    const storeState = GGI1.STORE.getState();
    const syl = GGI1.SYLLABUS;
    const metrics = computeReadiness(storeState);
    const modules = syl.modules || [];
    const quickLinks = (syl.quickLinks || []).slice(0, 8);

    const topSegmentHtml =
      '<div class="lab-toolbar">' +
      '<div class="segmented" role="tablist" aria-label="Lernplan-Bereich wählen" data-seg-id="syl-segment">' +
      '<button type="button" role="tab" class="segmented-btn' +
      (uiState.sylSegment === 'topics' ? ' is-active' : '') +
      '" aria-selected="' +
      (uiState.sylSegment === 'topics' ? 'true' : 'false') +
      '" data-action="syl-segment" data-seg="topics">Themen (' +
      metrics.total +
      ')</button>' +
      '<button type="button" role="tab" class="segmented-btn' +
      (uiState.sylSegment === 'kgue' ? ' is-active' : '') +
      '" aria-selected="' +
      (uiState.sylSegment === 'kgue' ? 'true' : 'false') +
      '" data-action="syl-segment" data-seg="kgue">KGÜ 01–12</button>' +
      '<button type="button" role="tab" class="segmented-btn' +
      (uiState.sylSegment === 'reference' ? ' is-active' : '') +
      '" aria-selected="' +
      (uiState.sylSegment === 'reference' ? 'true' : 'false') +
      '" data-action="syl-segment" data-seg="reference">Fallen &amp; Matrix</button>' +
      '</div>' +
      '<span class="badge badge--ok" id="syllabus-vo-count">VO-Videos: ' +
      metrics.videosWatched +
      ' / ' +
      metrics.videosTotal +
      '</span>' +
      '</div>';

    let segmentBodyHtml = '';

    if (uiState.sylSegment === 'topics') {
      const moduleBtns =
        '<button type="button" class="segmented-btn' +
        (uiState.sylModule === 'all' ? ' is-active' : '') +
        '" data-action="syl-mod" data-mod="all">Alle Module</button>' +
        modules
          .map(
            (m) =>
              '<button type="button" class="segmented-btn' +
              (uiState.sylModule === m.id ? ' is-active' : '') +
              '" data-action="syl-mod" data-mod="' +
              GGI1.UI.escHtml(m.id) +
              '">' +
              GGI1.UI.escHtml(m.short) +
              ' (' +
              GGI1.UI.escHtml(m.chapters) +
              ')</button>'
          )
          .join('');

      const masteryChips = [
        { id: 'all', label: 'Alle' },
        { id: '0', label: 'Offen (' + metrics.s0 + ')' },
        { id: '1', label: 'Verstanden (' + metrics.s1 + ')' },
        { id: '2', label: 'Klausursicher (' + metrics.s2 + ')' },
        { id: 'flagged', label: 'Markiert (' + metrics.flaggedCount + ')' }
      ]
        .map(
          (f) =>
            '<button type="button" class="chip' +
            (uiState.sylMastery === f.id ? ' is-active' : '') +
            '" data-action="syl-mastery" data-mastery="' +
            f.id +
            '">' +
            GGI1.UI.escHtml(f.label) +
            '</button>'
        )
        .join('');

      const quickLinksHtml = quickLinks
        .map((ql) => {
          const extra = ql.type === 'forum' ? ' resource-link--forum' : '';
          return (
            '<a class="resource-link' +
            extra +
            '" href="' +
            GGI1.UI.escHtml(ql.url) +
            '" target="_blank" rel="noopener noreferrer" title="' +
            GGI1.UI.escHtml(ql.note || ql.label) +
            '">' +
            GGI1.UI.svgIcon(resourceIcon(ql.type), 'icon--xs') +
            '<span>' +
            GGI1.UI.escHtml(ql.label) +
            '</span>' +
            '</a>'
          );
        })
        .join('');

      segmentBodyHtml =
        '<section class="sheet">' +
        '<div class="sheet-header">' +
        '<div>' +
        '<h2>Prüfungsthemen (Kap. 1–11 + 9.4 AVL)</h2>' +
        '<p class="sheet-subtitle">Verfolge deinen 3-stufigen Lernstand, springe direkt in Video-Kurs, Labor, Drill oder RWTHmoodle.</p>' +
        '</div>' +
        '</div>' +
        '<div class="lab-toolbar" style="margin-bottom:12px;">' +
        '<div class="segmented" role="group" aria-label="Modul filtern" data-seg-id="syl-module">' +
        moduleBtns +
        '</div>' +
        '<div class="search-wrap">' +
        GGI1.UI.svgIcon('search', 'icon--sm') +
        '<label class="sr-only" for="syllabus-search">Themen durchsuchen</label>' +
        '<input id="syllabus-search" type="search" class="search-input" value="' +
        GGI1.UI.escHtml(uiState.sylQuery) +
        '" placeholder="Thema, Kapitel oder Notiz suchen …">' +
        '</div>' +
        '</div>' +
        '<div class="filter-bar" style="margin-bottom:12px;">' +
        masteryChips +
        '</div>' +
        '<div class="resource-links" aria-label="RWTHmoodle-Schnelllinks">' +
        quickLinksHtml +
        '</div>' +
        '</section>' +
        '<section class="sheet sheet--flush" aria-label="Themenliste">' +
        '<div class="sheet-header">' +
        '<h3>Alle Themen</h3>' +
        '<span class="badge badge--neutral" id="syllabus-filtered-count"></span>' +
        '</div>' +
        '<div id="syllabus-topics-host"></div>' +
        '</section>';
    } else if (uiState.sylSegment === 'kgue') {
      segmentBodyHtml =
        '<section class="sheet sheet--flush" id="syllabus-kgue-section" aria-label="Kleingruppenübungen KGÜ 01 bis 12">' +
        '<div class="sheet-header">' +
        '<div>' +
        '<h2>Kleingruppenübungen (KGÜ 01–12)</h2>' +
        '<p class="sheet-subtitle">KGÜ 01–07 mit Aufgabenblatt, Lösung &amp; Quellcode aus Moodle. Weitere Übungen folgen laufend.</p>' +
        '</div>' +
        '<span class="badge badge--info" id="syllabus-kgue-count">' +
        metrics.kgueDone +
        ' / ' +
        metrics.kgueAvailable +
        ' erledigt</span>' +
        '</div>' +
        '<div class="kgue-list" id="syllabus-kgue-host">' +
        renderKgueListHtml(storeState) +
        '</div>' +
        '</section>';
    } else {
      segmentBodyHtml = renderReferenceSegmentHtml();
    }

    el.innerHTML = '<div class="view-stack">' + topSegmentHtml + segmentBodyHtml + '</div>';

    if (uiState.sylSegment === 'topics') {
      renderSyllabusTopicsOnly();
    }
    syncSegmented(el);
  }

  /* =========================================================================
   * Sync & Backup Modal Dialog (with Merge Sync & QR Device Pairing)
   * ========================================================================= */

  function getSyncStatusMeta(cfg) {
    if (!cfg || (!cfg.token && !cfg.gistId)) {
      return { cls: 'is-idle', text: 'Nicht verbunden', dot: 'idle' };
    }
    if (cfg.lastStatus === 'syncing') {
      return { cls: 'is-ok', text: 'Synchronisiert …', dot: 'syncing' };
    }
    if (cfg.lastStatus === 'error') {
      return { cls: 'is-error', text: 'Sync-Fehler', dot: 'error' };
    }
    if (cfg.pendingPush) {
      return { cls: 'is-warn', text: 'Offline – Änderungen warten', dot: 'pending' };
    }
    if (cfg.autoSync) {
      return { cls: 'is-ok', text: 'Auto-Sync aktiv', dot: 'ok' };
    }
    return { cls: 'is-ok', text: 'Verbunden (manuell)', dot: 'ok' };
  }

  function renderSyncDialog() {
    const body = document.getElementById('sync-dialog-body');
    if (!body || !GGI1.SYNC) return;
    const cfg = GGI1.SYNC.getConfig();
    const storeState = GGI1.STORE ? GGI1.STORE.getState() : { settings: {} };
    const pt1Val = (storeState.settings && storeState.settings.pt1Date) || '';
    const pt2Val = (storeState.settings && storeState.settings.pt2Date) || '';
    const statusMeta = getSyncStatusMeta(cfg);

    const canPair = Boolean(cfg.token && cfg.gistId);
    let pairSectionHtml = '';
    if (canPair) {
      let qrHtml = '';
      if (uiState.syncShowQr) {
        try {
          const link = GGI1.SYNC.buildPairingLink();
          qrHtml = '<div class="qr-box">' + GGI1.SYNC.renderQrSvg(link) + '</div>';
        } catch (err) {
          qrHtml =
            '<div class="error-banner" role="alert">' +
            GGI1.UI.svgIcon('alert', 'icon--sm') +
            '<span>' +
            GGI1.UI.escHtml(err.message || 'QR-Code konnte nicht erzeugt werden.') +
            '</span></div>';
        }
      }
      pairSectionHtml =
        '<div class="sync-section">' +
        '<h3>Gerät koppeln (Handy / Laptop)</h3>' +
        '<div class="pair-card">' +
        '<p class="field-hint">Scanne den QR-Code auf deinem zweiten Gerät oder kopiere den Kopplungs-Link. Nach dem Öffnen wird das Token direkt aus der URL entfernt und Auto-Sync aktiviert.</p>' +
        '<div class="sync-actions">' +
        '<button type="button" class="btn btn--secondary btn--sm" data-action="sync-toggle-qr" aria-expanded="' +
        (uiState.syncShowQr ? 'true' : 'false') +
        '">' +
        GGI1.UI.svgIcon('qr', 'icon--sm') +
        ' ' +
        (uiState.syncShowQr ? 'QR-Code ausblenden' : 'QR-Code anzeigen') +
        '</button>' +
        '<button type="button" class="btn btn--primary btn--sm" data-action="sync-copy-pair">' +
        GGI1.UI.svgIcon('copy', 'icon--sm') +
        ' Kopplungs-Link kopieren</button>' +
        '</div>' +
        qrHtml +
        '<div class="pair-security-hint">' +
        '<strong>Sicherheitshinweis:</strong> Der Kopplungs-Link enthält dein GitHub-Gist-Token. Nur privat zwischen deinen eigenen Geräten teilen.' +
        '</div>' +
        '</div>' +
        '</div>';
    }

    body.innerHTML =
      '<div class="sync-section">' +
      '<h3>Klausurtermine (lokal)</h3>' +
      '<p class="field-hint">Optional für den Countdown in der Übersicht. Wird nur lokal gespeichert.</p>' +
      '<form id="exam-dates-form" class="view-stack" style="gap:10px;">' +
      '<div class="split-grid split-grid--2">' +
      '<div class="field">' +
      '<label class="field-label" for="exam-pt1-input">1. Prüfungstermin</label>' +
      '<input id="exam-pt1-input" name="pt1Date" type="date" class="text-input text-input--mono" value="' +
      GGI1.UI.escHtml(pt1Val) +
      '">' +
      '</div>' +
      '<div class="field">' +
      '<label class="field-label" for="exam-pt2-input">2. Prüfungstermin (optional)</label>' +
      '<input id="exam-pt2-input" name="pt2Date" type="date" class="text-input text-input--mono" value="' +
      GGI1.UI.escHtml(pt2Val) +
      '">' +
      '</div>' +
      '</div>' +
      '<div><button type="submit" class="btn btn--secondary btn--sm">Termine speichern</button></div>' +
      '</form>' +
      '</div>' +
      '<div class="sync-section">' +
      '<h3>GitHub Gist Sync (optional)</h3>' +
      '<div class="sync-status-row">' +
      '<span class="sync-status-pill ' +
      statusMeta.cls +
      '"><span class="sync-dot" data-status="' +
      statusMeta.dot +
      '"></span> ' +
      GGI1.UI.escHtml(statusMeta.text) +
      '</span>' +
      '<span class="field-hint">Letzter Sync: <strong>' +
      GGI1.UI.escHtml(GGI1.UI.formatIsoTimestamp(cfg.lastSyncAt)) +
      '</strong></span>' +
      '</div>' +
      '<p class="field-hint">Dein Personal Access Token (Scope <code>gist</code>) bleibt lokal im Browser. Datei im Gist: <code>' +
      GGI1.UI.escHtml(GGI1.SYNC.GIST_FILENAME) +
      '</code>.</p>' +
      '<form id="sync-config-form" class="view-stack" style="gap:10px;">' +
      '<div class="field">' +
      '<label class="field-label" for="sync-token-input">GitHub Personal Access Token (Scope: gist)</label>' +
      '<input id="sync-token-input" name="token" type="password" class="text-input text-input--mono" value="' +
      GGI1.UI.escHtml(cfg.token) +
      '" placeholder="Persönliches GitHub-Token einfügen …" autocomplete="off">' +
      '</div>' +
      '<div class="field">' +
      '<label class="field-label" for="sync-gist-input">Gist-ID (leer lassen erstellt ein neues geheimes Gist)</label>' +
      '<input id="sync-gist-input" name="gistId" type="text" class="text-input text-input--mono" value="' +
      GGI1.UI.escHtml(cfg.gistId) +
      '" placeholder="z. B. 32-stellige Gist-ID oder Gist-URL">' +
      '</div>' +
      '<label class="checkbox-row">' +
      '<input id="sync-auto-checkbox" name="autoSync" type="checkbox"' +
      (cfg.autoSync ? ' checked' : '') +
      '>' +
      '<span>Auto-Sync aktivieren (synchronisiert Änderungen &amp; Tab-Wechsel automatisch)</span>' +
      '</label>' +
      '<div class="sync-actions">' +
      '<button type="button" class="btn btn--primary btn--sm" data-action="sync-now" ' +
      (uiState.syncBusy ? 'disabled' : '') +
      '>' +
      GGI1.UI.svgIcon('sync', 'icon--sm') +
      ' Jetzt synchronisieren (Merge)</button>' +
      '<button type="submit" class="btn btn--secondary btn--sm" ' +
      (uiState.syncBusy ? 'disabled' : '') +
      '>Speichern</button>' +
      '<button type="button" class="btn btn--secondary btn--sm" data-action="sync-push" ' +
      (uiState.syncBusy ? 'disabled' : '') +
      '>' +
      GGI1.UI.svgIcon('upload', 'icon--sm') +
      ' Push</button>' +
      '<button type="button" class="btn btn--secondary btn--sm" data-action="sync-pull" ' +
      (uiState.syncBusy ? 'disabled' : '') +
      '>' +
      GGI1.UI.svgIcon('download', 'icon--sm') +
      ' Pull</button>' +
      (cfg.token || cfg.gistId
        ? '<button type="button" class="btn btn--ghost btn--sm" data-action="sync-clear">Trennen</button>'
        : '') +
      '</div>' +
      '</form>' +
      (cfg.gistId
        ? '<div class="field-hint">Gist-ID: <code class="mono">' + GGI1.UI.escHtml(cfg.gistId) + '</code></div>'
        : '') +
      (cfg.lastError
        ? '<div class="error-banner" role="alert">' +
          GGI1.UI.svgIcon('alert', 'icon--sm') +
          '<span>' +
          GGI1.UI.escHtml(cfg.lastError) +
          '</span></div>'
        : '') +
      '</div>' +
      pairSectionHtml +
      '<div class="sync-section">' +
      '<h3>Lokales JSON-Backup</h3>' +
      '<p class="field-hint">Speichere deinen Lernstand als JSON-Datei oder importiere ein vorhandenes Backup.</p>' +
      '<div class="sync-actions">' +
      '<button type="button" class="btn btn--secondary btn--sm" data-action="backup-export">' +
      GGI1.UI.svgIcon('download', 'icon--sm') +
      ' JSON-Backup herunterladen</button>' +
      '<label class="btn btn--secondary btn--sm" for="backup-file-input" style="cursor:pointer;">' +
      GGI1.UI.svgIcon('upload', 'icon--sm') +
      ' JSON-Datei importieren</label>' +
      '<input id="backup-file-input" type="file" accept=".json,application/json" class="sr-only">' +
      '</div>' +
      '<form id="backup-paste-form" class="view-stack" style="gap:8px;margin-top:6px;">' +
      '<label class="field-label" for="backup-paste-input">Oder JSON direkt einfügen</label>' +
      '<textarea id="backup-paste-input" name="json" class="textarea text-input--mono" placeholder="{ &quot;version&quot;: 1, &quot;topics&quot;: { … } }">' +
      GGI1.UI.escHtml(uiState.syncImportText) +
      '</textarea>' +
      '<div><button type="submit" class="btn btn--secondary btn--sm">Eingefügtes JSON importieren</button></div>' +
      '</form>' +
      '</div>' +
      '<div class="sync-section">' +
      '<h3>Lernstand zurücksetzen</h3>' +
      (!uiState.syncConfirmReset
        ? '<div><button type="button" class="btn btn--danger btn--sm" data-action="reset-ask">' +
          GGI1.UI.svgIcon('trash', 'icon--sm') +
          ' Alle lokalen Lernstände zurücksetzen</button></div>'
        : '<div class="inline-confirm" role="alert">' +
          '<span>Wirklich alle Themenstände, Notizen, Video-Kurs-Fortschritte, Fehler-Queue und Klausurverläufe löschen?</span>' +
          '<div class="inline-confirm-actions">' +
          '<button type="button" class="btn btn--danger btn--xs" data-action="reset-confirm">Endgültig löschen</button>' +
          '<button type="button" class="btn btn--secondary btn--xs" data-action="reset-cancel">Abbrechen</button>' +
          '</div></div>') +
      '</div>';
  }

  let dialogClosingTimer = null;

  function openSyncDialog() {
    const dialog = document.getElementById('sync-dialog');
    if (!dialog) return;
    if (dialogClosingTimer) {
      clearTimeout(dialogClosingTimer);
      dialogClosingTimer = null;
    }
    dialog.classList.remove('is-closing');
    dialog.style.transition = '';
    dialog.style.transform = '';
    uiState.syncConfirmReset = false;
    renderSyncDialog();
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', 'open');
    }
  }

  function closeSyncDialog() {
    const dialog = document.getElementById('sync-dialog');
    if (!dialog || !dialog.open) return;
    if (dialogClosingTimer) return;
    if (prefersReducedMotion() || typeof dialog.close !== 'function') {
      dialog.classList.remove('is-closing');
      dialog.style.transition = '';
      dialog.style.transform = '';
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
      return;
    }
    dialog.style.transition = '';
    dialog.style.transform = '';
    dialog.classList.add('is-closing');
    dialogClosingTimer = setTimeout(() => {
      dialogClosingTimer = null;
      dialog.classList.remove('is-closing');
      if (dialog.open && typeof dialog.close === 'function') {
        dialog.close();
      }
    }, 190);
  }

  function saveSyncFormIfPresent() {
    const form = document.getElementById('sync-config-form');
    if (!form || !GGI1.SYNC) return;
    GGI1.SYNC.saveConfig({
      token: form.elements.token ? form.elements.token.value : '',
      gistId: form.elements.gistId ? form.elements.gistId.value : '',
      autoSync: form.elements.autoSync ? form.elements.autoSync.checked : false
    });
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'readonly');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }

  /* =========================================================================
   * Fluid Motion: Press Feedback, Sliding Segmented Thumbs, Topbar & Rubber-Band
   * ========================================================================= */

  const segThumbCache = new Map();
  let lastInteractedSegId = null;
  let lastInteractedAt = 0;
  let skipNextSyllabusTopicRerender = false;
  let skipNextKgueRerender = false;
  let themeTransitionTimer = null;

  function pulsePopClass(el, ms) {
    if (!el || prefersReducedMotion()) return;
    el.classList.remove('is-popping');
    void el.offsetWidth;
    el.classList.add('is-popping');
    setTimeout(() => el.classList.remove('is-popping'), ms || 260);
  }

  function initPressFeedback() {
    const PRESS_SELECTOR =
      'button:not(:disabled), a.btn, a.chip, a.resource-link, a.video-open-link, a.video-poster, label.btn, .kgue-check';
    let activePress = null;

    function releasePress(immediate) {
      if (!activePress) return;
      const cur = activePress;
      activePress = null;
      const elapsed = performance.now() - cur.startedAt;
      const delay = immediate ? 0 : Math.max(0, 90 - elapsed);
      if (delay <= 0) {
        cur.el.classList.remove('is-pressed');
      } else {
        setTimeout(() => cur.el.classList.remove('is-pressed'), delay);
      }
    }

    document.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const target = e.target && e.target.closest ? e.target.closest(PRESS_SELECTOR) : null;
        if (!target || target.disabled) return;

        const segContainer = target.closest('[data-seg-id]');
        if (segContainer) {
          lastInteractedSegId = segContainer.getAttribute('data-seg-id');
          lastInteractedAt = Date.now();
        }

        if (activePress && activePress.el !== target) {
          releasePress(true);
        }
        target.classList.add('is-pressed');
        activePress = {
          el: target,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          startedAt: performance.now()
        };
      },
      { passive: true }
    );

    document.addEventListener(
      'pointermove',
      (e) => {
        if (!activePress || e.pointerId !== activePress.pointerId) return;
        const dx = e.clientX - activePress.startX;
        const dy = e.clientY - activePress.startY;
        if (dx * dx + dy * dy > 100) {
          releasePress(true);
        }
      },
      { passive: true }
    );

    document.addEventListener('pointerup', () => releasePress(false), { passive: true });
    document.addEventListener('pointercancel', () => releasePress(true), { passive: true });
  }

  function getSegVariant(activeBtn) {
    if (!activeBtn || !activeBtn.classList) return 'default';
    if (activeBtn.classList.contains('mastery-btn--s0')) return 's0';
    if (activeBtn.classList.contains('mastery-btn--s1')) return 's1';
    if (activeBtn.classList.contains('mastery-btn--s2')) return 's2';
    return 'default';
  }

  function syncSegmented(root, opts) {
    const scope = root || document;
    const instant = Boolean(opts && opts.instant);
    const forceAnimate = Boolean(opts && opts.forceAnimate);
    const containers = [];

    if (scope && scope.nodeType === 1 && scope.hasAttribute('data-seg-id')) {
      containers.push(scope);
    }
    if (scope && typeof scope.querySelectorAll === 'function') {
      scope.querySelectorAll('[data-seg-id]').forEach((node) => containers.push(node));
    }

    const now = Date.now();
    const reduce = prefersReducedMotion();

    containers.forEach((container) => {
      if (container.offsetParent === null) return;
      const segId = container.getAttribute('data-seg-id');
      if (!segId) return;

      const active =
        container.querySelector(':scope > .is-active') ||
        container.querySelector(':scope > [aria-selected="true"]') ||
        container.querySelector(':scope > [aria-pressed="true"]');
      if (!active) return;

      let thumb = container.querySelector(':scope > .seg-thumb');
      if (!thumb) {
        thumb = document.createElement('span');
        thumb.className = 'seg-thumb';
        thumb.setAttribute('aria-hidden', 'true');
        container.insertBefore(thumb, container.firstChild);
      }
      container.classList.add('has-thumb');

      const left = active.offsetLeft;
      const top = active.offsetTop;
      const width = active.offsetWidth;
      const height = active.offsetHeight;
      if (width <= 0 || height <= 0) return;

      const variant = getSegVariant(active);
      const prev = segThumbCache.get(segId);
      const moved =
        Boolean(prev) &&
        (prev.left !== left || prev.top !== top || prev.width !== width || prev.height !== height);
      const userTriggered =
        forceAnimate || (segId === lastInteractedSegId && now - lastInteractedAt < 700);
      const shouldAnimate = !instant && !reduce && moved && userTriggered;

      if (shouldAnimate) {
        thumb.classList.add('is-instant');
        thumb.setAttribute('data-variant', prev.variant || variant);
        thumb.style.width = prev.width + 'px';
        thumb.style.height = prev.height + 'px';
        thumb.style.transform = 'translate3d(' + prev.left + 'px, ' + prev.top + 'px, 0)';
        thumb.classList.add('is-ready');
        void thumb.offsetWidth;
        thumb.classList.remove('is-instant');
        thumb.setAttribute('data-variant', variant);
        thumb.style.width = width + 'px';
        thumb.style.height = height + 'px';
        thumb.style.transform = 'translate3d(' + left + 'px, ' + top + 'px, 0)';
      } else {
        thumb.classList.add('is-instant');
        thumb.setAttribute('data-variant', variant);
        thumb.style.width = width + 'px';
        thumb.style.height = height + 'px';
        thumb.style.transform = 'translate3d(' + left + 'px, ' + top + 'px, 0)';
        thumb.classList.add('is-ready');
        void thumb.offsetWidth;
        if (typeof global.requestAnimationFrame === 'function') {
          global.requestAnimationFrame(() => thumb.classList.remove('is-instant'));
        } else {
          thumb.classList.remove('is-instant');
        }
      }

      segThumbCache.set(segId, { left, top, width, height, variant });
    });
  }

  function initDialogSwipeDismiss() {
    const dialog = document.getElementById('sync-dialog');
    if (!dialog) return;
    const header = dialog.querySelector('.modal-header');
    if (!header) return;

    let dragging = false;
    let startY = 0;
    let lastY = 0;
    let lastT = 0;
    let velocity = 0;
    let currentDy = 0;

    header.addEventListener(
      'touchstart',
      (e) => {
        if (global.innerWidth >= 640 || prefersReducedMotion() || !dialog.open || e.touches.length !== 1) {
          return;
        }
        if (e.target && e.target.closest('button')) return;
        dragging = true;
        startY = e.touches[0].clientY;
        lastY = startY;
        lastT = performance.now();
        velocity = 0;
        currentDy = 0;
        dialog.style.transition = 'none';
      },
      { passive: true }
    );

    header.addEventListener(
      'touchmove',
      (e) => {
        if (!dragging || e.touches.length !== 1) return;
        const y = e.touches[0].clientY;
        const now = performance.now();
        const dt = Math.max(now - lastT, 8);
        velocity = (y - lastY) / dt;
        lastY = y;
        lastT = now;

        const rawDy = y - startY;
        currentDy = rawDy >= 0 ? rawDy : -Math.min(18, Math.abs(rawDy) * 0.22);
        if (e.cancelable) e.preventDefault();
        dialog.style.transform = 'translate3d(0, ' + currentDy.toFixed(1) + 'px, 0)';
      },
      { passive: false }
    );

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      if (currentDy > 90 || (currentDy > 28 && velocity > 0.35)) {
        closeSyncDialog();
      } else {
        dialog.style.transition = 'transform 300ms cubic-bezier(0.32, 0.72, 0, 1)';
        dialog.style.transform = 'translate3d(0, 0, 0)';
        setTimeout(() => {
          dialog.style.transition = '';
          dialog.style.transform = '';
        }, 320);
      }
      currentDy = 0;
    }

    header.addEventListener('touchend', endDrag, { passive: true });
    header.addEventListener('touchcancel', endDrag, { passive: true });
  }

  let topbarScrolledState = null;

  function syncTopbarScrollState() {
    const topbar = document.querySelector('.topbar');
    if (!topbar) return;
    const scrolled = (global.scrollY || 0) > 8;
    if (scrolled !== topbarScrolledState) {
      topbarScrolledState = scrolled;
      topbar.classList.toggle('is-scrolled', scrolled);
    }
  }

  function initScrollEdgeHeader() {
    syncTopbarScrollState();
    global.addEventListener('scroll', syncTopbarScrollState, { passive: true });
  }

  function updateTabIndicator(animate) {
    const bar = document.getElementById('mobile-tab-bar');
    const indicator = document.getElementById('tab-bar-indicator');
    if (!bar || !indicator || bar.offsetParent === null) return;
    const active = bar.querySelector('.tab-item.is-active');
    if (!active) return;

    const left = active.offsetLeft;
    const width = active.offsetWidth;
    if (width <= 0) return;

    if (!animate) {
      indicator.classList.add('is-instant');
      indicator.style.width = width + 'px';
      indicator.style.transform = 'translate3d(' + left + 'px, 0, 0)';
      indicator.classList.add('is-ready');
      void indicator.offsetWidth;
      if (typeof global.requestAnimationFrame === 'function') {
        global.requestAnimationFrame(() => indicator.classList.remove('is-instant'));
      } else {
        indicator.classList.remove('is-instant');
      }
      return;
    }

    indicator.classList.remove('is-instant');
    indicator.style.width = width + 'px';
    indicator.style.transform = 'translate3d(' + left + 'px, 0, 0)';
    indicator.classList.add('is-ready');
  }

  function hasScrollableAncestor(target, dy) {
    let node = target && target.nodeType === 1 ? target : null;
    while (node && node !== document.body && node !== document.documentElement) {
      const style = global.getComputedStyle(node);
      const oy = style.overflowY;
      if ((oy === 'auto' || oy === 'scroll') && node.scrollHeight > node.clientHeight + 2) {
        if (dy > 0 && node.scrollTop > 0) return true;
        if (dy < 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 2) return true;
      }
      node = node.parentElement;
    }
    return false;
  }

  function initMobileRubberBand() {
    const canvas = document.getElementById('main-canvas');
    if (!canvas) return;

    let startX = 0;
    let startY = 0;
    let anchorY = 0;
    let pulling = false;
    let lockedOut = false;
    let currentOffset = 0;
    let settleTimer = null;

    function clearCanvasTransform() {
      if (settleTimer) {
        clearTimeout(settleTimer);
        settleTimer = null;
      }
      canvas.style.transition = '';
      canvas.style.transform = '';
      canvas.style.willChange = '';
      currentOffset = 0;
    }

    document.addEventListener(
      'touchstart',
      (e) => {
        if (prefersReducedMotion() || e.touches.length !== 1) return;
        if (document.querySelector('dialog[open]')) return;
        if (e.target && e.target.closest('input, textarea, select, [contenteditable]')) return;

        if (settleTimer) {
          clearCanvasTransform();
        }
        const t = e.touches[0];
        startX = t.clientX;
        startY = t.clientY;
        anchorY = t.clientY;
        pulling = false;
        lockedOut = false;
        currentOffset = 0;
      },
      { passive: true }
    );

    document.addEventListener(
      'touchmove',
      (e) => {
        if (lockedOut || prefersReducedMotion() || e.touches.length !== 1) return;
        if (document.querySelector('dialog[open]')) return;
        const t = e.touches[0];
        const dx = t.clientX - startX;
        const dy = t.clientY - startY;

        if (!pulling) {
          if (Math.abs(dx) > Math.abs(dy) * 1.15 && Math.abs(dx) > 6) {
            lockedOut = true;
            return;
          }
          const scrollY = global.scrollY || 0;
          const maxScroll = Math.max(0, document.documentElement.scrollHeight - global.innerHeight);
          const atTop = scrollY <= 1;
          const atBottom = scrollY >= maxScroll - 2;

          if ((atTop && dy > 6) || (atBottom && dy < -6)) {
            if (hasScrollableAncestor(e.target, dy)) {
              lockedOut = true;
              return;
            }
            pulling = true;
            anchorY = t.clientY;
          } else {
            return;
          }
        }

        const pullDy = t.clientY - anchorY;
        const scrollY = global.scrollY || 0;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - global.innerHeight);
        if ((pullDy > 0 && scrollY > 1) || (pullDy < 0 && scrollY < maxScroll - 2) || Math.abs(pullDy) < 0.5) {
          pulling = false;
          clearCanvasTransform();
          return;
        }

        if (e.cancelable) e.preventDefault();
        const maxPull = pullDy < 0 ? 88 : 72;
        const damped = Math.sign(pullDy) * (1 - 1 / (1 + (Math.abs(pullDy) * 0.62) / 145)) * maxPull;
        canvas.style.willChange = 'transform';
        canvas.style.transition = 'none';
        canvas.style.transform = 'translate3d(0, ' + damped.toFixed(1) + 'px, 0)';
        currentOffset = damped;
      },
      { passive: false }
    );

    function finishPull() {
      if (!pulling && Math.abs(currentOffset) < 0.5) return;
      pulling = false;
      if (Math.abs(currentOffset) < 0.5) {
        clearCanvasTransform();
        return;
      }
      canvas.style.transition = 'transform 420ms cubic-bezier(0.22, 1.08, 0.36, 1)';
      canvas.style.transform = 'translate3d(0, 0, 0)';
      const onEnd = () => {
        canvas.removeEventListener('transitionend', onEnd);
        clearCanvasTransform();
      };
      canvas.addEventListener('transitionend', onEnd, { once: true });
      settleTimer = setTimeout(() => {
        canvas.removeEventListener('transitionend', onEnd);
        clearCanvasTransform();
      }, 460);
    }

    document.addEventListener('touchend', finishPull, { passive: true });
    document.addEventListener('touchcancel', finishPull, { passive: true });
  }

  /* =========================================================================
   * Navigation & Deep-Link API (openTopic, openEpisode)
   * ========================================================================= */

  function navigate(viewId) {
    let target = viewId;
    if (target === 'reference') {
      uiState.sylSegment = 'reference';
      target = 'syllabus';
    }
    if (!VIEW_TITLES[target]) target = 'overview';

    const didChange = uiState.activeView !== target;

    if (
      uiState.activeView === 'lab' &&
      target !== 'lab' &&
      GGI1.LAB &&
      typeof GGI1.LAB.stopPlayback === 'function'
    ) {
      GGI1.LAB.stopPlayback();
    }
    uiState.activeView = target;

    const views = ['overview', 'course', 'syllabus', 'lab', 'trainer'];
    views.forEach((v) => {
      const sec = document.getElementById('view-' + v);
      if (!sec) return;
      const isAct = v === target;
      sec.hidden = !isAct;
      sec.classList.toggle('is-active', isAct);
    });

    document.querySelectorAll('.rail-item[data-view], .tab-item[data-view]').forEach((btn) => {
      const isAct = btn.getAttribute('data-view') === target;
      btn.classList.toggle('is-active', isAct);
      if (isAct) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    updateTabIndicator(didChange);

    const titleEl = document.getElementById('topbar-title');
    if (titleEl) titleEl.textContent = VIEW_TITLES[target] || 'Übersicht';

    if (target === 'overview') renderOverview();
    else if (target === 'course') renderCourse();
    else if (target === 'syllabus') renderSyllabus();
    else if (target === 'lab' && GGI1.LAB) GGI1.LAB.render();
    else if (target === 'trainer' && GGI1.TRAINER) GGI1.TRAINER.render();

    if (didChange) {
      global.scrollTo(0, 0);
      syncTopbarScrollState();
    }
  }

  function openTopic(topicId) {
    if (!topicId) return;
    uiState.sylSegment = 'topics';
    uiState.sylModule = 'all';
    uiState.sylMastery = 'all';
    uiState.sylQuery = '';
    uiState.sylHighlightedTopic = topicId;
    if (uiState.sylHighlightTimer) {
      clearTimeout(uiState.sylHighlightTimer);
    }

    navigate('syllabus');

    const row = document.getElementById('topic-row-' + topicId);
    if (row && typeof row.scrollIntoView === 'function') {
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    uiState.sylHighlightTimer = setTimeout(() => {
      uiState.sylHighlightedTopic = null;
      const curRow = document.getElementById('topic-row-' + topicId);
      if (curRow) curRow.classList.remove('is-highlighted');
    }, 2600);
  }

  function openEpisode(epId) {
    const episodes = getPlaylistEpisodes();
    const target = episodes.find((e) => e.id === epId) || episodes[0];
    if (target) {
      uiState.courseEpId = target.id;
      uiState.courseBlock = 'all';
      uiState.courseSubTab = 'script';
    }
    navigate('course');
  }

  /* =========================================================================
   * Event Wiring
   * ========================================================================= */

  function bindGlobalEvents() {
    // Desktop rail + mobile tab-bar nav items (tap active tab to smooth-scroll top)
    document.querySelectorAll('.rail-item[data-view], .tab-item[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const view = btn.getAttribute('data-view');
        if (view === uiState.activeView) {
          if ((global.scrollY || 0) > 12) {
            global.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
          }
          return;
        }
        navigate(view);
      });
    });

    global.addEventListener(
      'resize',
      () => {
        updateTabIndicator(false);
        syncSegmented(document, { instant: true });
      },
      { passive: true }
    );

    // Topbar utilities
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', () => {
        if (!prefersReducedMotion()) {
          document.documentElement.classList.add('theme-transitioning');
          themeToggle.classList.remove('is-cycling');
          void themeToggle.offsetWidth;
          themeToggle.classList.add('is-cycling');
          if (themeTransitionTimer) clearTimeout(themeTransitionTimer);
          themeTransitionTimer = setTimeout(() => {
            document.documentElement.classList.remove('theme-transitioning');
            themeToggle.classList.remove('is-cycling');
            themeTransitionTimer = null;
          }, 220);
        }
        if (GGI1.STORE && typeof GGI1.STORE.cycleTheme === 'function') {
          GGI1.STORE.cycleTheme();
        }
      });
    }

    // Focus Timer controls
    const btn25 = document.getElementById('timer-mode-25');
    const btn90 = document.getElementById('timer-mode-90');
    const btnToggle = document.getElementById('timer-toggle');
    const btnReset = document.getElementById('timer-reset');
    if (btn25) btn25.addEventListener('click', () => setFocusTimerMode(25));
    if (btn90) btn90.addEventListener('click', () => setFocusTimerMode(90));
    if (btnToggle) btnToggle.addEventListener('click', toggleFocusTimer);
    if (btnReset) btnReset.addEventListener('click', resetFocusTimer);

    // Sync dialog open/close (both rail and mobile topbar button)
    const syncOpen = document.getElementById('sync-open-btn');
    const syncTop = document.getElementById('sync-top-btn');
    const syncClose = document.getElementById('sync-close-btn');
    const syncDialog = document.getElementById('sync-dialog');
    if (syncOpen) syncOpen.addEventListener('click', openSyncDialog);
    if (syncTop) syncTop.addEventListener('click', openSyncDialog);
    if (syncClose) syncClose.addEventListener('click', closeSyncDialog);
    if (syncDialog) {
      syncDialog.addEventListener('click', (e) => {
        if (e.target === syncDialog) closeSyncDialog();
      });
    }

    // Overview delegated events
    const overviewEl = document.getElementById('view-overview');
    if (overviewEl) {
      overviewEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.getAttribute('data-action');
        if (action === 'open-topic') {
          openTopic(btn.getAttribute('data-topic-id'));
        } else if (action === 'open-episode') {
          openEpisode(btn.getAttribute('data-ep-id'));
        } else if (action === 'nav-course') {
          navigate('course');
        } else if (action === 'open-module') {
          uiState.sylSegment = 'topics';
          uiState.sylModule = btn.getAttribute('data-mod') || 'all';
          uiState.sylMastery = 'all';
          navigate('syllabus');
        } else if (action === 'nav-syllabus') {
          uiState.sylSegment = 'topics';
          navigate('syllabus');
        } else if (action === 'start-drill') {
          if (GGI1.TRAINER) GGI1.TRAINER.startDrill(btn.getAttribute('data-cat') || 'all');
        } else if (action === 'start-exam') {
          if (GGI1.TRAINER) GGI1.TRAINER.startExamSimulation();
        } else if (action === 'start-mistakes') {
          if (GGI1.TRAINER) GGI1.TRAINER.startMistakeQueue();
        } else if (action === 'open-qs-lab') {
          if (GGI1.LAB) GGI1.LAB.openPreset({ lab: 'quicksort', preset: 'quicksortOpenForum' });
        } else if (action === 'open-sync') {
          openSyncDialog();
        }
      });
    }

    // Video-Kurs delegated events
    const courseEl = document.getElementById('view-course');
    if (courseEl) {
      courseEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.getAttribute('data-action');
        const episodes = getPlaylistEpisodes();

        if (action === 'course-block') {
          uiState.courseBlock = btn.getAttribute('data-block') || 'all';
          renderCourse();
        } else if (action === 'course-select') {
          const epId = btn.getAttribute('data-ep-id');
          if (epId) {
            uiState.courseEpId = epId;
            renderCourse();
          }
        } else if (action === 'course-source') {
          const vidIdx = Number(btn.getAttribute('data-vid-idx'));
          if (!Number.isNaN(vidIdx) && uiState.courseEpId) {
            uiState.courseVideoIdx[uiState.courseEpId] = vidIdx;
            renderCourse();
          }
        } else if (action === 'course-toggle-done') {
          const epId = btn.getAttribute('data-ep-id');
          if (epId && GGI1.STORE) {
            const nowDone = GGI1.STORE.togglePlaylistDone(epId);
            toast(nowDone ? 'Episode als gesehen abgehakt.' : 'Episode wieder auf offen gesetzt.', 'ok');
          }
        } else if (action === 'course-prev' || action === 'course-next') {
          const curIdx = episodes.findIndex((ep) => ep.id === uiState.courseEpId);
          const delta = action === 'course-prev' ? -1 : 1;
          const nextEp = episodes[curIdx + delta];
          if (nextEp) {
            uiState.courseEpId = nextEp.id;
            renderCourse();
          }
        } else if (action === 'course-open-lab') {
          const epId = btn.getAttribute('data-ep-id');
          const ep = episodes.find((item) => item.id === epId);
          if (ep && ep.labPreset && GGI1.LAB) {
            GGI1.LAB.openPreset(ep.labPreset);
          }
        } else if (action === 'course-start-drill') {
          const cat = btn.getAttribute('data-cat') || 'all';
          if (GGI1.TRAINER) GGI1.TRAINER.startDrill(cat);
        } else if (action === 'course-subtab') {
          const tab = btn.getAttribute('data-tab');
          if (tab === 'script' || tab === 'quiz' || tab === 'notes') {
            uiState.courseSubTab = tab;
            renderCourse();
          }
        } else if (action === 'open-topic') {
          openTopic(btn.getAttribute('data-topic-id'));
        } else if (action === 'course-quiz-mc') {
          const epId = btn.getAttribute('data-ep-id');
          const qIdx = Number(btn.getAttribute('data-q-idx'));
          const optIdx = Number(btn.getAttribute('data-opt-idx'));
          const ep = episodes.find((item) => item.id === epId);
          if (!ep || !Array.isArray(ep.quiz) || !ep.quiz[qIdx] || !GGI1.QUIZZES) return;
          const q = normalizeCourseQuestion(ep.quiz[qIdx], ep.id, qIdx);
          const res = GGI1.QUIZZES.checkAnswer(q, optIdx);
          uiState.courseQuizDraft[ep.id + ':' + qIdx] = {
            userAnswer: q.options && q.options[optIdx] ? q.options[optIdx] : String(optIdx),
            selectedIdx: optIdx,
            result: res
          };
          if (GGI1.STORE) {
            skipNextCourseRerender = true;
            try {
              GGI1.STORE.setPlaylistQuizSolved(ep.id, qIdx, res.correct);
            } finally {
              skipNextCourseRerender = false;
            }
          }
          renderCourse();
        }
      });

      courseEl.addEventListener('submit', (e) => {
        const form = e.target.closest('form[data-action="course-quiz-submit"]');
        if (!form) return;
        e.preventDefault();
        const epId = form.getAttribute('data-ep-id');
        const qIdx = Number(form.getAttribute('data-q-idx'));
        const episodes = getPlaylistEpisodes();
        const ep = episodes.find((item) => item.id === epId);
        if (!ep || !Array.isArray(ep.quiz) || !ep.quiz[qIdx] || !GGI1.QUIZZES) return;
        const val = form.elements.answer ? form.elements.answer.value : '';
        if (!String(val).trim()) {
          toast('Bitte gib zuerst eine Antwort ein.', 'warn');
          return;
        }
        const q = normalizeCourseQuestion(ep.quiz[qIdx], ep.id, qIdx);
        const res = GGI1.QUIZZES.checkAnswer(q, val);
        uiState.courseQuizDraft[ep.id + ':' + qIdx] = {
          userAnswer: val,
          selectedIdx: null,
          result: res
        };
        if (GGI1.STORE) {
          skipNextCourseRerender = true;
          try {
            GGI1.STORE.setPlaylistQuizSolved(ep.id, qIdx, res.correct);
          } finally {
            skipNextCourseRerender = false;
          }
        }
        renderCourse();
      });

      courseEl.addEventListener('input', (e) => {
        const ta = e.target.closest('[data-action="course-note"]');
        if (!ta || !GGI1.STORE) return;
        const epId = ta.getAttribute('data-ep-id');
        const text = ta.value;
        const lenEl = document.getElementById('course-note-len');
        if (lenEl) lenEl.textContent = text.length + ' Zeichen';
        const timerKey = 'course:' + epId;
        if (noteDebounceTimers[timerKey]) clearTimeout(noteDebounceTimers[timerKey]);
        noteDebounceTimers[timerKey] = setTimeout(() => {
          GGI1.STORE.setPlaylistNote(epId, text);
        }, 220);
      });
    }

    // Syllabus (Themen + KGÜ + Fallen & Matrix) delegated events
    const sylEl = document.getElementById('view-syllabus');
    if (sylEl) {
      sylEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.getAttribute('data-action');

        if (action === 'syl-segment') {
          const seg = btn.getAttribute('data-seg');
          if (seg === 'topics' || seg === 'kgue' || seg === 'reference') {
            uiState.sylSegment = seg;
            renderSyllabus();
          }
        } else if (action === 'syl-mod') {
          uiState.sylModule = btn.getAttribute('data-mod') || 'all';
          renderSyllabus();
        } else if (action === 'syl-mastery') {
          uiState.sylMastery = btn.getAttribute('data-mastery') || 'all';
          renderSyllabus();
        } else if (action === 'syl-reset-filters') {
          uiState.sylModule = 'all';
          uiState.sylMastery = 'all';
          uiState.sylQuery = '';
          renderSyllabus();
        } else if (action === 'open-episode') {
          openEpisode(btn.getAttribute('data-ep-id'));
        } else if (action === 'set-mastery') {
          const tId = btn.getAttribute('data-topic-id');
          const st = Number(btn.getAttribute('data-status'));
          if (GGI1.STORE && tId) {
            const group = btn.closest('.mastery-group');
            const row = btn.closest('.topic-row');
            if (group) {
              group.querySelectorAll('.mastery-btn').forEach((b) => {
                const isAct = Number(b.getAttribute('data-status')) === st;
                b.classList.toggle('is-active', isAct);
                b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
              });
              syncSegmented(group, { forceAnimate: true });
            }
            skipNextSyllabusTopicRerender = true;
            try {
              GGI1.STORE.setTopicStatus(tId, st);
            } finally {
              skipNextSyllabusTopicRerender = false;
            }
            const leavesFilter =
              (uiState.sylMastery === '0' || uiState.sylMastery === '1' || uiState.sylMastery === '2') &&
              String(st) !== uiState.sylMastery;
            if (leavesFilter) {
              if (prefersReducedMotion()) {
                renderSyllabusTopicsOnly();
              } else {
                setTimeout(() => {
                  if (row) row.classList.add('is-exiting');
                  setTimeout(() => renderSyllabusTopicsOnly(), 160);
                }, 220);
              }
            }
          }
        } else if (action === 'toggle-flag') {
          const tId = btn.getAttribute('data-topic-id');
          if (GGI1.STORE && tId) {
            let nowFlagged = false;
            skipNextSyllabusTopicRerender = true;
            try {
              nowFlagged = GGI1.STORE.toggleTopicFlag(tId);
            } finally {
              skipNextSyllabusTopicRerender = false;
            }
            const row = btn.closest('.topic-row');
            if (row) row.classList.toggle('is-flagged', nowFlagged);
            btn.classList.toggle('is-flagged', nowFlagged);
            btn.setAttribute('aria-pressed', nowFlagged ? 'true' : 'false');
            btn.innerHTML = GGI1.UI.svgIcon('flag', 'icon--xs') + (nowFlagged ? ' Markiert' : ' Markieren');
            pulsePopClass(btn, 260);
            if (uiState.sylMastery === 'flagged' && !nowFlagged) {
              if (prefersReducedMotion()) {
                renderSyllabusTopicsOnly();
              } else {
                if (row) row.classList.add('is-exiting');
                setTimeout(() => renderSyllabusTopicsOnly(), 190);
              }
            }
          }
        } else if (action === 'toggle-note') {
          const tId = btn.getAttribute('data-topic-id');
          if (tId) {
            if (uiState.sylOpenNotes.has(tId)) uiState.sylOpenNotes.delete(tId);
            else uiState.sylOpenNotes.add(tId);
            renderSyllabusTopicsOnly();
          }
        } else if (action === 'toggle-video') {
          const vId = btn.getAttribute('data-video-id');
          if (GGI1.STORE && vId) {
            let watched = false;
            skipNextSyllabusTopicRerender = true;
            try {
              watched = GGI1.STORE.toggleVideo(vId);
            } finally {
              skipNextSyllabusTopicRerender = false;
            }
            const wrap = btn.closest('.resource-link--video');
            if (wrap) wrap.classList.toggle('is-watched', watched);
            btn.setAttribute('aria-pressed', watched ? 'true' : 'false');
            btn.setAttribute('title', watched ? 'Als ungesehen markieren' : 'Als gesehen abhaken');
            btn.innerHTML = GGI1.UI.svgIcon(watched ? 'check' : 'video', 'icon--xs');
            pulsePopClass(btn, 260);
          }
        } else if (action === 'open-lab') {
          const labId = btn.getAttribute('data-lab-id');
          if (GGI1.LAB && labId) GGI1.LAB.openPreset({ lab: labId });
        } else if (action === 'start-drill') {
          const cat = btn.getAttribute('data-cat') || 'all';
          if (GGI1.TRAINER) GGI1.TRAINER.startDrill(cat);
        } else if (action === 'ref-tab') {
          uiState.refTab = btn.getAttribute('data-tab') === 'matrix' ? 'matrix' : 'traps';
          renderSyllabus();
        } else if (action === 'trap-mod') {
          uiState.trapModule = btn.getAttribute('data-mod') || 'all';
          renderSyllabus();
        } else if (action === 'trap-sev') {
          uiState.trapSeverity = uiState.trapSeverity === 'kritisch' ? 'all' : 'kritisch';
          renderSyllabus();
        } else if (action === 'trap-open-lab') {
          const id = btn.getAttribute('data-trap-id');
          const trap = ((GGI1.CHEATSHEET && GGI1.CHEATSHEET.traps) || []).find((t) => t.id === id);
          if (trap && trap.labPreset && GGI1.LAB) {
            GGI1.LAB.openPreset(trap.labPreset);
          }
        } else if (action === 'matrix-cat') {
          uiState.matrixCategory = btn.getAttribute('data-cat') || 'all';
          renderSyllabus();
        } else if (action === 'matrix-toggle-learn') {
          uiState.matrixLearnMode = !uiState.matrixLearnMode;
          if (uiState.matrixLearnMode) uiState.matrixRevealed.clear();
          renderSyllabus();
        } else if (action === 'matrix-reveal') {
          const key = btn.getAttribute('data-cell-key');
          if (key) {
            const wasRevealed = uiState.matrixRevealed.has(key);
            if (wasRevealed) uiState.matrixRevealed.delete(key);
            else uiState.matrixRevealed.add(key);
            const parts = key.split(':');
            const rowObj = ((GGI1.CHEATSHEET && GGI1.CHEATSHEET.complexity) || []).find(
              (r) => r.id === parts[0]
            );
            const val = rowObj && rowObj[parts[1]] ? rowObj[parts[1]] : '–';
            const nowRevealed = !wasRevealed;
            btn.classList.toggle('is-revealed', nowRevealed);
            btn.classList.toggle('is-masked', !nowRevealed);
            btn.setAttribute('aria-pressed', nowRevealed ? 'true' : 'false');
            btn.setAttribute('title', nowRevealed ? 'Wieder verdecken' : 'Klicken zum Aufdecken');
            btn.textContent = nowRevealed ? val : '?';
            pulsePopClass(btn, 220);
          }
        } else if (action === 'matrix-reveal-all') {
          const cols = ['best', 'avg', 'worst', 'space', 'stable'];
          ((GGI1.CHEATSHEET && GGI1.CHEATSHEET.complexity) || []).forEach((row) => {
            cols.forEach((c) => uiState.matrixRevealed.add(row.id + ':' + c));
          });
          renderSyllabus();
        } else if (action === 'matrix-hide-all') {
          uiState.matrixRevealed.clear();
          renderSyllabus();
        }
      });

      sylEl.addEventListener('change', (e) => {
        const chk = e.target.closest('[data-action="toggle-kgue"]');
        if (chk && GGI1.STORE) {
          const kId = chk.getAttribute('data-kgue-id');
          if (kId) {
            skipNextKgueRerender = true;
            try {
              GGI1.STORE.toggleKgue(kId, chk.checked);
            } finally {
              skipNextKgueRerender = false;
            }
            const row = chk.closest('.kgue-row');
            const statusBadge = row && row.querySelector('.topic-head .badge--ok, .topic-head .badge--info');
            if (statusBadge) {
              statusBadge.classList.toggle('badge--ok', chk.checked);
              statusBadge.classList.toggle('badge--info', !chk.checked);
              statusBadge.textContent = chk.checked ? 'Bearbeitet' : 'Verfügbar';
            }
          }
        }
      });

      sylEl.addEventListener('input', (e) => {
        if (e.target && e.target.id === 'syllabus-search') {
          uiState.sylQuery = e.target.value;
          renderSyllabusTopicsOnly();
          return;
        }
        const ta = e.target.closest('[data-action="topic-note"]');
        if (ta && GGI1.STORE) {
          const tId = ta.getAttribute('data-topic-id');
          const text = ta.value;
          const lenEl = sylEl.querySelector('[data-note-len="' + tId + '"]');
          if (lenEl) lenEl.textContent = text.length + ' Zeichen';
          if (noteDebounceTimers[tId]) clearTimeout(noteDebounceTimers[tId]);
          noteDebounceTimers[tId] = setTimeout(() => {
            GGI1.STORE.setTopicNote(tId, text);
          }, 220);
        }
      });
    }

    // Sync dialog delegated events
    const syncBody = document.getElementById('sync-dialog-body');
    if (syncBody) {
      syncBody.addEventListener('submit', (e) => {
        if (e.target && e.target.id === 'exam-dates-form') {
          e.preventDefault();
          const form = e.target;
          const pt1 = form.elements.pt1Date ? form.elements.pt1Date.value : '';
          const pt2 = form.elements.pt2Date ? form.elements.pt2Date.value : '';
          if (GGI1.STORE && typeof GGI1.STORE.setExamDates === 'function') {
            GGI1.STORE.setExamDates(pt1, pt2);
          }
          toast('Klausurtermine gespeichert.', 'ok');
          renderSyncDialog();
          return;
        }
        if (e.target && e.target.id === 'sync-config-form') {
          e.preventDefault();
          saveSyncFormIfPresent();
          toast('Sync-Konfiguration lokal gespeichert.', 'ok');
          renderSyncDialog();
          return;
        }
        if (e.target && e.target.id === 'backup-paste-form') {
          e.preventDefault();
          const raw = e.target.elements.json ? e.target.elements.json.value : '';
          try {
            GGI1.STORE.importJson(raw);
            uiState.syncImportText = '';
            toast('JSON-Backup erfolgreich importiert.', 'ok');
            renderSyncDialog();
          } catch (err) {
            toast(err.message || 'Import fehlgeschlagen.', 'danger');
          }
        }
      });

      syncBody.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.getAttribute('data-action');

        if (action === 'sync-now') {
          saveSyncFormIfPresent();
          uiState.syncBusy = true;
          renderSyncDialog();
          try {
            const res = await GGI1.SYNC.syncNow();
            if (res.created) {
              toast('Neues geheimes Gist erstellt & synchronisiert.', 'ok');
            } else if (res.merged && res.pushed) {
              toast('Lernstand zusammengeführt & hochgeladen.', 'ok');
            } else if (res.merged) {
              toast('Lernstand aus Gist zusammengeführt.', 'ok');
            } else if (res.pushed) {
              toast('Änderungen in Gist hochgeladen.', 'ok');
            } else {
              toast('Bereits auf aktuellem Stand.', 'ok');
            }
          } catch (err) {
            toast(err.message || 'Synchronisation fehlgeschlagen.', 'danger');
          } finally {
            uiState.syncBusy = false;
            renderSyncDialog();
          }
        } else if (action === 'sync-push') {
          saveSyncFormIfPresent();
          uiState.syncBusy = true;
          renderSyncDialog();
          try {
            const res = await GGI1.SYNC.pushNow();
            toast(
              res.created
                ? 'Neues geheimes Gist erstellt & hochgeladen.'
                : 'Lernstand erfolgreich in Gist hochgeladen.',
              'ok'
            );
          } catch (err) {
            toast(err.message || 'Upload fehlgeschlagen.', 'danger');
          } finally {
            uiState.syncBusy = false;
            renderSyncDialog();
          }
        } else if (action === 'sync-pull') {
          saveSyncFormIfPresent();
          uiState.syncBusy = true;
          renderSyncDialog();
          try {
            await GGI1.SYNC.pullNow();
            toast('Lernstand erfolgreich aus Gist geladen.', 'ok');
          } catch (err) {
            toast(err.message || 'Abruf fehlgeschlagen.', 'danger');
          } finally {
            uiState.syncBusy = false;
            renderSyncDialog();
          }
        } else if (action === 'sync-clear') {
          GGI1.SYNC.clearConfig();
          uiState.syncShowQr = false;
          toast('Gist-Verbindung lokal entfernt.', 'info');
          renderSyncDialog();
        } else if (action === 'sync-toggle-qr') {
          uiState.syncShowQr = !uiState.syncShowQr;
          renderSyncDialog();
        } else if (action === 'sync-copy-pair') {
          try {
            const link = GGI1.SYNC.buildPairingLink();
            await copyTextToClipboard(link);
            toast('Kopplungs-Link in die Zwischenablage kopiert.', 'ok');
          } catch (err) {
            toast(err.message || 'Kopieren fehlgeschlagen.', 'danger');
          }
        } else if (action === 'backup-export') {
          const json = GGI1.STORE.exportJson();
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const stamp = new Date().toISOString().slice(0, 10);
          a.href = url;
          a.download = 'ggi1_backup_' + stamp + '.json';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          toast('JSON-Backup heruntergeladen.', 'ok');
        } else if (action === 'reset-ask') {
          uiState.syncConfirmReset = true;
          renderSyncDialog();
        } else if (action === 'reset-cancel') {
          uiState.syncConfirmReset = false;
          renderSyncDialog();
        } else if (action === 'reset-confirm') {
          GGI1.STORE.resetAll();
          uiState.syncConfirmReset = false;
          toast('Alle lokalen Lernstände wurden zurückgesetzt.', 'warn');
          renderSyncDialog();
        }
      });

      syncBody.addEventListener('change', (e) => {
        if (e.target && e.target.id === 'backup-file-input' && e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          const reader = new FileReader();
          reader.onload = () => {
            try {
              GGI1.STORE.importJson(String(reader.result || ''));
              toast('Backup „' + file.name + '“ erfolgreich importiert.', 'ok');
              renderSyncDialog();
            } catch (err) {
              toast(err.message || 'Import fehlgeschlagen.', 'danger');
            }
          };
          reader.readAsText(file, 'utf-8');
        }
      });
    }

    // Global Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      const syncDialogEl = document.getElementById('sync-dialog');
      if (syncDialogEl && syncDialogEl.open) return;

      if (uiState.activeView === 'trainer' && GGI1.TRAINER && typeof GGI1.TRAINER.handleKeydown === 'function') {
        GGI1.TRAINER.handleKeydown(e);
        return;
      }

      const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
      const inEditable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (inEditable || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '/' && uiState.activeView === 'syllabus' && uiState.sylSegment === 'topics') {
        const search = document.getElementById('syllabus-search');
        if (search) {
          e.preventDefault();
          search.focus();
        }
      }
    });
  }

  /* =========================================================================
   * Bootstrap on DOMContentLoaded
   * ========================================================================= */

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const isSecure =
      global.location &&
      (global.location.protocol === 'https:' ||
        global.location.hostname === 'localhost' ||
        global.location.hostname === '127.0.0.1');
    if (!isSecure) return;
    navigator.serviceWorker.register('sw.js').catch(() => {
      // Offline cache registration is optional
    });
  }

  function bootstrap() {
    if (!GGI1.STORE) return;

    // 1. Consume pairing hash FIRST so token is stripped from URL before initAutoSync
    if (GGI1.SYNC && typeof GGI1.SYNC.consumePairingHash === 'function') {
      const pairRes = GGI1.SYNC.consumePairingHash();
      if (pairRes && pairRes.paired) {
        toast('Gerät gekoppelt – Lernstand wird geladen …', 'ok');
      } else if (pairRes && pairRes.error) {
        toast(pairRes.error, 'danger');
      }
    }

    const initialState = GGI1.STORE.getState();
    updateChrome(initialState);
    renderFocusTimer();

    if (GGI1.LAB && typeof GGI1.LAB.init === 'function') {
      GGI1.LAB.init(document.getElementById('view-lab'));
    }
    if (GGI1.TRAINER && typeof GGI1.TRAINER.init === 'function') {
      GGI1.TRAINER.init(document.getElementById('view-trainer'));
    }

    bindGlobalEvents();

    // Subscribe to STORE changes cleanly without destroying active search/note inputs
    GGI1.STORE.subscribe((nextState, meta) => {
      updateChrome(nextState);
      const reason = meta && meta.reason ? meta.reason : 'update';
      if (reason === 'topicNote' || reason === 'playlistNote' || reason === 'theme' || reason === 'systemTheme') {
        return;
      }

      if (uiState.activeView === 'overview') {
        renderOverview();
      } else if (uiState.activeView === 'course') {
        if (!skipNextCourseRerender) {
          renderCourse();
        }
      } else if (uiState.activeView === 'syllabus') {
        if (reason === 'topicStatus' || reason === 'topicFlag' || reason === 'video' || reason === 'kgue') {
          updateSyllabusCountsOnly();
          if (uiState.sylSegment === 'topics' && !skipNextSyllabusTopicRerender) {
            renderSyllabusTopicsOnly();
          } else if (uiState.sylSegment === 'kgue' && !skipNextKgueRerender) {
            const kgueHost = document.getElementById('syllabus-kgue-host');
            if (kgueHost) kgueHost.innerHTML = renderKgueListHtml(nextState);
          }
        } else {
          renderSyllabus();
        }
      } else if (
        uiState.activeView === 'trainer' &&
        GGI1.TRAINER &&
        (reason === 'replaceState' || reason === 'mergeState' || reason === 'reset')
      ) {
        GGI1.TRAINER.render();
      }
    });

    // Subscribe both rail & topbar sync status dots, then start Auto-Sync
    if (GGI1.SYNC && typeof GGI1.SYNC.subscribe === 'function') {
      const updateDots = (info) => {
        const status = (info && info.status) || 'idle';
        ['sync-status-dot', 'sync-top-dot'].forEach((id) => {
          const dot = document.getElementById(id);
          if (dot) dot.setAttribute('data-status', status);
        });
      };
      GGI1.SYNC.subscribe(updateDots);
      const cfg = GGI1.SYNC.getConfig();
      updateDots({ status: getSyncStatusMeta(cfg).dot });
    }

    if (GGI1.SYNC && typeof GGI1.SYNC.initAutoSync === 'function') {
      GGI1.SYNC.initAutoSync();
    }

    initPressFeedback();
    initDialogSwipeDismiss();
    initScrollEdgeHeader();
    initMobileRubberBand();
    navigate('overview');
    if (typeof global.requestAnimationFrame === 'function') {
      global.requestAnimationFrame(() => {
        updateTabIndicator(false);
        syncSegmented(document, { instant: true });
      });
    } else {
      updateTabIndicator(false);
      syncSegmented(document, { instant: true });
    }
    registerServiceWorker();
  }

  GGI1.MOTION = {
    syncSegmented,
    initPressFeedback
  };

  GGI1.APP = {
    navigate,
    openTopic,
    openEpisode,
    toast
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootstrap);
    } else {
      bootstrap();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
