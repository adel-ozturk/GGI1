(function (global) {
  'use strict';

  const GGI1 = (global.GGI1 = global.GGI1 || {});

  function escHtml(value) {
    if (GGI1.UI && typeof GGI1.UI.escHtml === 'function') {
      return GGI1.UI.escHtml(value);
    }
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function svgIcon(name, sizeClass) {
    if (GGI1.UI && typeof GGI1.UI.svgIcon === 'function') {
      return GGI1.UI.svgIcon(name, sizeClass);
    }
    return '';
  }

  const VIEW_TITLES = {
    overview: 'Übersicht',
    syllabus: 'Lernplan & Quellen',
    lab: 'Algorithmen-Labor',
    trainer: 'Dynexite-Trainer',
    reference: 'Prüfungsfallen & Matrix'
  };

  const uiState = {
    activeView: 'overview',
    drawerOpen: false,

    // Syllabus state
    sylModule: 'all',
    sylMastery: 'all', // 'all' | '0' | '1' | '2' | 'flagged'
    sylQuery: '',
    sylOpenNotes: new Set(),
    sylHighlightedTopic: null,
    sylHighlightTimer: null,

    // Reference state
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
    syncImportText: ''
  };

  const noteDebounceTimers = Object.create(null);

  /* =========================================================================
   * Helpers: Dates, Metrics, Toasts, Sound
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

  function formatDeDate(isoDate) {
    if (!isoDate) return '–';
    const parts = String(isoDate).split('-');
    if (parts.length !== 3) return isoDate;
    return parts[2] + '.' + parts[1] + '.' + parts[0];
  }

  function formatIsoTimestamp(iso) {
    if (!iso) return 'Noch nie';
    try {
      const d = new Date(iso);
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

  function formatClock(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return String(min).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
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

  function getTopicRecord(storeState, topicId) {
    const raw = storeState && storeState.topics ? storeState.topics[topicId] : null;
    return {
      status: raw ? Number(raw.status) || 0 : 0,
      flagged: Boolean(raw && raw.flagged),
      note: raw && typeof raw.note === 'string' ? raw.note : ''
    };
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
    const overallPct = total > 0 ? Math.round(((s2 + s1 * 0.5) / total) * 100) : 0;

    return {
      total,
      s0,
      s1,
      s2,
      flaggedCount,
      overallPct,
      videosTotal,
      videosWatched,
      kgueTotal: kgues.length,
      kgueAvailable,
      kgueDone,
      perModule
    };
  }

  function toast(message, variant) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const v = variant || 'info';
    const iconName = v === 'ok' ? 'check' : v === 'danger' ? 'x' : v === 'warn' ? 'alert' : 'info';
    const el = document.createElement('div');
    el.className = 'toast toast--' + v;
    el.setAttribute('role', 'status');
    el.innerHTML = svgIcon(iconName, 'icon--sm') + '<span>' + escHtml(message) + '</span>';
    root.appendChild(el);
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3600);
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
    } catch (_e) {
      // Browser autoplay restriction or unsupported AudioContext; silently skip.
    }
  }

  /* =========================================================================
   * Shell Chrome Updates (Badges, Countdown, Theme, Drawer, Timer)
   * ========================================================================= */

  function updateChrome(storeState) {
    const mistakesCount = Array.isArray(storeState.mistakes) ? storeState.mistakes.length : 0;

    const navBadge = document.getElementById('nav-badge-mistakes');
    if (navBadge) {
      navBadge.textContent = String(mistakesCount);
      navBadge.hidden = mistakesCount === 0;
    }

    const mistakePill = document.getElementById('mistake-pill');
    if (mistakePill) {
      mistakePill.classList.toggle('has-items', mistakesCount > 0);
      const txt = mistakePill.querySelector('.util-pill-text');
      if (txt) txt.textContent = 'Fehler-Queue: ' + mistakesCount;
    }

    const settings = (storeState && storeState.settings) || {};
    const pt1 = settings.pt1Date || '';
    const pt2 = settings.pt2Date || '';
    const pt1Days = daysUntil(pt1);
    const countdownPill = document.getElementById('countdown-pill');
    if (countdownPill) {
      const txt = countdownPill.querySelector('.util-pill-text');
      if (txt) {
        if (!pt1 && !pt2) {
          txt.textContent = 'Termin einstellen';
        } else if (pt1Days !== null && pt1Days > 0) {
          txt.textContent = '1. PT in ' + pt1Days + ' Tagen';
        } else if (pt1Days === 0) {
          txt.textContent = '1. PT heute!';
        } else if (pt2) {
          txt.textContent = '2. PT · ' + formatDeDate(pt2);
        } else {
          txt.textContent = '1. PT · ' + formatDeDate(pt1);
        }
      }
    }

    // Theme button state
    const theme = storeState.settings && storeState.settings.theme === 'dark' ? 'dark' : 'light';
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      const isDark = theme === 'dark';
      themeBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
      themeBtn.setAttribute(
        'aria-label',
        isDark ? 'Zum hellen Design wechseln' : 'Zum dunklen Design wechseln'
      );
      const label = themeBtn.querySelector('.theme-toggle-label');
      if (label) label.textContent = isDark ? 'Hell' : 'Dunkel';
    }
  }

  function setDrawerOpen(open) {
    uiState.drawerOpen = Boolean(open);
    const rail = document.getElementById('app-rail');
    const backdrop = document.getElementById('rail-backdrop');
    const toggle = document.getElementById('menu-toggle');
    if (rail) rail.classList.toggle('is-open', uiState.drawerOpen);
    if (backdrop) backdrop.hidden = !uiState.drawerOpen;
    if (toggle) toggle.setAttribute('aria-expanded', uiState.drawerOpen ? 'true' : 'false');
  }

  function renderFocusTimer() {
    const wrap = document.querySelector('.rail-timer');
    const disp = document.getElementById('timer-display');
    const btnToggle = document.getElementById('timer-toggle');
    const btn25 = document.getElementById('timer-mode-25');
    const btn90 = document.getElementById('timer-mode-90');
    if (wrap) wrap.classList.toggle('is-running', uiState.timerRunning);
    if (disp) disp.textContent = formatClock(uiState.timerRemainingSec);
    if (btnToggle) btnToggle.textContent = uiState.timerRunning ? 'Pause' : 'Start';
    if (btn25) {
      btn25.classList.toggle('is-active', uiState.timerMinutes === 25);
      btn25.setAttribute('aria-pressed', uiState.timerMinutes === 25 ? 'true' : 'false');
    }
    if (btn90) {
      btn90.classList.toggle('is-active', uiState.timerMinutes === 90);
      btn90.setAttribute('aria-pressed', uiState.timerMinutes === 90 ? 'true' : 'false');
    }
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
        toast(
          'Fokus-Block (' + uiState.timerMinutes + ' Min.) abgeschlossen!',
          'ok'
        );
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

    // Signature Move: Proportional Mastery Spectrum Ribbon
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
              escHtml(t.id) +
              '" title="' +
              escHtml(tip) +
              '" aria-label="' +
              escHtml(tip) +
              '"></button>'
            );
          })
          .join('');
        return (
          '<div class="spectrum-group" style="flex:' +
          Math.max(1, pm.total) +
          ' 1 0;">' +
          '<div class="spectrum-group-cells">' +
          cells +
          '</div>' +
          '<div class="spectrum-group-label">' +
          '<strong>' +
          escHtml(mod.short) +
          '</strong>' +
          '<span>' +
          pm.s2 +
          '/' +
          pm.total +
          ' sicher · ' +
          pm.pct +
          ' %</span>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');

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
          escHtml(mod.short + ' · ' + mod.title) +
          '</strong></td>' +
          '<td class="mono-cell">' +
          escHtml(mod.chapters) +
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
          escHtml(mod.weight) +
          '</span></td>' +
          '<td>' +
          '<div class="action-bar">' +
          '<button type="button" class="btn btn--xs btn--secondary" data-action="open-module" data-mod="' +
          escHtml(mod.id) +
          '">Lernplan</button>' +
          '<button type="button" class="btn btn--xs btn--ghost" data-action="start-drill" data-cat="' +
          escHtml(firstDrillCat) +
          '">Drillen</button>' +
          '</div>' +
          '</td>' +
          '</tr>'
        );
      })
      .join('');

    // Triage Column 2: Flagged topics or top critical unstarted topics
    const allTopics = getAllTopics();
    const flaggedTopics = allTopics.filter((t) => getTopicRecord(storeState, t.id).flagged);
    const focusTopics =
      flaggedTopics.length > 0
        ? flaggedTopics.slice(0, 5)
        : allTopics
            .filter((t) => t.examFocus === 'kritisch' && getTopicRecord(storeState, t.id).status < 2)
            .slice(0, 5);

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
              escHtml(t.id) +
              '">' +
              escHtml(t.chapter + ' · ' + t.title) +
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

    // Triage Column 3: Drill accuracy & recent exam simulations
    const drillStats = storeState.drillStats || {};
    let dTotal = 0;
    let dCorrect = 0;
    Object.keys(drillStats).forEach((k) => {
      dTotal += drillStats[k].total || 0;
      dCorrect += drillStats[k].correct || 0;
    });
    const dPct = dTotal > 0 ? Math.round((dCorrect / dTotal) * 100) + ' %' : '–';
    const recentExams = (storeState.examHistory || []).slice(0, 3);
    const examsHtml = recentExams.length
      ? '<ul class="triage-list">' +
        recentExams
          .map(
            (ex) =>
              '<li class="triage-list-item">' +
              '<span>' +
              escHtml(formatIsoTimestamp(ex.date).slice(0, 10)) +
              ' · ' +
              ex.score +
              '/' +
              ex.maxScore +
              ' P.</span>' +
              '<span class="badge ' +
              (ex.passed ? 'badge--ok' : 'badge--danger') +
              '">' +
              escHtml(ex.grade) +
              ' (' +
              Math.round((ex.ratio || 0) * 100) +
              ' %)</span>' +
              '</li>'
          )
          .join('') +
        '</ul>'
      : '<p class="field-hint">Noch keine 90-Minuten-Simulation abgeschlossen.</p>';

    el.innerHTML =
      '<div class="view-stack">' +
      '<section class="sheet" aria-label="Beherrschungs-Spektrum und Schnellstart">' +
      '<div class="spectrum-header">' +
      '<h2>Beherrschungs-Spektrum · GGI 1</h2>' +
      '<div class="spectrum-stat">' +
      '<strong>' +
      metrics.overallPct +
      ' %</strong> Klausurbereitschaft · ' +
      '<strong>' +
      metrics.s2 +
      '</strong> Klausursicher · ' +
      '<strong>' +
      metrics.s1 +
      '</strong> Verstanden · ' +
      '<strong>' +
      metrics.s0 +
      '</strong> Offen · VO ' +
      metrics.videosWatched +
      '/' +
      metrics.videosTotal +
      ' · KGÜ ' +
      metrics.kgueDone +
      '/' +
      metrics.kgueAvailable +
      '</div>' +
      '</div>' +
      '<div class="spectrum-ribbon" role="group" aria-label="Alle 30 Klausurthemen nach Modul und Lernstand">' +
      ribbonGroupsHtml +
      '</div>' +
      '<div class="spectrum-legend">' +
      '<span class="spectrum-legend-item"><span class="spectrum-swatch spectrum-swatch--s0"></span> Offen</span>' +
      '<span class="spectrum-legend-item"><span class="spectrum-swatch spectrum-swatch--s1"></span> Verstanden</span>' +
      '<span class="spectrum-legend-item"><span class="spectrum-swatch spectrum-swatch--s2"></span> Klausursicher</span>' +
      '<span class="spectrum-legend-item"><span class="spectrum-swatch spectrum-swatch--flagged"></span> Markiert</span>' +
      '<span class="spectrum-legend-item">Klick auf ein Segment springt direkt zum Thema.</span>' +
      '</div>' +
      '<div class="action-bar" style="margin-top:16px;">' +
      '<button type="button" id="primary-drill-btn" class="btn btn--primary" data-action="start-drill" data-cat="all">' +
      svgIcon('target', 'icon--sm') +
      ' Dynexite-Drill starten</button>' +
      '<button type="button" class="btn btn--secondary" data-action="start-exam">' +
      svgIcon('clock', 'icon--sm') +
      ' 90-Min-Simulation</button>' +
      '<button type="button" class="btn btn--secondary" data-action="open-qs-lab">' +
      svgIcon('lab', 'icon--sm') +
      ' Quicksort 7.2 Labor</button>' +
      '<button type="button" class="btn ' +
      (mistakeCount > 0 ? 'btn--danger' : 'btn--secondary') +
      '" data-action="start-mistakes">' +
      svgIcon('alert', 'icon--sm') +
      ' Fehler-Queue (' +
      mistakeCount +
      ')</button>' +
      '</div>' +
      '</section>' +
      '<section class="sheet sheet--flush" aria-label="Modul-Bereitschaft">' +
      '<div class="sheet-header">' +
      '<h2>Modul-Bereitschaft (4 Prüfungsmodule)</h2>' +
      '<button type="button" class="btn btn--xs btn--ghost" data-action="nav-syllabus">Alle 30 Themen &amp; KGÜ 01–12 ' +
      svgIcon('arrow-right', 'icon--xs') +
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
      '<section class="triage-strip" id="overview-triage" aria-label="Klausurtermine, Fokus und Simulationen">' +
      '<div class="triage-col">' +
      '<h3>Klausurtermine (optional)</h3>' +
      (pt1
        ? '<div class="metric-pair">' +
          '<span>1. PT · ' +
          escHtml(formatDeDate(pt1)) +
          '</span>' +
          '<span class="badge badge--info">' +
          (pt1Days !== null && pt1Days >= 0 ? 'noch ' + pt1Days + ' Tage' : 'absolviert') +
          '</span>' +
          '</div>'
        : '') +
      (pt2
        ? '<div class="metric-pair">' +
          '<span>2. PT · ' +
          escHtml(formatDeDate(pt2)) +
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
      escHtml(focusHeading) +
      '</h3>' +
      focusListHtml +
      '</div>' +
      '<div class="triage-col">' +
      '<h3>Trainer-Bilanz &amp; Simulationen</h3>' +
      '<div class="metric-pair">' +
      '<span>Fokus-Drill Quote</span>' +
      '<strong>' +
      dPct +
      ' (' +
      dCorrect +
      '/' +
      dTotal +
      ')</strong>' +
      '</div>' +
      examsHtml +
      '</div>' +
      '</section>' +
      '</div>';
  }

  /* =========================================================================
   * View 2: Lernplan & Quellen (#view-syllabus)
   * ========================================================================= */

  function resourceIcon(type) {
    if (type === 'code') return 'code';
    if (type === 'slides') return 'book';
    if (type === 'forum') return 'forum';
    return 'external';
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
        svgIcon('search', 'icon') +
        '<div class="empty-state-title">Keine Themen für diese Filterauswahl</div>' +
        '<p class="empty-state-text">Setze Filter oder Suchbegriff zurück, um wieder alle 30 Themen aus Kap. 1–11 + 9.4 zu sehen.</p>' +
        '<button type="button" class="btn btn--secondary btn--sm" data-action="syl-reset-filters">Filter zurücksetzen</button>' +
        '</div>';
      return;
    }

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

          const videosHtml = (t.videos || [])
            .map((v) => {
              const watched = Boolean(storeState.videos && storeState.videos[v.id]);
              return (
                '<span class="resource-link resource-link--video' +
                (watched ? ' is-watched' : '') +
                '">' +
                '<button type="button" class="video-check-btn" data-action="toggle-video" data-video-id="' +
                escHtml(v.id) +
                '" aria-pressed="' +
                (watched ? 'true' : 'false') +
                '" title="' +
                (watched ? 'Als ungesehen markieren' : 'Als gesehen abhaken') +
                '">' +
                svgIcon(watched ? 'check' : 'video', 'icon--xs') +
                '</button>' +
                '<a class="video-open-link" href="' +
                escHtml(v.url) +
                '" target="_blank" rel="noopener noreferrer">' +
                escHtml(v.label) +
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
                escHtml(r.url) +
                '" target="_blank" rel="noopener noreferrer">' +
                svgIcon(resourceIcon(r.type), 'icon--xs') +
                '<span>' +
                escHtml(r.label) +
                '</span>' +
                '</a>'
              );
            })
            .join('');

          return (
            '<article id="topic-row-' +
            escHtml(t.id) +
            '" class="topic-row' +
            (rec.flagged ? ' is-flagged' : '') +
            (isHl ? ' is-highlighted' : '') +
            '">' +
            '<div class="topic-top">' +
            '<div class="topic-main">' +
            '<div class="topic-head">' +
            '<span class="badge badge--info">' +
            escHtml(mod.short) +
            '</span>' +
            '<span class="topic-title">' +
            escHtml(t.title) +
            '</span>' +
            '<span class="badge ' +
            focusCls +
            '">Fokus: ' +
            escHtml(t.examFocus) +
            '</span>' +
            '</div>' +
            '<div class="topic-meta">' +
            '<span class="mono">' +
            escHtml(t.chapter) +
            '</span>' +
            '<span>·</span>' +
            '<span class="mono">' +
            escHtml(t.slides) +
            '</span>' +
            '</div>' +
            '<p class="topic-summary">' +
            escHtml(t.summary) +
            '</p>' +
            '</div>' +
            '<div class="topic-actions">' +
            '<div class="mastery-group" role="group" aria-label="Lernstand für ' +
            escHtml(t.title) +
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
                  escHtml(t.id) +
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
            escHtml(t.id) +
            '" aria-pressed="' +
            (rec.flagged ? 'true' : 'false') +
            '">' +
            svgIcon('flag', 'icon--xs') +
            (rec.flagged ? ' Markiert' : ' Markieren') +
            '</button>' +
            '<button type="button" class="btn btn--xs btn--secondary" data-action="toggle-note" data-topic-id="' +
            escHtml(t.id) +
            '" aria-expanded="' +
            (isNoteOpen ? 'true' : 'false') +
            '">' +
            svgIcon('note', 'icon--xs') +
            ' Notiz' +
            (rec.note.trim() ? ' (aktiv)' : '') +
            '</button>' +
            (t.labId
              ? '<button type="button" class="btn btn--xs btn--secondary" data-action="open-lab" data-lab-id="' +
                escHtml(t.labId) +
                '">' +
                svgIcon('lab', 'icon--xs') +
                ' Im Labor</button>'
              : '') +
            (t.drillCategory
              ? '<button type="button" class="btn btn--xs btn--primary" data-action="start-drill" data-cat="' +
                escHtml(t.drillCategory) +
                '">' +
                svgIcon('target', 'icon--xs') +
                ' Drillen</button>'
              : '') +
            '</div>' +
            '</div>' +
            (videosHtml || resourcesHtml
              ? '<div class="resource-links">' + videosHtml + resourcesHtml + '</div>'
              : '') +
            (isNoteOpen
              ? '<div class="note-box">' +
                '<label class="field-label" for="note-' +
                escHtml(t.id) +
                '">Eigene Lernnotiz zu ' +
                escHtml(t.chapter) +
                '</label>' +
                '<textarea id="note-' +
                escHtml(t.id) +
                '" class="textarea" data-action="topic-note" data-topic-id="' +
                escHtml(t.id) +
                '" placeholder="Stichpunkte, offene Fragen, typische Fehlerquellen …">' +
                escHtml(rec.note) +
                '</textarea>' +
                '<div class="note-box-foot">' +
                '<span>Wird automatisch lokal gespeichert</span>' +
                '<span class="mono" data-note-len="' +
                escHtml(t.id) +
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
  }

  function renderSyllabus() {
    const el = document.getElementById('view-syllabus');
    if (!el || !GGI1.STORE || !GGI1.SYLLABUS) return;

    const storeState = GGI1.STORE.getState();
    const syl = GGI1.SYLLABUS;
    const metrics = computeReadiness(storeState);
    const modules = syl.modules || [];
    const kgues = syl.kgues || [];
    const quickLinks = (syl.quickLinks || []).slice(0, 8);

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
            escHtml(m.id) +
            '">' +
            escHtml(m.short) +
            ' (' +
            escHtml(m.chapters) +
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
          escHtml(f.label) +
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
          escHtml(ql.url) +
          '" target="_blank" rel="noopener noreferrer" title="' +
          escHtml(ql.note || ql.label) +
          '">' +
          svgIcon(resourceIcon(ql.type), 'icon--xs') +
          '<span>' +
          escHtml(ql.label) +
          '</span>' +
          '</a>'
        );
      })
      .join('');

    const kgueRowsHtml = kgues
      .map((k) => {
        const isUpcoming = k.status === 'upcoming';
        const checked = Boolean(storeState.kgues && storeState.kgues[k.id]);
        const links = [];
        if (k.sectionUrl) {
          links.push(
            '<a class="resource-link" href="' +
              escHtml(k.sectionUrl) +
              '" target="_blank" rel="noopener noreferrer">' +
              svgIcon('external', 'icon--xs') +
              ' Moodle</a>'
          );
        }
        if (k.sheetUrl) {
          links.push(
            '<a class="resource-link" href="' +
              escHtml(k.sheetUrl) +
              '" target="_blank" rel="noopener noreferrer">' +
              svgIcon('book', 'icon--xs') +
              ' Blatt</a>'
          );
        }
        if (k.solutionUrl) {
          links.push(
            '<a class="resource-link" href="' +
              escHtml(k.solutionUrl) +
              '" target="_blank" rel="noopener noreferrer">' +
              svgIcon('check', 'icon--xs') +
              ' Lösung</a>'
          );
        }
        if (k.codeUrl) {
          links.push(
            '<a class="resource-link" href="' +
              escHtml(k.codeUrl) +
              '" target="_blank" rel="noopener noreferrer">' +
              svgIcon('code', 'icon--xs') +
              ' Quellcode</a>'
          );
        }

        return (
          '<div class="kgue-row' +
          (isUpcoming ? ' kgue-row--upcoming' : '') +
          '">' +
          '<div class="kgue-left">' +
          '<input type="checkbox" class="kgue-check" id="chk-' +
          escHtml(k.id) +
          '" data-action="toggle-kgue" data-kgue-id="' +
          escHtml(k.id) +
          '"' +
          (checked ? ' checked' : '') +
          (isUpcoming ? ' disabled' : '') +
          ' aria-label="' +
          escHtml(k.title) +
          ' als bearbeitet markieren">' +
          '<div>' +
          '<div class="topic-head">' +
          '<label class="kgue-title" for="chk-' +
          escHtml(k.id) +
          '">' +
          escHtml(k.title) +
          '</label>' +
          '<span class="badge badge--neutral">' +
          escHtml((k.moduleId || '').toUpperCase()) +
          '</span>' +
          (isUpcoming
            ? '<span class="badge badge--warn">Folgt in Moodle</span>'
            : checked
              ? '<span class="badge badge--ok">Bearbeitet</span>'
              : '<span class="badge badge--info">Verfügbar</span>') +
          '</div>' +
          (k.tasks ? '<p class="kgue-desc">' + escHtml(k.tasks) + '</p>' : '') +
          (k.note && !isUpcoming ? '<p class="field-hint" style="margin-top:3px;">' + escHtml(k.note) + '</p>' : '') +
          '</div>' +
          '</div>' +
          '<div class="resource-links">' +
          links.join('') +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    el.innerHTML =
      '<div class="view-stack">' +
      '<section class="sheet">' +
      '<div class="sheet-header">' +
      '<div>' +
      '<h2>Lernplan &amp; Quellen (Kap. 1–11 + 9.4 AVL)</h2>' +
      '<p class="sheet-subtitle">Verfolge deinen 3-stufigen Lernstand, hake alle 15 VO-Aufzeichnungen ab und springe direkt in Labor, Drill oder RWTHmoodle.</p>' +
      '</div>' +
      '<div class="action-bar">' +
      '<span class="badge badge--ok">VO-Videos: ' +
      metrics.videosWatched +
      ' / ' +
      metrics.videosTotal +
      '</span>' +
      '<button type="button" class="btn btn--xs btn--secondary" data-action="scroll-kgue">KGÜ 01–12 (' +
      metrics.kgueDone +
      '/' +
      metrics.kgueAvailable +
      ')</button>' +
      '</div>' +
      '</div>' +
      '<div class="lab-toolbar" style="margin-bottom:12px;">' +
      '<div class="segmented" role="group" aria-label="Modul filtern">' +
      moduleBtns +
      '</div>' +
      '<div class="search-wrap">' +
      svgIcon('search', 'icon--sm') +
      '<label class="sr-only" for="syllabus-search">Themen durchsuchen</label>' +
      '<input id="syllabus-search" type="search" class="search-input" value="' +
      escHtml(uiState.sylQuery) +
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
      '<h3>Prüfungsthemen</h3>' +
      '<span class="badge badge--neutral" id="syllabus-filtered-count"></span>' +
      '</div>' +
      '<div id="syllabus-topics-host"></div>' +
      '</section>' +
      '<section class="sheet sheet--flush" id="syllabus-kgue-section" aria-label="Kleingruppenübungen KGÜ 01 bis 12">' +
      '<div class="sheet-header">' +
      '<div>' +
      '<h2>Kleingruppenübungen (KGÜ 01–12)</h2>' +
      '<p class="sheet-subtitle">KGÜ 01–07 mit Aufgabenblatt, Lösung &amp; Quellcode aus Moodle. Weitere Übungen folgen laufend.</p>' +
      '</div>' +
      '<span class="badge badge--info">' +
      metrics.kgueDone +
      ' / ' +
      metrics.kgueAvailable +
      ' erledigt</span>' +
      '</div>' +
      '<div class="kgue-list">' +
      kgueRowsHtml +
      '</div>' +
      '</section>' +
      '</div>';

    renderSyllabusTopicsOnly();
  }

  /* =========================================================================
   * View 5: Prüfungsfallen & Matrix (#view-reference)
   * ========================================================================= */

  function renderReference() {
    const el = document.getElementById('view-reference');
    if (!el || !GGI1.CHEATSHEET) return;

    const cs = GGI1.CHEATSHEET;
    const traps = cs.traps || [];
    const complexity = cs.complexity || [];

    const tabsHtml =
      '<div class="lab-toolbar">' +
      '<div class="segmented" role="tablist" aria-label="Nachschlagewerk wählen">' +
      '<button type="button" role="tab" class="segmented-btn' +
      (uiState.refTab === 'traps' ? ' is-active' : '') +
      '" aria-selected="' +
      (uiState.refTab === 'traps' ? 'true' : 'false') +
      '" data-action="ref-tab" data-tab="traps">' +
      svgIcon('alert', 'icon--sm') +
      ' Top-15 Prüfungsfallen</button>' +
      '<button type="button" role="tab" class="segmented-btn' +
      (uiState.refTab === 'matrix' ? ' is-active' : '') +
      '" aria-selected="' +
      (uiState.refTab === 'matrix' ? 'true' : 'false') +
      '" data-action="ref-tab" data-tab="matrix">' +
      svgIcon('book', 'icon--sm') +
      ' Komplexitäts-Matrix (' +
      complexity.length +
      ')</button>' +
      '</div>' +
      '</div>';

    let bodyHtml = '';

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
            escHtml(t.num) +
            '</span>' +
            '<h3>' +
            escHtml(t.title) +
            '</h3>' +
            '</div>' +
            '<span class="badge ' +
            sevCls +
            '">' +
            escHtml(t.severity === 'kritisch' ? 'Kritisch' : 'Hoch') +
            '</span>' +
            '</div>' +
            '<p class="trap-summary">' +
            escHtml(t.summary) +
            '</p>' +
            '<div class="code-compare">' +
            '<div class="code-compare-col code-compare-col--wrong">' +
            '<div class="code-compare-label">Falsch / Typische Falle</div>' +
            '<pre class="code-compare-pre"><code>' +
            escHtml(t.wrongCode) +
            '</code></pre>' +
            '</div>' +
            '<div class="code-compare-col code-compare-col--right">' +
            '<div class="code-compare-label">Richtig (RWTH-Skript)</div>' +
            '<pre class="code-compare-pre"><code>' +
            escHtml(t.rightCode) +
            '</code></pre>' +
            '</div>' +
            '</div>' +
            '<div class="trap-rule"><strong>Merkregel:</strong> ' +
            escHtml(t.rule) +
            '</div>' +
            '<div class="trap-foot">' +
            '<div class="filter-bar">' +
            '<span class="badge badge--neutral">' +
            escHtml((t.moduleId || '').toUpperCase()) +
            '</span>' +
            '<span class="badge badge--neutral">' +
            escHtml(t.chapter) +
            '</span>' +
            '</div>' +
            (t.labPreset
              ? '<button type="button" class="btn btn--xs btn--secondary" data-action="trap-open-lab" data-trap-id="' +
                escHtml(t.id) +
                '">' +
                svgIcon('lab', 'icon--xs') +
                ' Im Labor prüfen</button>'
              : '') +
            '</div>' +
            '</article>'
          );
        })
        .join('');

      bodyHtml =
        '<div class="sheet">' +
        '<div class="sheet-header">' +
        '<div>' +
        '<h2>Top-15 Prüfungsfallen in GGI 1</h2>' +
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
        (trapCardsHtml || '<div class="sheet"><div class="empty-state">Keine Prüfungsfallen für diesen Filter.</div></div>') +
        '</div>';
    } else {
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
                return '<td class="mono-cell">' + escHtml(val) + '</td>';
              }
              const key = row.id + ':' + col;
              const revealed = uiState.matrixRevealed.has(key);
              return (
                '<td>' +
                '<button type="button" class="matrix-cell ' +
                (revealed ? 'is-revealed' : 'is-masked') +
                '" data-action="matrix-reveal" data-cell-key="' +
                escHtml(key) +
                '" aria-pressed="' +
                (revealed ? 'true' : 'false') +
                '" title="' +
                (revealed ? 'Wieder verdecken' : 'Klicken zum Aufdecken') +
                '">' +
                (revealed ? escHtml(val) : '?') +
                '</button>' +
                '</td>'
              );
            })
            .join('');

          return (
            '<tr>' +
            '<td><strong>' +
            escHtml(row.name) +
            '</strong><div class="field-hint">' +
            escHtml(row.scriptRef) +
            '</div></td>' +
            cells +
            '<td style="max-width:290px;font-size:0.81rem;color:var(--text-muted);">' +
            escHtml(row.note) +
            '</td>' +
            '</tr>'
          );
        })
        .join('');

      bodyHtml =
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
        svgIcon(uiState.matrixLearnMode ? 'eye-off' : 'eye', 'icon--sm') +
        ' Lernmodus: Zellen abdecken</button>' +
        (uiState.matrixLearnMode
          ? '<button type="button" class="btn btn--xs btn--secondary" data-action="matrix-reveal-all">Alle aufdecken</button>' +
            '<button type="button" class="btn btn--xs btn--ghost" data-action="matrix-hide-all">Alle verdecken</button>'
          : '') +
        '</div>' +
        '</div>' +
        '<div style="padding:12px 20px;border-bottom:1px solid var(--border);">' +
        '<div class="filter-bar">' +
        categories
          .map(
            (cat) =>
              '<button type="button" class="chip' +
              (uiState.matrixCategory === cat ? ' is-active' : '') +
              '" data-action="matrix-cat" data-cat="' +
              escHtml(cat) +
              '">' +
              escHtml(cat === 'all' ? 'Alle Kategorien' : cat) +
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
        '</div>';
    }

    el.innerHTML = '<div class="view-stack">' + tabsHtml + bodyHtml + '</div>';
  }

  /* =========================================================================
   * Sync & Backup Modal Dialog
   * ========================================================================= */

  function renderSyncDialog() {
    const body = document.getElementById('sync-dialog-body');
    if (!body || !GGI1.SYNC) return;
    const cfg = GGI1.SYNC.getConfig();
    const storeState = GGI1.STORE ? GGI1.STORE.getState() : { settings: {} };
    const pt1Val = (storeState.settings && storeState.settings.pt1Date) || '';
    const pt2Val = (storeState.settings && storeState.settings.pt2Date) || '';

    body.innerHTML =
      '<div class="sync-section">' +
      '<h3>Klausurtermine (lokal)</h3>' +
      '<p class="field-hint">Optional für den Countdown in der Übersicht. Wird nur lokal gespeichert.</p>' +
      '<form id="exam-dates-form" class="view-stack" style="gap:10px;">' +
      '<div class="split-grid--2">' +
      '<div class="field">' +
      '<label class="field-label" for="exam-pt1-input">1. Prüfungstermin</label>' +
      '<input id="exam-pt1-input" name="pt1Date" type="date" class="text-input text-input--mono" value="' +
      escHtml(pt1Val) +
      '">' +
      '</div>' +
      '<div class="field">' +
      '<label class="field-label" for="exam-pt2-input">2. Prüfungstermin (optional)</label>' +
      '<input id="exam-pt2-input" name="pt2Date" type="date" class="text-input text-input--mono" value="' +
      escHtml(pt2Val) +
      '">' +
      '</div>' +
      '</div>' +
      '<div><button type="submit" class="btn btn--secondary btn--sm">Termine speichern</button></div>' +
      '</form>' +
      '</div>' +
      '<div class="sync-section">' +
      '<h3>GitHub Gist Sync (optional)</h3>' +
      '<p class="field-hint">Dein Personal Access Token (Scope <code>gist</code>) wird ausschließlich im lokalen Browser-Speicher (<code>localStorage</code>) abgelegt und niemals im Repository gespeichert. Dateiname im Gist: <code>' +
      escHtml(GGI1.SYNC.GIST_FILENAME) +
      '</code>.</p>' +
      '<form id="sync-config-form" class="view-stack" style="gap:10px;">' +
      '<div class="field">' +
      '<label class="field-label" for="sync-token-input">GitHub Personal Access Token (Scope: gist)</label>' +
      '<input id="sync-token-input" name="token" type="password" class="text-input text-input--mono" value="' +
      escHtml(cfg.token) +
      '" placeholder="Persönliches GitHub-Token einfügen …" autocomplete="off">' +
      '</div>' +
      '<div class="field">' +
      '<label class="field-label" for="sync-gist-input">Gist-ID (optional, leer lassen erstellt neues geheimes Gist)</label>' +
      '<input id="sync-gist-input" name="gistId" type="text" class="text-input text-input--mono" value="' +
      escHtml(cfg.gistId) +
      '" placeholder="z. B. 32-stellige Gist-ID oder Gist-URL">' +
      '</div>' +
      '<label class="checkbox-row">' +
      '<input id="sync-auto-checkbox" name="autoSync" type="checkbox"' +
      (cfg.autoSync ? ' checked' : '') +
      '>' +
      '<span>Auto-Sync nach Änderungen (2 Sek. verzögert)</span>' +
      '</label>' +
      '<div class="sync-actions">' +
      '<button type="submit" class="btn btn--primary btn--sm" ' +
      (uiState.syncBusy ? 'disabled' : '') +
      '>Konfiguration speichern</button>' +
      '<button type="button" class="btn btn--secondary btn--sm" data-action="sync-push" ' +
      (uiState.syncBusy ? 'disabled' : '') +
      '>' +
      svgIcon('upload', 'icon--sm') +
      ' Jetzt hochladen (Push)</button>' +
      '<button type="button" class="btn btn--secondary btn--sm" data-action="sync-pull" ' +
      (uiState.syncBusy ? 'disabled' : '') +
      '>' +
      svgIcon('download', 'icon--sm') +
      ' Von Gist laden (Pull)</button>' +
      (cfg.token || cfg.gistId
        ? '<button type="button" class="btn btn--ghost btn--sm" data-action="sync-clear">Trennen</button>'
        : '') +
      '</div>' +
      '</form>' +
      '<div class="field-hint">Letzter Sync: <strong>' +
      escHtml(formatIsoTimestamp(cfg.lastSyncAt)) +
      '</strong>' +
      (cfg.gistId ? ' · Gist-ID: <code class="mono">' + escHtml(cfg.gistId) + '</code>' : '') +
      '</div>' +
      (cfg.lastError
        ? '<div class="error-banner" role="alert">' +
          svgIcon('alert', 'icon--sm') +
          '<span>' +
          escHtml(cfg.lastError) +
          '</span></div>'
        : '') +
      '</div>' +
      '<div class="sync-section">' +
      '<h3>Lokales JSON-Backup</h3>' +
      '<p class="field-hint">Speichere deinen Lernstand als JSON-Datei oder importiere ein vorhandenes Backup auf einem anderen Gerät.</p>' +
      '<div class="sync-actions">' +
      '<button type="button" class="btn btn--secondary btn--sm" data-action="backup-export">' +
      svgIcon('download', 'icon--sm') +
      ' JSON-Backup herunterladen</button>' +
      '<label class="btn btn--secondary btn--sm" for="backup-file-input" style="cursor:pointer;">' +
      svgIcon('upload', 'icon--sm') +
      ' JSON-Datei importieren</label>' +
      '<input id="backup-file-input" type="file" accept=".json,application/json" class="sr-only">' +
      '</div>' +
      '<form id="backup-paste-form" class="view-stack" style="gap:8px;margin-top:6px;">' +
      '<label class="field-label" for="backup-paste-input">Oder JSON direkt einfügen</label>' +
      '<textarea id="backup-paste-input" name="json" class="textarea text-input--mono" placeholder="{ &quot;version&quot;: 1, &quot;topics&quot;: { … } }">' +
      escHtml(uiState.syncImportText) +
      '</textarea>' +
      '<div><button type="submit" class="btn btn--secondary btn--sm">Eingefügtes JSON importieren</button></div>' +
      '</form>' +
      '</div>' +
      '<div class="sync-section">' +
      '<h3>Lernstand zurücksetzen</h3>' +
      (!uiState.syncConfirmReset
        ? '<div><button type="button" class="btn btn--danger btn--sm" data-action="reset-ask">' +
          svgIcon('trash', 'icon--sm') +
          ' Alle lokalen Lernstände zurücksetzen</button></div>'
        : '<div class="inline-confirm" role="alert">' +
          '<span>Wirklich alle Themenstände, Notizen, Video-Haken, Fehler-Queue und Klausurverläufe löschen?</span>' +
          '<div class="inline-confirm-actions">' +
          '<button type="button" class="btn btn--danger btn--xs" data-action="reset-confirm">Endgültig löschen</button>' +
          '<button type="button" class="btn btn--secondary btn--xs" data-action="reset-cancel">Abbrechen</button>' +
          '</div></div>') +
      '</div>';
  }

  function openSyncDialog() {
    const dialog = document.getElementById('sync-dialog');
    if (!dialog) return;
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
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  }

  /* =========================================================================
   * Navigation & Topic Deep-Link API
   * ========================================================================= */

  function navigate(viewId) {
    const target = VIEW_TITLES[viewId] ? viewId : 'overview';
    if (uiState.activeView === 'lab' && target !== 'lab' && GGI1.LAB && typeof GGI1.LAB.stopPlayback === 'function') {
      GGI1.LAB.stopPlayback();
    }
    uiState.activeView = target;

    const views = ['overview', 'syllabus', 'lab', 'trainer', 'reference'];
    views.forEach((v) => {
      const sec = document.getElementById('view-' + v);
      if (!sec) return;
      const isAct = v === target;
      sec.hidden = !isAct;
      sec.classList.toggle('is-active', isAct);
    });

    document.querySelectorAll('.rail-item[data-view]').forEach((btn) => {
      const isAct = btn.getAttribute('data-view') === target;
      btn.classList.toggle('is-active', isAct);
      if (isAct) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    const titleEl = document.getElementById('topbar-title');
    if (titleEl) titleEl.textContent = VIEW_TITLES[target] || 'Übersicht';

    setDrawerOpen(false);

    if (target === 'overview') renderOverview();
    else if (target === 'syllabus') renderSyllabus();
    else if (target === 'lab' && GGI1.LAB) GGI1.LAB.render();
    else if (target === 'trainer' && GGI1.TRAINER) GGI1.TRAINER.render();
    else if (target === 'reference') renderReference();
  }

  function openTopic(topicId) {
    if (!topicId) return;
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

  /* =========================================================================
   * Event Wiring
   * ========================================================================= */

  function bindGlobalEvents() {
    // Rail nav items
    document.querySelectorAll('.rail-item[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigate(btn.getAttribute('data-view'));
      });
    });

    // Mobile drawer toggle & backdrop
    const menuBtn = document.getElementById('menu-toggle');
    if (menuBtn) {
      menuBtn.addEventListener('click', () => setDrawerOpen(!uiState.drawerOpen));
    }
    const backdrop = document.getElementById('rail-backdrop');
    if (backdrop) {
      backdrop.addEventListener('click', () => setDrawerOpen(false));
    }

    // Topbar utilities
    const countdownPill = document.getElementById('countdown-pill');
    if (countdownPill) {
      countdownPill.addEventListener('click', () => {
        const s = GGI1.STORE ? GGI1.STORE.getState().settings : {};
        if (!s.pt1Date && !s.pt2Date) {
          openSyncDialog();
          return;
        }
        navigate('overview');
        const triage = document.getElementById('overview-triage');
        if (triage && typeof triage.scrollIntoView === 'function') {
          triage.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    }

    const mistakePill = document.getElementById('mistake-pill');
    if (mistakePill) {
      mistakePill.addEventListener('click', () => {
        if (GGI1.TRAINER) GGI1.TRAINER.startMistakeQueue();
      });
    }

    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', () => {
        if (!GGI1.STORE) return;
        const cur = GGI1.STORE.getState().settings.theme;
        GGI1.STORE.setTheme(cur === 'dark' ? 'light' : 'dark');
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

    // Sync dialog open/close
    const syncOpen = document.getElementById('sync-open-btn');
    const syncClose = document.getElementById('sync-close-btn');
    const syncDialog = document.getElementById('sync-dialog');
    if (syncOpen) syncOpen.addEventListener('click', openSyncDialog);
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
        } else if (action === 'open-module') {
          uiState.sylModule = btn.getAttribute('data-mod') || 'all';
          uiState.sylMastery = 'all';
          navigate('syllabus');
        } else if (action === 'nav-syllabus') {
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

    // Syllabus delegated events
    const sylEl = document.getElementById('view-syllabus');
    if (sylEl) {
      sylEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.getAttribute('data-action');

        if (action === 'syl-mod') {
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
        } else if (action === 'scroll-kgue') {
          const sec = document.getElementById('syllabus-kgue-section');
          if (sec && typeof sec.scrollIntoView === 'function') {
            sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        } else if (action === 'set-mastery') {
          const tId = btn.getAttribute('data-topic-id');
          const st = Number(btn.getAttribute('data-status'));
          if (GGI1.STORE && tId) GGI1.STORE.setTopicStatus(tId, st);
        } else if (action === 'toggle-flag') {
          const tId = btn.getAttribute('data-topic-id');
          if (GGI1.STORE && tId) GGI1.STORE.toggleTopicFlag(tId);
        } else if (action === 'toggle-note') {
          const tId = btn.getAttribute('data-topic-id');
          if (tId) {
            if (uiState.sylOpenNotes.has(tId)) uiState.sylOpenNotes.delete(tId);
            else uiState.sylOpenNotes.add(tId);
            renderSyllabusTopicsOnly();
          }
        } else if (action === 'toggle-video') {
          const vId = btn.getAttribute('data-video-id');
          if (GGI1.STORE && vId) GGI1.STORE.toggleVideo(vId);
        } else if (action === 'open-lab') {
          const labId = btn.getAttribute('data-lab-id');
          if (GGI1.LAB && labId) GGI1.LAB.openPreset({ lab: labId });
        } else if (action === 'start-drill') {
          const cat = btn.getAttribute('data-cat') || 'all';
          if (GGI1.TRAINER) GGI1.TRAINER.startDrill(cat);
        }
      });

      sylEl.addEventListener('change', (e) => {
        const chk = e.target.closest('[data-action="toggle-kgue"]');
        if (chk && GGI1.STORE) {
          const kId = chk.getAttribute('data-kgue-id');
          if (kId) GGI1.STORE.toggleKgue(kId, chk.checked);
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

    // Reference delegated events
    const refEl = document.getElementById('view-reference');
    if (refEl) {
      refEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.getAttribute('data-action');

        if (action === 'ref-tab') {
          uiState.refTab = btn.getAttribute('data-tab') === 'matrix' ? 'matrix' : 'traps';
          renderReference();
        } else if (action === 'trap-mod') {
          uiState.trapModule = btn.getAttribute('data-mod') || 'all';
          renderReference();
        } else if (action === 'trap-sev') {
          uiState.trapSeverity = uiState.trapSeverity === 'kritisch' ? 'all' : 'kritisch';
          renderReference();
        } else if (action === 'trap-open-lab') {
          const id = btn.getAttribute('data-trap-id');
          const trap = (GGI1.CHEATSHEET.traps || []).find((t) => t.id === id);
          if (trap && trap.labPreset && GGI1.LAB) {
            GGI1.LAB.openPreset(trap.labPreset);
          }
        } else if (action === 'matrix-cat') {
          uiState.matrixCategory = btn.getAttribute('data-cat') || 'all';
          renderReference();
        } else if (action === 'matrix-toggle-learn') {
          uiState.matrixLearnMode = !uiState.matrixLearnMode;
          if (uiState.matrixLearnMode) {
            uiState.matrixRevealed.clear();
          }
          renderReference();
        } else if (action === 'matrix-reveal') {
          const key = btn.getAttribute('data-cell-key');
          if (key) {
            if (uiState.matrixRevealed.has(key)) uiState.matrixRevealed.delete(key);
            else uiState.matrixRevealed.add(key);
            renderReference();
          }
        } else if (action === 'matrix-reveal-all') {
          const cols = ['best', 'avg', 'worst', 'space', 'stable'];
          (GGI1.CHEATSHEET.complexity || []).forEach((row) => {
            cols.forEach((c) => uiState.matrixRevealed.add(row.id + ':' + c));
          });
          renderReference();
        } else if (action === 'matrix-hide-all') {
          uiState.matrixRevealed.clear();
          renderReference();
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
          const form = e.target;
          GGI1.SYNC.saveConfig({
            token: form.elements.token ? form.elements.token.value : '',
            gistId: form.elements.gistId ? form.elements.gistId.value : '',
            autoSync: form.elements.autoSync ? form.elements.autoSync.checked : false
          });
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

        if (action === 'sync-push') {
          // Persist current form fields before pushing
          const form = document.getElementById('sync-config-form');
          if (form) {
            GGI1.SYNC.saveConfig({
              token: form.elements.token ? form.elements.token.value : '',
              gistId: form.elements.gistId ? form.elements.gistId.value : '',
              autoSync: form.elements.autoSync ? form.elements.autoSync.checked : false
            });
          }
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
          const form = document.getElementById('sync-config-form');
          if (form) {
            GGI1.SYNC.saveConfig({
              token: form.elements.token ? form.elements.token.value : '',
              gistId: form.elements.gistId ? form.elements.gistId.value : '',
              autoSync: form.elements.autoSync ? form.elements.autoSync.checked : false
            });
          }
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
          toast('Gist-Verbindung lokal entfernt.', 'info');
          renderSyncDialog();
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
      if (e.key === 'Escape' && uiState.drawerOpen) {
        setDrawerOpen(false);
        return;
      }

      const syncDialogEl = document.getElementById('sync-dialog');
      if (syncDialogEl && syncDialogEl.open) return;

      if (uiState.activeView === 'trainer' && GGI1.TRAINER && typeof GGI1.TRAINER.handleKeydown === 'function') {
        GGI1.TRAINER.handleKeydown(e);
        return;
      }

      const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
      const inEditable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (inEditable || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '/' && uiState.activeView === 'syllabus') {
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
      // Offline cache registration is optional; keep startup clean.
    });
  }

  function bootstrap() {
    if (!GGI1.STORE) return;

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

    // Subscribe to STORE changes cleanly without destroying active text inputs
    GGI1.STORE.subscribe((nextState, meta) => {
      updateChrome(nextState);
      const reason = meta && meta.reason ? meta.reason : 'update';
      if (reason === 'topicNote') {
        return;
      }
      if (uiState.activeView === 'overview') {
        renderOverview();
      } else if (uiState.activeView === 'syllabus') {
        renderSyllabus();
      } else if (uiState.activeView === 'trainer' && GGI1.TRAINER && reason === 'replaceState') {
        GGI1.TRAINER.render();
      } else if (uiState.activeView === 'reference' && reason === 'replaceState') {
        renderReference();
      }
    });

    // Subscribe to SYNC status indicator
    if (GGI1.SYNC && typeof GGI1.SYNC.subscribe === 'function') {
      const updateDot = (info) => {
        const dot = document.getElementById('sync-status-dot');
        if (dot) dot.setAttribute('data-status', info.status || 'idle');
      };
      GGI1.SYNC.subscribe(updateDot);
      const cfg = GGI1.SYNC.getConfig();
      updateDot({ status: cfg.token || cfg.gistId ? cfg.lastStatus : 'idle' });
    }

    navigate('overview');
    registerServiceWorker();
  }

  GGI1.APP = {
    navigate,
    openTopic,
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
