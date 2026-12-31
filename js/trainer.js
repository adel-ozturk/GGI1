(function (global) {
  'use strict';

  const GGI1 = (global.GGI1 = global.GGI1 || {});

  function showToast(msg, variant) {
    if (GGI1.APP && typeof GGI1.APP.toast === 'function') {
      GGI1.APP.toast(msg, variant || 'info');
    }
  }

  function announce(msg) {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('live-announcer');
    if (el) {
      el.textContent = '';
      setTimeout(() => {
        el.textContent = msg;
      }, 20);
    }
  }

  function formatInlineCode(str) {
    return GGI1.UI.formatInlineCode(str);
  }

  function formatMultiline(text) {
    return formatInlineCode(text).replace(/\n/g, '<br>');
  }

  function formatQuizCode(code) {
    return GGI1.UI.escHtml(code || '').replace(
      /\/\*\s*LÜCKE(?:\s+\d+)?\s*\*\//g,
      '<span class="code-gap-marker">$&</span>'
    );
  }

  function hasMultiGaps(q) {
    return Boolean(q && Array.isArray(q.gaps) && q.gaps.length > 0);
  }

  function isAnswerProvided(q, rawAns) {
    if (hasMultiGaps(q)) {
      return Array.isArray(rawAns) && rawAns.some((v) => String(v || '').trim() !== '');
    }
    return rawAns !== undefined && rawAns !== null && String(rawAns).trim() !== '';
  }

  function getCategoryLabel(catId) {
    const QUIZZES = GGI1.QUIZZES;
    if (!QUIZZES || !Array.isArray(QUIZZES.CATEGORIES)) return catId || 'Gemischt';
    const found = QUIZZES.CATEGORIES.find((c) => c.id === catId);
    return found ? found.short : catId || 'Gemischt';
  }

  function getModuleLabel(modId) {
    const SYLLABUS = GGI1.SYLLABUS;
    if (SYLLABUS && Array.isArray(SYLLABUS.modules)) {
      const m = SYLLABUS.modules.find((mod) => mod.id === modId);
      if (m) return m.short + ' · ' + m.title;
    }
    return String(modId || '').toUpperCase();
  }

  const EXAM_DURATION_SEC = 90 * 60;
  const EXAM_SESSION_KEY = 'ggi1_active_exam_v2';

  let containerEl = null;
  let examTimerId = null;

  const state = {
    mode: 'drill', // 'drill' | 'mistakes' | 'exam'

    // Fokus-Drill state
    drillCategory: 'all',
    codingMode: 'gaps', // 'gaps' | 'free' (for Teil-2 c_coding questions with freeWrite)
    drillQuestion: null,
    drillUserAnswer: '',
    drillSelectedIdx: null,
    drillResult: null, // { correct, normalizedUser, expectedDisplay, addedToMistakes, removedFromMistakes }
    drillFreeCode: '',
    drillFreeRevealed: false,
    drillFreeChecks: {},
    drillSessionCount: 0,
    drillSessionCorrect: 0,

    // Mistake Queue state
    mistakeIndex: 0,
    mistakeQuestion: null, // snapshot kept visible after answering right so user can read explanation
    mistakeUserAnswer: '',
    mistakeSelectedIdx: null,
    mistakeResult: null,
    confirmClearMistakes: false,

    // 90-Minute Exam state
    exam: null,
    /* exam shape:
       {
         status: 'running' | 'finished',
         questions: [...],
         currentIndex: 0,
         answers: {},       // index -> string | number
         flagged: {},       // index -> boolean
         remainingSec: 5400,
         startedAt: Date.now(),
         confirmAction: null | 'submit' | 'abort',
         reviewFilter: 'all' | 'wrong',
         summary: null      // computed on finish
       }
    */
    shouldFocusInput: false
  };

  function clearExamInterval() {
    if (examTimerId) {
      clearInterval(examTimerId);
      examTimerId = null;
    }
  }

  function saveActiveExam() {
    try {
      if (typeof sessionStorage === 'undefined') return;
      if (!state.exam || state.exam.status !== 'running') {
        sessionStorage.removeItem(EXAM_SESSION_KEY);
        return;
      }
      const payload = {
        questions: state.exam.questions,
        currentIndex: state.exam.currentIndex,
        answers: state.exam.answers,
        flagged: state.exam.flagged,
        remainingSec: state.exam.remainingSec,
        startedAt: state.exam.startedAt,
        savedAt: Date.now()
      };
      sessionStorage.setItem(EXAM_SESSION_KEY, JSON.stringify(payload));
    } catch (_e) {
      // sessionStorage may be unavailable in restricted contexts
    }
  }

  function clearActiveExam() {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(EXAM_SESSION_KEY);
      }
    } catch (_e) {}
  }

  function startExamInterval() {
    clearExamInterval();
    examTimerId = setInterval(() => {
      if (!state.exam || state.exam.status !== 'running') {
        clearExamInterval();
        return;
      }
      state.exam.remainingSec = Math.max(0, state.exam.remainingSec - 1);
      const clockEl = document.getElementById('exam-clock-display');
      if (clockEl) {
        clockEl.textContent = GGI1.UI.formatClock(state.exam.remainingSec);
        clockEl.classList.toggle('is-low', state.exam.remainingSec <= 600);
      }
      if (state.exam.remainingSec % 5 === 0) {
        saveActiveExam();
      }
      if (state.exam.remainingSec <= 0) {
        showToast('Zeit abgelaufen, Klausur wird automatisch ausgewertet.', 'warn');
        finishExam();
      }
    }, 1000);
  }

  function restoreActiveExam() {
    try {
      if (typeof sessionStorage === 'undefined') return false;
      const raw = sessionStorage.getItem(EXAM_SESSION_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
        return false;
      }
      const savedRem = Number.isFinite(Number(parsed.remainingSec))
        ? Number(parsed.remainingSec)
        : EXAM_DURATION_SEC;
      const savedAt = Number(parsed.savedAt);
      const elapsedSec =
        Number.isFinite(savedAt) && savedAt > 0
          ? Math.max(0, Math.floor((Date.now() - savedAt) / 1000))
          : 0;
      const rem = Math.max(0, Math.floor(savedRem - elapsedSec));
      const idx = Math.max(0, Math.min(parsed.questions.length - 1, Number(parsed.currentIndex) || 0));
      state.exam = {
        status: 'running',
        questions: parsed.questions,
        currentIndex: idx,
        answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
        flagged: parsed.flagged && typeof parsed.flagged === 'object' ? parsed.flagged : {},
        remainingSec: rem,
        startedAt: Number(parsed.startedAt) || Date.now(),
        confirmAction: null,
        reviewFilter: 'all',
        summary: null
      };
      state.mode = 'exam';
      if (rem <= 0) {
        showToast('Zeit abgelaufen, Klausur wird automatisch ausgewertet.', 'warn');
        finishExam({ skipRender: true });
      } else {
        startExamInterval();
      }
      return true;
    } catch (_e) {
      return false;
    }
  }

  function loadNextDrillQuestion() {
    const QUIZZES = GGI1.QUIZZES;
    if (!QUIZZES) return;
    state.drillQuestion = QUIZZES.generateQuestion(state.drillCategory);
    state.drillUserAnswer = '';
    state.drillSelectedIdx = null;
    state.drillResult = null;
    state.drillFreeCode = '';
    state.drillFreeRevealed = false;
    state.drillFreeChecks = {};
    state.shouldFocusInput = state.drillQuestion.type !== 'mc';
  }

  function syncMistakeQuestion(preserveAnswered) {
    if (preserveAnswered && state.mistakeResult) return;
    const STORE = GGI1.STORE;
    const mistakes = STORE ? STORE.getState().mistakes : [];
    if (mistakes.length === 0) {
      state.mistakeIndex = 0;
      state.mistakeQuestion = null;
      state.mistakeUserAnswer = '';
      state.mistakeSelectedIdx = null;
      state.mistakeResult = null;
      return;
    }
    if (state.mistakeIndex >= mistakes.length) {
      state.mistakeIndex = 0;
    }
    state.mistakeQuestion = mistakes[state.mistakeIndex];
    state.mistakeUserAnswer = '';
    state.mistakeSelectedIdx = null;
    state.mistakeResult = null;
    state.shouldFocusInput = state.mistakeQuestion && state.mistakeQuestion.type !== 'mc';
  }

  function evaluateActiveQuestion(rawAnswer, selectedIdx) {
    const QUIZZES = GGI1.QUIZZES;
    const STORE = GGI1.STORE;
    if (!QUIZZES || !STORE) return;

    const isMistakeMode = state.mode === 'mistakes';
    const q = isMistakeMode ? state.mistakeQuestion : state.drillQuestion;
    if (!q) return;

    const alreadyChecked = isMistakeMode ? Boolean(state.mistakeResult) : Boolean(state.drillResult);
    if (alreadyChecked) return;

    const check = QUIZZES.checkAnswer(q, rawAnswer);
    const storeRes = STORE.recordDrillResult(q, check.correct);

    if (isMistakeMode) {
      state.mistakeUserAnswer = Array.isArray(rawAnswer)
        ? rawAnswer.slice()
        : typeof rawAnswer === 'number' && q.options
          ? q.options[rawAnswer]
          : String(rawAnswer || '');
      state.mistakeSelectedIdx = typeof selectedIdx === 'number' ? selectedIdx : null;
      state.mistakeResult = Object.assign({}, check, storeRes);
      if (check.correct && storeRes.removedFromMistakes) {
        showToast('Gelöst! Aufgabe aus der Fehler-Queue entfernt.', 'ok');
      } else if (check.partial) {
        showToast('Teilpunkte (' + check.earnedPoints + ' / ' + check.maxPoints + ' P.) – bleibt bis 100 % in der Fehler-Queue.', 'warn');
      } else if (!check.correct) {
        showToast('Noch nicht ganz, Aufgabe bleibt in der Fehler-Queue.', 'warn');
      }
    } else {
      state.drillUserAnswer = Array.isArray(rawAnswer)
        ? rawAnswer.slice()
        : typeof rawAnswer === 'number' && q.options
          ? q.options[rawAnswer]
          : String(rawAnswer || '');
      state.drillSelectedIdx = typeof selectedIdx === 'number' ? selectedIdx : null;
      state.drillResult = Object.assign({}, check, storeRes);
      state.drillSessionCount += 1;
      if (check.correct) {
        state.drillSessionCorrect += 1;
        if (storeRes.removedFromMistakes) {
          showToast('Richtig und aus der Fehler-Queue entfernt.', 'ok');
        }
      } else if (check.partial) {
        showToast('Teilpunkte (' + check.earnedPoints + ' / ' + check.maxPoints + ' P.) – zur Fehler-Queue hinzugefügt.', 'warn');
      } else if (storeRes.addedToMistakes) {
        showToast('Aufgabe zur Fehler-Queue hinzugefügt.', 'warn');
      }
    }

    announce(check.correct ? 'Antwort korrekt.' : 'Antwort nicht korrekt. Musterlösung: ' + check.expectedDisplay);
    render();
  }

  function startNewExam() {
    const QUIZZES = GGI1.QUIZZES;
    if (!QUIZZES) return;
    clearExamInterval();
    const questions = QUIZZES.generateExam(20);
    state.mode = 'exam';
    state.exam = {
      status: 'running',
      questions,
      currentIndex: 0,
      answers: {},
      flagged: {},
      remainingSec: EXAM_DURATION_SEC,
      startedAt: Date.now(),
      confirmAction: null,
      reviewFilter: 'all',
      summary: null
    };
    saveActiveExam();
    startExamInterval();

    state.shouldFocusInput = questions[0] && questions[0].type !== 'mc';
    render();
  }

  function finishExam(opts) {
    if (!state.exam || state.exam.status !== 'running') return;
    clearExamInterval();
    clearActiveExam();

    const QUIZZES = GGI1.QUIZZES;
    const STORE = GGI1.STORE;
    const exam = state.exam;
    const durationSec = Math.min(EXAM_DURATION_SEC, Math.max(1, EXAM_DURATION_SEC - exam.remainingSec));

    let totalPoints = 0;
    let maxPoints = 0;
    let correctCount = 0;
    const moduleBreakdown = {
      m1: { score: 0, maxScore: 0, correct: 0, total: 0 },
      m2: { score: 0, maxScore: 0, correct: 0, total: 0 },
      m3: { score: 0, maxScore: 0, correct: 0, total: 0 },
      m4: { score: 0, maxScore: 0, correct: 0, total: 0 }
    };
    const topicPerformance = {};
    const drillEntries = [];
    const evaluated = [];

    exam.questions.forEach((q, idx) => {
      const rawAns = exam.answers[idx];
      const hasAnswer = isAnswerProvided(q, rawAns);
      const pts = Number(q.points) || 3;
      const check = hasAnswer
        ? QUIZZES.checkAnswer(q, rawAns)
        : { correct: false, partial: false, earnedPoints: 0, maxPoints: pts, normalizedUser: '', expectedDisplay: String(q.expected || '') };

      const earned = typeof check.earnedPoints === 'number' ? check.earnedPoints : (check.correct ? pts : 0);
      maxPoints += pts;
      totalPoints += earned;
      if (check.correct) {
        correctCount += 1;
      }

      const mod = q.moduleId || 'm1';
      if (!moduleBreakdown[mod]) {
        moduleBreakdown[mod] = { score: 0, maxScore: 0, correct: 0, total: 0 };
      }
      moduleBreakdown[mod].maxScore += pts;
      moduleBreakdown[mod].total += 1;
      moduleBreakdown[mod].score += earned;
      if (check.correct) {
        moduleBreakdown[mod].correct += 1;
      }

      if (q.topicId) {
        if (!topicPerformance[q.topicId]) {
          topicPerformance[q.topicId] = { correct: 0, total: 0 };
        }
        topicPerformance[q.topicId].total += 1;
        if (check.correct || (pts > 0 && earned / pts >= 0.5)) topicPerformance[q.topicId].correct += 1;
      }

      drillEntries.push({ question: q, correct: check.correct });

      evaluated.push({
        index: idx,
        question: q,
        rawAnswer: rawAns,
        hasAnswer,
        check,
        pointsEarned: earned,
        pointsMax: pts
      });
    });

    // Auto-flag weak topics (< 50 %) in STORE
    const autoFlaggedTopics = [];
    Object.keys(topicPerformance).forEach((topicId) => {
      const tp = topicPerformance[topicId];
      if (tp.total > 0 && tp.correct / tp.total < 0.5) {
        autoFlaggedTopics.push(topicId);
      }
    });

    const ratio = maxPoints > 0 ? totalPoints / maxPoints : 0;
    const gradeInfo = QUIZZES.estimateGrade(ratio);

    const examResultPayload = {
      score: totalPoints,
      maxScore: maxPoints,
      ratio,
      grade: gradeInfo.grade,
      passed: gradeInfo.passed,
      durationSec,
      totalQuestions: exam.questions.length,
      correctCount,
      moduleBreakdown
    };

    if (STORE) {
      if (typeof STORE.recordExamSubmission === 'function') {
        STORE.recordExamSubmission(drillEntries, autoFlaggedTopics, examResultPayload);
      } else {
        drillEntries.forEach((entry) => STORE.recordDrillResult(entry.question, entry.correct));
        autoFlaggedTopics.forEach((topicId) => STORE.toggleTopicFlag(topicId, true));
        STORE.recordExamResult(examResultPayload);
      }
    }

    exam.status = 'finished';
    exam.confirmAction = null;
    exam.summary = {
      totalPoints,
      maxPoints,
      ratio,
      percent: gradeInfo.percent,
      gradeInfo,
      durationSec,
      correctCount,
      totalQuestions: exam.questions.length,
      moduleBreakdown,
      autoFlaggedTopics,
      evaluated
    };

    showToast(
      'Auswertung fertig: ' + gradeInfo.percent + ' % (' + gradeInfo.label + ')',
      gradeInfo.passed ? 'ok' : 'warn'
    );
    if (!opts || !opts.skipRender) {
      render();
    }
  }

  /* =========================================================================
   * Render Helpers
   * ========================================================================= */

  function renderQuestionCard(q, opts) {
    const STORE = GGI1.STORE;
    const storeState = STORE ? STORE.getState() : { topics: {} };
    const topicState = q.topicId && storeState.topics ? storeState.topics[q.topicId] : null;
    const isTopicFlagged = Boolean(topicState && topicState.flagged);

    const checked = Boolean(opts.result);
    const result = opts.result;
    const isFreeWriteActive = Boolean(opts.freeMode && q.freeWrite);

    let answerHtml = '';
    if (isFreeWriteActive) {
      const fw = q.freeWrite;
      const reqsHtml = Array.isArray(fw.requirements) && fw.requirements.length
        ? '<ul class="free-req-list">' +
          fw.requirements.map((r) => '<li>' + formatInlineCode(r) + '</li>').join('') +
          '</ul>'
        : '';
      const checklist = Array.isArray(fw.checklist) ? fw.checklist : [];
      const checks = opts.freeChecks || {};
      const checkedCount = checklist.filter((_item, idx) => Boolean(checks[idx])).length;

      answerHtml =
        '<div class="free-write-wrap">' +
        '<div class="field-label" style="margin-bottom:4px;">Funktionssignatur &amp; gegebene Typen (ohne Lückengerüst)</div>' +
        '<pre class="quiz-code"><code>' +
        GGI1.UI.escHtml(fw.signature || '') +
        '</code></pre>' +
        reqsHtml +
        '<label class="field-label" for="trainer-free-code" style="margin-top:8px;display:block;">Deine vollständige C/C++-Implementierung (Tab fügt 4 Leerzeichen ein)</label>' +
        '<textarea id="trainer-free-code" class="free-code-editor" data-action="free-code-input" rows="11" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Schreibe hier die komplette Funktion frei wie in Teil 2 der Dynexite-Klausur …"' +
        (checked ? ' disabled' : '') +
        '>' +
        GGI1.UI.escHtml(opts.freeCode || '') +
        '</textarea>' +
        (!opts.freeRevealed && !checked
          ? '<div class="answer-row" style="margin-top:10px;"><button type="button" class="btn btn--primary" data-action="free-reveal">' +
            GGI1.UI.svgIcon('check', 'icon--sm') +
            ' Lösung vergleichen</button></div>'
          : '') +
        (opts.freeRevealed || checked
          ? '<div class="free-solution-wrap">' +
            '<div class="feedback-head" style="margin-bottom:6px;"><span>Vollständige Musterlösung</span>' +
            '<span class="badge badge--info">Prüfungs-Checkliste: ' +
            checkedCount +
            ' / ' +
            checklist.length +
            '</span></div>' +
            '<pre class="quiz-code"><code>' +
            GGI1.UI.escHtml(fw.solution || '') +
            '</code></pre>' +
            (checklist.length
              ? '<div class="free-checklist" role="group" aria-label="Prüfungs-Checkliste">' +
                checklist
                  .map((item, idx) => {
                    const isCk = Boolean(checks[idx]);
                    return (
                      '<label class="free-check-item' +
                      (isCk ? ' is-checked' : '') +
                      '">' +
                      '<input type="checkbox" data-action="free-check-toggle" data-idx="' +
                      idx +
                      '"' +
                      (isCk ? ' checked' : '') +
                      (checked ? ' disabled' : '') +
                      '>' +
                      '<span>' +
                      formatInlineCode(item) +
                      '</span>' +
                      '</label>'
                    );
                  })
                  .join('') +
                '</div>'
              : '') +
            (!checked
              ? '<div class="action-bar" style="margin-top:12px;">' +
                '<button type="button" class="btn btn--primary btn--sm" data-action="free-grade" data-correct="true">' +
                GGI1.UI.svgIcon('check', 'icon--sm') +
                ' Als richtig werten</button>' +
                '<button type="button" class="btn btn--danger btn--sm" data-action="free-grade" data-correct="false">' +
                GGI1.UI.svgIcon('x', 'icon--sm') +
                ' Lücke / In Fehler-Queue</button>' +
                '</div>'
              : '') +
            '</div>'
          : '') +
        '</div>';
    } else if (q.type === 'mc' && Array.isArray(q.options)) {
      const expectedIdx =
        typeof q.expectedIndex === 'number' ? q.expectedIndex : q.options.indexOf(String(q.expected));
      answerHtml =
        '<div class="mc-options" role="group" aria-label="Antwortmöglichkeiten">' +
        q.options
          .map((opt, idx) => {
            const cls = ['mc-option'];
            if (checked) {
              if (idx === expectedIdx) cls.push('is-correct');
              else if (idx === opts.selectedIdx && !result.correct) cls.push('is-wrong');
            }
            return (
              '<button type="button" class="' +
              cls.join(' ') +
              '" data-action="' +
              opts.mcAction +
              '" data-idx="' +
              idx +
              '"' +
              (checked ? ' disabled' : '') +
              '>' +
              '<span class="kbd">' +
              (idx + 1) +
              '</span>' +
              '<span>' +
              formatInlineCode(opt) +
              '</span>' +
              '</button>'
            );
          })
          .join('') +
        '</div>';
    } else if (hasMultiGaps(q)) {
      const vals = Array.isArray(opts.userAnswer) ? opts.userAnswer : [];
      answerHtml =
        '<form class="multi-gap-form" data-action="' +
        opts.submitAction +
        '">' +
        '<div class="multi-gap-list">' +
        q.gaps
          .map((g, gIdx) => {
            const inputId = gIdx === 0 ? 'trainer-answer-input' : 'trainer-gap-input-' + gIdx;
            const ph = g.placeholder || 'C-Ausdruck eingeben';
            return (
              '<div class="multi-gap-row">' +
              '<label class="multi-gap-label" for="' +
              inputId +
              '">' +
              '<span>' +
              formatInlineCode(g.label || 'Lücke ' + (gIdx + 1)) +
              '</span>' +
              '<span class="badge badge--neutral">' +
              (g.points || 1) +
              ' P.</span>' +
              '</label>' +
              '<input id="' +
              inputId +
              '" name="gap_' +
              gIdx +
              '" type="text" class="text-input text-input--mono code-gap-input" value="' +
              GGI1.UI.escHtml(vals[gIdx] || '') +
              '" placeholder="' +
              GGI1.UI.escHtml(ph) +
              '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"' +
              (checked ? ' disabled' : '') +
              '>' +
              '</div>'
            );
          })
          .join('') +
        '</div>' +
        (!checked
          ? '<div class="answer-row" style="margin-top:8px;"><button type="submit" class="btn btn--primary">Alle Lücken prüfen <span class="kbd" style="background:rgba(255,255,255,0.18);border-color:rgba(255,255,255,0.3);color:inherit;">Enter</span></button></div>'
          : '') +
        '</form>';
    } else {
      const isCodeGap = q.type === 'code' || q.categoryId === 'c_coding';
      const placeholder = q.placeholder || (isCodeGap ? 'C-Ausdruck eingeben' : 'Antwort eingeben …');
      answerHtml =
        '<form class="answer-row" data-action="' +
        opts.submitAction +
        '">' +
        '<label class="sr-only" for="trainer-answer-input">Deine Antwort</label>' +
        '<input id="trainer-answer-input" name="answer" type="text" class="text-input text-input--mono' +
        (isCodeGap ? ' code-gap-input' : '') +
        '" value="' +
        GGI1.UI.escHtml(opts.userAnswer || '') +
        '" placeholder="' +
        GGI1.UI.escHtml(placeholder) +
        '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"' +
        (checked ? ' disabled' : '') +
        '>' +
        (!checked
          ? '<button type="submit" class="btn btn--primary">Prüfen <span class="kbd" style="background:rgba(255,255,255,0.18);border-color:rgba(255,255,255,0.3);color:inherit;">Enter</span></button>'
          : '') +
        '</form>';
    }

    let feedbackHtml = '';
    if (checked && result) {
      const boxCls = result.correct
        ? 'feedback-box feedback-box--ok'
        : result.partial
          ? 'feedback-box feedback-box--warn'
          : 'feedback-box feedback-box--danger';
      const gapReviewHtml =
        Array.isArray(result.gapResults) && result.gapResults.length > 0
          ? '<div class="gap-result-list">' +
            result.gapResults
              .map(
                (gr) =>
                  '<div class="gap-result-item ' +
                  (gr.correct ? 'is-ok' : 'is-bad') +
                  '">' +
                  '<div class="gap-result-head">' +
                  '<span>' +
                  GGI1.UI.svgIcon(gr.correct ? 'check' : 'x', 'icon--xs') +
                  ' ' +
                  formatInlineCode(gr.label) +
                  '</span>' +
                  '<span class="badge ' +
                  (gr.correct ? 'badge--ok' : 'badge--danger') +
                  '">' +
                  gr.pointsEarned +
                  ' / ' +
                  gr.pointsMax +
                  ' P.</span>' +
                  '</div>' +
                  (!gr.correct
                    ? '<div class="gap-result-diff">Deine Eingabe: <code class="mono">' +
                      GGI1.UI.escHtml(gr.normalizedUser || '–') +
                      '</code> · Erwartet: <code class="mono"><strong>' +
                      GGI1.UI.escHtml(gr.expectedDisplay) +
                      '</strong></code></div>'
                    : '') +
                  '</div>'
              )
              .join('') +
            '</div>'
          : '';
      feedbackHtml =
        '<div class="' +
        boxCls +
        '" role="status">' +
        '<div class="feedback-head">' +
        '<span class="callout-trap-title">' +
        GGI1.UI.svgIcon(result.correct ? 'check' : 'x', 'icon--sm') +
        ' ' +
        (result.correct
          ? opts.okHeading || 'Korrekt gelöst!'
          : result.partial
            ? 'Teilweise korrekt (' + result.earnedPoints + ' / ' + result.maxPoints + ' P.)'
            : opts.wrongHeading || 'Nicht korrekt – Musterlösung prüfen') +
        '</span>' +
        (q.scriptRef ? '<span class="badge badge--neutral">' + GGI1.UI.escHtml(q.scriptRef) + '</span>' : '') +
        '</div>' +
        (gapReviewHtml ||
          (!result.correct
            ? '<div class="metric-pair" style="justify-content:flex-start;gap:18px;flex-wrap:wrap;">' +
              '<span>Deine Antwort: <code class="mono">' +
              GGI1.UI.escHtml(result.normalizedUser || (Array.isArray(opts.userAnswer) ? opts.userAnswer.join(' | ') : opts.userAnswer) || '–') +
              '</code></span>' +
              '<span>Erwartet: <code class="mono"><strong>' +
              GGI1.UI.escHtml(result.expectedDisplay) +
              '</strong></code></span>' +
              '</div>'
            : '')) +
        '<div class="feedback-body">' +
        formatMultiline(q.explanation) +
        '</div>' +
        '<div class="feedback-foot">' +
        '<div class="action-bar">' +
        (q.labPreset
          ? '<button type="button" class="btn btn--secondary btn--sm" data-action="open-lab-current">' +
            GGI1.UI.svgIcon('lab', 'icon--sm') +
            ' Im Labor öffnen</button>'
          : '') +
        (opts.retryAction && !result.correct
          ? '<button type="button" class="btn btn--secondary btn--sm" data-action="' +
            opts.retryAction +
            '">' +
            GGI1.UI.svgIcon('reset', 'icon--sm') +
            ' Nochmal versuchen</button>'
          : '') +
        '</div>' +
        '<button type="button" class="btn btn--primary btn--sm" data-action="' +
        opts.nextAction +
        '">' +
        GGI1.UI.escHtml(opts.nextLabel || 'Nächste Aufgabe') +
        ' ' +
        GGI1.UI.svgIcon('arrow-right', 'icon--sm') +
        '</button>' +
        '</div>' +
        '</div>';
    }

    return (
      '<div class="quiz-panel">' +
      '<div class="quiz-header">' +
      '<div>' +
      '<h3>' +
      formatInlineCode(q.title || 'Dynexite-Aufgabe') +
      '</h3>' +
      '<div class="quiz-meta" style="margin-top:6px;">' +
      '<span class="badge badge--info">' +
      GGI1.UI.escHtml(getCategoryLabel(q.categoryId)) +
      '</span>' +
      (q.moduleId ? '<span class="badge badge--neutral">' + GGI1.UI.escHtml(q.moduleId.toUpperCase()) + '</span>' : '') +
      '<span class="badge badge--neutral">' +
      (q.points || 3) +
      ' P.</span>' +
      (q.scriptRef ? '<span class="badge badge--neutral">' + GGI1.UI.escHtml(q.scriptRef) + '</span>' : '') +
      '</div>' +
      '</div>' +
      '<div class="action-bar">' +
      (q.topicId
        ? '<button type="button" class="flag-btn' +
          (isTopicFlagged ? ' is-flagged' : '') +
          '" data-action="toggle-topic-flag" data-topic-id="' +
          GGI1.UI.escHtml(q.topicId) +
          '" aria-pressed="' +
          (isTopicFlagged ? 'true' : 'false') +
          '">' +
          GGI1.UI.svgIcon('flag', 'icon--xs') +
          ' ' +
          (isTopicFlagged ? 'Thema markiert' : 'Thema markieren') +
          ' <span class="kbd">F</span></button>'
        : '') +
      (!checked && opts.skipAction
        ? '<button type="button" class="btn btn--ghost btn--sm" data-action="' +
          opts.skipAction +
          '">Überspringen</button>'
        : '') +
      '</div>' +
      '</div>' +
      '<p class="quiz-prompt">' +
      formatMultiline(q.prompt) +
      '</p>' +
      (q.code && !isFreeWriteActive ? '<pre class="quiz-code"><code>' + formatQuizCode(q.code) + '</code></pre>' : '') +
      answerHtml +
      feedbackHtml +
      '<div class="shortcut-strip">' +
      (q.type === 'mc'
        ? '<span class="shortcut-item"><span class="kbd">1</span>–<span class="kbd">4</span> Option wählen</span>'
        : '<span class="shortcut-item"><span class="kbd">Enter</span> Prüfen / Weiter</span>') +
      (q.type === 'mc'
        ? '<span class="shortcut-item"><span class="kbd">Enter</span> Nächste Aufgabe</span>'
        : '') +
      (q.topicId
        ? '<span class="shortcut-item"><span class="kbd">F</span> Thema im Lernplan markieren</span>'
        : '') +
      '</div>' +
      '</div>'
    );
  }

  function renderDrillMode() {
    const QUIZZES = GGI1.QUIZZES;
    const STORE = GGI1.STORE;
    const stats = STORE ? STORE.getState().drillStats || {} : {};
    if (!state.drillQuestion) {
      loadNextDrillQuestion();
    }

    let totalCorrect = 0;
    let totalAnswered = 0;
    Object.keys(stats).forEach((k) => {
      totalCorrect += stats[k].correct || 0;
      totalAnswered += stats[k].total || 0;
    });
    const overallPct = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) + ' %' : '–';

    const chipsHtml =
      '<button type="button" class="chip' +
      (state.drillCategory === 'all' ? ' is-active' : '') +
      '" data-action="drill-cat" data-cat="all">' +
      'Alle gemischt <span class="chip-meta">' +
      overallPct +
      '</span></button>' +
      (QUIZZES.CATEGORIES || [])
        .map((cat) => {
          const st = stats[cat.id];
          const pct = st && st.total > 0 ? Math.round((st.correct / st.total) * 100) + ' %' : '–';
          return (
            '<button type="button" class="chip' +
            (state.drillCategory === cat.id ? ' is-active' : '') +
            '" data-action="drill-cat" data-cat="' +
            GGI1.UI.escHtml(cat.id) +
            '" title="' +
            GGI1.UI.escHtml(cat.label) +
            '">' +
            GGI1.UI.escHtml(cat.short) +
            ' <span class="chip-meta">' +
            pct +
            '</span></button>'
          );
        })
        .join('');

    const sessionBadge =
      state.drillSessionCount > 0
        ? '<span class="badge badge--info">Sitzung: ' +
          state.drillSessionCorrect +
          ' / ' +
          state.drillSessionCount +
          ' richtig</span>'
        : '';

    const showCodingModeToggle =
      state.drillCategory === 'c_coding' ||
      Boolean(state.drillQuestion && state.drillQuestion.freeWrite);

    const codingModeToggleHtml = showCodingModeToggle
      ? '<div class="action-bar" style="margin-top:10px;justify-content:space-between;flex-wrap:wrap;gap:8px;">' +
        '<span class="field-label" style="margin:0;">Teil-2 Trainingsmodus:</span>' +
        '<div class="segmented" role="group" aria-label="Teil-2 Trainingsmodus" data-seg-id="drill-coding-mode">' +
        '<button type="button" class="segmented-btn' +
        (state.codingMode === 'gaps' ? ' is-active' : '') +
        '" data-action="drill-coding-mode" data-mode="gaps">Lückencode (Auto-Check)</button>' +
        '<button type="button" class="segmented-btn' +
        (state.codingMode === 'free' ? ' is-active' : '') +
        '" data-action="drill-coding-mode" data-mode="free">Frei schreiben (Klausur-Modus)</button>' +
        '</div>' +
        '</div>'
      : '';

    return (
      '<div class="sheet">' +
      '<div class="sheet-header">' +
      '<div>' +
      '<h2>Fokus-Drill (Parametrisierte Dynexite-Aufgaben)</h2>' +
      '<p class="sheet-subtitle">Jede Aufgabe wird frisch gegen die RWTH-Skript-Engine berechnet. Falsche Antworten wandern automatisch in deine Fehler-Queue.</p>' +
      '</div>' +
      '<div class="action-bar">' +
      sessionBadge +
      '</div>' +
      '</div>' +
      '<div class="filter-bar" role="group" aria-label="Drill-Kategorie wählen">' +
      chipsHtml +
      '</div>' +
      codingModeToggleHtml +
      '</div>' +
      (state.drillQuestion
        ? renderQuestionCard(state.drillQuestion, {
            result: state.drillResult,
            userAnswer: state.drillUserAnswer,
            selectedIdx: state.drillSelectedIdx,
            freeMode: state.codingMode === 'free',
            freeCode: state.drillFreeCode,
            freeRevealed: state.drillFreeRevealed,
            freeChecks: state.drillFreeChecks,
            mcAction: 'drill-mc',
            submitAction: 'drill-submit',
            nextAction: 'drill-next',
            skipAction: 'drill-next',
            nextLabel: 'Nächste Aufgabe',
            okHeading: 'Korrekt gelöst!',
            wrongHeading: 'Nicht korrekt – in Fehler-Queue gespeichert'
          })
        : '')
    );
  }

  function renderMistakesMode() {
    const STORE = GGI1.STORE;
    const mistakes = STORE ? STORE.getState().mistakes : [];
    syncMistakeQuestion(true);

    if (mistakes.length === 0 && !state.mistakeQuestion) {
      return (
        '<div class="sheet">' +
        '<div class="empty-state">' +
        GGI1.UI.svgIcon('check', 'icon') +
        '<div class="empty-state-title">Fehler-Queue ist leer</div>' +
        '<p class="empty-state-text">Falsch beantwortete Aufgaben aus dem Fokus-Drill oder der 90-Minuten-Simulation werden automatisch hier gesammelt. Sobald du sie hier richtig löst, verschwinden sie wieder.</p>' +
        '<button type="button" class="btn btn--primary" data-action="trainer-mode" data-mode="drill">' +
        GGI1.UI.svgIcon('target', 'icon--sm') +
        ' Fokus-Drill starten</button>' +
        '</div>' +
        '</div>'
      );
    }

    const q = state.mistakeQuestion;
    const queueListHtml =
      mistakes.length > 0
        ? '<div class="sheet sheet--flush">' +
          '<div class="sheet-header">' +
          '<h3>Offene Aufgaben in der Queue (' +
          mistakes.length +
          ')</h3>' +
          '<button type="button" class="btn btn--xs btn--danger" data-action="mistakes-ask-clear">' +
          GGI1.UI.svgIcon('trash', 'icon--xs') +
          ' Queue leeren</button>' +
          '</div>' +
          (state.confirmClearMistakes
            ? '<div style="padding:12px 20px;">' +
              '<div class="inline-confirm">' +
              '<span>Wirklich alle ' +
              mistakes.length +
              ' Einträge aus der Fehler-Queue entfernen?</span>' +
              '<div class="inline-confirm-actions">' +
              '<button type="button" class="btn btn--xs btn--danger" data-action="mistakes-confirm-clear">Ja, leeren</button>' +
              '<button type="button" class="btn btn--xs btn--secondary" data-action="mistakes-cancel-clear">Abbrechen</button>' +
              '</div></div></div>'
            : '') +
          '<div class="exam-review-list">' +
          mistakes
            .map((m, idx) => {
              const isCur = q && m.id === q.id && !state.mistakeResult;
              return (
                '<div class="exam-review-item"' +
                (isCur ? ' style="background:var(--accent-soft);"' : '') +
                '>' +
                '<div class="topic-top">' +
                '<div>' +
                '<button type="button" class="triage-link" data-action="mistake-select" data-idx="' +
                idx +
                '">' +
                formatInlineCode(m.title || 'Fehleraufgabe #' + (idx + 1)) +
                '</button>' +
                '<div class="topic-meta">' +
                '<span class="badge badge--neutral">' +
                GGI1.UI.escHtml(getCategoryLabel(m.categoryId)) +
                '</span>' +
                '<span>Fehlversuche: ' +
                (m.attempts || 1) +
                '</span>' +
                '</div>' +
                '</div>' +
                '<button type="button" class="btn btn--xs btn--ghost" data-action="mistake-remove" data-id="' +
                GGI1.UI.escHtml(m.id) +
                '" aria-label="Eintrag entfernen">' +
                GGI1.UI.svgIcon('x', 'icon--xs') +
                '</button>' +
                '</div>' +
                '</div>'
              );
            })
            .join('') +
          '</div>' +
          '</div>'
        : '';

    return (
      '<div class="sheet">' +
      '<div class="sheet-header">' +
      '<div>' +
      '<h2>Fehler-Queue (' +
      mistakes.length +
      ' offen)</h2>' +
      '<p class="sheet-subtitle">Löse jede gespeicherte Schwachstelle gezielt erneut. Bei richtiger Antwort wird die Aufgabe automatisch entfernt.</p>' +
      '</div>' +
      '<div class="action-bar">' +
      (mistakes.length > 1
        ? '<button type="button" class="btn btn--sm btn--secondary" data-action="mistake-prev">' +
          GGI1.UI.svgIcon('prev', 'icon--sm') +
          ' Vorherige</button>' +
          '<button type="button" class="btn btn--sm btn--secondary" data-action="mistake-next">Nächste ' +
          GGI1.UI.svgIcon('next', 'icon--sm') +
          '</button>'
        : '') +
      '</div>' +
      '</div>' +
      '</div>' +
      (q
        ? renderQuestionCard(q, {
            result: state.mistakeResult,
            userAnswer: state.mistakeUserAnswer,
            selectedIdx: state.mistakeSelectedIdx,
            mcAction: 'mistake-mc',
            submitAction: 'mistake-submit',
            nextAction: 'mistake-after-next',
            retryAction: 'mistake-retry',
            nextLabel: mistakes.length > 0 ? 'Nächste Fehleraufgabe' : 'Zur Übersicht',
            okHeading: 'Gelöst – aus Fehler-Queue entfernt!',
            wrongHeading: 'Weiterhin offen – Lösung und Skript-Referenz prüfen'
          })
        : '') +
      queueListHtml
    );
  }

  function renderExamMode() {
    const STORE = GGI1.STORE;
    const history = STORE ? STORE.getState().examHistory || [] : [];

    // 1. Exam start screen
    if (!state.exam) {
      const historyHtml = history.length
        ? '<div class="sheet sheet--flush">' +
          '<div class="sheet-header"><h3>Bisherige Simulationen (' +
          history.length +
          ')</h3></div>' +
          '<div class="table-wrap"><table class="data-table">' +
          '<thead><tr><th>Datum</th><th class="num-col">Punkte</th><th class="num-col">Quote</th><th>Note</th><th class="num-col">Dauer</th></tr></thead>' +
          '<tbody>' +
          history
            .slice(0, 10)
            .map(
              (h) =>
                '<tr>' +
                '<td>' +
                GGI1.UI.escHtml(GGI1.UI.formatDateShort(h.date)) +
                '</td>' +
                '<td class="mono-cell num-col">' +
                h.score +
                ' / ' +
                h.maxScore +
                '</td>' +
                '<td class="mono-cell num-col">' +
                Math.round((h.ratio || 0) * 100) +
                ' %</td>' +
                '<td><span class="badge ' +
                (h.passed ? 'badge--ok' : 'badge--danger') +
                '">' +
                GGI1.UI.escHtml(h.grade) +
                '</span></td>' +
                '<td class="mono-cell num-col">' +
                GGI1.UI.formatClock(h.durationSec || 0) +
                '</td>' +
                '</tr>'
            )
            .join('') +
          '</tbody></table></div></div>'
        : '';

      return (
        '<div class="sheet">' +
        '<div class="sheet-header">' +
        '<div>' +
        '<h2>90-Minuten Dynexite-Simulation</h2>' +
        '<p class="sheet-subtitle">Prüfungsnahe Simulation mit 20 Aufgaben (~90 P.) aus Teil 1 (Theorie, Algorithmen &amp; Datenstrukturen) und Teil 2 (C/C++-Lückencode mit Teilpunkten pro Lücke), echtem 90:00-Countdown, offiziellem RWTH-Notenschlüssel und automatischer Markierung schwacher Themen (&lt; 50 %).</p>' +
        '</div>' +
        '</div>' +
        '<div class="exam-grade-box" style="margin-bottom:16px;">' +
        '<div class="exam-stat-cell"><span class="exam-stat-label">Aufgaben</span><span class="exam-stat-value">20 Fragen (~90 P.)</span></div>' +
        '<div class="exam-stat-cell"><span class="exam-stat-label">Bearbeitungszeit</span><span class="exam-stat-value">90:00 Min.</span></div>' +
        '<div class="exam-stat-cell"><span class="exam-stat-label">Bestehensgrenze</span><span class="exam-stat-value">50 % (45,0 P. = 4,0)</span></div>' +
        '<div class="exam-stat-cell"><span class="exam-stat-label">Aufbau</span><span class="exam-stat-value">~60 P. Teil 1 + 30 P. Teil 2</span></div>' +
        '</div>' +
        '<div class="exam-rules-callout" role="note">' +
        '<strong>Offizielle Prüfungsbedingungen:</strong> Keine Hilfsmittel und <strong>kein Taschenrechner</strong> erlaubt — lege dir leeres Schmierpapier und Stift bereit, um Quicksort, Heapsort, Bit-Ketten, Dijkstra und Kruskal von Hand mitzurechnen. Regelmäßige Bestehensgrenze: 50 % (45,0 / 90 P.), Note 2,0 ab 71,3 P. (79,2 %), Note 1,0 ab 82,5 P. (91,7 %).' +
        '</div>' +
        '<div class="action-bar">' +
        '<button type="button" class="btn btn--primary" data-action="exam-start">' +
        GGI1.UI.svgIcon('play', 'icon--sm') +
        ' 90-Minuten-Simulation starten</button>' +
        '</div>' +
        '</div>' +
        historyHtml
      );
    }

    const exam = state.exam;

    // 2. Running Exam
    if (exam.status === 'running') {
      const idx = exam.currentIndex;
      const q = exam.questions[idx];
      const total = exam.questions.length;
      const curAnswer = exam.answers[idx];
      const isFlagged = Boolean(exam.flagged[idx]);

      let answeredCount = 0;
      let flaggedCount = 0;
      for (let i = 0; i < total; i++) {
        const a = exam.answers[i];
        if (isAnswerProvided(exam.questions[i], a)) answeredCount++;
        if (exam.flagged[i]) flaggedCount++;
      }
      const unansweredCount = total - answeredCount;

      let confirmBarHtml = '';
      if (exam.confirmAction === 'submit') {
        confirmBarHtml =
          '<div class="inline-confirm" role="alert">' +
          '<span>Klausur jetzt abgeben? ' +
          (unansweredCount > 0
            ? 'Es sind noch ' + unansweredCount + ' von ' + total + ' Aufgaben unbeantwortet.'
            : 'Alle ' + total + ' Aufgaben sind beantwortet.') +
          '</span>' +
          '<div class="inline-confirm-actions">' +
          '<button type="button" class="btn btn--sm btn--primary" data-action="exam-confirm-submit">Jetzt auswerten</button>' +
          '<button type="button" class="btn btn--sm btn--secondary" data-action="exam-cancel-confirm">Weiterarbeiten</button>' +
          '</div>' +
          '</div>';
      } else if (exam.confirmAction === 'abort') {
        confirmBarHtml =
          '<div class="inline-confirm" role="alert">' +
          '<span>Laufende Simulation abbrechen? Nicht abgegebene Antworten gehen verloren.</span>' +
          '<div class="inline-confirm-actions">' +
          '<button type="button" class="btn btn--sm btn--danger" data-action="exam-confirm-abort">Ja, abbrechen</button>' +
          '<button type="button" class="btn btn--sm btn--secondary" data-action="exam-cancel-confirm">Weiterarbeiten</button>' +
          '</div>' +
          '</div>';
      }

      let inputHtml = '';
      if (q.type === 'mc' && Array.isArray(q.options)) {
        inputHtml =
          '<div class="mc-options" role="group" aria-label="Antwortmöglichkeiten">' +
          q.options
            .map((opt, optIdx) => {
              const selected = curAnswer === optIdx;
              return (
                '<button type="button" class="mc-option' +
                (selected ? ' is-selected' : '') +
                '" data-action="exam-mc" data-idx="' +
                optIdx +
                '" aria-pressed="' +
                (selected ? 'true' : 'false') +
                '">' +
                '<span class="kbd">' +
                (optIdx + 1) +
                '</span>' +
                '<span>' +
                formatInlineCode(opt) +
                '</span>' +
                '</button>'
              );
            })
            .join('') +
          '</div>';
      } else if (hasMultiGaps(q)) {
        const vals = Array.isArray(curAnswer) ? curAnswer : [];
        inputHtml =
          '<div class="multi-gap-list">' +
          q.gaps
            .map((g, gIdx) => {
              const inputId = gIdx === 0 ? 'exam-answer-input' : 'exam-gap-input-' + gIdx;
              const ph = g.placeholder || 'C-Ausdruck eingeben';
              return (
                '<div class="multi-gap-row">' +
                '<label class="multi-gap-label" for="' +
                inputId +
                '">' +
                '<span>' +
                formatInlineCode(g.label || 'Lücke ' + (gIdx + 1)) +
                '</span>' +
                '<span class="badge badge--neutral">' +
                (g.points || 1) +
                ' P.</span>' +
                '</label>' +
                '<input id="' +
                inputId +
                '" type="text" class="text-input text-input--mono code-gap-input" data-action="exam-gap-input" data-gap-idx="' +
                gIdx +
                '" value="' +
                GGI1.UI.escHtml(vals[gIdx] || '') +
                '" placeholder="' +
                GGI1.UI.escHtml(ph) +
                '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">' +
                '</div>'
              );
            })
            .join('') +
          '</div>';
      } else {
        const isCodeGap = q.type === 'code' || q.categoryId === 'c_coding';
        const placeholder = q.placeholder || (isCodeGap ? 'C-Ausdruck eingeben' : 'Antwort eingeben …');
        inputHtml =
          '<div class="answer-row">' +
          '<label class="sr-only" for="exam-answer-input">Antwort auf Aufgabe ' +
          (idx + 1) +
          '</label>' +
          '<input id="exam-answer-input" type="text" class="text-input text-input--mono' +
          (isCodeGap ? ' code-gap-input' : '') +
          '" data-action="exam-text-input" value="' +
          GGI1.UI.escHtml(curAnswer || '') +
          '" placeholder="' +
          GGI1.UI.escHtml(placeholder) +
          '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">' +
          '</div>';
      }

      const navBtnsHtml = exam.questions
        .map((itemQ, qIdx) => {
          const a = exam.answers[qIdx];
          const hasA = isAnswerProvided(itemQ, a);
          const cls = ['exam-nav-btn'];
          if (qIdx === idx) cls.push('is-current');
          else if (hasA) cls.push('is-answered');
          if (exam.flagged[qIdx]) cls.push('is-flagged');
          return (
            '<button type="button" class="' +
            cls.join(' ') +
            '" data-action="exam-goto" data-idx="' +
            qIdx +
            '" aria-label="Aufgabe ' +
            (qIdx + 1) +
            (hasA ? ', beantwortet' : ', offen') +
            (exam.flagged[qIdx] ? ', markiert' : '') +
            '">' +
            (qIdx + 1) +
            '</button>'
          );
        })
        .join('');

      return (
        '<div class="exam-timer-bar">' +
        '<div class="action-bar">' +
        GGI1.UI.svgIcon('clock', 'icon--sm') +
        '<span class="exam-clock' +
        (exam.remainingSec <= 600 ? ' is-low' : '') +
        '" id="exam-clock-display">' +
        GGI1.UI.formatClock(exam.remainingSec) +
        '</span>' +
        '<span class="badge badge--info">Beantwortet: ' +
        answeredCount +
        ' / ' +
        total +
        '</span>' +
        (flaggedCount > 0 ? '<span class="badge badge--warn">Markiert: ' + flaggedCount + '</span>' : '') +
        '</div>' +
        '<div class="action-bar">' +
        '<button type="button" class="btn btn--ghost btn--sm" data-action="exam-ask-abort">Abbrechen</button>' +
        '<button type="button" class="btn btn--primary btn--sm" data-action="exam-ask-submit">' +
        GGI1.UI.svgIcon('check', 'icon--sm') +
        ' Klausur abgeben</button>' +
        '</div>' +
        '</div>' +
        confirmBarHtml +
        '<div class="exam-layout">' +
        '<div class="quiz-panel">' +
        '<div class="quiz-header">' +
        '<div>' +
        '<h3>Aufgabe ' +
        (idx + 1) +
        ' / ' +
        total +
        ' · ' +
        formatInlineCode(q.title) +
        '</h3>' +
        '<div class="quiz-meta" style="margin-top:6px;">' +
        '<span class="badge badge--info">' +
        GGI1.UI.escHtml(getCategoryLabel(q.categoryId)) +
        '</span>' +
        '<span class="badge badge--neutral">' +
        GGI1.UI.escHtml((q.moduleId || '').toUpperCase()) +
        '</span>' +
        '<span class="badge badge--neutral">' +
        (q.points || 3) +
        ' P.</span>' +
        '</div>' +
        '</div>' +
        '<button type="button" class="flag-btn' +
        (isFlagged ? ' is-flagged' : '') +
        '" data-action="exam-flag" aria-pressed="' +
        (isFlagged ? 'true' : 'false') +
        '">' +
        GGI1.UI.svgIcon('flag', 'icon--xs') +
        ' ' +
        (isFlagged ? 'Markiert' : 'Markieren') +
        ' <span class="kbd">F</span></button>' +
        '</div>' +
        '<p class="quiz-prompt">' +
        formatMultiline(q.prompt) +
        '</p>' +
        (q.code ? '<pre class="quiz-code"><code>' + formatQuizCode(q.code) + '</code></pre>' : '') +
        inputHtml +
        '<div class="stepper-bar">' +
        '<button type="button" class="btn btn--sm btn--secondary" data-action="exam-prev"' +
        (idx <= 0 ? ' disabled' : '') +
        '>' +
        GGI1.UI.svgIcon('prev', 'icon--sm') +
        ' Vorherige</button>' +
        (idx < total - 1
          ? '<button type="button" class="btn btn--sm btn--primary" data-action="exam-next">Nächste ' +
            GGI1.UI.svgIcon('next', 'icon--sm') +
            '</button>'
          : '<button type="button" class="btn btn--sm btn--primary" data-action="exam-ask-submit">' +
            GGI1.UI.svgIcon('check', 'icon--sm') +
            ' Klausur abgeben</button>') +
        '</div>' +
        '</div>' +
        '<aside class="exam-sidebar" aria-label="Aufgaben-Navigator">' +
        '<h3>Aufgaben (1–' +
        total +
        ')</h3>' +
        '<div class="exam-nav-grid">' +
        navBtnsHtml +
        '</div>' +
        '<div class="svg-legend" style="margin-top:4px;">' +
        '<span class="svg-legend-item"><span class="spectrum-swatch spectrum-swatch--s1"></span> Beantwortet</span>' +
        '<span class="svg-legend-item"><span class="spectrum-swatch spectrum-swatch--flagged"></span> Markiert</span>' +
        '<span class="svg-legend-item"><span class="spectrum-swatch spectrum-swatch--s0"></span> Offen</span>' +
        '</div>' +
        '</aside>' +
        '</div>'
      );
    }

    // 3. Exam Summary & Review
    const sum = exam.summary;
    const modRowsHtml = ['m1', 'm2', 'm3', 'm4']
      .map((mId) => {
        const mb = sum.moduleBreakdown[mId] || { score: 0, maxScore: 0, correct: 0, total: 0 };
        const pct = mb.maxScore > 0 ? Math.round((mb.score / mb.maxScore) * 100) : 0;
        return (
          '<tr>' +
          '<td><strong>' +
          GGI1.UI.escHtml(getModuleLabel(mId)) +
          '</strong></td>' +
          '<td class="mono-cell num-col">' +
          mb.correct +
          ' / ' +
          mb.total +
          '</td>' +
          '<td class="mono-cell num-col">' +
          mb.score +
          ' / ' +
          mb.maxScore +
          ' P.</td>' +
          '<td style="min-width:140px;">' +
          '<div class="progress-bar"><div class="progress-fill' +
          (pct < 50 ? ' progress-fill--info' : '') +
          '" style="width:' +
          pct +
          '%;' +
          (pct < 50 ? 'background:var(--danger);' : '') +
          '"></div></div>' +
          '</td>' +
          '<td class="mono-cell num-col">' +
          pct +
          ' %</td>' +
          '</tr>'
        );
      })
      .join('');

    const filteredItems =
      exam.reviewFilter === 'wrong' ? sum.evaluated.filter((e) => !e.check.correct) : sum.evaluated;

    const reviewHtml = filteredItems.length
      ? filteredItems
          .map((item) => {
            const q = item.question;
            const userDisp = item.hasAnswer
              ? q.type === 'mc' && typeof item.rawAnswer === 'number' && q.options
                ? q.options[item.rawAnswer]
                : item.check.normalizedUser || String(item.rawAnswer)
              : 'Keine Antwort';
            const isPartial = Boolean(item.check.partial);
            const badgeCls = item.check.correct ? 'badge--ok' : isPartial ? 'badge--warn' : 'badge--danger';
            const badgeText = item.check.correct
              ? 'Richtig (+' + item.pointsEarned + ' P.)'
              : isPartial
                ? 'Teilpunkte (+' + item.pointsEarned + ' / ' + item.pointsMax + ' P.)'
                : 'Falsch (0 / ' + item.pointsMax + ' P.)';
            const reviewGapsHtml =
              Array.isArray(item.check.gapResults) && item.check.gapResults.length > 0
                ? '<div class="gap-result-list" style="margin-bottom:8px;">' +
                  item.check.gapResults
                    .map(
                      (gr) =>
                        '<div class="gap-result-item ' +
                        (gr.correct ? 'is-ok' : 'is-bad') +
                        '">' +
                        '<div class="gap-result-head">' +
                        '<span>' +
                        GGI1.UI.svgIcon(gr.correct ? 'check' : 'x', 'icon--xs') +
                        ' ' +
                        formatInlineCode(gr.label) +
                        '</span>' +
                        '<span class="badge ' +
                        (gr.correct ? 'badge--ok' : 'badge--danger') +
                        '">' +
                        gr.pointsEarned +
                        ' / ' +
                        gr.pointsMax +
                        ' P.</span>' +
                        '</div>' +
                        '<div class="gap-result-diff">Deine Eingabe: <code class="mono">' +
                        GGI1.UI.escHtml(gr.normalizedUser || '–') +
                        '</code> · Musterlösung: <code class="mono"><strong>' +
                        GGI1.UI.escHtml(gr.expectedDisplay) +
                        '</strong></code></div>' +
                        '</div>'
                    )
                    .join('') +
                  '</div>'
                : '';
            return (
              '<div class="exam-review-item">' +
              '<div class="topic-top">' +
              '<div>' +
              '<strong>Aufgabe ' +
              (item.index + 1) +
              ': ' +
              formatInlineCode(q.title) +
              '</strong>' +
              '<div class="topic-meta">' +
              '<span class="badge ' +
              badgeCls +
              '">' +
              badgeText +
              '</span>' +
              '<span class="badge badge--neutral">' +
              GGI1.UI.escHtml(getCategoryLabel(q.categoryId)) +
              '</span>' +
              (q.scriptRef ? '<span class="badge badge--neutral">' + GGI1.UI.escHtml(q.scriptRef) + '</span>' : '') +
              '</div>' +
              '</div>' +
              (q.labPreset
                ? '<button type="button" class="btn btn--xs btn--secondary" data-action="exam-open-lab" data-idx="' +
                  item.index +
                  '">' +
                  GGI1.UI.svgIcon('lab', 'icon--xs') +
                  ' Im Labor öffnen</button>'
                : '') +
              '</div>' +
              '<p class="quiz-prompt">' +
              formatMultiline(q.prompt) +
              '</p>' +
              (q.code ? '<pre class="quiz-code"><code>' + formatQuizCode(q.code) + '</code></pre>' : '') +
              '<div class="well">' +
              (reviewGapsHtml ||
                '<div class="metric-pair" style="justify-content:flex-start;gap:18px;flex-wrap:wrap;margin-bottom:6px;">' +
                  '<span>Deine Antwort: <code class="mono">' +
                  GGI1.UI.escHtml(userDisp) +
                  '</code></span>' +
                  '<span>Musterlösung: <code class="mono"><strong>' +
                  GGI1.UI.escHtml(item.check.expectedDisplay) +
                  '</strong></code></span>' +
                  '</div>') +
              '<div class="feedback-body">' +
              formatMultiline(q.explanation) +
              '</div>' +
              '</div>' +
              '</div>'
            );
          })
          .join('')
      : '<div class="empty-state"><div class="empty-state-title">Keine Fehler – 100 % korrekt gelöst!</div></div>';

    return (
      '<div class="sheet">' +
      '<div class="sheet-header">' +
      '<div>' +
      '<h2>Auswertung · 90-Minuten Dynexite-Simulation</h2>' +
      '<p class="sheet-subtitle">' +
      (sum.autoFlaggedTopics.length > 0
        ? sum.autoFlaggedTopics.length +
          ' schwache Themen (&lt; 50 %) wurden automatisch im Lernplan markiert und alle Fehler in die Fehler-Queue übernommen.'
        : 'Alle geprüften Themenbereiche liegen bei mindestens 50 %.') +
      '</p>' +
      '</div>' +
      '<div class="action-bar">' +
      '<button type="button" class="btn btn--primary btn--sm" data-action="exam-start">' +
      GGI1.UI.svgIcon('reset', 'icon--sm') +
      ' Neue Simulation</button>' +
      '<button type="button" class="btn btn--secondary btn--sm" data-action="trainer-mode" data-mode="mistakes">Zur Fehler-Queue</button>' +
      '</div>' +
      '</div>' +
      '<div class="exam-grade-box" style="margin-bottom:16px;">' +
      '<div class="exam-stat-cell"><span class="exam-stat-label">Erreichte Punkte</span><span class="exam-stat-value">' +
      sum.totalPoints +
      ' / ' +
      sum.maxPoints +
      ' P.</span></div>' +
      '<div class="exam-stat-cell"><span class="exam-stat-label">Quote</span><span class="exam-stat-value">' +
      sum.percent +
      ' % (' +
      sum.correctCount +
      '/' +
      sum.totalQuestions +
      ')</span></div>' +
      '<div class="exam-stat-cell"><span class="exam-stat-label">RWTH-Notenschätzung</span><span class="exam-stat-value" style="color:' +
      (sum.gradeInfo.passed ? 'var(--ok-text)' : 'var(--danger-text)') +
      ';">' +
      GGI1.UI.escHtml(sum.gradeInfo.label) +
      '</span></div>' +
      '<div class="exam-stat-cell"><span class="exam-stat-label">Benötigte Zeit</span><span class="exam-stat-value">' +
      GGI1.UI.formatClock(sum.durationSec) +
      '</span></div>' +
      '</div>' +
      '<div class="table-wrap"><table class="data-table">' +
      '<thead><tr><th>Modul</th><th class="num-col">Richtig</th><th class="num-col">Punkte</th><th>Fortschritt</th><th class="num-col">Quote</th></tr></thead>' +
      '<tbody>' +
      modRowsHtml +
      '</tbody></table></div>' +
      '</div>' +
      '<div class="sheet sheet--flush">' +
      '<div class="sheet-header">' +
      '<h3>Aufgaben-Review (' +
      filteredItems.length +
      ' von ' +
      sum.totalQuestions +
      ')</h3>' +
      '<div class="segmented" role="group" aria-label="Review filtern" data-seg-id="exam-review-filter">' +
      '<button type="button" class="segmented-btn' +
      (exam.reviewFilter === 'all' ? ' is-active' : '') +
      '" data-action="exam-review-filter" data-filter="all">Alle (' +
      sum.totalQuestions +
      ')</button>' +
      '<button type="button" class="segmented-btn' +
      (exam.reviewFilter === 'wrong' ? ' is-active' : '') +
      '" data-action="exam-review-filter" data-filter="wrong">Nur Fehler (' +
      (sum.totalQuestions - sum.correctCount) +
      ')</button>' +
      '</div>' +
      '</div>' +
      '<div class="exam-review-list">' +
      reviewHtml +
      '</div>' +
      '</div>'
    );
  }

  /* =========================================================================
   * Main Render, Events & Keyboard Shortcuts
   * ========================================================================= */

  function render() {
    if (!containerEl) return;
    const STORE = GGI1.STORE;
    const mistakeCount = STORE ? STORE.getState().mistakes.length : 0;

    const modeTabsHtml =
      '<div class="lab-toolbar">' +
      '<div class="segmented" role="tablist" aria-label="Trainer-Modus" data-seg-id="trainer-mode">' +
      '<button type="button" role="tab" class="segmented-btn' +
      (state.mode === 'drill' ? ' is-active' : '') +
      '" aria-selected="' +
      (state.mode === 'drill' ? 'true' : 'false') +
      '" data-action="trainer-mode" data-mode="drill">' +
      GGI1.UI.svgIcon('target', 'icon--sm') +
      ' Fokus-Drill</button>' +
      '<button type="button" role="tab" class="segmented-btn' +
      (state.mode === 'mistakes' ? ' is-active' : '') +
      '" aria-selected="' +
      (state.mode === 'mistakes' ? 'true' : 'false') +
      '" data-action="trainer-mode" data-mode="mistakes">' +
      GGI1.UI.svgIcon('alert', 'icon--sm') +
      ' Fehler-Queue <span class="badge ' +
      (mistakeCount > 0 ? 'badge--danger' : 'badge--neutral') +
      '">' +
      mistakeCount +
      '</span></button>' +
      '<button type="button" role="tab" class="segmented-btn' +
      (state.mode === 'exam' ? ' is-active' : '') +
      '" aria-selected="' +
      (state.mode === 'exam' ? 'true' : 'false') +
      '" data-action="trainer-mode" data-mode="exam">' +
      GGI1.UI.svgIcon('clock', 'icon--sm') +
      ' 90-Min-Simulation</button>' +
      '</div>' +
      '</div>';

    let bodyHtml = '';
    if (state.mode === 'drill') bodyHtml = renderDrillMode();
    else if (state.mode === 'mistakes') bodyHtml = renderMistakesMode();
    else bodyHtml = renderExamMode();

    containerEl.innerHTML = '<div class="trainer-shell">' + modeTabsHtml + bodyHtml + '</div>';
    if (GGI1.MOTION && typeof GGI1.MOTION.syncSegmented === 'function') {
      GGI1.MOTION.syncSegmented(containerEl);
    }

    if (state.shouldFocusInput) {
      state.shouldFocusInput = false;
      const inp = containerEl.querySelector('#trainer-answer-input, #exam-answer-input');
      if (inp && !inp.disabled) {
        inp.focus();
      }
    }
  }

  function bindEvents() {
    if (!containerEl) return;

    containerEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const STORE = GGI1.STORE;

      if (action === 'trainer-mode') {
        const nextMode = btn.getAttribute('data-mode');
        if (nextMode && nextMode !== state.mode) {
          state.mode = nextMode;
          state.confirmClearMistakes = false;
          if (nextMode === 'mistakes') {
            state.mistakeResult = null;
            syncMistakeQuestion(false);
          }
          render();
        }
        return;
      }

      if (action === 'drill-cat') {
        const cat = btn.getAttribute('data-cat') || 'all';
        state.drillCategory = cat;
        loadNextDrillQuestion();
        render();
        return;
      }

      if (action === 'drill-coding-mode') {
        const nextCodingMode = btn.getAttribute('data-mode') === 'free' ? 'free' : 'gaps';
        if (nextCodingMode !== state.codingMode) {
          state.codingMode = nextCodingMode;
          state.drillResult = null;
          state.drillFreeRevealed = false;
          state.drillFreeChecks = {};
          render();
        }
        return;
      }

      if (action === 'free-reveal') {
        state.drillFreeRevealed = true;
        render();
        return;
      }

      if (action === 'free-grade') {
        const q = state.drillQuestion;
        if (!q || state.drillResult) return;
        const isCorrect = btn.getAttribute('data-correct') === 'true';
        const storeRes = STORE ? STORE.recordDrillResult(q, isCorrect) : { addedToMistakes: false, removedFromMistakes: false };
        state.drillSessionCount += 1;
        if (isCorrect) state.drillSessionCorrect += 1;
        state.drillResult = Object.assign(
          {
            correct: isCorrect,
            partial: false,
            earnedPoints: isCorrect ? (Number(q.points) || 7) : 0,
            maxPoints: Number(q.points) || 7,
            normalizedUser: 'Selbstbewertung (Frei schreiben)',
            expectedDisplay: q.expected || ''
          },
          storeRes
        );
        showToast(
          isCorrect ? 'Als richtig gewertet!' : 'In der Fehler-Queue gespeichert.',
          isCorrect ? 'ok' : 'warn'
        );
        render();
        return;
      }

      if (action === 'drill-mc') {
        const idx = Number(btn.getAttribute('data-idx'));
        if (!Number.isNaN(idx)) {
          evaluateActiveQuestion(idx, idx);
        }
        return;
      }

      if (action === 'drill-next') {
        loadNextDrillQuestion();
        render();
        return;
      }

      if (action === 'mistake-mc') {
        const idx = Number(btn.getAttribute('data-idx'));
        if (!Number.isNaN(idx)) {
          evaluateActiveQuestion(idx, idx);
        }
        return;
      }

      if (action === 'mistake-after-next') {
        state.mistakeResult = null;
        state.mistakeQuestion = null;
        syncMistakeQuestion(false);
        render();
        return;
      }

      if (action === 'mistake-retry') {
        state.mistakeResult = null;
        state.mistakeUserAnswer = '';
        state.mistakeSelectedIdx = null;
        state.shouldFocusInput = state.mistakeQuestion && state.mistakeQuestion.type !== 'mc';
        render();
        return;
      }

      if (action === 'mistake-prev' || action === 'mistake-next') {
        const mistakes = STORE ? STORE.getState().mistakes : [];
        if (mistakes.length === 0) return;
        const delta = action === 'mistake-prev' ? -1 : 1;
        state.mistakeIndex = (state.mistakeIndex + delta + mistakes.length) % mistakes.length;
        state.mistakeResult = null;
        syncMistakeQuestion(false);
        render();
        return;
      }

      if (action === 'mistake-select') {
        const idx = Number(btn.getAttribute('data-idx'));
        if (!Number.isNaN(idx)) {
          state.mistakeIndex = idx;
          state.mistakeResult = null;
          syncMistakeQuestion(false);
          render();
        }
        return;
      }

      if (action === 'mistake-remove') {
        const id = btn.getAttribute('data-id');
        if (STORE && id) {
          STORE.removeMistake(id);
          if (state.mistakeQuestion && state.mistakeQuestion.id === id) {
            state.mistakeQuestion = null;
            state.mistakeResult = null;
          }
          syncMistakeQuestion(false);
          render();
        }
        return;
      }

      if (action === 'mistakes-ask-clear') {
        state.confirmClearMistakes = true;
        render();
        return;
      }

      if (action === 'mistakes-cancel-clear') {
        state.confirmClearMistakes = false;
        render();
        return;
      }

      if (action === 'mistakes-confirm-clear') {
        if (STORE) STORE.clearMistakes();
        state.confirmClearMistakes = false;
        state.mistakeQuestion = null;
        state.mistakeResult = null;
        showToast('Fehler-Queue geleert.', 'info');
        render();
        return;
      }

      if (action === 'toggle-topic-flag') {
        const topicId = btn.getAttribute('data-topic-id');
        if (STORE && topicId) {
          const nowFlagged = STORE.toggleTopicFlag(topicId);
          showToast(
            nowFlagged ? 'Thema im Lernplan markiert.' : 'Markierung im Lernplan entfernt.',
            'info'
          );
          render();
        }
        return;
      }

      if (action === 'open-lab-current') {
        const q = state.mode === 'mistakes' ? state.mistakeQuestion : state.drillQuestion;
        if (q && q.labPreset && GGI1.LAB && typeof GGI1.LAB.openPreset === 'function') {
          GGI1.LAB.openPreset(q.labPreset);
        }
        return;
      }

      // Exam controls
      if (action === 'exam-start') {
        startNewExam();
        return;
      }

      if (action === 'exam-mc' && state.exam && state.exam.status === 'running') {
        const optIdx = Number(btn.getAttribute('data-idx'));
        if (!Number.isNaN(optIdx)) {
          state.exam.answers[state.exam.currentIndex] = optIdx;
          saveActiveExam();
          render();
        }
        return;
      }

      if (action === 'exam-goto' && state.exam && state.exam.status === 'running') {
        const idx = Number(btn.getAttribute('data-idx'));
        if (!Number.isNaN(idx) && idx >= 0 && idx < state.exam.questions.length) {
          state.exam.currentIndex = idx;
          state.shouldFocusInput = state.exam.questions[idx].type !== 'mc';
          saveActiveExam();
          render();
        }
        return;
      }

      if ((action === 'exam-prev' || action === 'exam-next') && state.exam && state.exam.status === 'running') {
        const delta = action === 'exam-prev' ? -1 : 1;
        const nextIdx = Math.max(0, Math.min(state.exam.questions.length - 1, state.exam.currentIndex + delta));
        state.exam.currentIndex = nextIdx;
        state.shouldFocusInput = state.exam.questions[nextIdx].type !== 'mc';
        saveActiveExam();
        render();
        return;
      }

      if (action === 'exam-flag' && state.exam && state.exam.status === 'running') {
        const i = state.exam.currentIndex;
        state.exam.flagged[i] = !state.exam.flagged[i];
        saveActiveExam();
        render();
        return;
      }

      if (action === 'exam-ask-submit' && state.exam && state.exam.status === 'running') {
        state.exam.confirmAction = 'submit';
        render();
        return;
      }

      if (action === 'exam-ask-abort' && state.exam && state.exam.status === 'running') {
        state.exam.confirmAction = 'abort';
        render();
        return;
      }

      if (action === 'exam-cancel-confirm' && state.exam) {
        state.exam.confirmAction = null;
        render();
        return;
      }

      if (action === 'exam-confirm-submit' && state.exam && state.exam.status === 'running') {
        finishExam();
        return;
      }

      if (action === 'exam-confirm-abort') {
        clearExamInterval();
        clearActiveExam();
        state.exam = null;
        showToast('Simulation abgebrochen.', 'info');
        render();
        return;
      }

      if (action === 'exam-review-filter' && state.exam && state.exam.status === 'finished') {
        state.exam.reviewFilter = btn.getAttribute('data-filter') === 'wrong' ? 'wrong' : 'all';
        render();
        return;
      }

      if (action === 'exam-open-lab' && state.exam && state.exam.status === 'finished') {
        const idx = Number(btn.getAttribute('data-idx'));
        const q = state.exam.questions[idx];
        if (q && q.labPreset && GGI1.LAB && typeof GGI1.LAB.openPreset === 'function') {
          GGI1.LAB.openPreset(q.labPreset);
        }
      }
    });

    containerEl.addEventListener('submit', (e) => {
      const form = e.target.closest('form[data-action]');
      if (!form) return;
      e.preventDefault();
      const action = form.getAttribute('data-action');
      if (action === 'drill-submit' || action === 'mistake-submit') {
        const gapInputs = form.querySelectorAll('input[name^="gap_"]');
        if (gapInputs.length > 0) {
          const vals = Array.from(gapInputs).map((el) => el.value || '');
          if (!vals.some((v) => String(v).trim() !== '')) {
            showToast('Bitte fülle mindestens eine Lücke aus.', 'warn');
            return;
          }
          evaluateActiveQuestion(vals, null);
          return;
        }
        const val = form.elements.answer ? form.elements.answer.value : '';
        if (!String(val).trim()) {
          showToast('Bitte gib zuerst eine Antwort ein.', 'warn');
          return;
        }
        evaluateActiveQuestion(val, null);
      }
    });

    containerEl.addEventListener('change', (e) => {
      const ck = e.target.closest('[data-action="free-check-toggle"]');
      if (!ck) return;
      const idx = Number(ck.getAttribute('data-idx'));
      if (!Number.isNaN(idx)) {
        state.drillFreeChecks[idx] = Boolean(ck.checked);
        render();
      }
    });

    containerEl.addEventListener('input', (e) => {
      const freeEditor = e.target.closest('[data-action="free-code-input"]');
      if (freeEditor) {
        state.drillFreeCode = freeEditor.value;
        return;
      }
      const gapInp = e.target.closest('[data-action="exam-gap-input"]');
      if (gapInp && state.exam && state.exam.status === 'running') {
        const curIdx = state.exam.currentIndex;
        const q = state.exam.questions[curIdx];
        const gIdx = Number(gapInp.getAttribute('data-gap-idx'));
        if (!Number.isNaN(gIdx) && hasMultiGaps(q)) {
          const arr = Array.isArray(state.exam.answers[curIdx])
            ? state.exam.answers[curIdx].slice()
            : Array(q.gaps.length).fill('');
          arr[gIdx] = gapInp.value;
          state.exam.answers[curIdx] = arr;
          saveActiveExam();
        }
        return;
      }
      const inp = e.target.closest('[data-action="exam-text-input"]');
      if (!inp || !state.exam || state.exam.status !== 'running') return;
      state.exam.answers[state.exam.currentIndex] = inp.value;
      saveActiveExam();
    });
  }

  function handleKeydown(e) {
    if (!containerEl || containerEl.hidden) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === 'Tab' && e.target && e.target.id === 'trainer-free-code') {
      e.preventDefault();
      const ta = e.target;
      const start = ta.selectionStart || 0;
      const end = ta.selectionEnd || 0;
      const val = ta.value || '';
      ta.value = val.slice(0, start) + '    ' + val.slice(end);
      ta.selectionStart = ta.selectionEnd = start + 4;
      state.drillFreeCode = ta.value;
      return;
    }

    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    const inEditable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (state.mode === 'drill' || state.mode === 'mistakes') {
      const isMistake = state.mode === 'mistakes';
      const q = isMistake ? state.mistakeQuestion : state.drillQuestion;
      const res = isMistake ? state.mistakeResult : state.drillResult;
      if (!q) return;

      if (e.key === 'Enter' && res) {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        if (isMistake) {
          state.mistakeResult = null;
          state.mistakeQuestion = null;
          syncMistakeQuestion(false);
        } else {
          loadNextDrillQuestion();
        }
        render();
        return;
      }

      if (inEditable) return;

      if (!res && q.type === 'mc' && /^[1-4]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (Array.isArray(q.options) && idx < q.options.length) {
          e.preventDefault();
          evaluateActiveQuestion(idx, idx);
        }
        return;
      }

      if ((e.key === 'f' || e.key === 'F') && q.topicId && GGI1.STORE) {
        e.preventDefault();
        const nowFlagged = GGI1.STORE.toggleTopicFlag(q.topicId);
        showToast(
          nowFlagged ? 'Thema im Lernplan markiert.' : 'Markierung im Lernplan entfernt.',
          'info'
        );
        render();
      }
      return;
    }

    if (state.mode === 'exam' && state.exam && state.exam.status === 'running') {
      if (inEditable) return;
      const q = state.exam.questions[state.exam.currentIndex];
      if (q && q.type === 'mc' && /^[1-4]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (Array.isArray(q.options) && idx < q.options.length) {
          e.preventDefault();
          state.exam.answers[state.exam.currentIndex] = idx;
          saveActiveExam();
          render();
        }
        return;
      }
      if (e.key === 'ArrowLeft' && state.exam.currentIndex > 0) {
        e.preventDefault();
        state.exam.currentIndex -= 1;
        saveActiveExam();
        render();
        return;
      }
      if (e.key === 'ArrowRight' && state.exam.currentIndex < state.exam.questions.length - 1) {
        e.preventDefault();
        state.exam.currentIndex += 1;
        saveActiveExam();
        render();
        return;
      }
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        const i = state.exam.currentIndex;
        state.exam.flagged[i] = !state.exam.flagged[i];
        saveActiveExam();
        render();
      }
    }
  }

  /* =========================================================================
   * Public API
   * ========================================================================= */

  function init(container) {
    containerEl = container;
    loadNextDrillQuestion();
    restoreActiveExam();
    bindEvents();
    render();
  }

  function startDrill(categoryId) {
    state.mode = 'drill';
    state.drillCategory = categoryId || 'all';
    loadNextDrillQuestion();
    if (GGI1.APP && typeof GGI1.APP.navigate === 'function') {
      GGI1.APP.navigate('trainer');
    }
    render();
  }

  function startMistakeQueue() {
    state.mode = 'mistakes';
    state.mistakeResult = null;
    state.mistakeQuestion = null;
    state.mistakeIndex = 0;
    syncMistakeQuestion(false);
    if (GGI1.APP && typeof GGI1.APP.navigate === 'function') {
      GGI1.APP.navigate('trainer');
    }
    render();
  }

  function startExamSimulation() {
    if (GGI1.APP && typeof GGI1.APP.navigate === 'function') {
      GGI1.APP.navigate('trainer');
    }
    startNewExam();
  }

  GGI1.TRAINER = {
    init,
    render,
    startDrill,
    startMistakeQueue,
    startExamSimulation,
    handleKeydown
  };
})(typeof window !== 'undefined' ? window : globalThis);
