(function (global) {
  'use strict';

  const GGI1 = (global.GGI1 = global.GGI1 || {});

  /* =========================================================================
   * Algorithm Lab State & Engine Helpers
   * ========================================================================= */

  const LAB_TABS = [
    { id: 'quicksort', label: 'Quicksort (Kap. 7.2)', icon: 'sort' },
    { id: 'heapsort', label: 'Min-Heapsort (Kap. 7.3)', icon: 'heap' },
    { id: 'avl', label: 'BST & AVL (Kap. 9.4)', icon: 'tree' },
    { id: 'graph', label: 'Graphen (Kap. 10)', icon: 'network' },
    { id: 'bits_ring', label: '8-Bit & Ringpuffer (Kap. 3 / 8.3)', icon: 'cpu' }
  ];

  const SPEED_OPTIONS = [
    { label: 'Langsam', ms: 1350 },
    { label: 'Normal', ms: 750 },
    { label: 'Schnell', ms: 320 }
  ];

  const ROTATION_LABELS = {
    LL: 'LL · Rechtsrotation',
    RR: 'RR · Linksrotation',
    LR: 'LR · Links-Rechts-Doppelrotation',
    RL: 'RL · Rechts-Links-Doppelrotation'
  };

  let containerEl = null;
  let playTimer = null;

  const state = {
    activeTab: 'quicksort',
    speedMs: 750,
    isPlaying: false,

    // Sub-lab A: Quicksort
    qsInput: '',
    qsArray: [],
    qsTrace: null,
    qsLomuto: null,
    qsStep: 0,
    qsError: '',
    qsShowLomuto: false,

    // Sub-lab B: Min-Heapsort
    hsInput: '',
    hsArray: [],
    hsTrace: null,
    hsStep: 0,
    hsError: '',

    // Sub-lab C: BST & AVL
    avlMode: 'script_months', // 'script_months' | 'avl' | 'bst'
    avlInput: '',
    avlKeys: [],
    avlTrace: null,
    avlStep: 0,
    avlError: '',
    avlDeleteKey: '',
    avlDeleteActive: false,

    // Sub-lab D: Graphs
    graphAlgo: 'dijkstra', // 'dijkstra' | 'dfs' | 'bfs' | 'kruskal'
    graphPresetKey: 'default', // 'default' | 'directed' | 'custom'
    graphCustom: null,
    graphStartNode: 'A',
    graphTrace: null,
    graphStep: 0,

    // Sub-lab E: 8-Bit & Ringpuffer
    bitVal: -128,
    bitInputText: '-128',
    bitShift: 1,
    bitOp: '&',
    bitValB: 0x0f,
    bitValBText: '0x0F',
    bitError: '',

    ringMax: 6,
    ringOps: [],
    ringTrace: null,
    ringStep: 0,
    ringNextVal: 'A',
    ringInputText: 'A'
  };

  function getAlgos() {
    return GGI1.ALGOS;
  }

  function stopPlayback() {
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
    }
    state.isPlaying = false;
  }

  function parseIntegerList(raw, minLen, maxLen) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) {
      return {
        error: 'Bitte gib mindestens ' + minLen + ' ganze Zahlen kommagetrennt ein (z. B. 5, 2, 8, 1, 7).'
      };
    }
    const tokens = trimmed.split(/[\s,;]+/).filter(Boolean);
    if (tokens.length < minLen || tokens.length > maxLen) {
      return {
        error:
          'Bitte zwischen ' +
          minLen +
          ' und ' +
          maxLen +
          ' ganze Zahlen eingeben (aktuell: ' +
          tokens.length +
          ').'
      };
    }
    const nums = [];
    for (let i = 0; i < tokens.length; i++) {
      if (!/^-?\d+$/.test(tokens[i])) {
        return {
          error:
            'Ungültiger Eintrag „' +
            tokens[i] +
            '“. Bitte nur ganze Zahlen eingeben (z. B. 28, 29, 79, 16, 46).'
        };
      }
      const n = Number(tokens[i]);
      if (!Number.isSafeInteger(n) || n < -9999 || n > 9999) {
        return {
          error: 'Zahl „' + tokens[i] + '“ liegt außerhalb des zulässigen Bereichs (−9999 bis 9999).'
        };
      }
      nums.push(n);
    }
    return { values: nums, error: '' };
  }

  function parseTreeKeys(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) {
      return {
        error: 'Bitte mindestens einen Schlüssel eingeben (Zahlen wie „30, 15, 45“ oder Wörter wie „JAN, FEB, MAR“).'
      };
    }
    const tokens = trimmed.split(/[\s,;]+/).filter(Boolean);
    if (tokens.length > 18) {
      return {
        error: 'Maximal 18 Schlüssel für eine lesbare Baumdarstellung zulässig (aktuell: ' + tokens.length + ').'
      };
    }
    const allNumbers = tokens.every((t) => /^-?\d+$/.test(t));
    if (allNumbers) {
      const nums = tokens.map((t) => Number(t));
      if (nums.some((n) => n < -9999 || n > 9999)) {
        return { error: 'Bitte ganze Zahlen im Bereich −9999 bis 9999 verwenden.' };
      }
      return { values: nums, error: '' };
    }
    const strings = tokens.map((t) => t.slice(0, 8));
    return { values: strings, error: '' };
  }

  function parseByteValue(raw) {
    const s = String(raw || '').trim();
    if (!s) return { error: 'Bitte Dezimalwert (−128..255) oder Hexadezimalwert (z. B. 0xC0) eingeben.' };
    let val;
    if (/^0x[0-9a-f]+$/i.test(s)) {
      val = parseInt(s.slice(2), 16);
    } else if (/^0b[01]{1,8}$/i.test(s)) {
      val = parseInt(s.slice(2), 2);
    } else if (/^-?\d+$/.test(s)) {
      val = parseInt(s, 10);
    } else {
      return { error: 'Ungültige Zahl „' + s + '“. Erlaubt: Dezimal (−128..255), Hex (0xFF) oder Binär (0b10101010).' };
    }
    if (val < -128 || val > 255) {
      return { error: 'Wert ' + val + ' passt nicht in 8 Bit (gültig: −128 bis 127 für signed bzw. 0 bis 255 für unsigned).' };
    }
    return { value: val, error: '' };
  }

  function randomUniqueInts(count, min, max) {
    const set = new Set();
    while (set.size < count) {
      set.add(min + Math.floor(Math.random() * (max - min + 1)));
    }
    return Array.from(set);
  }

  function computeQuicksort(arr) {
    const ALGOS = getAlgos();
    state.qsArray = arr.slice();
    state.qsInput = arr.join(', ');
    state.qsTrace = ALGOS.quicksortTrace(arr);
    state.qsLomuto = ALGOS.lomutoComparison(arr);
    state.qsStep = 0;
    state.qsError = '';
  }

  function computeHeapsort(arr) {
    const ALGOS = getAlgos();
    state.hsArray = arr.slice();
    state.hsInput = arr.join(', ');
    state.hsTrace = ALGOS.heapsortTrace(arr);
    state.hsStep = 0;
    state.hsError = '';
  }

  function computeAvl(keys, mode) {
    const ALGOS = getAlgos();
    state.avlMode = mode || state.avlMode;
    state.avlKeys = keys.slice();
    state.avlInput = keys.join(', ');
    state.avlDeleteActive = false;
    state.avlDeleteKey = '';
    if (state.avlMode === 'script_months') {
      state.avlTrace = ALGOS.bstAvlTrace(keys, { avl: true, mode: 'script_months' });
    } else if (state.avlMode === 'bst') {
      state.avlTrace = ALGOS.bstAvlTrace(keys, { avl: false, mode: 'incremental' });
    } else {
      state.avlTrace = ALGOS.bstAvlTrace(keys, { avl: true, mode: 'incremental' });
    }
    state.avlStep = 0;
    state.avlError = '';
  }

  function computeBstDelete(keys, deleteKey) {
    const ALGOS = getAlgos();
    state.avlMode = 'bst';
    state.avlKeys = keys.slice();
    state.avlInput = keys.join(', ');
    state.avlDeleteKey = String(deleteKey);
    state.avlDeleteActive = true;
    state.avlTrace = ALGOS.bstDeleteTrace(keys, deleteKey);
    state.avlStep = 0;
    state.avlError = '';
  }

  function getActiveGraph() {
    const ALGOS = getAlgos();
    if (state.graphPresetKey === 'custom' && state.graphCustom && Array.isArray(state.graphCustom.nodes)) {
      return state.graphCustom;
    }
    const graphs = ALGOS.PRESETS.graphs || { default: ALGOS.PRESETS.graphDefault };
    return graphs[state.graphPresetKey] || ALGOS.PRESETS.graphDefault;
  }

  function computeGraph() {
    const ALGOS = getAlgos();
    const g = getActiveGraph();
    const hasStart = g.nodes.some((n) => n.id === state.graphStartNode);
    if (!hasStart && g.nodes.length > 0) {
      state.graphStartNode = g.nodes[0].id;
    }
    state.graphTrace = ALGOS.graphTrace(state.graphAlgo, g, state.graphStartNode);
    state.graphStep = 0;
  }

  function computeRingbuffer(goToLast) {
    const ALGOS = getAlgos();
    state.ringTrace = ALGOS.ringbufferTrace(state.ringOps, state.ringMax);
    if (goToLast) {
      state.ringStep = Math.max(0, state.ringTrace.steps.length - 1);
    } else {
      state.ringStep = Math.min(state.ringStep, Math.max(0, state.ringTrace.steps.length - 1));
    }
  }

  function advanceNextRingLabel(usedVal) {
    const s = String(usedVal || '').trim();
    if (/^[A-Y]$/.test(s)) {
      return String.fromCharCode(s.charCodeAt(0) + 1);
    }
    if (/^\d+$/.test(s)) {
      return String(Number(s) + 1);
    }
    return 'X';
  }

  function getCurrentStepInfo() {
    switch (state.activeTab) {
      case 'quicksort':
        return {
          total: state.qsTrace ? state.qsTrace.steps.length : 0,
          current: state.qsStep,
          set: (idx) => {
            state.qsStep = idx;
          }
        };
      case 'heapsort':
        return {
          total: state.hsTrace ? state.hsTrace.steps.length : 0,
          current: state.hsStep,
          set: (idx) => {
            state.hsStep = idx;
          }
        };
      case 'avl':
        return {
          total: state.avlTrace ? state.avlTrace.steps.length : 0,
          current: state.avlStep,
          set: (idx) => {
            state.avlStep = idx;
          }
        };
      case 'graph':
        return {
          total: state.graphTrace ? state.graphTrace.steps.length : 0,
          current: state.graphStep,
          set: (idx) => {
            state.graphStep = idx;
          }
        };
      default:
        return { total: 0, current: 0, set: () => {} };
    }
  }

  function startPlayback() {
    stopPlayback();
    const info = getCurrentStepInfo();
    if (info.total <= 1) return;
    if (info.current >= info.total - 1) {
      info.set(0);
    }
    state.isPlaying = true;
    updateStepView();
    playTimer = setInterval(() => {
      const cur = getCurrentStepInfo();
      if (cur.current < cur.total - 1) {
        cur.set(cur.current + 1);
        updateStepView();
      } else {
        stopPlayback();
        updateStepView();
      }
    }, state.speedMs);
  }

  /* =========================================================================
   * Shared Render Fragments (Code Panel & Stepper)
   * ========================================================================= */

  function renderCodePanel(title, codeLines, activeLine) {
    const linesHtml = (codeLines || [])
      .map((line, idx) => {
        const lineNo = idx + 1;
        const isAct = lineNo === activeLine;
        return (
          '<div class="code-line' +
          (isAct ? ' is-active' : '') +
          '">' +
          '<span class="code-ln">' +
          lineNo +
          '</span>' +
          '<span class="code-src">' +
          GGI1.UI.escHtml(line) +
          '</span>' +
          '</div>'
        );
      })
      .join('');

    return (
      '<aside class="code-panel" aria-label="Synchronisierter C-Quellcode">' +
      '<div class="code-panel-head">' +
      '<span>' +
      GGI1.UI.escHtml(title) +
      '</span>' +
      '<span class="mono">Zeile ' +
      (activeLine || '–') +
      '</span>' +
      '</div>' +
      '<div class="code-block">' +
      linesHtml +
      '</div>' +
      '</aside>'
    );
  }

  function renderStepperBar(stepIndex, totalSteps, prefix) {
    const maxIdx = Math.max(0, totalSteps - 1);
    const atStart = stepIndex <= 0;
    const atEnd = stepIndex >= maxIdx;

    return (
      '<div class="stepper-bar">' +
      '<div class="stepper-controls">' +
      '<button type="button" class="btn btn--sm btn--secondary" data-action="step-first" data-lab="' +
      prefix +
      '" ' +
      (atStart ? 'disabled ' : '') +
      'aria-label="Zum ersten Schritt">' +
      GGI1.UI.svgIcon('first', 'icon--sm') +
      '</button>' +
      '<button type="button" class="btn btn--sm btn--secondary" data-action="step-prev" data-lab="' +
      prefix +
      '" ' +
      (atStart ? 'disabled ' : '') +
      'aria-label="Vorheriger Schritt">' +
      GGI1.UI.svgIcon('prev', 'icon--sm') +
      ' Zurück</button>' +
      '<button type="button" class="btn btn--sm btn--primary" id="lab-play-btn" data-action="step-play-toggle" data-lab="' +
      prefix +
      '">' +
      GGI1.UI.svgIcon(state.isPlaying ? 'pause' : 'play', 'icon--sm') +
      ' ' +
      (state.isPlaying ? 'Pause' : 'Abspielen') +
      '</button>' +
      '<button type="button" class="btn btn--sm btn--secondary" data-action="step-next" data-lab="' +
      prefix +
      '" ' +
      (atEnd ? 'disabled ' : '') +
      'aria-label="Nächster Schritt">Weiter ' +
      GGI1.UI.svgIcon('next', 'icon--sm') +
      '</button>' +
      '<button type="button" class="btn btn--sm btn--secondary" data-action="step-last" data-lab="' +
      prefix +
      '" ' +
      (atEnd ? 'disabled ' : '') +
      'aria-label="Zum letzten Schritt">' +
      GGI1.UI.svgIcon('last', 'icon--sm') +
      '</button>' +
      '<button type="button" class="btn btn--sm btn--ghost" data-action="step-reset" data-lab="' +
      prefix +
      '">' +
      GGI1.UI.svgIcon('reset', 'icon--sm') +
      ' Reset</button>' +
      '</div>' +
      '<div class="stepper-meta">' +
      '<input type="range" id="lab-step-slider" class="stepper-slider" min="0" max="' +
      maxIdx +
      '" value="' +
      stepIndex +
      '" data-action="step-scrub" data-lab="' +
      prefix +
      '" aria-label="Schritt auswählen">' +
      '<span class="mono" id="lab-step-counter">Schritt ' +
      (stepIndex + 1) +
      ' / ' +
      totalSteps +
      '</span>' +
      '<label class="sr-only" for="lab-speed-' +
      prefix +
      '">Tempo</label>' +
      '<select id="lab-speed-' +
      prefix +
      '" class="select-input" style="width:auto;min-height:32px;padding:3px 8px;font-size:0.78rem;" data-action="step-speed">' +
      SPEED_OPTIONS.map(
        (opt) =>
          '<option value="' +
          opt.ms +
          '"' +
          (state.speedMs === opt.ms ? ' selected' : '') +
          '>' +
          GGI1.UI.escHtml(opt.label) +
          '</option>'
      ).join('') +
      '</select>' +
      '</div>' +
      '</div>'
    );
  }

  /* =========================================================================
   * Sub-Lab A: Quicksort (Kap. 7.2 · Hoare/Sedgewick)
   * ========================================================================= */

  function renderQuicksortDynamic() {
    const trace = state.qsTrace;
    const step = trace.steps[state.qsStep] || trace.steps[0];
    const fixedSet = new Set(step.fixedIndices || []);
    const swapSet = new Set(step.highlightSwap || []);

    const callReturnStep = {};
    trace.steps.forEach((s, idx) => {
      if (s.returnedK !== null && s.returnedK !== undefined && s.callNo > 0) {
        callReturnStep[s.callNo] = idx;
      }
    });

    const cellsHtml = step.array
      .map((val, idx) => {
        const classes = ['array-cell'];
        const inRange = step.l !== null && step.r !== null && idx >= step.l && idx <= step.r;
        if (swapSet.has(idx)) {
          classes.push('array-cell--swap');
        } else if (step.pivotIdx === idx) {
          classes.push('array-cell--pivot');
        } else if (fixedSet.has(idx)) {
          classes.push('array-cell--fixed');
        } else if (inRange) {
          classes.push('array-cell--inrange');
        } else if (step.l !== null) {
          classes.push('array-cell--outofrange');
        }

        const badges = [];
        if (step.l === idx) badges.push('<span class="ptr-badge ptr-badge--l">l</span>');
        if (step.r === idx) badges.push('<span class="ptr-badge ptr-badge--r">r</span>');
        if (step.i === idx) badges.push('<span class="ptr-badge ptr-badge--i">i</span>');
        if (step.j === idx) badges.push('<span class="ptr-badge ptr-badge--j">j</span>');
        if (step.pivotIdx === idx) badges.push('<span class="ptr-badge ptr-badge--pivot">P</span>');

        return (
          '<div class="' +
          classes.join(' ') +
          '">' +
          '<div class="array-cell-ptrs">' +
          badges.join('') +
          '</div>' +
          '<div class="array-cell-box">' +
          GGI1.UI.escHtml(val) +
          '</div>' +
          '<div class="array-cell-idx">[' +
          idx +
          ']</div>' +
          '</div>'
        );
      })
      .join('');

    const partitionChipsHtml = trace.partitionCalls.length
      ? trace.partitionCalls
          .map((pc) => {
            const targetStep = callReturnStep[pc.callNo];
            const isCurrent = step.callNo === pc.callNo;
            return (
              '<button type="button" class="partition-chip' +
              (isCurrent ? ' is-current' : '') +
              '" data-action="qs-jump-step" data-step="' +
              (targetStep !== undefined ? targetStep : 0) +
              '" title="Zu Aufruf ' +
              pc.callNo +
              ' springen (l=' +
              pc.l +
              ', r=' +
              pc.r +
              ', Pivot=' +
              pc.pivotVal +
              ')">' +
              'Aufruf ' +
              pc.callNo +
              ' → k=' +
              pc.returnedK +
              '</button>'
            );
          })
          .join('')
      : '<span class="field-hint">Keine partition-Aufrufe erforderlich.</span>';

    const stageHtml =
      '<div class="step-message">' +
      '<span>' +
      GGI1.UI.escHtml(step.message) +
      '</span>' +
      '<div class="lab-metrics">' +
      (step.callNo > 0 ? '<span class="badge badge--info">Aufruf #' + step.callNo + '</span>' : '') +
      (step.pivotVal !== null
        ? '<span class="badge badge--neutral">Pivot v = ' + GGI1.UI.escHtml(step.pivotVal) + '</span>'
        : '') +
      '<span class="badge badge--neutral">Swaps: ' +
      trace.stats.swaps +
      '</span>' +
      '</div>' +
      '</div>' +
      '<div class="array-cells" aria-label="Quicksort-Array-Zustand">' +
      cellsHtml +
      '</div>' +
      '<div class="svg-legend">' +
      '<span class="svg-legend-item"><span class="ptr-badge ptr-badge--i">i</span> linker Zeiger</span>' +
      '<span class="svg-legend-item"><span class="ptr-badge ptr-badge--j">j</span> rechter Zeiger</span>' +
      '<span class="svg-legend-item"><span class="ptr-badge ptr-badge--pivot">P</span> Pivot A[r]</span>' +
      '<span class="svg-legend-item"><span class="spectrum-swatch spectrum-swatch--s2"></span> Endposition fixiert</span>' +
      '</div>' +
      '<div>' +
      '<div class="field-label" style="margin-bottom:6px;">Partition-Protokoll (k-Werte – zum Springen anklicken)</div>' +
      '<div class="partition-log">' +
      partitionChipsHtml +
      '</div>' +
      '</div>';

    return {
      stageHtml,
      codeHtml: renderCodePanel('QuickSort_ausSkript.c · Kap. 7.2 (S. 208–209)', trace.codeLines, step.line)
    };
  }

  function renderQuicksortLab() {
    const trace = state.qsTrace;
    const dyn = renderQuicksortDynamic();

    // Lomuto comparison summary
    const rwthFirst = trace.partitionCalls.slice(0, 5);
    const lomutoFirst = (state.qsLomuto ? state.qsLomuto.partitionCalls : []).slice(0, 5);
    const rwthKList = rwthFirst.map((c) => c.returnedK).join(', ');
    const lomutoKList = lomutoFirst.map((c) => c.returnedK).join(', ');
    const diverges = rwthKList !== lomutoKList;

    let lomutoDetailHtml = '';
    if (state.qsShowLomuto) {
      const renderCallRows = (calls) =>
        calls
          .map(
            (c) =>
              '<tr>' +
              '<td class="mono-cell">#' +
              c.callNo +
              '</td>' +
              '<td class="mono-cell">[' +
              c.l +
              '..' +
              c.r +
              ']</td>' +
              '<td class="mono-cell">' +
              GGI1.UI.escHtml(c.pivotVal) +
              '</td>' +
              '<td class="mono-cell"><strong>k = ' +
              c.returnedK +
              '</strong></td>' +
              '<td class="mono-cell">[' +
              c.arrayAfter.join(', ') +
              ']</td>' +
              '</tr>'
          )
          .join('');

      lomutoDetailHtml =
        '<div class="compare-grid">' +
        '<div class="well">' +
        '<div class="filter-bar" style="margin-bottom:8px;">' +
        '<span class="badge badge--ok">RWTH-Skript Kap. 7.2 (Hoare/Sedgewick)</span>' +
        '<span class="mono" style="font-size:0.8rem;">k = ' +
        GGI1.UI.escHtml(rwthKList || '–') +
        '</span>' +
        '</div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Aufruf</th><th>Bereich</th><th>Pivot</th><th>k</th><th>Array danach</th></tr></thead><tbody>' +
        renderCallRows(rwthFirst) +
        '</tbody></table></div>' +
        '</div>' +
        '<div class="well">' +
        '<div class="filter-bar" style="margin-bottom:8px;">' +
        '<span class="badge badge--danger">Lehrbuch-Lomuto (FALSCH in Dynexite!)</span>' +
        '<span class="mono" style="font-size:0.8rem;">k = ' +
        GGI1.UI.escHtml(lomutoKList || '–') +
        '</span>' +
        '</div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Aufruf</th><th>Bereich</th><th>Pivot</th><th>k</th><th>Array danach</th></tr></thead><tbody>' +
        renderCallRows(lomutoFirst) +
        '</tbody></table></div>' +
        '</div>' +
        '</div>';
    }

    return (
      '<div class="sheet">' +
      '<div class="sheet-header">' +
      '<div>' +
      '<h2>Quicksort (Skript Kap. 7.2 · Hoare/Sedgewick)</h2>' +
      '<p class="sheet-subtitle">Pivot ist immer A[r]; i läuft von links (&le; v), j von r − 1 nach links (&ge; v); Rekursion immer zuerst links (l, k − 1).</p>' +
      '</div>' +
      '<div class="filter-bar">' +
      '<button type="button" class="chip" data-action="qs-preset" data-preset="openforum">OpenForum-Falle [28,29,…,46]</button>' +
      '<button type="button" class="chip" data-action="qs-preset" data-preset="kgue7">KGÜ 7.P.a [5,2,8,1,7]</button>' +
      '<button type="button" class="chip" data-action="qs-preset" data-preset="random">' +
      GGI1.UI.svgIcon('shuffle', 'icon--xs') +
      ' Zufall (10)</button>' +
      '</div>' +
      '</div>' +
      '<form class="lab-input-form" data-action="qs-apply-form">' +
      '<div class="field" style="flex:1 1 280px;">' +
      '<label class="field-label" for="qs-array-input">Eigenes Array (2–16 ganze Zahlen, kommagetrennt)</label>' +
      '<input id="qs-array-input" name="array" type="text" class="text-input text-input--mono" value="' +
      GGI1.UI.escHtml(state.qsInput) +
      '" placeholder="z. B. 28, 29, 79, 71, 78, 44, 60, 62, 34, 87, 16, 46">' +
      '</div>' +
      '<button type="submit" class="btn btn--primary btn--sm">Übernehmen</button>' +
      '</form>' +
      (state.qsError
        ? '<div class="error-banner" style="margin-top:10px;" role="alert">' +
          GGI1.UI.svgIcon('alert', 'icon--sm') +
          '<span>' +
          GGI1.UI.escHtml(state.qsError) +
          '</span></div>'
        : '') +
      '</div>' +
      '<div class="lab-grid">' +
      '<div class="lab-stage">' +
      '<div id="lab-dynamic-stage" class="view-stack" style="gap:16px;">' +
      dyn.stageHtml +
      '</div>' +
      renderStepperBar(state.qsStep, trace.steps.length, 'qs') +
      '</div>' +
      '<div id="lab-dynamic-code">' +
      dyn.codeHtml +
      '</div>' +
      '</div>' +
      '<div class="callout-trap">' +
      '<div class="callout-trap-head">' +
      '<span class="callout-trap-title">' +
      GGI1.UI.svgIcon('alert', 'icon--sm') +
      ' Lomuto-Falle vs. RWTH-Skript: ' +
      (diverges
        ? 'RWTH liefert k = [' + GGI1.UI.escHtml(rwthKList) + '], Lomuto liefert abweichend k = [' + GGI1.UI.escHtml(lomutoKList) + ']!'
        : 'Vergleich der Partition-Aufrufe (RWTH vs. Lomuto)') +
      '</span>' +
      '<button type="button" class="btn btn--xs btn--secondary" data-action="qs-toggle-lomuto" aria-expanded="' +
      (state.qsShowLomuto ? 'true' : 'false') +
      '">' +
      (state.qsShowLomuto ? 'Vergleich ausblenden' : 'Vergleich aufklappen') +
      ' ' +
      GGI1.UI.svgIcon(state.qsShowLomuto ? 'chevron-up' : 'chevron-down', 'icon--xs') +
      '</button>' +
      '</div>' +
      '<p>In Dynexite-Aufgaben („Welchen Wert gibt partition beim 3. Aufruf zurück?“) führt Lomuto zu falschen Teilfolgen und falschen k-Werten. Prüfe hier beide Spuren direkt nebeneinander.</p>' +
      lomutoDetailHtml +
      '</div>'
    );
  }

  /* =========================================================================
   * Sub-Lab B: Min-Heapsort (Kap. 7.3 · 1-indiziert)
   * ========================================================================= */

  function renderHeapSvg(step) {
    const arr = step.array1Based || [];
    const N = Math.max(0, arr.length - 1);
    if (N === 0) {
      return '<div class="empty-state">Kein Heap vorhanden.</div>';
    }
    const maxDepth = Math.floor(Math.log2(N));
    const viewW = Math.max(600, Math.pow(2, maxDepth) * 68);
    const viewH = Math.max(240, (maxDepth + 1) * 76 + 44);
    const swapSet = new Set(step.swapIndices || []);
    const cmpSet = new Set(step.compareIndices || []);

    const pos = {};
    for (let idx = 1; idx <= N; idx++) {
      const d = Math.floor(Math.log2(idx));
      const posInLevel = idx - Math.pow(2, d);
      const slots = Math.pow(2, d);
      pos[idx] = {
        x: ((posInLevel + 0.5) / slots) * (viewW - 44) + 22,
        y: 36 + d * 74
      };
    }

    let edgesSvg = '';
    for (let idx = 2; idx <= N; idx++) {
      const pIdx = Math.floor(idx / 2);
      const p = pos[pIdx];
      const c = pos[idx];
      const extracted = idx > step.heapSize;
      let cls = 'svg-edge';
      if (swapSet.has(pIdx) && swapSet.has(idx)) {
        cls += ' svg-edge--orange';
      } else if (cmpSet.has(idx) && step.activeIdx === pIdx) {
        cls += ' svg-edge--blue';
      }
      const extraAttr = extracted ? ' stroke-dasharray="4 4" opacity="0.38"' : '';
      edgesSvg +=
        '<line class="' +
        cls +
        '" x1="' +
        p.x.toFixed(1) +
        '" y1="' +
        p.y.toFixed(1) +
        '" x2="' +
        c.x.toFixed(1) +
        '" y2="' +
        c.y.toFixed(1) +
        '"' +
        extraAttr +
        '/>';
    }

    let nodesSvg = '';
    for (let idx = 1; idx <= N; idx++) {
      const p = pos[idx];
      const extracted = idx > step.heapSize;
      let nodeCls = 'svg-node';
      if (swapSet.has(idx)) {
        nodeCls += ' svg-node--orange';
      } else if (extracted) {
        nodeCls += ' svg-node--sorted';
      } else if (cmpSet.has(idx)) {
        nodeCls += ' svg-node--blue';
      } else if (step.activeIdx === idx) {
        nodeCls += ' svg-node--green';
      }

      nodesSvg +=
        '<g>' +
        '<circle class="' +
        nodeCls +
        '" cx="' +
        p.x.toFixed(1) +
        '" cy="' +
        p.y.toFixed(1) +
        '" r="21"/>' +
        '<text class="svg-node-label" x="' +
        p.x.toFixed(1) +
        '" y="' +
        p.y.toFixed(1) +
        '">' +
        GGI1.UI.escHtml(arr[idx]) +
        '</text>' +
        '<text class="svg-node-meta" x="' +
        p.x.toFixed(1) +
        '" y="' +
        (p.y + 33).toFixed(1) +
        '">A[' +
        idx +
        ']</text>' +
        '</g>';
    }

    return (
      '<div class="svg-stage">' +
      '<svg viewBox="0 0 ' +
      viewW +
      ' ' +
      viewH +
      '" role="img" aria-label="1-indizierter Min-Heap als Binärbaum">' +
      edgesSvg +
      nodesSvg +
      '</svg>' +
      '<div class="svg-legend">' +
      '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--graph-green);"></span> Aktiver Knoten k</span>' +
      '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--graph-blue);"></span> Verglichene Kinder</span>' +
      '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--graph-orange);"></span> Tausch (exchange)</span>' +
      '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--ok);"></span> Extrahiert (absteigend final)</span>' +
      '</div>' +
      '</div>'
    );
  }

  function renderHeapsortDynamic() {
    const trace = state.hsTrace;
    const step = trace.steps[state.hsStep] || trace.steps[0];
    const arr = step.array1Based || [];
    const N = Math.max(0, arr.length - 1);
    const swapSet = new Set(step.swapIndices || []);
    const cmpSet = new Set(step.compareIndices || []);

    const phaseLabelMap = {
      init: 'Initialisierung',
      build: 'Phase 1: Min-Heap-Aufbau',
      extract: 'Phase 2: Minimum-Extraktion (absteigend)',
      done: 'Abgeschlossen (absteigend sortiert)'
    };

    const arrayParts = [];
    arrayParts.push(
      '<div class="array-cell array-cell--unused">' +
        '<div class="array-cell-ptrs"><span class="ptr-badge">frei</span></div>' +
        '<div class="array-cell-box">–</div>' +
        '<div class="array-cell-idx">A[0]</div>' +
        '</div>'
    );

    for (let idx = 1; idx <= N; idx++) {
      const classes = ['array-cell'];
      const inHeap = idx <= step.heapSize;
      if (swapSet.has(idx)) {
        classes.push('array-cell--swap');
      } else if (!inHeap) {
        classes.push('array-cell--sorted');
      } else if (cmpSet.has(idx) || step.activeIdx === idx) {
        classes.push('array-cell--active');
      } else {
        classes.push('array-cell--heap');
      }

      const ptrs = [];
      if (step.activeIdx === idx) ptrs.push('<span class="ptr-badge ptr-badge--i">k</span>');
      if (swapSet.has(idx)) ptrs.push('<span class="ptr-badge ptr-badge--j">Tausch</span>');

      arrayParts.push(
        '<div class="' +
          classes.join(' ') +
          '">' +
          '<div class="array-cell-ptrs">' +
          ptrs.join('') +
          '</div>' +
          '<div class="array-cell-box">' +
          GGI1.UI.escHtml(arr[idx]) +
          '</div>' +
          '<div class="array-cell-idx">A[' +
          idx +
          ']</div>' +
          '</div>'
      );

      if (idx === step.heapSize && step.heapSize > 0 && step.heapSize < N) {
        arrayParts.push('<div class="array-divider" title="Heap-Grenze (links: aktiver Min-Heap, rechts: absteigend sortiert)"></div>');
      }
    }

    const stageHtml =
      '<div class="step-message">' +
      '<span>' +
      GGI1.UI.escHtml(step.message) +
      '</span>' +
      '<div class="lab-metrics">' +
      '<span class="badge badge--info">' +
      GGI1.UI.escHtml(phaseLabelMap[step.phase] || step.phase) +
      '</span>' +
      '<span class="badge badge--neutral">Heap-Größe: ' +
      step.heapSize +
      ' / ' +
      N +
      '</span>' +
      '</div>' +
      '</div>' +
      '<div>' +
      '<div class="field-label" style="margin-bottom:4px;">1-indiziertes Array (A[0] explizit unbenutzt · blaue Trennlinie = Heap-Grenze)</div>' +
      '<div class="array-cells" aria-label="1-indiziertes Heap-Array">' +
      arrayParts.join('') +
      '</div>' +
      '</div>' +
      renderHeapSvg(step);

    return {
      stageHtml,
      codeHtml: renderCodePanel('Min-Heapsort & sink() · Kap. 7.3 (S. 222–225)', trace.codeLines, step.line)
    };
  }

  function renderHeapsortLab() {
    const trace = state.hsTrace;
    const dyn = renderHeapsortDynamic();

    return (
      '<div class="sheet">' +
      '<div class="sheet-header">' +
      '<div>' +
      '<h2>Min-Heapsort (Skript Kap. 7.3 · 1-indiziert)</h2>' +
      '<p class="sheet-subtitle">A[0] bleibt unbenutzt. Kinder von k liegen bei 2k und 2k+1 (bei Gleichstand rechtes Kind 2k+1). Durch Tausch von A[1] ans Ende entsteht eine absteigende Sortierung.</p>' +
      '</div>' +
      '<div class="filter-bar">' +
      '<button type="button" class="chip" data-action="hs-preset" data-preset="kgue7">KGÜ 7.P.a.2 [56,27,…,96]</button>' +
      '<button type="button" class="chip" data-action="hs-preset" data-preset="small">Kurz [40,10,30,20,50,15]</button>' +
      '<button type="button" class="chip" data-action="hs-preset" data-preset="random">' +
      GGI1.UI.svgIcon('shuffle', 'icon--xs') +
      ' Zufall (8)</button>' +
      '</div>' +
      '</div>' +
      '<form class="lab-input-form" data-action="hs-apply-form">' +
      '<div class="field" style="flex:1 1 280px;">' +
      '<label class="field-label" for="hs-array-input">Eigenes Array A[1..N] (2–15 ganze Zahlen, kommagetrennt)</label>' +
      '<input id="hs-array-input" name="array" type="text" class="text-input text-input--mono" value="' +
      GGI1.UI.escHtml(state.hsInput) +
      '" placeholder="z. B. 56, 27, 22, 95, 79, 45, 45, 96">' +
      '</div>' +
      '<button type="submit" class="btn btn--primary btn--sm">Übernehmen</button>' +
      '</form>' +
      (state.hsError
        ? '<div class="error-banner" style="margin-top:10px;" role="alert">' +
          GGI1.UI.svgIcon('alert', 'icon--sm') +
          '<span>' +
          GGI1.UI.escHtml(state.hsError) +
          '</span></div>'
        : '') +
      '</div>' +
      '<div class="lab-grid">' +
      '<div class="lab-stage">' +
      '<div id="lab-dynamic-stage" class="view-stack" style="gap:16px;">' +
      dyn.stageHtml +
      '</div>' +
      renderStepperBar(state.hsStep, trace.steps.length, 'hs') +
      '</div>' +
      '<div id="lab-dynamic-code">' +
      dyn.codeHtml +
      '</div>' +
      '</div>'
    );
  }

  /* =========================================================================
   * Sub-Lab C: BST & AVL-Baum (Kap. 9.1–9.4)
   * ========================================================================= */

  function renderTreeSvg(step) {
    const rootNode = step.tree;
    if (!rootNode) {
      return (
        '<div class="svg-stage"><div class="empty-state">' +
        '<div class="empty-state-title">Leerer Baum</div>' +
        '<div class="empty-state-text">Klicke auf „Weiter“ oder „Abspielen“, um die Schlüssel schrittweise einzufügen.</div>' +
        '</div></div>'
      );
    }

    // Collect nodes with inorder index & depth for clean collision-free layout
    const nodes = [];
    let maxDepth = 0;
    function collect(n, depth, parent) {
      if (!n) return;
      if (depth > maxDepth) maxDepth = depth;
      collect(n.left, depth + 1, n);
      nodes.push({ node: n, depth, parent, rank: nodes.length });
      collect(n.right, depth + 1, n);
    }
    collect(rootNode, 0, null);

    const count = nodes.length;
    const isStringKeys = nodes.some((item) => typeof item.node.key === 'string' && String(item.node.key).length >= 3);
    const stepX = isStringKeys ? 60 : 54;
    const viewW = Math.max(580, count * stepX + 70);
    const viewH = Math.max(250, (maxDepth + 1) * 78 + 56);

    const posMap = new Map();
    nodes.forEach((item) => {
      const x =
        count === 1
          ? viewW / 2
          : 44 + (item.rank / (count - 1)) * (viewW - 88);
      const y = 36 + item.depth * 76;
      posMap.set(item.node, { x, y });
    });

    const unbSet = new Set(step.unbalancedKeys || []);
    let edgesSvg = '';
    nodes.forEach((item) => {
      if (!item.parent) return;
      const pPos = posMap.get(item.parent);
      const cPos = posMap.get(item.node);
      edgesSvg +=
        '<line class="svg-edge" x1="' +
        pPos.x.toFixed(1) +
        '" y1="' +
        pPos.y.toFixed(1) +
        '" x2="' +
        cPos.x.toFixed(1) +
        '" y2="' +
        cPos.y.toFixed(1) +
        '"/>';
    });

    let nodesSvg = '';
    nodes.forEach((item) => {
      const n = item.node;
      const p = posMap.get(n);
      const isUnb = Math.abs(n.bf) >= 2 || unbSet.has(n.key);
      const isHighlight = step.highlightKey !== null && step.highlightKey === n.key;
      let cls = 'svg-node';
      if (isUnb) {
        cls += ' svg-node--danger';
      } else if (isHighlight) {
        cls += ' svg-node--active';
      } else {
        cls += ' svg-node--ok';
      }

      const bfStr = n.bf > 0 ? '+' + n.bf : String(n.bf);
      const metaFill = isUnb ? ' style="fill:var(--danger-text);font-weight:700;"' : ' style="fill:var(--ok-text);"';

      if (isStringKeys) {
        nodesSvg +=
          '<g>' +
          '<rect class="' +
          cls +
          '" x="' +
          (p.x - 25).toFixed(1) +
          '" y="' +
          (p.y - 17).toFixed(1) +
          '" width="50" height="34" rx="8"/>' +
          '<text class="svg-node-label" x="' +
          p.x.toFixed(1) +
          '" y="' +
          p.y.toFixed(1) +
          '">' +
          GGI1.UI.escHtml(n.key) +
          '</text>' +
          '<text class="svg-node-meta" x="' +
          p.x.toFixed(1) +
          '" y="' +
          (p.y + 30).toFixed(1) +
          '"' +
          metaFill +
          '>h=' +
          n.h +
          ' bf=' +
          bfStr +
          '</text>' +
          '</g>';
      } else {
        nodesSvg +=
          '<g>' +
          '<circle class="' +
          cls +
          '" cx="' +
          p.x.toFixed(1) +
          '" cy="' +
          p.y.toFixed(1) +
          '" r="20"/>' +
          '<text class="svg-node-label" x="' +
          p.x.toFixed(1) +
          '" y="' +
          p.y.toFixed(1) +
          '">' +
          GGI1.UI.escHtml(n.key) +
          '</text>' +
          '<text class="svg-node-meta" x="' +
          p.x.toFixed(1) +
          '" y="' +
          (p.y + 32).toFixed(1) +
          '"' +
          metaFill +
          '>h=' +
          n.h +
          ' bf=' +
          bfStr +
          '</text>' +
          '</g>';
      }
    });

    return (
      '<div class="svg-stage">' +
      '<svg viewBox="0 0 ' +
      viewW +
      ' ' +
      viewH +
      '" role="img" aria-label="BST- und AVL-Baum mit Höhe h und Balancefaktor bf">' +
      edgesSvg +
      nodesSvg +
      '</svg>' +
      '<div class="svg-legend">' +
      '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--ok);"></span> Ausgeglichen (|bf| &le; 1)</span>' +
      '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--danger);"></span> Unausgeglichen (|bf| &ge; 2)</span>' +
      '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--graph-orange);"></span> Aktiver Knoten / Rotation</span>' +
      '<span class="svg-legend-item">Konvention Kap. 9.4: Blatt h = 1 · leer h = 0 · bf = hL − hR</span>' +
      '</div>' +
      '</div>'
    );
  }

  function renderAvlDynamic() {
    const trace = state.avlTrace;
    const step = trace.steps[state.avlStep] || trace.steps[0];
    const trav = step.traversals || { preorder: [], inorder: [], postorder: [] };
    const rotLabel = step.rotation ? ROTATION_LABELS[step.rotation] || step.rotation : null;
    const isBstDelete = trace.algorithm === 'bst_delete';
    const deleteCaseBadge = isBstDelete
      ? trace.caseType === 'leaf'
        ? '<span class="badge badge--info">Fall 1: Blatt löschen</span>'
        : trace.caseType === 'one_child'
          ? '<span class="badge badge--info">Fall 2: 1 Kind (' + GGI1.UI.escHtml(trace.replacementKey) + ')</span>'
          : trace.caseType === 'two_children'
            ? '<span class="badge badge--warn">Fall 3: 2 Kinder · Nachfolger ' + GGI1.UI.escHtml(trace.replacementKey) + '</span>'
            : '<span class="badge badge--danger">Schlüssel nicht gefunden</span>'
      : '';

    const stageHtml =
      '<div class="step-message">' +
      '<span>' +
      GGI1.UI.escHtml(step.message) +
      '</span>' +
      '<div class="lab-metrics">' +
      deleteCaseBadge +
      (rotLabel ? '<span class="badge badge--warn">' + GGI1.UI.escHtml(rotLabel) + '</span>' : '') +
      (step.unbalancedKeys && step.unbalancedKeys.length > 0
        ? '<span class="badge badge--danger">|bf| &ge; 2 bei: ' + GGI1.UI.escHtml(step.unbalancedKeys.join(', ')) + '</span>'
        : '<span class="badge badge--ok">Alle Knoten ausgeglichen</span>') +
      '</div>' +
      '</div>' +
      renderTreeSvg(step) +
      '<div class="traversal-strip" aria-label="Traversierungen">' +
      '<div class="traversal-row"><span class="traversal-label">Preorder (W-L-R)</span><span class="traversal-values">' +
      GGI1.UI.escHtml(trav.preorder.join(' · ') || '–') +
      '</span></div>' +
      '<div class="traversal-row"><span class="traversal-label">Inorder (L-W-R)</span><span class="traversal-values">' +
      GGI1.UI.escHtml(trav.inorder.join(' · ') || '–') +
      '</span></div>' +
      '<div class="traversal-row"><span class="traversal-label">Postorder (L-R-W)</span><span class="traversal-values">' +
      GGI1.UI.escHtml(trav.postorder.join(' · ') || '–') +
      '</span></div>' +
      '</div>';

    return {
      stageHtml,
      codeHtml: renderCodePanel(
        isBstDelete ? 'BST-Löschen (3 Fälle) · Kap. 9.3 (S. 274–277)' : 'BST / AVL-Ausgleich · Kap. 9.4 (S. 357–364)',
        trace.codeLines,
        step.line
      )
    };
  }

  function renderAvlLab() {
    const trace = state.avlTrace;
    const dyn = renderAvlDynamic();

    return (
      '<div class="sheet">' +
      '<div class="sheet-header">' +
      '<div>' +
      '<h2>BST &amp; AVL-Baum (Skript Kap. 9.1–9.4 · S. 354–364)</h2>' +
      '<p class="sheet-subtitle">Blatthöhe h = 1, leerer Teilbaum h = 0, Balancefaktor bf = hL − hR. Positiver bf (+2) erfordert Rechtsrotation (LL) oder LR-Doppelrotation.</p>' +
      '</div>' +
      '<div class="segmented" role="group" aria-label="Baum-Modus wählen" data-seg-id="lab-avl-mode">' +
      '<button type="button" class="segmented-btn' +
      (state.avlMode === 'script_months' ? ' is-active' : '') +
      '" data-action="avl-mode" data-mode="script_months">Kap. 9.4 Monatsbaum (S. 356–364)</button>' +
      '<button type="button" class="segmented-btn' +
      (state.avlMode === 'avl' ? ' is-active' : '') +
      '" data-action="avl-mode" data-mode="avl">AVL Schrittweise einfügen</button>' +
      '<button type="button" class="segmented-btn' +
      (state.avlMode === 'bst' ? ' is-active' : '') +
      '" data-action="avl-mode" data-mode="bst">Reiner BST (ohne Ausgleich)</button>' +
      '</div>' +
      '</div>' +
      '<div class="filter-bar" style="margin-bottom:12px;">' +
      '<button type="button" class="chip" data-action="avl-preset" data-preset="months">Monate (JAN..DEZ)</button>' +
      '<button type="button" class="chip" data-action="avl-preset" data-preset="numbers">Zahlen [30,15,45,10,20,5,25,22]</button>' +
      '<button type="button" class="chip" data-action="avl-preset" data-preset="lr">LR-Doppelrotation [30,10,20]</button>' +
      '<button type="button" class="chip" data-action="avl-preset" data-preset="rl">RL-Doppelrotation [10,30,20]</button>' +
      '</div>' +
      '<form class="lab-input-form" data-action="avl-apply-form">' +
      '<div class="field" style="flex:1 1 280px;">' +
      '<label class="field-label" for="avl-keys-input">Eigene Schlüssel (Zahlen oder Wörter, kommagetrennt)</label>' +
      '<input id="avl-keys-input" name="keys" type="text" class="text-input text-input--mono" value="' +
      GGI1.UI.escHtml(state.avlInput) +
      '" placeholder="z. B. JAN, FEB, MAR, APR, MAI, JUN oder 30, 15, 45, 10">' +
      '</div>' +
      '<button type="submit" class="btn btn--primary btn--sm">Baum aufbauen</button>' +
      '</form>' +
      (state.avlMode === 'bst'
        ? '<form class="lab-input-form" style="margin-top:10px;" data-action="bst-delete-form">' +
          '<div class="field" style="flex:1 1 200px;">' +
          '<label class="field-label" for="bst-delete-input">BST-Löschen (Kap. 9.3 · 3 Fälle): Schlüssel entfernen</label>' +
          '<input id="bst-delete-input" name="deleteKey" type="text" class="text-input text-input--mono" value="' +
          GGI1.UI.escHtml(state.avlDeleteKey) +
          '" placeholder="Schlüssel zum Löschen, z. B. 15">' +
          '</div>' +
          '<button type="submit" class="btn btn--secondary btn--sm">Schlüssel löschen</button>' +
          (state.avlDeleteActive
            ? '<button type="button" class="btn btn--ghost btn--sm" data-action="bst-delete-clear">Zurück zum Aufbau</button>'
            : '') +
          '</form>' +
          '<div class="filter-bar" style="margin-top:8px;">' +
          '<button type="button" class="chip" data-action="bst-delete-demo" data-key="5">Fall 1: Blatt (5)</button>' +
          '<button type="button" class="chip" data-action="bst-delete-demo" data-key="10">Fall 2: 1 Kind (10)</button>' +
          '<button type="button" class="chip" data-action="bst-delete-demo" data-key="15">Fall 3: 2 Kinder (15)</button>' +
          '</div>'
        : '') +
      (state.avlError
        ? '<div class="error-banner" style="margin-top:10px;" role="alert">' +
          GGI1.UI.svgIcon('alert', 'icon--sm') +
          '<span>' +
          GGI1.UI.escHtml(state.avlError) +
          '</span></div>'
        : '') +
      '</div>' +
      '<div class="lab-grid">' +
      '<div class="lab-stage">' +
      '<div id="lab-dynamic-stage" class="view-stack" style="gap:16px;">' +
      dyn.stageHtml +
      '</div>' +
      renderStepperBar(state.avlStep, trace.steps.length, 'avl') +
      '</div>' +
      '<div id="lab-dynamic-code">' +
      dyn.codeHtml +
      '</div>' +
      '</div>'
    );
  }

  /* =========================================================================
   * Sub-Lab D: Graphen-Labor (Kap. 10 · Dijkstra, DFS, BFS, Kruskal)
   * ========================================================================= */

  function edgeMatches(e1, e2, directed) {
    if (!e1 || !e2) return false;
    if (e1.u === e2.u && e1.v === e2.v) return true;
    if (!directed && e1.u === e2.v && e1.v === e2.u) return true;
    return false;
  }

  function renderGraphSvg(graph, algo, step) {
    const nodes = graph.nodes || [];
    const edges = graph.edges || [];
    const directed = Boolean(graph.directed) && algo !== 'kruskal';
    const nodeMap = {};
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    nodes.forEach((n) => {
      nodeMap[n.id] = n;
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    });

    const padX = 62;
    const padY = 62;
    const vx = Math.floor(minX - padX);
    const vy = Math.floor(minY - padY);
    const vw = Math.ceil(maxX - minX + padX * 2);
    const vh = Math.ceil(maxY - minY + padY * 2 + 18);

    const blueSet = new Set(step.blue || []);
    const greenSet = new Set(step.green || []);
    const visitedSet = new Set(step.visited || []);
    const frontierSet = new Set(step.frontier || []);
    const orangeEdges = step.orangeEdges || [];
    const treeEdges = step.treeEdges || [];
    const acceptedEdges = step.acceptedEdges || [];
    const rejectedEdges = step.rejectedEdges || [];

    const defsSvg = directed
      ? '<defs>' +
        '<marker id="ggi-arr-base" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="var(--border-strong)"/></marker>' +
        '<marker id="ggi-arr-orange" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="var(--graph-orange)"/></marker>' +
        '<marker id="ggi-arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="var(--graph-blue)"/></marker>' +
        '</defs>'
      : '';

    let edgesSvg = '';
    edges.forEach((e) => {
      const a = nodeMap[e.u];
      const b = nodeMap[e.v];
      if (!a || !b) return;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const rStart = 23;
      const rEnd = directed ? 26 : 23;
      const x1 = a.x + ux * rStart;
      const y1 = a.y + uy * rStart;
      const x2 = b.x - ux * rEnd;
      const y2 = b.y - uy * rEnd;

      let cls = 'svg-edge';
      let marker = directed ? ' marker-end="url(#ggi-arr-base)"' : '';

      if (algo === 'dijkstra') {
        const isOrange = orangeEdges.some((oe) => edgeMatches(oe, e, directed));
        const isActiveEdge = step.activeEdge && edgeMatches(step.activeEdge, e, directed);
        if (isOrange) {
          cls += ' svg-edge--orange';
          if (directed) marker = ' marker-end="url(#ggi-arr-orange)"';
        } else if (isActiveEdge) {
          cls += ' svg-edge--blue';
          if (directed) marker = ' marker-end="url(#ggi-arr-blue)"';
        }
      } else if (algo === 'dfs' || algo === 'bfs') {
        if (treeEdges.some((te) => edgeMatches(te, e, directed))) {
          cls += ' svg-edge--blue';
          if (directed) marker = ' marker-end="url(#ggi-arr-blue)"';
        }
      } else if (algo === 'kruskal') {
        if (step.currentEdge && edgeMatches(step.currentEdge, e, false)) {
          const accNow = acceptedEdges.some((ae) => edgeMatches(ae, e, false));
          cls += accNow ? ' svg-edge--accepted' : ' svg-edge--rejected';
        } else if (acceptedEdges.some((ae) => edgeMatches(ae, e, false))) {
          cls += ' svg-edge--accepted';
        } else if (rejectedEdges.some((re) => edgeMatches(re, e, false))) {
          cls += ' svg-edge--rejected';
        }
      }

      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;

      edgesSvg +=
        '<line class="' +
        cls +
        '" x1="' +
        x1.toFixed(1) +
        '" y1="' +
        y1.toFixed(1) +
        '" x2="' +
        x2.toFixed(1) +
        '" y2="' +
        y2.toFixed(1) +
        '"' +
        marker +
        '/>' +
        '<rect x="' +
        (mx - 12).toFixed(1) +
        '" y="' +
        (my - 10).toFixed(1) +
        '" width="24" height="20" rx="4" fill="var(--surface)" stroke="var(--border)" stroke-width="1"/>' +
        '<text class="svg-edge-weight" x="' +
        mx.toFixed(1) +
        '" y="' +
        my.toFixed(1) +
        '">' +
        GGI1.UI.escHtml(e.w) +
        '</text>';
    });

    let nodesSvg = '';
    nodes.forEach((n) => {
      let cls = 'svg-node';
      let subLabel = '';
      if (algo === 'dijkstra') {
        if (blueSet.has(n.id)) cls += ' svg-node--blue';
        else if (greenSet.has(n.id)) cls += ' svg-node--green';
        const d = step.dist ? step.dist[n.id] : Infinity;
        subLabel = 'd=' + (d === Infinity || d === undefined ? '∞' : d);
      } else if (algo === 'dfs' || algo === 'bfs') {
        if (step.activeNode === n.id) cls += ' svg-node--orange';
        else if (visitedSet.has(n.id)) cls += ' svg-node--blue';
        else if (frontierSet.has(n.id)) cls += ' svg-node--green';
      } else if (algo === 'kruskal') {
        const inMst = acceptedEdges.some((ae) => ae.u === n.id || ae.v === n.id);
        if (inMst) cls += ' svg-node--ok';
      }

      const activeRing =
        step.activeNode === n.id
          ? '<circle cx="' +
            n.x +
            '" cy="' +
            n.y +
            '" r="27" fill="none" stroke="var(--graph-orange)" stroke-width="2" stroke-dasharray="4 3"/>'
          : '';

      nodesSvg +=
        '<g>' +
        activeRing +
        '<circle class="' +
        cls +
        '" cx="' +
        n.x +
        '" cy="' +
        n.y +
        '" r="21"/>' +
        '<text class="svg-node-label" x="' +
        n.x +
        '" y="' +
        n.y +
        '">' +
        GGI1.UI.escHtml(n.id) +
        '</text>' +
        (subLabel
          ? '<text class="svg-node-meta" x="' +
            n.x +
            '" y="' +
            (n.y + 40) +
            '">' +
            GGI1.UI.escHtml(subLabel) +
            '</text>'
          : '') +
        '</g>';
    });

    let legendHtml = '';
    if (algo === 'dijkstra') {
      legendHtml =
        '<div class="svg-legend">' +
        '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--graph-blue);"></span> BLUE (kürzester Pfad finalisiert)</span>' +
        '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--graph-green);"></span> GREEN (entdeckte Randmenge)</span>' +
        '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--graph-orange);"></span> ORANGE (aktueller Kürzeste-Wege-Baum)</span>' +
        '</div>';
    } else if (algo === 'dfs' || algo === 'bfs') {
      legendHtml =
        '<div class="svg-legend">' +
        '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--graph-orange);"></span> Aktiver Knoten</span>' +
        '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--graph-blue);"></span> Besucht (visited = 1)</span>' +
        '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--border-strong);"></span> Unbesucht</span>' +
        '</div>';
    } else {
      legendHtml =
        '<div class="svg-legend">' +
        '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--ok);"></span> MST-Kante aufgenommen</span>' +
        '<span class="svg-legend-item"><span class="svg-legend-dot" style="background:var(--danger);"></span> Zyklus-Kante verworfen</span>' +
        '</div>';
    }

    return (
      '<div class="svg-stage">' +
      '<svg viewBox="' +
      vx +
      ' ' +
      vy +
      ' ' +
      vw +
      ' ' +
      vh +
      '" role="img" aria-label="Gewichteter Graph">' +
      defsSvg +
      edgesSvg +
      nodesSvg +
      '</svg>' +
      legendHtml +
      '</div>'
    );
  }

  function renderGraphStateTable(graph, algo, step) {
    if (algo === 'dijkstra') {
      const blueSet = new Set(step.blue || []);
      const greenSet = new Set(step.green || []);
      const rows = graph.nodes
        .map((n) => {
          let stateBadge = '<span class="badge badge--neutral">Unbesucht</span>';
          if (blueSet.has(n.id)) stateBadge = '<span class="badge badge--info">BLUE</span>';
          else if (greenSet.has(n.id)) stateBadge = '<span class="badge badge--ok">GREEN</span>';
          const d = step.dist[n.id];
          const p = step.pred[n.id];
          return (
            '<tr>' +
            '<td class="mono-cell"><strong>' +
            GGI1.UI.escHtml(n.id) +
            '</strong></td>' +
            '<td>' +
            stateBadge +
            '</td>' +
            '<td class="mono-cell num-col">' +
            (d === Infinity ? '∞' : GGI1.UI.escHtml(d)) +
            '</td>' +
            '<td class="mono-cell">' +
            (p ? GGI1.UI.escHtml(p) + ' → ' + GGI1.UI.escHtml(n.id) : '–') +
            '</td>' +
            '</tr>'
          );
        })
        .join('');
      return (
        '<div class="table-wrap"><table class="data-table">' +
        '<thead><tr><th>Knoten</th><th>Menge (Kap. 10.2)</th><th class="num-col">dist[v]</th><th>ORANGE-Vorgänger</th></tr></thead>' +
        '<tbody>' +
        rows +
        '</tbody></table></div>'
      );
    }

    if (algo === 'dfs' || algo === 'bfs') {
      const structLabel = algo === 'dfs' ? 'Rekursions-Stack (LIFO)' : 'Queue Q (FIFO)';
      return (
        '<div class="traversal-strip">' +
        '<div class="traversal-row"><span class="traversal-label">' +
        structLabel +
        '</span><span class="traversal-values">[' +
        GGI1.UI.escHtml((step.frontier || []).join(', ') || 'leer') +
        ']</span></div>' +
        '<div class="traversal-row"><span class="traversal-label">Besuchsfolge</span><span class="traversal-values">' +
        GGI1.UI.escHtml((step.order || []).join(' → ') || '–') +
        '</span></div>' +
        '</div>'
      );
    }

    // Kruskal sorted edges table
    const acc = step.acceptedEdges || [];
    const rej = step.rejectedEdges || [];
    const cur = step.currentEdge;
    const rows = (step.sortedEdges || [])
      .map((e) => {
        const isAcc = acc.some((a) => edgeMatches(a, e, false));
        const isRej = rej.some((r) => edgeMatches(r, e, false));
        const isCur = cur && edgeMatches(cur, e, false);
        let status = '<span class="badge badge--neutral">Wartend</span>';
        if (isAcc) status = '<span class="badge badge--ok">Aufgenommen (T)</span>';
        else if (isRej) status = '<span class="badge badge--danger">Zyklus verworfen</span>';
        return (
          '<tr' +
          (isCur ? ' style="background:var(--accent-soft);"' : '') +
          '>' +
          '<td class="mono-cell">{' +
          GGI1.UI.escHtml(e.u) +
          ', ' +
          GGI1.UI.escHtml(e.v) +
          '}</td>' +
          '<td class="mono-cell num-col">' +
          GGI1.UI.escHtml(e.w) +
          '</td>' +
          '<td>' +
          status +
          '</td>' +
          '</tr>'
        );
      })
      .join('');

    return (
      '<div class="filter-bar" style="margin-bottom:8px;">' +
      '<span class="badge badge--ok">MST-Kanten: ' +
      acc.length +
      ' / ' +
      Math.max(0, graph.nodes.length - 1) +
      '</span>' +
      '<span class="badge badge--info">Gesamtgewicht: ' +
      GGI1.UI.escHtml(step.totalWeight) +
      '</span>' +
      '</div>' +
      '<div class="table-wrap"><table class="data-table">' +
      '<thead><tr><th>Kante (sortiert)</th><th class="num-col">Gewicht w</th><th>Status</th></tr></thead>' +
      '<tbody>' +
      rows +
      '</tbody></table></div>'
    );
  }

  function renderGraphDynamic() {
    const graph = getActiveGraph();
    const trace = state.graphTrace;
    const step = trace.steps[state.graphStep] || trace.steps[0];
    const codeTitles = {
      dijkstra: 'Dijkstra (BLUE / GREEN / ORANGE) · Kap. 10.2 (S. 290)',
      dfs: 'Tiefensuche (DFS) · Kap. 10.4 (S. 306)',
      bfs: 'Breitensuche (BFS) · Kap. 10.4 (S. 308)',
      kruskal: 'Minimaler Spannbaum (Kruskal) · Kap. 10.5 (S. 313)'
    };

    const stageHtml =
      '<div class="step-message">' +
      '<span>' +
      GGI1.UI.escHtml(step.message) +
      '</span>' +
      '</div>' +
      renderGraphSvg(graph, state.graphAlgo, step) +
      renderGraphStateTable(graph, state.graphAlgo, step);

    return {
      stageHtml,
      codeHtml: renderCodePanel(codeTitles[state.graphAlgo], trace.codeLines, step.line)
    };
  }

  function renderGraphLab() {
    const graph = getActiveGraph();
    const trace = state.graphTrace;
    const dyn = renderGraphDynamic();

    return (
      '<div class="sheet">' +
      '<div class="sheet-header">' +
      '<div>' +
      '<h2>Graphen-Labor (Skript Kap. 10 · S. 284–316)</h2>' +
      '<p class="sheet-subtitle">Dijkstra mit den exakten Skript-Mengen BLUE, GREEN und ORANGE, DFS (Stack) vs. BFS (Queue) sowie Kruskals MST-Algorithmus.</p>' +
      '</div>' +
      '<div class="segmented" role="group" aria-label="Graph-Algorithmus wählen" data-seg-id="lab-graph-algo">' +
      [
        { id: 'dijkstra', label: 'Dijkstra (Kap. 10.2)' },
        { id: 'dfs', label: 'DFS (Kap. 10.4)' },
        { id: 'bfs', label: 'BFS (Kap. 10.4)' },
        { id: 'kruskal', label: 'Kruskal (Kap. 10.5)' }
      ]
        .map(
          (a) =>
            '<button type="button" class="segmented-btn' +
            (state.graphAlgo === a.id ? ' is-active' : '') +
            '" data-action="graph-algo" data-algo="' +
            a.id +
            '">' +
            GGI1.UI.escHtml(a.label) +
            '</button>'
        )
        .join('') +
      '</div>' +
      '</div>' +
      '<div class="lab-toolbar">' +
      '<div class="filter-bar">' +
      '<div class="field" style="flex:1 1 240px;min-width:0;max-width:100%;">' +
      '<label class="field-label" for="graph-preset-select">Graph-Vorlage</label>' +
      '<select id="graph-preset-select" class="select-input" data-action="graph-preset">' +
      '<option value="default"' +
      (state.graphPresetKey === 'default' ? ' selected' : '') +
      '>RWTH Standard-Graph (7 Knoten, ungerichtet)</option>' +
      '<option value="directed"' +
      (state.graphPresetKey === 'directed' ? ' selected' : '') +
      '>Gerichteter Netzwerk-Graph (6 Knoten)</option>' +
      (state.graphCustom
        ? '<option value="custom"' +
          (state.graphPresetKey === 'custom' ? ' selected' : '') +
          '>' +
          GGI1.UI.escHtml(state.graphCustom.label || 'Übernommener Aufgaben-Graph') +
          '</option>'
        : '') +
      '</select>' +
      '</div>' +
      (state.graphAlgo !== 'kruskal'
        ? '<div class="field" style="flex:0 1 160px;min-width:130px;max-width:100%;">' +
          '<label class="field-label" for="graph-start-select">Startknoten</label>' +
          '<select id="graph-start-select" class="select-input" data-action="graph-start">' +
          graph.nodes
            .map(
              (n) =>
                '<option value="' +
                GGI1.UI.escHtml(n.id) +
                '"' +
                (state.graphStartNode === n.id ? ' selected' : '') +
                '>Knoten ' +
                GGI1.UI.escHtml(n.id) +
                '</option>'
            )
            .join('') +
          '</select>' +
          '</div>'
        : '<span class="badge badge--neutral">Kruskal arbeitet ungerichtet auf allen Kanten</span>') +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="lab-grid">' +
      '<div class="lab-stage">' +
      '<div id="lab-dynamic-stage" class="view-stack" style="gap:16px;">' +
      dyn.stageHtml +
      '</div>' +
      renderStepperBar(state.graphStep, trace.steps.length, 'graph') +
      '</div>' +
      '<div id="lab-dynamic-code">' +
      dyn.codeHtml +
      '</div>' +
      '</div>'
    );
  }

  /* =========================================================================
   * Sub-Lab E: 8-Bit 2er-Komplement & Ringpuffer (Kap. 3 & Kap. 8.3)
   * ========================================================================= */

  function renderBitsRingLab() {
    const ALGOS = getAlgos();
    const info = ALGOS.bitInspect(state.bitVal, state.bitShift, state.bitOp, state.bitValB);
    const bitWeights = [128, 64, 32, 16, 8, 4, 2, 1];

    const bitCellsHtml = info.bits
      .map((bit, idx) => {
        const bitPos = 7 - idx;
        const isSign = idx === 0;
        const weightLabel = isSign ? '−128/+128' : String(bitWeights[idx]);
        return (
          '<button type="button" class="bit-cell' +
          (bit === 1 ? ' is-one' : '') +
          (isSign ? ' is-sign' : '') +
          '" data-action="bit-toggle" data-bit="' +
          bitPos +
          '" aria-pressed="' +
          (bit === 1 ? 'true' : 'false') +
          '" title="Bit ' +
          bitPos +
          ' umschalten">' +
          '<span class="bit-weight">b' +
          bitPos +
          '</span>' +
          '<span class="bit-val">' +
          bit +
          '</span>' +
          '<span class="bit-weight">' +
          weightLabel +
          '</span>' +
          '</button>'
        );
      })
      .join('');

    const bitSectionHtml =
      '<section class="sheet" id="lab-bits-section">' +
      '<div class="sheet-header">' +
      '<div>' +
      '<h2>8-Bit 2er-Komplement &amp; Shifts (Kap. 3.4)</h2>' +
      '<p class="sheet-subtitle">Klicke auf einzelne Bits oder gib Dezimal-/Hex-Werte ein. Vergleiche signed char (&gt;&gt; arithmetisch) direkt mit unsigned char (&gt;&gt;&gt; logisch).</p>' +
      '</div>' +
      '</div>' +
      '<div class="filter-bar" style="margin-bottom:12px;">' +
      '<button type="button" class="chip" data-action="bit-preset" data-val="-128">−128 (0x80)</button>' +
      '<button type="button" class="chip" data-action="bit-preset" data-val="-64">−64 (0xC0)</button>' +
      '<button type="button" class="chip" data-action="bit-preset" data-val="-1">−1 (0xFF)</button>' +
      '<button type="button" class="chip" data-action="bit-preset" data-val="42">42 (0x2A)</button>' +
      '</div>' +
      '<form class="lab-input-form" style="margin-bottom:14px;" data-action="bit-apply-form">' +
      '<div class="field" style="flex:1 1 160px;">' +
      '<label class="field-label" for="bit-val-input">Wert A (Dez / 0xHex / 0bBin)</label>' +
      '<input id="bit-val-input" name="val" type="text" class="text-input text-input--mono" value="' +
      GGI1.UI.escHtml(state.bitInputText) +
      '">' +
      '</div>' +
      '<div class="field" style="width:92px;">' +
      '<label class="field-label" for="bit-shift-select">Shift k</label>' +
      '<select id="bit-shift-select" class="select-input" data-action="bit-shift">' +
      [0, 1, 2, 3, 4, 5, 6, 7]
        .map(
          (k) =>
            '<option value="' + k + '"' + (state.bitShift === k ? ' selected' : '') + '>' + k + ' Bit</option>'
        )
        .join('') +
      '</select>' +
      '</div>' +
      '<button type="submit" class="btn btn--primary btn--sm">Setzen</button>' +
      '</form>' +
      (state.bitError
        ? '<div class="error-banner" style="margin-bottom:12px;" role="alert">' +
          GGI1.UI.svgIcon('alert', 'icon--sm') +
          '<span>' +
          GGI1.UI.escHtml(state.bitError) +
          '</span></div>'
        : '') +
      '<div class="bit-grid" role="group" aria-label="8-Bit-Register (anklickbare Bits)">' +
      bitCellsHtml +
      '</div>' +
      '<div class="bit-readout-grid" style="margin-top:14px;">' +
      '<div class="bit-readout"><span class="bit-readout-label">signed char (Int8)</span><span class="bit-readout-val">' +
      info.signed +
      '</span></div>' +
      '<div class="bit-readout"><span class="bit-readout-label">unsigned char (Uint8)</span><span class="bit-readout-val">' +
      info.unsigned +
      '</span></div>' +
      '<div class="bit-readout"><span class="bit-readout-label">Hex / Binär</span><span class="bit-readout-val">' +
      GGI1.UI.escHtml(info.hex) +
      ' · ' +
      GGI1.UI.escHtml(info.bin.slice(0, 4) + ' ' + info.bin.slice(4)) +
      '</span></div>' +
      '<div class="bit-readout"><span class="bit-readout-label">2er-Komplement (~x + 1)</span><span class="bit-readout-val">' +
      info.twosComplement.signed +
      ' (' +
      GGI1.UI.escHtml(info.twosComplement.hex) +
      ')' +
      (info.twosComplement.overflow ? ' · Überlauf!' : '') +
      '</span></div>' +
      '</div>' +
      '<div class="well" style="margin-top:14px;">' +
      '<div class="field-label" style="margin-bottom:8px;">Shift-Vergleich um k = ' +
      info.shift +
      ' (Prüfungsfalle #7)</div>' +
      '<div class="bit-readout-grid">' +
      '<div class="bit-readout" style="background:var(--surface);"><span class="bit-readout-label">Arithmetisch: signed &gt;&gt; ' +
      info.shift +
      '</span><span class="bit-readout-val">' +
      info.arithmeticRightShift.signed +
      ' (' +
      GGI1.UI.escHtml(info.arithmeticRightShift.bin) +
      ')</span></div>' +
      '<div class="bit-readout" style="background:var(--surface);"><span class="bit-readout-label">Logisch: unsigned &gt;&gt;&gt; ' +
      info.shift +
      '</span><span class="bit-readout-val">' +
      info.logicalRightShift.unsigned +
      ' (' +
      GGI1.UI.escHtml(info.logicalRightShift.bin) +
      ')</span></div>' +
      '<div class="bit-readout" style="background:var(--surface);"><span class="bit-readout-label">Linksshift: x &lt;&lt; ' +
      info.shift +
      ' (8 Bit)</span><span class="bit-readout-val">' +
      info.leftShift.unsigned +
      ' / ' +
      info.leftShift.signed +
      ' (' +
      GGI1.UI.escHtml(info.leftShift.bin) +
      ')</span></div>' +
      '</div>' +
      '</div>' +
      '<div class="well" style="margin-top:14px;">' +
      '<div class="lab-toolbar" style="margin-bottom:10px;">' +
      '<div class="field-label">Bitweise Verknüpfung</div>' +
      '<div class="filter-bar">' +
      '<div class="segmented" role="group" aria-label="Bitoperator" data-seg-id="lab-bit-op">' +
      ['&', '|', '^', '~']
        .map(
          (op) =>
            '<button type="button" class="segmented-btn' +
            (state.bitOp === op ? ' is-active' : '') +
            '" data-action="bit-op" data-op="' +
            GGI1.UI.escHtml(op) +
            '">' +
            GGI1.UI.escHtml(op) +
            '</button>'
        )
        .join('') +
      '</div>' +
      (state.bitOp !== '~'
        ? '<form class="filter-bar" data-action="bit-b-form">' +
          '<label class="sr-only" for="bit-b-input">Maske B</label>' +
          '<input id="bit-b-input" name="valB" type="text" class="text-input text-input--mono" style="width:96px;min-height:34px;" value="' +
          GGI1.UI.escHtml(state.bitValBText) +
          '" title="Operand B / Maske (z. B. 0x0F)">' +
          '<button type="submit" class="btn btn--xs btn--secondary">OK</button>' +
          '</form>'
        : '') +
      '</div>' +
      '</div>' +
      '<div class="traversal-strip" style="background:var(--surface);border:1px solid var(--border);">' +
      '<div class="traversal-row"><span class="traversal-label">A (' +
      GGI1.UI.escHtml(info.hex) +
      ')</span><span class="traversal-values">' +
      GGI1.UI.escHtml(info.bin.slice(0, 4) + ' ' + info.bin.slice(4)) +
      '</span></div>' +
      (state.bitOp !== '~'
        ? '<div class="traversal-row"><span class="traversal-label">B (' +
          GGI1.UI.escHtml(info.operandB.hex) +
          ')</span><span class="traversal-values">' +
          GGI1.UI.escHtml(info.operandB.bin.slice(0, 4) + ' ' + info.operandB.bin.slice(4)) +
          '</span></div>'
        : '') +
      '<div class="traversal-row"><span class="traversal-label"><strong>' +
      (state.bitOp === '~' ? '~A' : 'A ' + GGI1.UI.escHtml(state.bitOp) + ' B') +
      '</strong></span><span class="traversal-values"><strong>' +
      GGI1.UI.escHtml(info.bitwise.bin.slice(0, 4) + ' ' + info.bitwise.bin.slice(4)) +
      '</strong> (' +
      GGI1.UI.escHtml(info.bitwise.hex) +
      ' · unsigned ' +
      info.bitwise.unsigned +
      ' · signed ' +
      info.bitwise.signed +
      ')</span></div>' +
      '</div>' +
      '</div>' +
      '</section>';

    // Ringpuffer Queue (Kap. 8.3 · S. 259)
    const rTrace = state.ringTrace;
    const ringDyn = renderRingDynamic();

    const ringSectionHtml =
      '<section class="sheet" id="lab-ring-section">' +
      '<div class="sheet-header">' +
      '<div>' +
      '<h2>Ringpuffer-Queue (Skript Kap. 8.3 · S. 259)</h2>' +
      '<p class="sheet-subtitle">Array-Größe MAX = ' +
      rTrace.maxSize +
      ', Init: first = 0, last = 1. Maximale Belegung: MAX − 1 = ' +
      rTrace.capacity +
      ' Elemente (Slot first dient als Wächter).</p>' +
      '</div>' +
      '</div>' +
      '<form class="ring-controls" style="margin-bottom:14px;" data-action="ring-put-form">' +
      '<label class="sr-only" for="ring-put-input">Wert für Put</label>' +
      '<input id="ring-put-input" name="val" type="text" class="text-input text-input--mono" style="width:90px;" maxlength="6" value="' +
      GGI1.UI.escHtml(state.ringInputText) +
      '" placeholder="Wert">' +
      '<button type="submit" class="btn btn--primary btn--sm">' +
      GGI1.UI.svgIcon('plus', 'icon--sm') +
      ' Put(x)</button>' +
      '<button type="button" class="btn btn--secondary btn--sm" data-action="ring-get">' +
      GGI1.UI.svgIcon('minus', 'icon--sm') +
      ' Get()</button>' +
      '<button type="button" class="btn btn--secondary btn--sm" data-action="ring-demo">Skript-Demo (Wrap + Overflow)</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-action="ring-reset">' +
      GGI1.UI.svgIcon('reset', 'icon--sm') +
      ' Reset</button>' +
      '</form>' +
      '<div id="lab-ring-dynamic">' +
      ringDyn.stageHtml +
      '</div>' +
      '<div class="stepper-bar" style="margin-top:14px;">' +
      '<div class="stepper-controls">' +
      '<button type="button" class="btn btn--xs btn--secondary" data-action="ring-step" data-delta="-1"' +
      (state.ringStep <= 0 ? ' disabled' : '') +
      '>' +
      GGI1.UI.svgIcon('prev', 'icon--xs') +
      ' Schritt zurück</button>' +
      '<button type="button" class="btn btn--xs btn--secondary" data-action="ring-step" data-delta="1"' +
      (state.ringStep >= rTrace.steps.length - 1 ? ' disabled' : '') +
      '>Schritt vor ' +
      GGI1.UI.svgIcon('next', 'icon--xs') +
      '</button>' +
      '</div>' +
      '<span class="mono" id="lab-ring-counter" style="font-size:0.78rem;color:var(--text-muted);">Zustand ' +
      (state.ringStep + 1) +
      ' / ' +
      rTrace.steps.length +
      '</span>' +
      '</div>' +
      '<div id="lab-ring-code" style="margin-top:14px;">' +
      ringDyn.codeHtml +
      '</div>' +
      '</section>';

    return '<div class="split-grid split-grid--2">' + bitSectionHtml + ringSectionHtml + '</div>';
  }

  function renderRingDynamic() {
    const rTrace = state.ringTrace;
    const rStep = rTrace.steps[state.ringStep] || rTrace.steps[0];
    const activeSet = new Set(rStep.activeIndices || []);

    const ringCellsHtml = rStep.buffer
      .map((val, idx) => {
        const isFirst = rStep.first === idx;
        const isLast = rStep.last === idx;
        const isOcc = activeSet.has(idx);
        const cls = ['ring-cell'];
        if (isOcc) cls.push('is-occupied');
        if (isFirst) cls.push('is-first');
        if (isLast) cls.push('is-last');

        const ptrs = [];
        if (isFirst) ptrs.push('<span class="ptr-badge ptr-badge--first">first</span>');
        if (isLast) ptrs.push('<span class="ptr-badge ptr-badge--last">last</span>');

        return (
          '<div class="' +
          cls.join(' ') +
          '">' +
          '<div class="array-cell-idx">[' +
          idx +
          ']</div>' +
          '<div class="ring-cell-val">' +
          (isOcc ? GGI1.UI.escHtml(val) : '–') +
          '</div>' +
          '<div class="array-cell-ptrs">' +
          (ptrs.length ? ptrs.join('') : '<span class="array-cell-idx">' + (isOcc ? 'aktiv' : 'frei') + '</span>') +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    const isErr = rStep.status === 'overflow' || rStep.status === 'underflow';

    const stageHtml =
      (isErr
        ? '<div class="error-banner" style="margin-bottom:14px;" role="alert">' +
          GGI1.UI.svgIcon('alert', 'icon--sm') +
          '<span>' +
          GGI1.UI.escHtml(rStep.message) +
          '</span></div>'
        : '<div class="step-message" style="margin-bottom:14px;"><span>' +
          GGI1.UI.escHtml(rStep.message) +
          '</span></div>') +
      '<div class="lab-metrics" style="margin-bottom:12px;">' +
      '<span class="badge badge--info">first = ' +
      rStep.first +
      '</span>' +
      '<span class="badge badge--warn">last = ' +
      rStep.last +
      '</span>' +
      '<span class="badge ' +
      (rStep.isFull ? 'badge--danger' : 'badge--ok') +
      '">Belegung: ' +
      rStep.count +
      ' / ' +
      rStep.capacity +
      (rStep.isFull ? ' (VOLL)' : rStep.isEmpty ? ' (LEER)' : '') +
      '</span>' +
      (rStep.returned !== null
        ? '<span class="badge badge--ok">Get() → ' + GGI1.UI.escHtml(rStep.returned) + '</span>'
        : '') +
      '</div>' +
      '<div class="ring-grid" aria-label="Ringpuffer-Zellen">' +
      ringCellsHtml +
      '</div>';

    return {
      stageHtml,
      codeHtml: renderCodePanel('Ringpuffer Queue · Kap. 8.3 (S. 259)', rTrace.codeLines, rStep.line)
    };
  }

  /* =========================================================================
   * Focus-Preserving Partial Step Update & Main Render
   * ========================================================================= */

  function updateStepView() {
    if (!containerEl) return;

    if (state.activeTab === 'bits_ring') {
      const ringDynEl = containerEl.querySelector('#lab-ring-dynamic');
      const ringCodeEl = containerEl.querySelector('#lab-ring-code');
      if (!ringDynEl || !ringCodeEl) {
        render();
        return;
      }
      const dyn = renderRingDynamic();
      ringDynEl.innerHTML = dyn.stageHtml;
      ringCodeEl.innerHTML = dyn.codeHtml;
      const total = state.ringTrace ? state.ringTrace.steps.length : 1;
      const counter = containerEl.querySelector('#lab-ring-counter');
      if (counter) {
        counter.textContent = 'Zustand ' + (state.ringStep + 1) + ' / ' + total;
      }
      const prevBtn = containerEl.querySelector('[data-action="ring-step"][data-delta="-1"]');
      const nextBtn = containerEl.querySelector('[data-action="ring-step"][data-delta="1"]');
      if (prevBtn) prevBtn.disabled = state.ringStep <= 0;
      if (nextBtn) nextBtn.disabled = state.ringStep >= total - 1;
      return;
    }

    const stageEl = containerEl.querySelector('#lab-dynamic-stage');
    const codeEl = containerEl.querySelector('#lab-dynamic-code');
    if (!stageEl || !codeEl) {
      render();
      return;
    }

    let dyn = null;
    if (state.activeTab === 'quicksort') dyn = renderQuicksortDynamic();
    else if (state.activeTab === 'heapsort') dyn = renderHeapsortDynamic();
    else if (state.activeTab === 'avl') dyn = renderAvlDynamic();
    else if (state.activeTab === 'graph') dyn = renderGraphDynamic();
    if (!dyn) {
      render();
      return;
    }

    stageEl.innerHTML = dyn.stageHtml;
    codeEl.innerHTML = dyn.codeHtml;

    const info = getCurrentStepInfo();
    const maxIdx = Math.max(0, info.total - 1);
    const atStart = info.current <= 0;
    const atEnd = info.current >= maxIdx;

    const slider = containerEl.querySelector('#lab-step-slider');
    if (slider) {
      slider.max = String(maxIdx);
      slider.value = String(info.current);
    }
    const counter = containerEl.querySelector('#lab-step-counter');
    if (counter) {
      counter.textContent = 'Schritt ' + (info.current + 1) + ' / ' + info.total;
    }
    const playBtn = containerEl.querySelector('#lab-play-btn');
    if (playBtn) {
      playBtn.innerHTML =
        GGI1.UI.svgIcon(state.isPlaying ? 'pause' : 'play', 'icon--sm') +
        ' ' +
        (state.isPlaying ? 'Pause' : 'Abspielen');
    }
    const firstBtn = containerEl.querySelector('[data-action="step-first"]');
    const prevBtn = containerEl.querySelector('[data-action="step-prev"]');
    const nextBtn = containerEl.querySelector('[data-action="step-next"]');
    const lastBtn = containerEl.querySelector('[data-action="step-last"]');
    if (firstBtn) firstBtn.disabled = atStart;
    if (prevBtn) prevBtn.disabled = atStart;
    if (nextBtn) nextBtn.disabled = atEnd;
    if (lastBtn) lastBtn.disabled = atEnd;
  }

  function render() {
    if (!containerEl) return;

    const tabsHtml =
      '<div class="lab-tabs" role="tablist" aria-label="Algorithmen-Labor auswählen" data-seg-id="lab-tabs">' +
      LAB_TABS.map(
        (t) =>
          '<button type="button" role="tab" class="lab-tab' +
          (state.activeTab === t.id ? ' is-active' : '') +
          '" aria-selected="' +
          (state.activeTab === t.id ? 'true' : 'false') +
          '" data-action="lab-tab" data-tab="' +
          t.id +
          '">' +
          GGI1.UI.svgIcon(t.icon, 'icon--sm') +
          '<span>' +
          GGI1.UI.escHtml(t.label) +
          '</span>' +
          '</button>'
      ).join('') +
      '</div>';

    let bodyHtml = '';
    if (state.activeTab === 'quicksort') bodyHtml = renderQuicksortLab();
    else if (state.activeTab === 'heapsort') bodyHtml = renderHeapsortLab();
    else if (state.activeTab === 'avl') bodyHtml = renderAvlLab();
    else if (state.activeTab === 'graph') bodyHtml = renderGraphLab();
    else bodyHtml = renderBitsRingLab();

    containerEl.innerHTML = '<div class="view-stack">' + tabsHtml + bodyHtml + '</div>';
    if (GGI1.MOTION && typeof GGI1.MOTION.syncSegmented === 'function') {
      GGI1.MOTION.syncSegmented(containerEl);
    }
  }

  function bindEvents() {
    if (!containerEl) return;

    containerEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const ALGOS = getAlgos();

      if (action === 'lab-tab') {
        const nextTab = btn.getAttribute('data-tab');
        if (nextTab && nextTab !== state.activeTab) {
          stopPlayback();
          state.activeTab = nextTab;
          render();
        }
        return;
      }

      if (action === 'step-first' || action === 'step-prev' || action === 'step-next' || action === 'step-last' || action === 'step-reset') {
        stopPlayback();
        const info = getCurrentStepInfo();
        if (info.total <= 0) return;
        if (action === 'step-first' || action === 'step-reset') info.set(0);
        else if (action === 'step-prev') info.set(Math.max(0, info.current - 1));
        else if (action === 'step-next') info.set(Math.min(info.total - 1, info.current + 1));
        else if (action === 'step-last') info.set(info.total - 1);
        updateStepView();
        return;
      }

      if (action === 'step-play-toggle') {
        if (state.isPlaying) {
          stopPlayback();
          updateStepView();
        } else {
          startPlayback();
        }
        return;
      }

      // Quicksort actions
      if (action === 'qs-preset') {
        stopPlayback();
        const p = btn.getAttribute('data-preset');
        if (p === 'openforum') computeQuicksort(ALGOS.PRESETS.quicksortOpenForum);
        else if (p === 'kgue7') computeQuicksort(ALGOS.PRESETS.quicksortKgue7);
        else computeQuicksort(randomUniqueInts(10, 5, 95));
        render();
        return;
      }

      if (action === 'qs-jump-step') {
        stopPlayback();
        const sIdx = Number(btn.getAttribute('data-step'));
        if (!Number.isNaN(sIdx) && state.qsTrace) {
          state.qsStep = Math.max(0, Math.min(state.qsTrace.steps.length - 1, sIdx));
          updateStepView();
        }
        return;
      }

      if (action === 'qs-toggle-lomuto') {
        state.qsShowLomuto = !state.qsShowLomuto;
        render();
        return;
      }

      // Heapsort actions
      if (action === 'hs-preset') {
        stopPlayback();
        const p = btn.getAttribute('data-preset');
        if (p === 'kgue7') computeHeapsort(ALGOS.PRESETS.heapsortKgue7);
        else if (p === 'small') computeHeapsort([40, 10, 30, 20, 50, 15]);
        else computeHeapsort(randomUniqueInts(8, 10, 99));
        render();
        return;
      }

      // AVL actions
      if (action === 'avl-mode') {
        stopPlayback();
        const mode = btn.getAttribute('data-mode');
        if (mode === 'script_months') {
          computeAvl(ALGOS.PRESETS.avlMonths, 'script_months');
        } else {
          const keys = state.avlKeys.length ? state.avlKeys : ALGOS.PRESETS.avlNumbers;
          computeAvl(keys, mode);
        }
        render();
        return;
      }

      if (action === 'avl-preset') {
        stopPlayback();
        const p = btn.getAttribute('data-preset');
        if (p === 'months') {
          computeAvl(ALGOS.PRESETS.avlMonths, state.avlMode === 'bst' ? 'bst' : 'script_months');
        } else if (p === 'numbers') {
          computeAvl(ALGOS.PRESETS.avlNumbers, state.avlMode === 'bst' ? 'bst' : 'avl');
        } else if (p === 'lr') {
          computeAvl([30, 10, 20], 'avl');
        } else if (p === 'rl') {
          computeAvl([10, 30, 20], 'avl');
        }
        render();
        return;
      }

      if (action === 'bst-delete-demo') {
        stopPlayback();
        const kRaw = btn.getAttribute('data-key');
        const key = /^-?\d+$/.test(String(kRaw || '')) ? Number(kRaw) : String(kRaw || '');
        computeBstDelete(ALGOS.PRESETS.avlNumbers, key);
        render();
        return;
      }

      if (action === 'bst-delete-clear') {
        stopPlayback();
        computeAvl(state.avlKeys.length ? state.avlKeys : ALGOS.PRESETS.avlNumbers, 'bst');
        render();
        return;
      }

      // Graph actions
      if (action === 'graph-algo') {
        stopPlayback();
        const algo = btn.getAttribute('data-algo');
        if (algo) {
          state.graphAlgo = algo;
          computeGraph();
          render();
        }
        return;
      }

      // 8-Bit actions
      if (action === 'bit-toggle') {
        const bitPos = Number(btn.getAttribute('data-bit'));
        if (!Number.isNaN(bitPos) && bitPos >= 0 && bitPos <= 7) {
          const u = (state.bitVal & 0xff) ^ (1 << bitPos);
          const signed = u >= 128 ? u - 256 : u;
          state.bitVal = signed;
          state.bitInputText = String(signed);
          state.bitError = '';
          render();
        }
        return;
      }

      if (action === 'bit-preset') {
        const v = Number(btn.getAttribute('data-val'));
        if (!Number.isNaN(v)) {
          state.bitVal = v;
          state.bitInputText = String(v);
          state.bitError = '';
          render();
        }
        return;
      }

      if (action === 'bit-op') {
        const op = btn.getAttribute('data-op');
        if (op) {
          state.bitOp = op;
          render();
        }
        return;
      }

      // Ringpuffer actions
      if (action === 'ring-get') {
        state.ringOps = state.ringOps.slice(0, state.ringStep);
        state.ringOps.push({ type: 'get' });
        computeRingbuffer(true);
        render();
        return;
      }

      if (action === 'ring-demo') {
        state.ringOps = ALGOS.PRESETS.ringOpsDefault.slice();
        state.ringInputText = 'H';
        computeRingbuffer(false);
        state.ringStep = 0;
        render();
        return;
      }

      if (action === 'ring-reset') {
        state.ringOps = [];
        state.ringInputText = 'A';
        computeRingbuffer(true);
        render();
        return;
      }

      if (action === 'ring-step') {
        const delta = Number(btn.getAttribute('data-delta')) || 0;
        if (state.ringTrace) {
          state.ringStep = Math.max(0, Math.min(state.ringTrace.steps.length - 1, state.ringStep + delta));
          updateStepView();
        }
        return;
      }
    });

    containerEl.addEventListener('submit', (e) => {
      const form = e.target.closest('form[data-action]');
      if (!form) return;
      e.preventDefault();
      const action = form.getAttribute('data-action');

      if (action === 'qs-apply-form') {
        stopPlayback();
        const raw = form.elements.array ? form.elements.array.value : '';
        state.qsInput = raw;
        const parsed = parseIntegerList(raw, 2, 16);
        if (parsed.error) {
          state.qsError = parsed.error;
          render();
          return;
        }
        computeQuicksort(parsed.values);
        render();
        return;
      }

      if (action === 'hs-apply-form') {
        stopPlayback();
        const raw = form.elements.array ? form.elements.array.value : '';
        state.hsInput = raw;
        const parsed = parseIntegerList(raw, 2, 15);
        if (parsed.error) {
          state.hsError = parsed.error;
          render();
          return;
        }
        computeHeapsort(parsed.values);
        render();
        return;
      }

      if (action === 'avl-apply-form') {
        stopPlayback();
        const raw = form.elements.keys ? form.elements.keys.value : '';
        state.avlInput = raw;
        const parsed = parseTreeKeys(raw);
        if (parsed.error) {
          state.avlError = parsed.error;
          render();
          return;
        }
        const targetMode = state.avlMode === 'script_months' ? 'avl' : state.avlMode;
        computeAvl(parsed.values, targetMode);
        render();
        return;
      }

      if (action === 'bst-delete-form') {
        stopPlayback();
        const raw = form.elements.deleteKey ? form.elements.deleteKey.value.trim() : '';
        if (!raw) {
          state.avlError = 'Bitte gib einen zu löschenden Schlüssel ein.';
          render();
          return;
        }
        const keys = state.avlKeys.length ? state.avlKeys : ALGOS.PRESETS.avlNumbers;
        const allNum = keys.every((k) => typeof k === 'number');
        const delKey = allNum && /^-?\d+$/.test(raw) ? Number(raw) : raw;
        computeBstDelete(keys, delKey);
        render();
        return;
      }

      if (action === 'bit-apply-form') {
        const raw = form.elements.val ? form.elements.val.value : '';
        state.bitInputText = raw;
        const parsed = parseByteValue(raw);
        if (parsed.error) {
          state.bitError = parsed.error;
          render();
          return;
        }
        state.bitVal = parsed.value;
        state.bitError = '';
        render();
        return;
      }

      if (action === 'bit-b-form') {
        const raw = form.elements.valB ? form.elements.valB.value : '';
        state.bitValBText = raw;
        const parsed = parseByteValue(raw);
        if (parsed.error) {
          state.bitError = 'Maske B: ' + parsed.error;
          render();
          return;
        }
        state.bitValB = parsed.value & 0xff;
        state.bitError = '';
        render();
        return;
      }

      if (action === 'ring-put-form') {
        const raw = form.elements.val ? form.elements.val.value.trim() : '';
        const val = raw || state.ringNextVal || 'A';
        state.ringOps = state.ringOps.slice(0, state.ringStep);
        state.ringOps.push({ type: 'put', value: val });
        state.ringNextVal = advanceNextRingLabel(val);
        state.ringInputText = state.ringNextVal;
        computeRingbuffer(true);
        render();
      }
    });

    containerEl.addEventListener('change', (e) => {
      const el = e.target.closest('[data-action]');
      if (!el) return;
      const action = el.getAttribute('data-action');

      if (action === 'step-speed') {
        const ms = Number(el.value);
        if (!Number.isNaN(ms) && ms >= 100) {
          state.speedMs = ms;
          if (state.isPlaying) {
            startPlayback();
          }
        }
        return;
      }

      if (action === 'graph-preset') {
        stopPlayback();
        if (el.value === 'custom' && state.graphCustom) {
          state.graphPresetKey = 'custom';
        } else {
          state.graphPresetKey = el.value === 'directed' ? 'directed' : 'default';
        }
        const g = getActiveGraph();
        state.graphStartNode = g.nodes[0] ? g.nodes[0].id : 'A';
        computeGraph();
        render();
        return;
      }

      if (action === 'graph-start') {
        stopPlayback();
        state.graphStartNode = el.value;
        computeGraph();
        render();
        return;
      }

      if (action === 'bit-shift') {
        state.bitShift = Number(el.value) || 0;
        render();
      }
    });

    containerEl.addEventListener('input', (e) => {
      const el = e.target.closest('[data-action="step-scrub"]');
      if (!el) return;
      stopPlayback();
      const idx = Number(el.value);
      const info = getCurrentStepInfo();
      if (!Number.isNaN(idx) && info.total > 0) {
        info.set(Math.max(0, Math.min(info.total - 1, idx)));
        updateStepView();
      }
    });
  }

  /* =========================================================================
   * Public API (init, render, openPreset)
   * ========================================================================= */

  function init(container) {
    containerEl = container;
    const ALGOS = getAlgos();
    if (!ALGOS) return;

    computeQuicksort(ALGOS.PRESETS.quicksortOpenForum);
    computeHeapsort(ALGOS.PRESETS.heapsortKgue7);
    computeAvl(ALGOS.PRESETS.avlMonths, 'script_months');
    computeGraph();
    state.ringOps = [];
    computeRingbuffer(true);

    bindEvents();
    render();
  }

  function openPreset(preset) {
    const ALGOS = getAlgos();
    if (!ALGOS) return;
    stopPlayback();

    const spec = typeof preset === 'string' ? { lab: preset } : Object.assign({}, preset || {});
    const lab = spec.lab || 'quicksort';
    let focusTargetId = null;

    if (lab === 'quicksort') {
      state.activeTab = 'quicksort';
      const arr = Array.isArray(spec.data)
        ? spec.data
        : spec.data && Array.isArray(spec.data.array)
          ? spec.data.array
          : spec.preset === 'quicksortKgue7'
            ? ALGOS.PRESETS.quicksortKgue7
            : ALGOS.PRESETS.quicksortOpenForum;
      computeQuicksort(arr);
      if (spec.preset === 'quicksortOpenForum' || (spec.data && spec.data.showLomuto)) {
        state.qsShowLomuto = true;
      }
    } else if (lab === 'heapsort') {
      state.activeTab = 'heapsort';
      const arr = Array.isArray(spec.data)
        ? spec.data
        : spec.data && Array.isArray(spec.data.array)
          ? spec.data.array
          : ALGOS.PRESETS.heapsortKgue7;
      computeHeapsort(arr);
    } else if (lab === 'avl' || lab === 'bst') {
      state.activeTab = 'avl';
      if (spec.preset === 'avlMonths' || (spec.data && spec.data.mode === 'script_months')) {
        const keys =
          spec.data && Array.isArray(spec.data.keys) ? spec.data.keys : ALGOS.PRESETS.avlMonths;
        computeAvl(keys, 'script_months');
      } else if (Array.isArray(spec.data)) {
        computeAvl(spec.data, lab === 'bst' ? 'bst' : 'avl');
      } else if (spec.data && Array.isArray(spec.data.keys)) {
        if (spec.data.deleteKey !== undefined) {
          computeBstDelete(spec.data.keys, spec.data.deleteKey);
        } else {
          const mode = spec.data.avl === false ? 'bst' : 'avl';
          computeAvl(spec.data.keys, mode);
        }
      } else {
        computeAvl(ALGOS.PRESETS.avlMonths, 'script_months');
      }
    } else if (lab === 'graph') {
      state.activeTab = 'graph';
      if (spec.data && spec.data.algo) {
        state.graphAlgo = spec.data.algo;
      } else {
        state.graphAlgo = 'dijkstra';
      }
      if (spec.data && spec.data.graph && Array.isArray(spec.data.graph.nodes)) {
        state.graphCustom = Object.assign(
          { label: 'Aufgaben-Graph (' + spec.data.graph.nodes.length + ' Knoten)' },
          spec.data.graph
        );
        state.graphPresetKey = 'custom';
      } else if (spec.data && spec.data.graphKey === 'directed') {
        state.graphPresetKey = 'directed';
      } else if (spec.preset === 'graphDirected') {
        state.graphPresetKey = 'directed';
      } else {
        state.graphPresetKey = 'default';
      }
      const g = getActiveGraph();
      state.graphStartNode =
        spec.data && spec.data.startNode && g.nodes.some((n) => n.id === spec.data.startNode)
          ? spec.data.startNode
          : g.nodes[0].id;
      computeGraph();
    } else if (lab === 'bits') {
      state.activeTab = 'bits_ring';
      focusTargetId = 'lab-bits-section';
      const cfg =
        spec.preset === 'signedShift' && ALGOS.PRESETS.signedShift
          ? ALGOS.PRESETS.signedShift
          : spec.data && typeof spec.data === 'object'
            ? spec.data
            : typeof spec.data === 'number'
              ? { val8: spec.data }
              : ALGOS.PRESETS.signedShift || { val8: -128, shift: 1, op: '&', valB: 0x0f };
      const v = cfg.val8 !== undefined ? cfg.val8 : cfg.val !== undefined ? cfg.val : -128;
      state.bitVal = v;
      state.bitInputText = String(v);
      state.bitShift = cfg.shift !== undefined ? cfg.shift : 1;
      state.bitOp = cfg.op || '&';
      state.bitValB = cfg.valB !== undefined ? cfg.valB : 0x0f;
      state.bitValBText = '0x' + (state.bitValB & 0xff).toString(16).toUpperCase().padStart(2, '0');
      state.bitError = '';
    } else if (lab === 'ringbuffer') {
      state.activeTab = 'bits_ring';
      focusTargetId = 'lab-ring-section';
      const ops = Array.isArray(spec.data)
        ? spec.data
        : spec.data && Array.isArray(spec.data.ops)
          ? spec.data.ops
          : ALGOS.PRESETS.ringOpsDefault;
      if (spec.data && spec.data.maxSize) {
        state.ringMax = Math.max(2, Number(spec.data.maxSize) || 6);
      } else {
        state.ringMax = 6;
      }
      state.ringOps = ops.slice();
      computeRingbuffer(true);
    }

    if (GGI1.APP && typeof GGI1.APP.navigate === 'function') {
      GGI1.APP.navigate('lab');
    }
    render();

    if (focusTargetId && typeof document !== 'undefined') {
      const target = document.getElementById(focusTargetId);
      if (target && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  GGI1.LAB = {
    init,
    render,
    openPreset,
    stopPlayback
  };
})(typeof window !== 'undefined' ? window : globalThis);
