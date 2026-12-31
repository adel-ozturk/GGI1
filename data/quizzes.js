(function (global) {
  'use strict';

  let cachedAlgos = null;

  function getAlgos() {
    if (cachedAlgos) return cachedAlgos;
    if (typeof window !== 'undefined' && window.GGI1 && window.GGI1.ALGOS) {
      cachedAlgos = window.GGI1.ALGOS;
      return cachedAlgos;
    }
    if (global && global.GGI1 && global.GGI1.ALGOS) {
      cachedAlgos = global.GGI1.ALGOS;
      return cachedAlgos;
    }
    if (typeof require === 'function') {
      cachedAlgos = require('../js/algos.js');
      return cachedAlgos;
    }
    throw new Error('GGI1.ALGOS ist nicht geladen. Bitte js/algos.js vor data/quizzes.js einbinden.');
  }

  const CATEGORIES = [
    { id: 'quicksort', moduleId: 'm3', label: 'Quicksort & Heapsort (Kap. 7)', short: 'Sortieren' },
    { id: 'binsearch_fastpow', moduleId: 'm3', label: 'Binäre Suche & fastpow (Kap. 6)', short: 'Suche & fastpow' },
    { id: 'pointers_memory', moduleId: 'm1', label: 'Zeiger, Arrays & Smart Pointer (Kap. 3–5)', short: 'Speicher & Zeiger' },
    { id: 'bits_control', moduleId: 'm1', label: 'Bit-Ops, 2er-Komplement & Präprozessor (Kap. 3)', short: 'Bits & Makros' },
    { id: 'complexity', moduleId: 'm3', label: 'O-Notation & Komplexitätsklassen (Kap. 6–7)', short: 'O-Notation' },
    { id: 'trees_linear', moduleId: 'm4', label: 'Bäume, AVL, Stacks & Ringpuffer (Kap. 8–9)', short: 'Bäume & Linear' },
    { id: 'graphs_design', moduleId: 'm4', label: 'Graphen & Algorithmenentwurf (Kap. 10–11)', short: 'Graphen & Entwurf' },
    { id: 'code_output', moduleId: 'm2', label: 'C/C++ Code-Ausgabe-Challenge (stdout)', short: 'Code-Ausgabe' },
    { id: 'c_coding', moduleId: 'm2', label: 'Teil 2: C-Lückencode & Codescape', short: 'C-Lückencode' }
  ];

  const CATEGORY_MAP = Object.create(null);
  CATEGORIES.forEach((cat) => {
    CATEGORY_MAP[cat.id] = cat;
  });

  // Topic ID mapping aligned 1:1 with data/syllabus.js (t1_1..t1_7, t2_1..t2_7, t3_1..t3_7, t4_1..t4_9)
  const TOPIC_MAP = {
    quicksort: 't3_5',
    heapsort: 't3_6',
    binsearch: 't3_3',
    fastpow: 't3_2',
    complexity_o: 't3_1',
    complexity_sort: 't3_4',
    complexity_lower: 't3_7',
    pointers: 't1_3',
    arrays_sizeof: 't2_4',
    smart_ptr: 't1_4',
    bits_2comp: 't1_2',
    bits_ops: 't1_5',
    preprocessor: 't2_3',
    control_flow: 't1_6',
    loops: 't1_7',
    scope_ref: 't2_1',
    structs_oop: 't2_6',
    struct_arrow: 't2_5',
    polymorphism: 't2_7',
    lambdas: 't2_3',
    ringbuffer: 't4_2',
    lists_stacks: 't4_1',
    trees_bst: 't4_4',
    trees_trav: 't4_3',
    trees_avl: 't4_5',
    graphs_repr: 't4_6',
    graphs_traversal: 't4_8',
    graphs_dijkstra: 't4_7',
    graphs_kruskal: 't4_8',
    algo_design: 't4_9'
  };

  // ---------------------------------------------------------------------------
  // RNG & Utility Helpers
  // ---------------------------------------------------------------------------

  let questionCounter = 0;

  function makeRng(rng) {
    if (typeof rng === 'function') return rng;
    if (typeof rng === 'number' && Number.isFinite(rng)) {
      let a = (rng >>> 0) || 0x9e3779b9;
      return function mulberry32() {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    return Math.random;
  }

  function randInt(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  function pick(rng, arr) {
    return arr[Math.floor(rng() * arr.length)];
  }

  function shuffle(rng, arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function uniqueInts(rng, count, min, max) {
    const used = new Set();
    const out = [];
    let guard = 0;
    while (out.length < count && guard < count * 40) {
      guard++;
      const v = randInt(rng, min, max);
      if (!used.has(v)) {
        used.add(v);
        out.push(v);
      }
    }
    return out;
  }

  function nextId(categoryId, tag) {
    questionCounter += 1;
    return `q_${categoryId}_${tag}_${questionCounter}`;
  }

  function buildMcQuestion(base, correctOption, distractors, rng) {
    const unique = [String(correctOption)];
    const seen = new Set(unique);
    for (let i = 0; i < distractors.length && unique.length < 4; i++) {
      const d = String(distractors[i]);
      if (!seen.has(d)) {
        seen.add(d);
        unique.push(d);
      }
    }
    const options = shuffle(rng, unique);
    const expectedIndex = options.indexOf(String(correctOption));
    return Object.assign({}, base, {
      type: 'mc',
      options,
      placeholder: 'Option wählen',
      expected: options[expectedIndex],
      expectedIndex,
      acceptedFormats: base.acceptedFormats || []
    });
  }

  function formatHex8(val) {
    return '0x' + ((val & 0xff) >>> 0).toString(16).toUpperCase().padStart(2, '0');
  }

  function formatBin8(val) {
    return ((val & 0xff) >>> 0).toString(2).padStart(8, '0');
  }

  function formatBin8Grouped(val) {
    const b = formatBin8(val);
    return b.slice(0, 4) + ' ' + b.slice(4);
  }

  function collectTreeNodes(node, out) {
    if (!node) return out;
    out.push(node);
    collectTreeNodes(node.left, out);
    collectTreeNodes(node.right, out);
    return out;
  }

  function formatGraphEdges(graph) {
    const arrow = graph.directed ? '->' : '--';
    return graph.edges
      .map((e) => `${e.u} ${arrow} ${e.v}  (Gewicht: ${e.w})`)
      .join('\n');
  }

  // ---------------------------------------------------------------------------
  // Category 1: Quicksort & Heapsort (Kap. 7) — Ground Truth via ALGOS
  // ---------------------------------------------------------------------------

  function genQuicksortPartitionK(rng) {
    const ALGOS = getAlgos();
    let arr;
    let trace;
    let lomuto;
    let usePreset = rng() < 0.25;

    if (usePreset) {
      const presets = [
        [28, 29, 79, 71, 78, 44, 60, 62, 34, 87, 16, 46],
        [22, 47, 81, 89, 79, 93, 60, 80, 71, 8, 73, 59],
        [5, 2, 8, 1, 7],
        [42, 17, 83, 29, 61, 14, 73, 38, 55]
      ];
      arr = pick(rng, presets).slice();
      trace = ALGOS.quicksortTrace(arr);
      lomuto = ALGOS.lomutoComparison(arr);
    } else {
      // Search for a clean random array with >= 3 partition calls (preferably diverging from Lomuto)
      let best = null;
      for (let attempt = 0; attempt < 15; attempt++) {
        const len = randInt(rng, 7, 10);
        const cand = uniqueInts(rng, len, 10, 95);
        const tr = ALGOS.quicksortTrace(cand);
        const lom = ALGOS.lomutoComparison(cand);
        if (tr.partitionCalls.length >= 3) {
          const differs =
            lom.partitionCalls.length >= 3 &&
            (tr.partitionCalls[1].returnedK !== lom.partitionCalls[1].returnedK ||
              tr.partitionCalls[2].returnedK !== lom.partitionCalls[2].returnedK);
          best = { arr: cand, trace: tr, lomuto: lom };
          if (differs) break;
        }
      }
      if (!best) {
        arr = [28, 29, 79, 71, 78, 44, 60, 62, 34, 87, 16, 46];
        trace = ALGOS.quicksortTrace(arr);
        lomuto = ALGOS.lomutoComparison(arr);
      } else {
        arr = best.arr;
        trace = best.trace;
        lomuto = best.lomuto;
      }
    }

    const maxCall = Math.min(3, trace.partitionCalls.length);
    const targetCall = maxCall >= 3 ? (rng() < 0.7 ? 3 : 2) : maxCall;
    const callInfo = trace.partitionCalls[targetCall - 1];
    const kSeq = trace.partitionCalls
      .slice(0, targetCall)
      .map((c) => `Aufruf ${c.callNo}: partition(l=${c.l}, r=${c.r}, Pivot=${c.pivotVal}) → k = ${c.returnedK}, Feld = [${c.arrayAfter.join(', ')}]`)
      .join('\n');

    let lomutoNote = '';
    if (lomuto && lomuto.partitionCalls && lomuto.partitionCalls.length >= targetCall) {
      const lomK = lomuto.partitionCalls.slice(0, targetCall).map((c) => c.returnedK).join(', ');
      const rwthK = trace.partitionCalls.slice(0, targetCall).map((c) => c.returnedK).join(', ');
      if (lomK !== rwthK) {
        lomutoNote = `\nAchtung Prüfungsfalle: Lomuto liefert hier k = ${lomK} statt RWTH-Skript k = ${rwthK}!`;
      }
    }

    return {
      id: nextId('quicksort', 'qs_k'),
      categoryId: 'quicksort',
      moduleId: 'm3',
      topicId: TOPIC_MAP.quicksort,
      title: `Quicksort (Kap. 7.2): Rückgabewert k nach ${targetCall}. partition`,
      type: 'number',
      prompt: `Auf das 0-indizierte Feld A wird Quicksort exakt nach Skript Kap. 7.2 (Hoare/Sedgewick, Pivot = A[r], i von links, j von r-1, linke Teilfolge quick_sort(A, l, k-1) zuerst) angewendet. Welchen Wert k gibt der ${targetCall}. Aufruf von partition zurück?`,
      code: `Index: ${arr.map((_, idx) => String(idx).padStart(2, ' ')).join(' ')}\nA    : ${arr.map((v) => String(v).padStart(2, ' ')).join(' ')}`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(callInfo.returnedK),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `Spur nach Skript Kap. 7.2 (Pivot = A[r], i++ solange A[i] <= v && i < r, j-- solange A[j] >= v && j >= l):\n${kSeq}\nGesuchter Wert nach dem ${targetCall}. Aufruf: k = ${callInfo.returnedK}.${lomutoNote}`,
      scriptRef: 'Skript Kap. 7.2 · S. 208–211 (OpenForum)',
      points: 5,
      labPreset: { lab: 'quicksort', data: { array: arr } }
    };
  }

  function genQuicksortArrayAfterFirst(rng) {
    const ALGOS = getAlgos();
    const len = randInt(rng, 6, 7);
    const arr = uniqueInts(rng, len, 10, 90);
    const trace = ALGOS.quicksortTrace(arr);
    const first = trace.partitionCalls[0];
    const expectedStr = first.arrayAfter.join(', ');

    return {
      id: nextId('quicksort', 'qs_arr1'),
      categoryId: 'quicksort',
      moduleId: 'm3',
      topicId: TOPIC_MAP.quicksort,
      title: 'Quicksort (Kap. 7.2): Feld nach 1. partition-Aufruf',
      type: 'text',
      prompt: `Führe exakt einen Aufruf von partition(A, 0, ${len - 1}) nach Skript Kap. 7.2 (Pivot = A[${len - 1}] = ${first.pivotVal}) auf dem Feld A aus. Wie lautet das Feld A direkt nach dem abschließenden Pivot-Tausch exchange(&A[i], &A[k])?`,
      code: `A = [${arr.join(', ')}]`,
      options: null,
      placeholder: 'Werte mit Komma oder Leerzeichen',
      expected: expectedStr,
      expectedIndex: null,
      acceptedFormats: [first.arrayAfter.join(' ')],
      explanation: `Pivot ist A[${len - 1}] = ${first.pivotVal}. i startet bei 0, j startet bei ${len - 2}. Nach dem Kreuzen von i und j wird A[i] mit dem Pivot A[${len - 1}] getauscht → Pivot landet auf k = ${first.returnedK}.\nFeld nach 1. partition: [${expectedStr}].`,
      scriptRef: 'Skript Kap. 7.2 · S. 208–211',
      points: 4,
      labPreset: { lab: 'quicksort', data: { array: arr } }
    };
  }

  function genQuicksortVsLomutoMc(rng) {
    const ALGOS = getAlgos();
    let arr = [28, 29, 79, 71, 78, 44, 60, 62, 34, 87, 16, 46];
    let trace = ALGOS.quicksortTrace(arr);
    let lomuto = ALGOS.lomutoComparison(arr);

    if (rng() > 0.35) {
      for (let attempt = 0; attempt < 20; attempt++) {
        const cand = uniqueInts(rng, randInt(rng, 8, 10), 11, 95);
        const tr = ALGOS.quicksortTrace(cand);
        const lom = ALGOS.lomutoComparison(cand);
        if (tr.partitionCalls.length >= 3 && lom.partitionCalls.length >= 3) {
          const rwthSeq = tr.partitionCalls.slice(0, 3).map((c) => c.returnedK).join(', ');
          const lomSeq = lom.partitionCalls.slice(0, 3).map((c) => c.returnedK).join(', ');
          if (rwthSeq !== lomSeq) {
            arr = cand;
            trace = tr;
            lomuto = lom;
            break;
          }
        }
      }
    }

    const k1 = trace.partitionCalls[0].returnedK;
    const k2 = trace.partitionCalls[1].returnedK;
    const k3 = trace.partitionCalls[2].returnedK;
    const correct = `${k1}, ${k2}, ${k3}`;
    const lomSeq = lomuto.partitionCalls.slice(0, 3).map((c) => c.returnedK).join(', ');

    const distractors = [
      lomSeq,
      `${k1}, ${Math.max(0, k2 - 1)}, ${Math.max(0, k3 - 1)}`,
      `${Math.min(arr.length - 1, k1 + 1)}, ${k2}, ${k3}`,
      `${Math.max(0, k1 - 1)}, ${k2}, ${k3}`,
      `${k1}, ${k3}, ${k2}`,
      `${k1}, ${k2}, ${k3 === 0 ? 1 : k3 - 1}`,
      `${k1}, ${k2 === 0 ? 1 : k2 - 1}, ${k3}`,
      `${k1}, ${Math.max(0, k1 - 1)}, ${Math.max(0, k1 - 2)}`
    ];

    return buildMcQuestion(
      {
        id: nextId('quicksort', 'qs_seq_mc'),
        categoryId: 'quicksort',
        moduleId: 'm3',
        topicId: TOPIC_MAP.quicksort,
        title: 'Quicksort (Kap. 7.2): Folge der ersten 3 Pivot-Indizes k',
        prompt: `Welche Folge (k₁, k₂, k₃) liefern die ersten drei Aufrufe von partition beim RWTH-Skript-Quicksort (Kap. 7.2, Hoare/Sedgewick, linke Teilfolge zuerst) auf A?`,
        code: `A = [${arr.join(', ')}]`,
        explanation: `RWTH-Skript (Hoare/Sedgewick): k₁ = ${k1}, k₂ = ${k2}, k₃ = ${k3}.\nLomuto hätte stattdessen (${lomSeq}) geliefert, da Lomuto die linke Teilfolge anders anordnet und damit ein anderes rechtes Pivot-Element für den Folgeaufruf erzeugt.`,
        scriptRef: 'Skript Kap. 7.2 · S. 208–211 (OpenForum)',
        points: 4,
        labPreset: { lab: 'quicksort', data: { array: arr } }
      },
      correct,
      distractors,
      rng
    );
  }

  function genHeapsortBuildHeap(rng) {
    const ALGOS = getAlgos();
    const useKgue = rng() < 0.25;
    const arr = useKgue
      ? [56, 27, 22, 95, 79, 45, 45, 96]
      : uniqueInts(rng, randInt(rng, 6, 8), 11, 98);
    const trace = ALGOS.heapsortTrace(arr);
    const expectedStr = trace.heapAfterBuild.join(', ');

    return {
      id: nextId('quicksort', 'hs_build'),
      categoryId: 'quicksort',
      moduleId: 'm3',
      topicId: TOPIC_MAP.heapsort,
      title: 'Min-Heapsort (Kap. 7.3): 1-indiziertes Feld nach Heap-Aufbau',
      type: 'text',
      prompt: `Gegeben ist das 1-indizierte Feld A[1..${arr.length}] (A[0] bleibt unbenutzt). Wie lautet A[1..${arr.length}] unmittelbar nach der Heap-Aufbauphase (sink für k = floor(N/2) = ${Math.floor(arr.length / 2)} abwärts bis 1) beim Min-Heapsort nach Skript Kap. 7.3?`,
      code: `A[1..${arr.length}] = [${arr.join(', ')}]   (A[0] unbenutzt)`,
      options: null,
      placeholder: 'Werte mit Komma oder Leerzeichen',
      expected: expectedStr,
      expectedIndex: null,
      acceptedFormats: [trace.heapAfterBuild.join(' ')],
      explanation: `Beim RWTH Min-Heapsort (Skript Kap. 7.3 / KGÜ 7.P.a.2) gilt für jeden Elternknoten k: A[k] <= A[2k] und A[k] <= A[2k+1]. Nach sink(A, k, ${arr.length}) für k = ${Math.floor(arr.length / 2)}..1 ergibt sich der Min-Heap A[1..${arr.length}] = [${expectedStr}].`,
      scriptRef: 'Skript Kap. 7.3 · S. 215–226 (KGÜ 7.P.a.2)',
      points: 5,
      labPreset: { lab: 'heapsort', data: { array: arr } }
    };
  }

  function genHeapsortOrderAndExtract(rng) {
    const ALGOS = getAlgos();
    const arr = uniqueInts(rng, randInt(rng, 6, 8), 10, 99);
    const trace = ALGOS.heapsortTrace(arr);
    const pos1Based = randInt(rng, 1, arr.length);
    const expectedVal = trace.sorted[pos1Based - 1];

    return {
      id: nextId('quicksort', 'hs_sorted_pos'),
      categoryId: 'quicksort',
      moduleId: 'm3',
      topicId: TOPIC_MAP.heapsort,
      title: `Min-Heapsort (Kap. 7.3): Endposition A[${pos1Based}]`,
      type: 'number',
      prompt: `Das 1-indizierte Feld A[1..${arr.length}] (A[0] unbenutzt) wird mit dem Min-Heapsort aus Skript Kap. 7.3 vollständig sortiert (Wurzel A[1] wird wiederholt ans Ende A[end] getauscht). Welcher Wert steht am Ende an Position A[${pos1Based}]?`,
      code: `A[1..${arr.length}] = [${arr.join(', ')}]`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(expectedVal),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `Prüfungsfalle: Da Skript Kap. 7.3 einen Min-Heap nutzt und das jeweilige Minimum A[1] ans Feldende tauscht, sortiert Min-Heapsort ABSTEIGEND!\nEndergebnis A[1..${arr.length}] = [${trace.sorted.join(', ')}]. Damit gilt A[${pos1Based}] = ${expectedVal}.`,
      scriptRef: 'Skript Kap. 7.3 · S. 215–226',
      points: 4,
      labPreset: { lab: 'heapsort', data: { array: arr } }
    };
  }

  function isMinHeap1Based(arr) {
    for (let k = 1; k <= Math.floor(arr.length / 2); k++) {
      const left = 2 * k;
      const right = 2 * k + 1;
      if (left <= arr.length && arr[k - 1] > arr[left - 1]) return false;
      if (right <= arr.length && arr[k - 1] > arr[right - 1]) return false;
    }
    return true;
  }

  function isMaxHeap1Based(arr) {
    for (let k = 1; k <= Math.floor(arr.length / 2); k++) {
      const left = 2 * k;
      const right = 2 * k + 1;
      if (left <= arr.length && arr[k - 1] < arr[left - 1]) return false;
      if (right <= arr.length && arr[k - 1] < arr[right - 1]) return false;
    }
    return true;
  }

  function genHeapPropertyClassifier(rng) {
    const ALGOS = getAlgos();
    const kind = pick(rng, ['min', 'max', 'both', 'none']);
    let arr;

    if (kind === 'min') {
      if (rng() < 0.3) {
        arr = [16, 22, 38, 38, 36, 52, 67, 58, 59, 59, 43];
      } else {
        const raw = uniqueInts(rng, randInt(rng, 7, 9), 11, 95);
        arr = ALGOS.heapsortTrace(raw).heapAfterBuild.slice();
      }
    } else if (kind === 'max') {
      const raw = uniqueInts(rng, randInt(rng, 7, 9), 11, 95);
      arr = ALGOS.heapsortTrace(raw.map((v) => -v)).heapAfterBuild.map((v) => -v);
    } else if (kind === 'both') {
      const v = randInt(rng, 12, 88);
      arr = Array.from({ length: randInt(rng, 6, 8) }, () => v);
    } else {
      const raw = uniqueInts(rng, 7, 15, 92);
      arr = ALGOS.heapsortTrace(raw).heapAfterBuild.slice();
      // Deliberately violate both Min-Heap and Max-Heap invariants
      const maxVal = Math.max(...arr) + 5;
      const minVal = Math.min(...arr) - 5;
      arr[1] = maxVal; // A[2] > its children A[4], A[5] -> breaks Min-Heap
      arr[2] = minVal; // A[3] < its children A[6], A[7] -> breaks Max-Heap
    }

    const minOk = isMinHeap1Based(arr);
    const maxOk = isMaxHeap1Based(arr);
    const allOptions = [
      'Min-Heap',
      'Max-Heap',
      'Beide (Min- und Max-Heap)',
      'Kein Heap'
    ];
    const correct = minOk && maxOk
      ? 'Beide (Min- und Max-Heap)'
      : minOk
        ? 'Min-Heap'
        : maxOk
          ? 'Max-Heap'
          : 'Kein Heap';

    const distractors = allOptions.filter((opt) => opt !== correct);
    const why = minOk && maxOk
      ? 'Alle Einträge sind identisch, sodass für jeden Elternknoten k gleichzeitig A[k] <= A[2k], A[2k+1] und A[k] >= A[2k], A[2k+1] gilt.'
      : minOk
        ? 'Für jeden Elternknoten k = 1..floor(N/2) gilt A[k] <= A[2k] und A[k] <= A[2k+1] (Minimum steht an A[1]).'
        : maxOk
          ? 'Für jeden Elternknoten k = 1..floor(N/2) gilt A[k] >= A[2k] und A[k] >= A[2k+1] (Maximum steht an A[1]).'
          : 'Mindestens eine Eltern-Kind-Beziehung verletzt A[k] <= Kind (kein Min-Heap) und mindestens eine verletzt A[k] >= Kind (kein Max-Heap).';

    return buildMcQuestion(
      {
        id: nextId('quicksort', 'hs_prop'),
        categoryId: 'quicksort',
        moduleId: 'm3',
        topicId: TOPIC_MAP.heapsort,
        title: 'Heap-Eigenschaft (Kap. 7.3): 1-indiziertes Feld klassifizieren',
        prompt: `Prüfe das 1-indizierte Feld A[1..${arr.length}] (Kinder von Knoten k liegen an 2k und 2k+1). Welche Heap-Eigenschaft erfüllt A?`,
        code: `Index: ${arr.map((_, i) => String(i + 1).padStart(2, ' ')).join(' ')}\nA    : ${arr.map((v) => String(v).padStart(2, ' ')).join(' ')}`,
        explanation: `${why} Korrekte Einordnung: ${correct}.`,
        scriptRef: 'Skript Kap. 7.3 · S. 215–220',
        points: 4,
        labPreset: { lab: 'heapsort', data: { array: arr } }
      },
      correct,
      distractors,
      rng
    );
  }

  function genInsertionSortStep(rng) {
    const usePreset = rng() < 0.25;
    const arr = usePreset
      ? [36, 31, 5, 92, 6, 85]
      : uniqueInts(rng, 6, 5, 95);
    const passCount = usePreset ? 4 : randInt(rng, 2, 4);

    const work = arr.slice();
    const traceLines = [`Start: [${work.join(', ')}]`];
    for (let i = 1; i <= passCount; i++) {
      const key = work[i];
      let j = i - 1;
      while (j >= 0 && work[j] > key) {
        work[j + 1] = work[j];
        j--;
      }
      work[j + 1] = key;
      traceLines.push(`Schritt ${i} (füge ${key} ein): [${work.join(', ')}]`);
    }

    const expectedStr = work.join(', ');
    return {
      id: nextId('quicksort', 'ins_sort'),
      categoryId: 'quicksort',
      moduleId: 'm3',
      topicId: TOPIC_MAP.complexity_sort,
      title: `Insertion Sort (Kap. 7.1): Feld nach ${passCount} Schritten`,
      type: 'text',
      prompt: `Auf das Feld A wird aufsteigendes Insertion Sort angewendet (äußere Schleife i = 1..${passCount} fügt jeweils A[i] in den sortierten linken Bereich ein). Wie lautet das gesamte Feld direkt nach dem ${passCount}. Schritt?`,
      code: `A = [${arr.join(', ')}]\nGesucht: Zustand nach Schritt ${passCount} (d. h. i = 1..${passCount} abgeschlossen)`,
      options: null,
      placeholder: 'Werte mit Komma oder Leerzeichen',
      expected: expectedStr,
      expectedIndex: null,
      acceptedFormats: [work.join(' ')],
      explanation: `Insertion-Sort-Spur:\n${traceLines.join('\n')}\nFeld nach Schritt ${passCount}: [${expectedStr}].`,
      scriptRef: 'Skript Kap. 7.1 · S. 193–198',
      points: 2,
      labPreset: null
    };
  }

  function genHeapsortAfterKSteps(rng) {
    const ALGOS = getAlgos();
    const usePreset = rng() < 0.3;
    let heapArr;
    let stepK;

    if (usePreset) {
      heapArr = [47, 71, 60, 79, 93, 89, 80, 81];
      stepK = 3;
    } else {
      const raw = uniqueInts(rng, randInt(rng, 7, 8), 11, 97);
      heapArr = ALGOS.heapsortTrace(raw).heapAfterBuild.slice();
      stepK = pick(rng, [2, 3]);
    }

    const trace = ALGOS.heapsortTrace(heapArr);
    const snap = trace.extractSnapshots[stepK - 1];
    const expectedArr = snap.array;
    const expectedStr = expectedArr.join(', ');
    const stepTrace = trace.extractSnapshots
      .slice(0, stepK)
      .map((s) => `Schritt ${s.step}: [${s.array.slice(0, s.heapSize).join(', ')} | ${s.array.slice(s.heapSize).join(', ')}]`)
      .join('\n');

    return {
      id: nextId('quicksort', 'hs_after_k'),
      categoryId: 'quicksort',
      moduleId: 'm3',
      topicId: TOPIC_MAP.heapsort,
      title: `Min-Heapsort (Kap. 7.3): Feld nach ${stepK} Extraktions-Schritten`,
      type: 'text',
      prompt: `Gegeben ist ein bereits gültiger 1-indizierter Min-Heap A[1..${heapArr.length}] (A[0] unbenutzt). Führe exakt ${stepK} Extraktions-Schritte des Min-Heapsorts (jeweils exchange(A[1], A[end]) und sink(A, 1, end - 1)) aus. Wie lautet das gesamte Feld A[1..${heapArr.length}] direkt nach Schritt ${stepK}?`,
      code: `Min-Heap A[1..${heapArr.length}] = [${heapArr.join(', ')}]\nGesucht: gesamtes Feld A[1..${heapArr.length}] nach Schritt ${stepK}`,
      options: null,
      placeholder: 'Werte mit Komma oder Leerzeichen',
      expected: expectedStr,
      expectedIndex: null,
      acceptedFormats: [expectedArr.join(' ')],
      explanation: `Min-Heapsort Extraktions-Spur (Skript Kap. 7.3 — Minimum A[1] wandert nach hinten, Gleichstand bei Kindern wählt rechts):\n${stepTrace}\nGesamtes Feld nach Schritt ${stepK}: [${expectedStr}].`,
      scriptRef: 'Skript Kap. 7.3 · S. 215–226 (Probeklausur G1)',
      points: 4,
      labPreset: { lab: 'heapsort', data: { array: heapArr } }
    };
  }

  function genCountingSortQuestion(rng) {
    const samples = [
      { letters: ['a', 'b', 'a', 'c', 'a', 'e', 'f', 'a'], m: 6 },
      { letters: ['c', 'a', 'd', 'a', 'b', 'c', 'a'], m: 4 },
      { letters: ['b', 'e', 'a', 'b', 'd', 'a', 'b'], m: 5 }
    ];
    const s = pick(rng, samples);
    const counts = Array(s.m + 1).fill(0);
    s.letters.forEach((ch) => {
      const idx = ch.charCodeAt(0) - 97 + 1;
      if (idx >= 1 && idx <= s.m) counts[idx]++;
    });
    const prefix = counts.slice();
    for (let i = 1; i < prefix.length; i++) prefix[i] += prefix[i - 1];
    const askPrefix = rng() < 0.55;

    if (askPrefix) {
      const targetIdx = randInt(rng, 2, s.m - 1);
      const targetChar = String.fromCharCode(97 + targetIdx - 1);
      return {
        id: nextId('quicksort', 'counting_sort'),
        categoryId: 'quicksort',
        moduleId: 'm3',
        topicId: TOPIC_MAP.complexity_lower,
        title: `Counting Sort (Schlüsselindiziertes Zählen): Präfixsumme C[${targetIdx}]`,
        type: 'number',
        prompt: `Beim schlüsselindizierten Zählen (Counting Sort) werden die Zeichen A = {'${s.letters.join("', '")}'} zuerst über C[A[i] - 'a' + 1]++ gezählt und danach per for (i = 1; i <= ${s.m}; i++) C[i] += C[i - 1]; aufsummiert. Welchen Wert besitzt C[${targetIdx}] (Startposition im Zielarray B für den auf '${targetChar}' folgenden Schlüssel)?`,
        code: `A = {'${s.letters.join("', '")}'}   (m = ${s.m})\n// 1. Zählen: C[A[i] - 'a' + 1]++\n// 2. Präfixsumme: C[i] += C[i - 1]`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(prefix[targetIdx]),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Häufigkeiten vor Aufsummierung: C[0..${s.m}] = [${counts.join(', ')}].\nPräfixsummen nach C[i] += C[i - 1]: C[0..${s.m}] = [${prefix.join(', ')}].\nDamit gilt C[${targetIdx}] = ${prefix[targetIdx]} (Laufzeit O(n + m), stabil, nicht vergleichsbasiert).`,
        scriptRef: 'Skript Kap. 7.3 · S. 227–228 (Zusatz Counting Sort)',
        points: 3,
        labPreset: null
      };
    }

    return buildMcQuestion(
      {
        id: nextId('quicksort', 'counting_sort_mc'),
        categoryId: 'quicksort',
        moduleId: 'm3',
        topicId: TOPIC_MAP.complexity_lower,
        title: 'Counting Sort: Laufzeit & Voraussetzungen',
        prompt: 'Wann ist schlüsselindiziertes Zählen (Counting Sort) für n Elemente mit m möglichen Schlüsselwerten effizienter als vergleichsbasierte O(n log n)-Verfahren?',
        code: `Laufzeit: O(n + m),   Speicher: O(n + m)`,
        explanation: 'Counting Sort arbeitet nicht vergleichsbasiert in O(n + m) und ist stabil, lohnt sich aber nur bei kleinem, bekanntem diskreten Schlüsselbereich m (z. B. Postleitzahlen oder Buchstaben). Für 20-stellige Namen (m ≈ 26²⁰) ist m viel zu groß.',
        scriptRef: 'Skript Kap. 7.3 · S. 227–228 (Zusatz Counting Sort)',
        points: 2,
        labPreset: null
      },
      'Wenn der diskrete Schlüsselbereich m klein bzw. O(n) ist (z. B. Buchstaben oder kleine Ganzzahlen)',
      [
        'Für beliebige Gleitkommazahlen (double) ohne Kenntnis des Wertebereichs',
        'Immer, weil Counting Sort in-place mit O(1) Zusatzspeicher läuft',
        'Nur wenn die Eingabe bereits vollständig sortiert vorliegt'
      ],
      rng
    );
  }

  function genSelectionSortStep(rng) {
    const usePreset = rng() < 0.25;
    const arr = usePreset ? [5, 2, 8, 1, 7] : uniqueInts(rng, 6, 5, 95);
    const passCount = usePreset ? 2 : randInt(rng, 2, 3);
    const work = arr.slice();
    const traceLines = [`Start: [${work.join(', ')}]`];
    for (let i = 0; i < passCount; i++) {
      let minIdx = i;
      for (let j = i + 1; j < work.length; j++) {
        if (work[j] < work[minIdx]) minIdx = j;
      }
      const tmp = work[i];
      work[i] = work[minIdx];
      work[minIdx] = tmp;
      traceLines.push(`Durchlauf i=${i} (Min=${work[i]} an Position ${i}): [${work.join(', ')}]`);
    }
    const expectedStr = work.join(', ');
    return {
      id: nextId('quicksort', 'sel_sort'),
      categoryId: 'quicksort',
      moduleId: 'm3',
      topicId: TOPIC_MAP.complexity_sort,
      title: `Selection Sort (Kap. 7.1): Feld nach ${passCount} Durchläufen`,
      type: 'text',
      prompt: `Auf das Feld A wird Selection Sort exakt nach Skript Kap. 7.1 (in Durchlauf i = 0..${passCount - 1} jeweils Minimum in A[i..r] suchen und mit A[i] tauschen) angewendet. Wie lautet das gesamte Feld nach ${passCount} äußeren Durchläufen?`,
      code: `A = [${arr.join(', ')}]\nGesucht: Zustand nach ${passCount} äußeren Durchläufen (i = 0..${passCount - 1})`,
      options: null,
      placeholder: 'Werte mit Komma oder Leerzeichen',
      expected: expectedStr,
      expectedIndex: null,
      acceptedFormats: [work.join(' ')],
      explanation: `Selection-Sort-Spur (Kap. 7.1):\n${traceLines.join('\n')}\nFeld nach ${passCount} Durchläufen: [${expectedStr}].`,
      scriptRef: 'Skript Kap. 7.1 · S. 192–195 (KGÜ 7.P.a)',
      points: 3,
      labPreset: null
    };
  }

  function genBubbleSortStep(rng) {
    const usePreset = rng() < 0.25;
    const arr = usePreset ? [5, 2, 8, 1, 7] : uniqueInts(rng, 6, 5, 95);
    const passCount = randInt(rng, 1, 2);
    const work = arr.slice();
    const traceLines = [`Start: [${work.join(', ')}]`];
    // Exact BubbleSort_ausSkript.c: for (i = 0; i < passCount; i++) for (j = r; j > i; j--) if (A[j-1] > A[j]) swap
    for (let i = 0; i < passCount; i++) {
      for (let j = work.length - 1; j > i; j--) {
        if (work[j - 1] > work[j]) {
          const tmp = work[j - 1];
          work[j - 1] = work[j];
          work[j] = tmp;
        }
      }
      traceLines.push(`Durchlauf i=${i} (j von ${work.length - 1} nach ${i + 1}): [${work.join(', ')}]`);
    }
    const expectedStr = work.join(', ');
    return {
      id: nextId('quicksort', 'bub_sort'),
      categoryId: 'quicksort',
      moduleId: 'm3',
      topicId: TOPIC_MAP.complexity_sort,
      title: `Bubble Sort (Kap. 7.1): Feld nach ${passCount} äußeren Durchläufen`,
      type: 'text',
      prompt: `Auf das Feld A wird Bubble Sort exakt nach Skript Kap. 7.1 angewendet (innere Schleife j läuft von r = ${arr.length - 1} rückwärts bis i + 1; bei A[j-1] > A[j] tauschen — das kleinste Element blubbert nach links!). Wie lautet das Feld nach ${passCount} äußeren Durchläufen (i = 0..${passCount - 1})?`,
      code: `A = [${arr.join(', ')}]\nfor (i = 0; i < ${passCount}; i++) for (j = ${arr.length - 1}; j > i; j--) if (A[j-1] > A[j]) swap(A[j-1], A[j]);`,
      options: null,
      placeholder: 'Werte mit Komma oder Leerzeichen',
      expected: expectedStr,
      expectedIndex: null,
      acceptedFormats: [work.join(' ')],
      explanation: `Bubble-Sort-Spur nach Skript (j läuft rückwärts → kleinstes Element landet links an A[i]):\n${traceLines.join('\n')}\nFeld nach ${passCount} Durchläufen: [${expectedStr}].`,
      scriptRef: 'Skript Kap. 7.1 · S. 200–204 (KGÜ 7.P.a)',
      points: 3,
      labPreset: null
    };
  }

  function genStringSortPointerMc(rng) {
    return buildMcQuestion(
      {
        id: nextId('quicksort', 'str_sort_ptr'),
        categoryId: 'quicksort',
        moduleId: 'm3',
        topicId: TOPIC_MAP.complexity_sort,
        title: 'String-Sortierung (Verständnisfragen): `char *sortiert[]` statt `strcpy`',
        prompt: 'Ein Wörterbuch liegt als 2D-Array `char wort[50][25]` vor. Beim direkten Bubble-Sort werden pro Vertauschung dreimal ganze Strings per `strcpy` kopiert. Wie beschleunigt man den Tausch ohne den Sortieralgorithmus zu wechseln?',
        code: 'char wort[50][25];\nchar *sortiert[50]; // zeigt auf wort[0..49]',
        explanation: 'Ein zusätzliches 1D-Zeiger-Array `char *sortiert[50]` verweist auf die Zeilen von `wort`. Beim Sortieren werden in O(1) nur noch Zeiger (`char *tmp = s[j-1]; s[j-1] = s[j]; s[j] = tmp;`) getauscht, während die Zeichenketten im 2D-Array unverändert stehen bleiben.',
        scriptRef: 'Skript Kap. 5.1 & 7.1 (Verständnisfragen S. 17–20)',
        points: 2,
        labPreset: null
      },
      'Ein 1D-Zeiger-Array `char *sortiert[]` auf die Zeilen legen und beim Sortieren nur Zeiger statt kompletter Strings per `strcpy` tauschen',
      [
        'Alle Strings in einem einzigen `char`-Array ohne Nullterminator aneinanderhängen',
        '`strcpy` durch `strcmp` ersetzen, weil `strcmp` Strings direkt vertauscht',
        'Die Zeilenlänge `25` auf `100` erhöhen, damit jeder Swap in O(1) läuft'
      ],
      rng
    );
  }

  function generateQuicksortCategory(rng, forcedSub) {
    const fns = [
      genQuicksortPartitionK,
      genQuicksortArrayAfterFirst,
      genQuicksortVsLomutoMc,
      genHeapsortBuildHeap,
      genHeapsortAfterKSteps,
      genHeapsortOrderAndExtract,
      genHeapPropertyClassifier,
      genInsertionSortStep,
      genSelectionSortStep,
      genBubbleSortStep,
      genStringSortPointerMc,
      genCountingSortQuestion
    ];
    if (forcedSub === 'qs') return pick(rng, fns.slice(0, 3))(rng);
    if (forcedSub === 'hs') return pick(rng, fns.slice(3, 7))(rng);
    return pick(rng, fns)(rng);
  }

  // ---------------------------------------------------------------------------
  // Category 2: Binäre Suche & fastpow (Kap. 6) — Ground Truth via ALGOS
  // ---------------------------------------------------------------------------

  function genBinsearchComparisons(rng) {
    const ALGOS = getAlgos();
    const useKgue = rng() < 0.25;
    const arr = useKgue
      ? [2, 5, 9, 18, 23, 34, 36, 99]
      : uniqueInts(rng, randInt(rng, 8, 12), 2, 95).sort((a, b) => a - b);

    const searchMissing = rng() < 0.35;
    let key;
    if (searchMissing) {
      key = pick(rng, [1, arr[0] - 1, arr[arr.length - 1] + 3, Math.floor((arr[2] + arr[3]) / 2)]);
      if (arr.includes(key)) key = arr[arr.length - 1] + 5;
    } else {
      key = pick(rng, arr);
    }

    const res = ALGOS.binsearchTrace(arr, key);
    const traceStr = res.steps
      .map((s, idx) => `Schritt ${idx + 1}: l=${s.l}, r=${s.r} → k = floor((${s.l}+${s.r})/2) = ${s.k}, A[${s.k}] = ${s.midVal}`)
      .join('\n');

    return {
      id: nextId('binsearch_fastpow', 'bs_cmp'),
      categoryId: 'binsearch_fastpow',
      moduleId: 'm3',
      topicId: TOPIC_MAP.binsearch,
      title: 'Binäre Suche (KGÜ 6.P.c): Anzahl Schleifendurchläufe',
      type: 'number',
      prompt: `Gegeben ist das sortierte 0-indizierte Feld A (Länge ${arr.length}). Wie viele Schleifendurchläufe (= Vergleiche zaehler) führt binaersuch aus KGÜ 6.P.c (k = (l + r) / 2 ganzzahlig) für gesucht = ${key} aus?`,
      code: `Index: ${arr.map((_, i) => String(i).padStart(2, ' ')).join(' ')}\nA    : ${arr.map((v) => String(v).padStart(2, ' ')).join(' ')}\ngesucht = ${key}`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(res.comparisons),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `${traceStr}\nErgebnis: ${res.foundIndex >= 0 ? `gefunden an Index ${res.foundIndex}` : 'nicht gefunden (Rückgabe -1)'} nach genau ${res.comparisons} Durchläufen.`,
      scriptRef: 'Skript Kap. 6.4 · S. 180–188 (KGÜ 6.P.c)',
      points: 4,
      labPreset: null
    };
  }

  function genBinsearchMidSequence(rng) {
    const ALGOS = getAlgos();
    const arr = uniqueInts(rng, randInt(rng, 9, 13), 3, 98).sort((a, b) => a - b);
    // Pick a key that yields at least 3 midpoint inspections
    let key = arr[arr.length - 1];
    let res = ALGOS.binsearchTrace(arr, key);
    for (let i = 0; i < 12; i++) {
      const cand = rng() < 0.4 ? arr[arr.length - 1] + 2 : pick(rng, arr);
      const r = ALGOS.binsearchTrace(arr, cand);
      if (r.steps.length >= 3) {
        key = cand;
        res = r;
        break;
      }
    }
    const ks = res.steps.map((s) => s.k);
    const expectedStr = ks.join(', ');

    return {
      id: nextId('binsearch_fastpow', 'bs_mid'),
      categoryId: 'binsearch_fastpow',
      moduleId: 'm3',
      topicId: TOPIC_MAP.binsearch,
      title: 'Binäre Suche: Folge der geprüften Mitten-Indizes k',
      type: 'text',
      prompt: `Gib die exakte Folge der geprüften Mitten-Indizes k = (l + r) / 2 bei der binären Suche nach gesucht = ${key} in A (0-indiziert, Länge ${arr.length}) an.`,
      code: `Index: ${arr.map((_, i) => String(i).padStart(2, ' ')).join(' ')}\nA    : ${arr.map((v) => String(v).padStart(2, ' ')).join(' ')}\ngesucht = ${key}`,
      options: null,
      placeholder: 'Werte mit Komma oder Leerzeichen',
      expected: expectedStr,
      expectedIndex: null,
      acceptedFormats: [ks.join(' ')],
      explanation: res.steps
        .map((s, idx) => `${idx + 1}. [l=${s.l}, r=${s.r}] → k=${s.k} (A[${s.k}]=${s.midVal})`)
        .join(' | ') + `\nGesuchte Indexfolge: ${expectedStr}.`,
      scriptRef: 'Skript Kap. 6.4 · S. 180–188 (KGÜ 6.P.c)',
      points: 4,
      labPreset: null
    };
  }

  function genFastpowQuestion(rng) {
    const ALGOS = getAlgos();
    const askCalls = rng() < 0.6;
    const base = askCalls ? pick(rng, [2, 3, 5]) : pick(rng, [2, 3]);
    const exp = askCalls ? randInt(rng, 7, 19) : (base === 2 ? randInt(rng, 6, 11) : randInt(rng, 4, 7));
    const res = ALGOS.fastpowTrace(base, exp);
    const codeSnippet = res.codeLines.join('\n');

    if (askCalls) {
      const calls = typeof res.callCount === 'number' ? res.callCount : res.steps.length;
      return {
        id: nextId('binsearch_fastpow', 'fp_calls'),
        categoryId: 'binsearch_fastpow',
        moduleId: 'm3',
        topicId: TOPIC_MAP.fastpow,
        title: `fastpow(${base}, ${exp}): Anzahl Funktionsaufrufe`,
        type: 'number',
        prompt: `Betrachte die gezeigte rekursive Implementierung von fastpow nach Skript S. 178 / KGÜ 6.N.d. Wie viele Aufrufe von fastpow werden für fastpow(${base}, ${exp}) insgesamt (inklusive des Initialaufrufs) ausgeführt?`,
        code: codeSnippet,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(calls),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Für fastpow(${base}, ${exp}) halbiert jeder gerade Exponent e das Problem in O(log e). Laut exaktem Aufruf-Trace entstehen insgesamt ${calls} Aufrufe von fastpow (Ergebnis: ${res.value}).`,
        scriptRef: 'Skript Kap. 6.3 · S. 175–179 (KGÜ 6.N.d)',
        points: 4,
        labPreset: null
      };
    }

    return {
      id: nextId('binsearch_fastpow', 'fp_val'),
      categoryId: 'binsearch_fastpow',
      moduleId: 'm3',
      topicId: TOPIC_MAP.fastpow,
      title: `fastpow(${base}, ${exp}): Ergebnis & Laufzeitklasse`,
      type: 'number',
      prompt: `Welchen ganzzahligen Wert liefert fastpow(${base}, ${exp}) (Exponentiation by Squaring, Skript S. 178)?`,
      code: `fastpow(${base}, ${exp})`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(res.value),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `${base}^${exp} = ${res.value}. Durch fortgesetztes Quadrieren benötigt fastpow lediglich ${res.callCount || res.steps.length} Aufrufe statt ${exp} Multiplikationen → O(log e).`,
      scriptRef: 'Skript Kap. 6.3 · S. 175–179 (KGÜ 6.N.d)',
      points: 3,
      labPreset: null
    };
  }

  function genBinsearchWorstCaseMc(rng) {
    const ALGOS = getAlgos();
    const n = pick(rng, [16, 32, 64, 128, 256, 512, 1024]);
    const sorted = Array.from({ length: n }, (_, i) => i * 2 + 2);
    // Worst case in binaersuch: missing key larger than all elements (goes right every step)
    const res = ALGOS.binsearchTrace(sorted, n * 2 + 99);
    const exactMax = res.comparisons; // floor(log2(n)) + 1

    return buildMcQuestion(
      {
        id: nextId('binsearch_fastpow', 'bs_worst'),
        categoryId: 'binsearch_fastpow',
        moduleId: 'm3',
        topicId: TOPIC_MAP.binsearch,
        title: `Binäre Suche: Worst-Case bei N = ${n}`,
        prompt: `Ein sortiertes Feld enthält genau N = ${n} Elemente. Wie viele Schleifendurchläufe (= Vergleiche) benötigt binaersuch (Skript Kap. 6.4 / KGÜ 6.P.c) im Worst Case (gesuchter Schlüssel ist größer als alle Feldelemente)?`,
        code: `N = ${n},  while (r >= l) { zaehler++; k = (l + r) / 2; ... }`,
        explanation: `Bei jedem Durchlauf wird der Suchbereich mindestens halbiert. Für N = ${n} gilt im Worst Case (nicht vorhanden, stets rechte Hälfte): floor(log₂(${n})) + 1 = ${Math.floor(Math.log2(n))} + 1 = ${exactMax} Durchläufe.`,
        scriptRef: 'Skript Kap. 6.4 · S. 180–188',
        points: 3,
        labPreset: null
      },
      String(exactMax),
      [String(exactMax - 1), String(exactMax + 1), String(n / 2), String(exactMax + 2)],
      rng
    );
  }

  function generateBinsearchFastpowCategory(rng) {
    return pick(rng, [
      genBinsearchComparisons,
      genBinsearchMidSequence,
      genFastpowQuestion,
      genBinsearchWorstCaseMc
    ])(rng);
  }

  // ---------------------------------------------------------------------------
  // Category 3: Zeiger, Arrays & Smart Pointer (Kap. 3–5)
  // ---------------------------------------------------------------------------

  function genPointerArithmeticValue(rng) {
    const vals = uniqueInts(rng, 5, 4, 45);
    const startOff = randInt(rng, 1, 2);
    const step = randInt(rng, 1, 4 - startOff);
    const askDiff = rng() < 0.35;

    if (askDiff) {
      const idxA = randInt(rng, 0, 1);
      const idxB = randInt(rng, 3, 4);
      const diff = idxB - idxA;
      return {
        id: nextId('pointers_memory', 'ptr_diff'),
        categoryId: 'pointers_memory',
        moduleId: 'm1',
        topicId: TOPIC_MAP.pointers,
        title: 'Zeigerdifferenz (Elemente statt Bytes)',
        type: 'number',
        prompt: `Gegeben ist ein int-Feld auf einem System mit sizeof(int) == 4. Welchen Wert liefert die Zeigerdifferenz (q - p)?`,
        code: `int arr[5] = {${vals.join(', ')}};\nint *p = &arr[${idxA}];\nint *q = &arr[${idxB}];\nptrdiff_t d = q - p;`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(diff),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Zeigerarithmetik skaliert automatisch mit sizeof(T). Die Differenz q - p liefert die Anzahl der int-Elemente zwischen p und q (nicht die Byte-Differenz ${diff * 4}): ${idxB} - ${idxA} = ${diff}.`,
        scriptRef: 'Skript Kap. 3.3 · S. 59–69 (KGÜ 5)',
        points: 3,
        labPreset: null
      };
    }

    const ans = vals[startOff + step];
    return {
      id: nextId('pointers_memory', 'ptr_deref'),
      categoryId: 'pointers_memory',
      moduleId: 'm1',
      topicId: TOPIC_MAP.pointers,
      title: 'Zeigerarithmetik & Array-Zugriff',
      type: 'number',
      prompt: `Welchen Wert hat die Variable x nach Ausführung des folgenden C-Codeausschnitts?`,
      code: `int arr[5] = {${vals.join(', ')}};\nint *p = arr + ${startOff};\nint x = *(p + ${step});`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(ans),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `arr zerfällt zu &arr[0]. p zeigt auf arr[${startOff}] (= ${vals[startOff]}). *(p + ${step}) entspricht arr[${startOff} + ${step}] = arr[${startOff + step}] = ${ans}.`,
      scriptRef: 'Skript Kap. 3.3 · S. 59–69 (KGÜ 5.P.a)',
      points: 2,
      labPreset: null
    };
  }

  function genSizeofDecayMc(rng) {
    const n = pick(rng, [5, 6, 8, 10, 12]);
    const askInsideFunc = rng() < 0.6;
    const totalBytes = n * 4;

    if (askInsideFunc) {
      return buildMcQuestion(
        {
          id: nextId('pointers_memory', 'sizeof_decay'),
          categoryId: 'pointers_memory',
          moduleId: 'm1',
          topicId: TOPIC_MAP.arrays_sizeof,
          title: 'sizeof-Falle: Array als Funktionsparameter (64-Bit)',
          prompt: `Auf einem 64-Bit-System gilt sizeof(int) == 4 und sizeof(int*) == 8. Welchen Wert gibt f(a) zurück?`,
          code: `size_t f(int p[${n}]) {\n    return sizeof(p);\n}\nint main() {\n    int a[${n}] = {0};\n    /* f(a) wird aufgerufen */\n}`,
          explanation: `Prüfungsfalle Array-to-Pointer-Decay: In einer Parameterliste ist int p[${n}] identisch zu int *p. sizeof(p) liefert daher die Zeigergröße (8 Byte auf 64-Bit-Systemen), NICHT die Arraygröße ${totalBytes}!`,
          scriptRef: 'Skript Kap. 5.1 · S. 123–128',
          points: 3,
          labPreset: null
        },
        '8',
        [String(totalBytes), String(n), '4', String(n * 8), String(n * 2)],
        rng
      );
    }

    return buildMcQuestion(
      {
        id: nextId('pointers_memory', 'sizeof_arr'),
        categoryId: 'pointers_memory',
        moduleId: 'm1',
        topicId: TOPIC_MAP.arrays_sizeof,
        title: 'sizeof(arr) vs. Elementanzahl (64-Bit)',
        prompt: `Auf einem 64-Bit-System gilt sizeof(int) == 4 und sizeof(int*) == 8. Welchen Wert hat sizeof(a) direkt im selben Scope wie int a[${n}]?`,
        code: `int a[${n}] = {0};\nsize_t bytes = sizeof(a);`,
        explanation: `Direkt im Scope der Array-Deklaration zerfällt a bei sizeof(a) NICHT zum Zeiger: sizeof(a) = ${n} * sizeof(int) = ${n} * 4 = ${totalBytes} Byte.`,
        scriptRef: 'Skript Kap. 5.1 · S. 123–128',
        points: 2,
        labPreset: null
      },
      String(totalBytes),
      ['8', String(n), '4', String(n * 8), String(n * 2)],
      rng
    );
  }

  function genPointerDeclTrapMc(rng) {
    const bank = [
      {
        tag: 'decl_pq',
        title: 'Zeiger-Deklarationsfalle: int* p, q;',
        prompt: 'Welche Datentypen haben p und q nach der C/C++-Deklaration unten?',
        code: 'int* p, q;',
        correct: 'p ist ein Zeiger auf int (int*), q ist ein normaler int',
        distractors: [
          'Sowohl p als auch q sind Zeiger auf int (int*)',
          'p ist ein normaler int, q ist ein Zeiger auf int (int*)',
          'Die Zeile erzeugt immer einen Compilerfehler'
        ],
        explanation: 'Der Dereferenzierungsstern * bindet in der Deklarationsgrammatik an den Variablennamen, nicht an den Basistyp: int* p, q; bedeutet int (*p), q; — nur p ist ein Zeiger!',
        scriptRef: 'Skript Kap. 3.3 · S. 59–64'
      },
      {
        tag: 'const_ptr',
        title: 'const int* p vs. int* const p',
        prompt: 'Welche Operation ist bei der folgenden Deklaration NICHT erlaubt (Compilerfehler)?',
        code: 'int a = 1, b = 2;\nconst int* p = &a;',
        correct: '*p = 5; (Wert über p verändern)',
        distractors: [
          'p = &b; (Zeiger auf b umbiegen)',
          'int x = *p; (Wert über p lesen)',
          'a = 5; (a direkt ändern)'
        ],
        explanation: 'const int* p (Pointer to const int) verbietet das Schreiben über *p. Der Zeiger p selbst darf jedoch auf eine andere Adresse (&b) umgebogen werden, und a selbst ist nicht const.',
        scriptRef: 'Skript Kap. 3.3 · S. 62–66'
      },
      {
        tag: 'struct_arrow',
        title: 'struct-Zugriff über Zeiger: -> vs. .',
        prompt: 'Gegeben ist struct Punkt { int x; int y; }; und Punkt *p = &pt;. Welcher Ausdruck ist äquivalent zu p->x?',
        code: 'struct Punkt { int x; int y; };\nstruct Punkt pt = {3, 4};\nstruct Punkt *p = &pt;',
        correct: '(*p).x',
        distractors: [
          '*p.x',
          '&(p.x)',
          'p.*x'
        ],
        explanation: 'Der Punktoperator . hat höhere Präzedenz als *. Daher wäre *p.x gleichbedeutend mit *(p.x) (ungültig). Korrekt geklammert lautet es (*p).x — abgekürzt als p->x.',
        scriptRef: 'Skript Kap. 5.2 · S. 133–138 (KGÜ 4.P.c)'
      }
    ];
    const item = pick(rng, bank);
    return buildMcQuestion(
      {
        id: nextId('pointers_memory', item.tag),
        categoryId: 'pointers_memory',
        moduleId: 'm1',
        topicId: item.tag === 'struct_arrow' ? TOPIC_MAP.struct_arrow : TOPIC_MAP.pointers,
        title: item.title,
        prompt: item.prompt,
        code: item.code,
        explanation: item.explanation,
        scriptRef: item.scriptRef,
        points: 2,
        labPreset: null
      },
      item.correct,
      item.distractors,
      rng
    );
  }

  function genCallBySwap(rng) {
    const a0 = randInt(rng, 3, 15);
    const b0 = randInt(rng, 20, 45);
    const variant = pick(rng, ['value', 'ptr', 'mixed']);

    if (variant === 'value') {
      return {
        id: nextId('pointers_memory', 'cbv_swap'),
        categoryId: 'pointers_memory',
        moduleId: 'm1',
        topicId: TOPIC_MAP.pointers,
        title: 'Call-by-Value Falle bei swap (KGÜ 4.P.a)',
        type: 'number',
        prompt: 'Welchen Wert hat a in main() direkt nach dem Aufruf swap_bad(a, b)?',
        code: `void swap_bad(int x, int y) {\n    int tmp = x; x = y; y = tmp;\n}\nint main() {\n    int a = ${a0}, b = ${b0};\n    swap_bad(a, b);\n    /* Wert von a? */\n}`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(a0),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `swap_bad übernimmt x und y per Call-by-Value (Kopien). Der Tausch betrifft nur die lokalen Kopien — a in main() bleibt unverändert ${a0}. Für einen echten Tausch in C braucht man int *x, int *y (oder int &x, int &y in C++).`,
        scriptRef: 'Skript Kap. 4.1–4.2 · S. 104–113 (KGÜ 4.P.a)',
        points: 3,
        labPreset: null
      };
    }

    const inc = randInt(rng, 2, 7);
    const expected = variant === 'ptr' ? a0 + inc : b0;
    const code = variant === 'ptr'
      ? `void add_val(int x)  { x += ${inc}; }\nvoid add_ptr(int *p) { *p += ${inc}; }\nint main() {\n    int a = ${a0};\n    add_val(a);\n    add_ptr(&a);\n    /* Wert von a? */\n}`
      : `void swap_ptr(int *x, int *y) {\n    int tmp = *x; *x = *y; *y = tmp;\n}\nint main() {\n    int a = ${a0}, b = ${b0};\n    swap_ptr(&a, &b);\n    /* Wert von a? */\n}`;

    return {
      id: nextId('pointers_memory', `cb_${variant}`),
      categoryId: 'pointers_memory',
      moduleId: 'm1',
      topicId: TOPIC_MAP.pointers,
      title: 'Call-by-Value vs. Zeigerübergabe (KGÜ 4.P.a/b)',
      type: 'number',
      prompt: 'Welchen Wert hat die Variable a in main() am Ende des Codeausschnitts?',
      code,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(expected),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: variant === 'ptr'
        ? `add_val(a) arbeitet nur auf einer Kopie (a bleibt ${a0}). add_ptr(&a) dereferenziert die Adresse von a und erhöht a auf ${a0} + ${inc} = ${expected}.`
        : `swap_ptr(&a, &b) tauscht über dereferenzierte Zeiger die Werte von a und b direkt im Speicher. Damit erhält a den vorherigen Wert von b: ${b0}.`,
      scriptRef: 'Skript Kap. 4.2 · S. 112–114 (KGÜ 4.P.a/b)',
      points: 3,
      labPreset: null
    };
  }

  function genSmartPointerMc(rng) {
    const bank = [
      {
        tag: 'sp_unique',
        title: 'Smart Pointer: std::unique_ptr Eigentümerschaft',
        prompt: 'Warum kompiliert die Zeile `auto p2 = p1;` bei einem `std::unique_ptr<int> p1` NICHT, und wie wird der Besitz korrekt übertragen?',
        code: 'auto p1 = std::make_unique<int>(42);\n// auto p2 = p1;  // Fehler!',
        correct: 'unique_ptr erlaubt exklusive Eigentümerschaft (kein Kopierkonstruktor); Übertragung erfolgt per std::move(p1)',
        distractors: [
          'make_unique legt das Objekt auf dem Stack statt auf dem Heap an',
          'unique_ptr darf erst nach manuellem Aufruf von delete p1 kopiert werden',
          'auto kann den Typ von unique_ptr nicht deduzieren; explizite Typangabe löst das Problem'
        ],
        explanation: 'std::unique_ptr garantiert genau einen Eigentümer (deleted copy constructor). Mit `auto p2 = std::move(p1);` wird der Besitz verschoben und `p1` wird zu `nullptr`.',
        scriptRef: 'Skript Kap. 3.3 · S. 70–73'
      },
      {
        tag: 'sp_weak',
        title: 'Smart Pointer: Zyklische Referenzen & std::weak_ptr',
        prompt: 'Zwei Knoten halten jeweils einen std::shared_ptr aufeinander (Zyklus). Welches Problem tritt beim Verlassen des Scopes auf und wie wird es gelöst?',
        code: 'struct Node {\n    std::shared_ptr<Node> next;\n};',
        correct: 'Referenzzähler fallen nie auf 0 (Memory Leak); Lösung: Rückverweis als std::weak_ptr modellieren',
        distractors: [
          'Double-Free-Absturz, da beide Destruktoren denselben Speicher doppelt freigeben',
          'Compilerfehler, weil shared_ptr keine rekursiven Strukturen erlaubt',
          'Kein Problem, da der C++-Garbage-Collector Zyklen automatisch auflöst'
        ],
        explanation: 'std::shared_ptr nutzt Referenzzählung ohne Zykluserkennung. Halten sich zwei Objekte gegenseitig stark, bleibt use_count >= 1 → Speicherleck. Ein std::weak_ptr erhöht den starken Zähler nicht und bricht den Zyklus.',
        scriptRef: 'Skript Kap. 3.3 · S. 70–73'
      },
      {
        tag: 'heap_delete',
        title: 'Dynamischer Speicher: new[] vs. delete[]',
        prompt: 'Welcher Freigabeaufruf passt korrekt zu `int* arr = new int[100];` in C++?',
        code: 'int* arr = new int[100];',
        correct: 'delete[] arr;',
        distractors: [
          'delete arr;',
          'free(arr);',
          'delete arr[100];'
        ],
        explanation: 'Allokationen mit `new[]` MÜSSEN zwingend mit `delete[]` freigegeben werden. `delete arr` oder `free(arr)` führt zu undefiniertem Verhalten.',
        scriptRef: 'Skript Kap. 3.3 · S. 66–73'
      }
    ];
    const item = pick(rng, bank);
    return buildMcQuestion(
      {
        id: nextId('pointers_memory', item.tag),
        categoryId: 'pointers_memory',
        moduleId: 'm1',
        topicId: TOPIC_MAP.smart_ptr,
        title: item.title,
        prompt: item.prompt,
        code: item.code,
        explanation: item.explanation,
        scriptRef: item.scriptRef,
        points: 3,
        labPreset: null
      },
      item.correct,
      item.distractors,
      rng
    );
  }

  function genCallStackTrace(rng) {
    const scenarios = [
      {
        code:
          'void f3() { /* <-- HIER */ }\n' +
          'void f2() { f3(); }\n' +
          'void f1() { /* kurz */ }\n' +
          'void f0() { f1(); f2(); }\n' +
          'int main() { f0(); return 0; }',
        target: 'f3',
        stack: ['main', 'f0', 'f2', 'f3'],
        maxDepth: 4,
        why: 'main ruft f0 auf; f0 ruft zuerst f1 auf (f1 kehrt vollständig zurück und wird vom Stack entfernt!), danach ruft f0 -> f2 -> f3 auf.'
      },
      {
        code:
          'void fD() { /* <-- HIER */ }\n' +
          'void fC() { fD(); }\n' +
          'void fB() { /* fertig */ }\n' +
          'void fA() { fB(); fC(); }\n' +
          'int main() { fB(); fA(); return 0; }',
        target: 'fD',
        stack: ['main', 'fA', 'fC', 'fD'],
        maxDepth: 4,
        why: 'Das erste fB() in main und das fB() in fA sind bereits zurückgekehrt (Stack-Frames abgebaut). Aktiv beim Eintritt in fD: main, fA, fC, fD.'
      },
      {
        code:
          'void helper() { /* <-- HIER */ }\n' +
          'void parse()  { helper(); }\n' +
          'void init()   { }\n' +
          'int main() { init(); parse(); return 0; }',
        target: 'helper',
        stack: ['main', 'parse', 'helper'],
        maxDepth: 3,
        why: 'init() ist bereits beendet (LIFO-Pop). Während helper() läuft, liegen genau main, parse, helper auf dem Laufzeit-Stack.'
      }
    ];
    const sc = pick(rng, scenarios);
    const askDepth = rng() < 0.35;

    if (askDepth) {
      return {
        id: nextId('pointers_memory', 'call_stack_depth'),
        categoryId: 'pointers_memory',
        moduleId: 'm1',
        topicId: TOPIC_MAP.scope_ref,
        title: 'Laufzeit-Stack (Call-Stack): Maximale Stack-Tiefe',
        type: 'number',
        prompt: 'Wie viele Stack-Frames (inkl. main) liegen während der Programmausführung MAXIMAL gleichzeitig auf dem Laufzeit-Stack?',
        code: sc.code,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(sc.maxDepth),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `${sc.why} Maximale gleichzeitige Tiefe: ${sc.maxDepth} Frames (${sc.stack.join(' -> ')}).`,
        scriptRef: 'Skript Kap. 4.1 & 8.2 · S. 104–110 (Probeklausur G1)',
        points: 3,
        labPreset: null
      };
    }

    const expectedStr = sc.stack.join(', ');
    return {
      id: nextId('pointers_memory', 'call_stack'),
      categoryId: 'pointers_memory',
      moduleId: 'm1',
      topicId: TOPIC_MAP.scope_ref,
      title: `Laufzeit-Stack (Call-Stack): Aktive Frames bei ${sc.target}()`,
      type: 'text',
      prompt: `Welche Funktionen liegen von unten (main) nach oben auf dem Laufzeit-Stack, wenn die Ausführung an der Markierung in ${sc.target}() steht?`,
      code: sc.code,
      options: null,
      placeholder: 'Funktionsnamen mit Komma oder Leerzeichen',
      expected: expectedStr,
      expectedIndex: null,
      acceptedFormats: [sc.stack.join(' '), sc.stack.join(' -> ')],
      explanation: `${sc.why}\nAktiver Call-Stack (unten → oben): ${expectedStr}.`,
      scriptRef: 'Skript Kap. 4.1 & 8.2 · S. 104–110 (Probeklausur G1)',
      points: 3,
      labPreset: null
    };
  }

  function genMemoryLayoutStackHeap(rng) {
    const bank = [
      {
        tag: 'mem_segments',
        title: 'Speicherabbild (KGÜ 10.P.b): Stack vs. Heap vs. Static Storage',
        prompt: 'Gegeben sind eine globale Variable `struct list parteiList;`, eine lokale Zeigervariable `struct node *np;` in einer Funktion und der per `np = malloc(sizeof(struct node));` angeforderte Block. In welchen Speicherbereichen liegen diese drei Objekte?',
        code:
          'struct list parteiList; // global\n' +
          'void createNode() {\n' +
          '    struct node *np = malloc(sizeof(struct node));\n' +
          '}',
        correct: 'parteiList im Static Storage, der Zeiger np auf dem Stack, der malloc-Block auf dem Heap',
        distractors: [
          'parteiList auf dem Stack, np auf dem Heap, der malloc-Block im Static Storage',
          'Alle drei liegen auf dem Heap, weil struct node dynamisch erzeugt wurde',
          'parteiList und np liegen im Static Storage, nur np->next auf dem Heap'
        ],
        explanation: 'Globale und static-Variablen liegen im Static Storage. Lokale Variablen (auch Zeigervariablen selbst!) liegen im Stack-Frame der Funktion. Nur der über malloc/new reservierte Zielspeicher liegt auf dem Heap.',
        scriptRef: 'Skript Kap. 3.3 & 4.1 · KGÜ 10.V.b / 10.P.b'
      },
      {
        tag: 'mem_double_ptr',
        title: 'Speicherabbild (KGÜ 10.V.b): Doppelzeiger auf Heap-Zeiger',
        prompt: 'Im Speicherabbild liegt `a = 5` auf dem Stack, `pc` zeigt auf einen per `malloc` erzeugten Heap-`int` mit Wert `0`, und `ppc` zeigt auf die Stack-Variable `pc`. Welcher C-Code erzeugt genau dieses Speicherabbild?',
        code: 'Stack: a=5, pa=&a, pc=HeapAddr, ppc=&pc\nHeap : *pc = 0',
        correct: 'int a = 2; int *pa = &a; *pa = 5; int *pc = malloc(sizeof(int)); *pc = 0; int **ppc = &pc;',
        distractors: [
          'int a = 2; int *pa = malloc(sizeof(int)); *pa = 5; int *pc = &a; int **ppc = &pa;',
          'int a = 5; int *pc = &a; int **ppc = malloc(sizeof(int)); *ppc = pc;',
          'int a = 5; int *pa = &a; int *pc = NULL; int **ppc = &a;'
        ],
        explanation: 'Nur in der ersten Variante wird a über *pa = 5 auf dem Stack gesetzt, pc erhält einen Heap-Block von malloc mit *pc = 0, und ppc speichert die Adresse &pc des Stack-Zeigers.',
        scriptRef: 'Skript Kap. 3.3 · KGÜ 10.V.b'
      }
    ];
    const item = pick(rng, bank);
    return buildMcQuestion(
      {
        id: nextId('pointers_memory', item.tag),
        categoryId: 'pointers_memory',
        moduleId: 'm1',
        topicId: TOPIC_MAP.pointers,
        title: item.title,
        prompt: item.prompt,
        code: item.code,
        explanation: item.explanation,
        scriptRef: item.scriptRef,
        points: 3,
        labPreset: null
      },
      item.correct,
      item.distractors,
      rng
    );
  }

  function genCharArrayVsPtrTable(rng) {
    const rows = pick(rng, [3, 4, 5]);
    const cols = pick(rng, [16, 20]);
    const askSize = rng() < 0.55;

    if (askSize) {
      const expected = `${rows * cols} ${rows * 8}`;
      return {
        id: nextId('pointers_memory', 'char_table_sizeof'),
        categoryId: 'pointers_memory',
        moduleId: 'm1',
        topicId: TOPIC_MAP.arrays_sizeof,
        title: 'Stringtabellen: `char a[][N]` vs. `char *b[]` (`sizeof` auf 64-Bit)',
        type: 'text',
        prompt: `Auf einem 64-Bit-System gilt sizeof(char) == 1 und sizeof(char*) == 8. Welche zwei Byte-Größen gibt das Programm für sizeof(a) und sizeof(b) aus?`,
        code: `char a[${rows}][${cols}] = { "C", "C++", "RWTH" };\nchar *b[${rows}]     = { "C", "C++", "RWTH" };\nprintf("%zu %zu", sizeof(a), sizeof(b));`,
        options: null,
        placeholder: 'Zwei Zahlen mit Leerzeichen',
        expected,
        expectedIndex: null,
        acceptedFormats: [`${rows * cols}, ${rows * 8}`],
        explanation: `a ist ein echtes 2D-char-Array mit ${rows} × ${cols} = ${rows * cols} Bytes. b ist ein Array aus ${rows} Zeigern auf String-Literale → ${rows} × sizeof(char*) = ${rows} × 8 = ${rows * 8} Bytes.`,
        scriptRef: 'Skript Kap. 5.1 · S. 123–128 (Verständnisfragen)',
        points: 3,
        labPreset: null
      };
    }

    return buildMcQuestion(
      {
        id: nextId('pointers_memory', 'char_table_ro'),
        categoryId: 'pointers_memory',
        moduleId: 'm1',
        topicId: TOPIC_MAP.arrays_sizeof,
        title: 'Stringtabellen: Schreibzugriff & Tausch bei `char *b[]`',
        prompt: 'Gegeben sind `char a[2][20] = {"Hallo", "Welt"};` und `char *b[2] = {"Hallo", "Welt"};`. Welche Aussage ist korrekt?',
        code: 'char a[2][20] = {"Hallo", "Welt"};\nchar *b[2]    = {"Hallo", "Welt"};',
        explanation: 'a enthält schreibbare Kopien im 2D-Array; b enthält Zeiger auf Read-Only-Stringliterale (Änderung über b[0][0] = ... ist undefiniertes Verhalten!). Dafür lassen sich Einträge in b in O(1) durch Zeigertausch vertauschen, während a strcpy benötigt.',
        scriptRef: 'Skript Kap. 5.1 · S. 123–128 (Verständnisfragen)',
        points: 3,
        labPreset: null
      },
      'a[0][0] = \'h\' ist erlaubt; b[0][0] = \'h\' ist undefiniert (Read-Only-Literal), aber Zeiger b[0] und b[1] lassen sich in O(1) tauschen',
      [
        'b[0][0] = \'h\' ist erlaubt; a[0][0] = \'h\' erzeugt einen Compilerfehler',
        'sizeof(a) und sizeof(b) sind immer identisch',
        'a[0] = a[1]; tauscht die beiden Zeilen von a in O(1)'
      ],
      rng
    );
  }

  function generatePointersMemoryCategory(rng, forcedSub) {
    if (forcedSub === 'stack_mem') {
      return pick(rng, [genCallStackTrace, genMemoryLayoutStackHeap, genCharArrayVsPtrTable])(rng);
    }
    return pick(rng, [
      genPointerArithmeticValue,
      genSizeofDecayMc,
      genPointerDeclTrapMc,
      genCallBySwap,
      genSmartPointerMc,
      genCallStackTrace,
      genMemoryLayoutStackHeap,
      genCharArrayVsPtrTable
    ])(rng);
  }

  // ---------------------------------------------------------------------------
  // Category 4: Bit-Ops, 2er-Komplement & Präprozessor (Kap. 3) — via ALGOS
  // ---------------------------------------------------------------------------

  function genTwoCompInspect(rng) {
    const ALGOS = getAlgos();
    const val = -randInt(rng, 7, 118);
    const info = ALGOS.bitInspect(val, 1, '&', 0x0f);
    const binStr = info.bin || formatBin8(val);
    const grouped = binStr.length === 8 ? `${binStr.slice(0, 4)} ${binStr.slice(4)}` : binStr;

    return {
      id: nextId('bits_control', 'twocomp_dec'),
      categoryId: 'bits_control',
      moduleId: 'm1',
      topicId: TOPIC_MAP.bits_2comp,
      title: '8-Bit 2er-Komplement: Binär → signed char (Dezimal)',
      type: 'number',
      prompt: `Welchen Dezimalwert repräsentiert das 8-Bit-Muster ${grouped}₂ (Hex: ${info.hex}) im 2er-Komplement (signed char)?`,
      code: `Bitmuster (8 Bit): ${grouped}  (= ${info.hex}, unsigned = ${info.unsigned})`,
      options: null,
      placeholder: 'Zahl eingeben (ggf. mit Minus)',
      expected: String(info.signed),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `Das höchstwertige Bit (Bit 7) ist 1 → negativer Wert. Im 8-Bit 2er-Komplement gilt: signed = unsigned − 256 = ${info.unsigned} − 256 = ${info.signed} (2er-Komplement-Negation ~x + 1 ergibt ${info.twosComplement.signed}).`,
      scriptRef: 'Skript Kap. 3.1–3.2 · S. 47–58',
      points: 3,
      labPreset: { lab: 'bits', data: { val, shift: 1, op: '&', valB: 0x0f } }
    };
  }

  function genBitShiftTrap(rng) {
    const ALGOS = getAlgos();
    const val = pick(rng, [-64, -48, -32, -80, -96, -112, -24, -40, -100, -120]);
    const shift = pick(rng, [1, 2, 3]);
    const info = ALGOS.bitInspect(val, shift, '&', 0x0f);
    const askArithmetic = rng() < 0.55;

    const arithVal = info.arithmeticRightShift.signed;
    const logicVal = info.logicalRightShift.unsigned;
    const binGrouped = formatBin8Grouped(info.unsigned);

    if (askArithmetic) {
      return {
        id: nextId('bits_control', 'shift_arith'),
        categoryId: 'bits_control',
        moduleId: 'm1',
        topicId: TOPIC_MAP.bits_ops,
        title: `Arithmetischer Rechtsshift (signed char >> ${shift})`,
        type: 'number',
        prompt: `Eine 8-Bit-Variable signed char x hat den Wert ${val} (Bitmuster ${binGrouped}₂). Welchen Dezimalwert ergibt der arithmetische Rechtsshift (signed char)(x >> ${shift})?`,
        code: `signed char x = ${val};   // ${binGrouped}_2 (${info.hex})\nsigned char y = x >> ${shift};`,
        options: null,
        placeholder: 'Zahl eingeben (ggf. mit Minus)',
        expected: String(arithVal),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Beim arithmetischen Rechtsshift von signed char wird das Vorzeichenbit (hier 1) links nachgezogen: ${binGrouped}₂ >> ${shift} = ${formatBin8Grouped(info.arithmeticRightShift.unsigned)}₂ = ${arithVal}.\n(Zum Vergleich: logischer Shift auf unsigned char ${info.unsigned} >>> ${shift} würde ${logicVal} ergeben!)`,
        scriptRef: 'Skript Kap. 3.4 · S. 74–80 (KGÜ 3.N.a)',
        points: 3,
        labPreset: { lab: 'bits', data: { val, shift, op: '&', valB: 0x0f } }
      };
    }

    return {
      id: nextId('bits_control', 'shift_logic'),
      categoryId: 'bits_control',
      moduleId: 'm1',
      topicId: TOPIC_MAP.bits_ops,
      title: `Logischer Rechtsshift (unsigned char >> ${shift})`,
      type: 'number',
      prompt: `Eine 8-Bit-Variable unsigned char u hat dasselbe Bitmuster wie signed char ${val}, also ${binGrouped}₂ (= ${info.unsigned}). Welchen Dezimalwert ergibt der logische Rechtsshift u >> ${shift}?`,
      code: `unsigned char u = ${info.unsigned}; // ${binGrouped}_2 (${info.hex})\nunsigned char y = u >> ${shift};`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(logicVal),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `Beim logischen Rechtsshift (unsigned char) werden links stets Nullen nachgezogen: ${binGrouped}₂ >>> ${shift} = ${formatBin8Grouped(logicVal)}₂ = ${logicVal} (= floor(${info.unsigned} / ${1 << shift})).\n(Arithmetisch auf signed char ${val} ergäbe stattdessen ${arithVal}.)`,
      scriptRef: 'Skript Kap. 3.4 · S. 74–80 (KGÜ 3.N.a)',
      points: 3,
      labPreset: { lab: 'bits', data: { val, shift, op: '&', valB: 0x0f } }
    };
  }

  function genBitwiseHexOp(rng) {
    const ALGOS = getAlgos();
    const valA = randInt(rng, 0x20, 0xf5);
    const valB = pick(rng, [0x0f, 0xf0, 0x3c, 0x55, 0xaa, 0x0c, 0xc3, 0x1f]);
    const op = pick(rng, ['&', '|', '^']);
    const info = ALGOS.bitInspect(valA, 1, op, valB);
    const resByte = info.bitwise.unsigned;
    const expectedHex = info.bitwise.hex;
    const opName = op === '&' ? 'bitweises UND (&)' : op === '|' ? 'bitweises ODER (|)' : 'bitweises XOR (^)';

    return {
      id: nextId('bits_control', 'bit_hex'),
      categoryId: 'bits_control',
      moduleId: 'm1',
      topicId: TOPIC_MAP.bits_ops,
      title: `8-Bit ${opName} in Hexadezimal`,
      type: 'text',
      prompt: `Berechne das Ergebnis der 8-Bit-Operation ${info.hex} ${op} ${info.operandB.hex} und gib es als Hexadezimalzahl an (Format: 0x__ oder zwei Hex-Ziffern).`,
      code: `BYTE a = ${info.hex}; // ${formatBin8Grouped(valA)}\nBYTE b = ${info.operandB.hex}; // ${formatBin8Grouped(valB)}\nBYTE r = a ${op} b;`,
      options: null,
      placeholder: 'Hex-Wert (Format: 0x__)',
      expected: expectedHex,
      expectedIndex: null,
      acceptedFormats: [expectedHex.slice(2), info.bitwise.bin],
      explanation: `Bitweise Rechnung:\n  ${formatBin8Grouped(valA)} (${info.hex})\n${op} ${formatBin8Grouped(valB)} (${info.operandB.hex})\n= ${formatBin8Grouped(resByte)} = ${expectedHex} (dezimal ${resByte}).`,
      scriptRef: 'Skript Kap. 3.4 · S. 74–80 (KGÜ 3.N.b / 5.N.d)',
      points: 3,
      labPreset: { lab: 'bits', data: { val: valA, shift: 1, op, valB } }
    };
  }

  function genBitMaskMc(rng) {
    const bit = randInt(rng, 1, 6);
    const task = pick(rng, ['set', 'clear', 'toggle', 'check']);
    const mask = `(1u << ${bit})`;

    if (task === 'set') {
      return buildMcQuestion(
        {
          id: nextId('bits_control', 'mask_set'),
          categoryId: 'bits_control',
          moduleId: 'm1',
          topicId: TOPIC_MAP.bits_ops,
          title: `Bitmanipulation (KGÜ 5.N.d): Bit ${bit} setzen`,
          prompt: `Welcher C-Ausdruck setzt gezielt Bit ${bit} (0-basiert von rechts) im Byte val auf 1, ohne andere Bits zu verändern?`,
          code: `unsigned char val = ...; // Bit ${bit} soll auf 1 gesetzt werden`,
          explanation: `Bitweises ODER mit der Maske ${mask} setzt genau Bit ${bit} auf 1 und lässt alle übrigen Bits (mit 0 verknüpft) unverändert.`,
          scriptRef: 'Skript Kap. 3.4 · S. 74–80 (KGÜ 5.N.d)',
          points: 2,
          labPreset: { lab: 'bits', data: { val: 0x00, shift: bit, op: '|', valB: 1 << bit } }
        },
        `val |= ${mask};`,
        [`val &= ${mask};`, `val &= ~${mask};`, `val ^= ~${mask};`],
        rng
      );
    }

    if (task === 'clear') {
      return buildMcQuestion(
        {
          id: nextId('bits_control', 'mask_clear'),
          categoryId: 'bits_control',
          moduleId: 'm1',
          topicId: TOPIC_MAP.bits_ops,
          title: `Bitmanipulation (KGÜ 5.N.d): Bit ${bit} löschen`,
          prompt: `Welcher C-Ausdruck löscht gezielt Bit ${bit} (setzt es auf 0) im Byte val, ohne andere Bits zu verändern?`,
          code: `unsigned char val = ...; // Bit ${bit} soll auf 0 gesetzt werden`,
          explanation: `Die invertierte Maske ~${mask} hat überall 1en und nur an Position ${bit} eine 0. Bitweises UND löscht genau dieses Bit.`,
          scriptRef: 'Skript Kap. 3.4 · S. 74–80 (KGÜ 5.N.d)',
          points: 2,
          labPreset: { lab: 'bits', data: { val: 0xff, shift: bit, op: '&', valB: (~(1 << bit)) & 0xff } }
        },
        `val &= ~${mask};`,
        [`val &= ${mask};`, `val |= ~${mask};`, `val ^= ${mask};`],
        rng
      );
    }

    if (task === 'toggle') {
      return buildMcQuestion(
        {
          id: nextId('bits_control', 'mask_toggle'),
          categoryId: 'bits_control',
          moduleId: 'm1',
          topicId: TOPIC_MAP.bits_ops,
          title: `Bitmanipulation: Bit ${bit} invertieren (Toggeln)`,
          prompt: `Welcher C-Ausdruck kippt (invertiert) gezielt Bit ${bit} im Byte val und lässt alle anderen Bits unverändert?`,
          code: `unsigned char val = ...; // Bit ${bit} kippen`,
          explanation: `XOR mit 1 invertiert ein Bit, XOR mit 0 erhält es unverändert. Daher kippt val ^= ${mask} exakt Bit ${bit}.`,
          scriptRef: 'Skript Kap. 3.4 · S. 74–80',
          points: 2,
          labPreset: { lab: 'bits', data: { val: 0x24, shift: bit, op: '^', valB: 1 << bit } }
        },
        `val ^= ${mask};`,
        [`val |= ${mask};`, `val &= ~${mask};`, `val = ~val & ${mask};`],
        rng
      );
    }

    return buildMcQuestion(
      {
        id: nextId('bits_control', 'mask_check'),
        categoryId: 'bits_control',
        moduleId: 'm1',
        topicId: TOPIC_MAP.bits_ops,
        title: `Bitmanipulation (KGÜ 5.N.d): Bit ${bit} prüfen`,
        prompt: `Welcher Ausdruck liefert genau dann 1 (wahr), wenn Bit ${bit} in val gesetzt ist, und sonst 0?`,
        code: `unsigned char val = ...; // Bit_Check(val, ${bit})`,
        explanation: `(val >> ${bit}) & 1u schiebt Bit ${bit} an Position 0 und blendet alle höheren Bits mit & 1u aus — das Ergebnis ist exakt 0 oder 1.`,
        scriptRef: 'Skript Kap. 3.3 · S. 73 (KGÜ 5.N.d)',
        points: 2,
        labPreset: { lab: 'bits', data: { val: 0x35, shift: bit, op: '&', valB: 1 << bit } }
      },
      `(val >> ${bit}) & 1u`,
      [`(val << ${bit}) & 1u`, `(val | (1u << ${bit}))`, `val && (1u << ${bit})`],
      rng
    );
  }

  function genBitwiseChain(rng) {
    const usePreset = rng() < 0.25;
    const x = usePreset ? 243 : randInt(rng, 128, 250);
    const y = usePreset ? 59 : randInt(rng, 33, 125);
    const z = usePreset ? 109 : randInt(rng, 40, 180);
    const q = usePreset ? 177 : randInt(rng, 65, 240);

    const u = (x & y) & 0xff;
    const v = (u | z) & 0xff;
    const w = (v ^ q) & 0xff;

    return {
      id: nextId('bits_control', 'bit_chain'),
      categoryId: 'bits_control',
      moduleId: 'm1',
      topicId: TOPIC_MAP.bits_ops,
      title: '3-stufige 8-Bit-Kette: `&`, `|` und `^` auf `unsigned char`',
      type: 'number',
      prompt: 'Welche ganze Dezimalzahl gibt das folgende C-Programm aus? Rechne Schritt für Schritt in 8-Bit-Binärdarstellung (4er-Nibbles).',
      code:
        `unsigned char x = ${x}, y = ${y}, z = ${z}, q = ${q};\n` +
        `unsigned char u = x & y;\n` +
        `unsigned char v = u | z;\n` +
        `unsigned char w = v ^ q;\n` +
        `printf("%d", w);`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(w),
      expectedIndex: null,
      acceptedFormats: [],
      explanation:
        `1. u = ${x} (${formatBin8Grouped(x)}) & ${y} (${formatBin8Grouped(y)}) = ${formatBin8Grouped(u)} (${u})\n` +
        `2. v = ${u} (${formatBin8Grouped(u)}) | ${z} (${formatBin8Grouped(z)}) = ${formatBin8Grouped(v)} (${v})\n` +
        `3. w = ${v} (${formatBin8Grouped(v)}) ^ ${q} (${formatBin8Grouped(q)}) = ${formatBin8Grouped(w)} (${w}).`,
      scriptRef: 'Skript Kap. 3.4 · S. 74–80 (Probeklausur G1)',
      points: 4,
      labPreset: { lab: 'bits', data: { val: u, shift: 1, op: '|', valB: z } }
    };
  }

  function genPreprocessorMacro(rng) {
    const variant = pick(rng, ['mul', 'double', 'div_sign', 'side_effect', 'assign_trap']);
    if (variant === 'div_sign') {
      const [a, b, div] = pick(rng, [
        [3, 1, 5],
        [4, 2, 5],
        [6, 1, 4],
        [5, 2, 6]
      ]);
      // DEF((a)+(-b)) -> (a)+(-b)/div*(a)+(-b) -> a + trunc(-b/div)*a - b = a - b (since |-b| < div -> 0)
      const quot = Math.trunc((-b) / div);
      const result = a + quot * a - b;
      return {
        id: nextId('bits_control', 'macro_div_sign'),
        categoryId: 'bits_control',
        moduleId: 'm1',
        topicId: TOPIC_MAP.preprocessor,
        title: 'Präprozessor-Makro: Division & Vorzeichen (`#define DEF(x)`)',
        type: 'number',
        prompt: 'Welchen ganzzahligen Wert gibt printf nach reiner Präprozessor-Textersetzung und C-Integer-Division aus?',
        code: `#define DEF(x) x/${div}*x\n\nprintf("%d", DEF((${a})+(-${b})));`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(result),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Wörtliche Textersetzung: (${a})+(-${b})/${div}*(${a})+(-${b}). Wegen Punkt-vor-Strich und Linksassoziativität wird zuerst (-${b})/${div} = ${quot} (Integer-Division Richtung 0!) gerechnet, dann ${quot}*(${a}) = ${quot * a}. Ergebnis: ${a} + ${quot * a} + (-${b}) = ${result}.`,
        scriptRef: 'Skript Kap. 4.6 · S. 120–122 (Probeklausur G1)',
        points: 2,
        labPreset: null
      };
    }

    if (variant === 'side_effect') {
      const i0 = randInt(rng, 2, 5);
      return buildMcQuestion(
        {
          id: nextId('bits_control', 'macro_side_eff'),
          categoryId: 'bits_control',
          moduleId: 'm1',
          topicId: TOPIC_MAP.preprocessor,
          title: 'Präprozessor-Makro: Doppelauswertung bei `SQR(i++)`',
          prompt: `Warum ist der Aufruf \`SQR(i++)\` trotz vollständiger Klammerung im Makro \`#define SQR(x) ((x) * (x))\` fehlerhaft?`,
          code: `#define SQR(x) ((x) * (x))\nint i = ${i0};\nint r = SQR(i++);`,
          explanation: 'Der Präprozessor ersetzt SQR(i++) durch ((i++) * (i++)). Dadurch wird i zweimal im selben Ausdruck modifiziert (Doppelauswertung / undefiniertes Verhalten in C). Eine inline-Funktion wertet das Argument nur einmal aus.',
          scriptRef: 'Skript Kap. 4.6 · S. 120–122',
          points: 2,
          labPreset: null
        },
        'i++ wird textuell zweimal eingesetzt ((i++) * (i++)) → Doppelauswertung / undefiniertes Verhalten',
        [
          'Makros dürfen keine lokalen Variablen wie i als Argument annehmen',
          'Die doppelten Klammern ((x) * (x)) erzeugen einen Syntaxfehler beim Präprozessor',
          'SQR(i++) liefert garantiert ' + (i0 * i0) + ' und erhöht i genau einmal'
        ],
        rng
      );
    }

    if (variant === 'mul') {
      const a = randInt(rng, 2, 5);
      const b = randInt(rng, 2, 5);
      const c = randInt(rng, 2, 5);
      const d = randInt(rng, 1, 4);
      // MUL(a + b, c + d) -> a + b * c + d
      const result = a + b * c + d;
      const intended = (a + b) * (c + d);
      return {
        id: nextId('bits_control', 'macro_mul'),
        categoryId: 'bits_control',
        moduleId: 'm1',
        topicId: TOPIC_MAP.preprocessor,
        title: 'Präprozessor-Makro ohne Klammern (#define)',
        type: 'number',
        prompt: 'Welchen Wert erhält die Variable res nach der reinen Textersetzung durch den C-Präprozessor?',
        code: `#define MUL(x, y) x * y\n\nint res = MUL(${a} + ${b}, ${c} + ${d});`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(result),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Der Präprozessor ersetzt rein textuell ohne Klammern: MUL(${a} + ${b}, ${c} + ${d}) → ${a} + ${b} * ${c} + ${d} = ${a} + ${b * c} + ${d} = ${result} (NICHT (${a}+${b})*(${c}+${d}) = ${intended}!). Korrekt wäre #define MUL(x, y) ((x) * (y)).`,
        scriptRef: 'Skript Kap. 4.6 · S. 120–122 (KGÜ 3.V.b)',
        points: 3,
        labPreset: null
      };
    }

    if (variant === 'double') {
      const k = randInt(rng, 2, 6);
      const m = randInt(rng, 2, 5);
      // m * DOUBLE(k) -> m * k + k
      const result = m * k + k;
      return {
        id: nextId('bits_control', 'macro_dbl'),
        categoryId: 'bits_control',
        moduleId: 'm1',
        topicId: TOPIC_MAP.preprocessor,
        title: 'Präprozessor-Makro: fehlende Außenklammer',
        type: 'number',
        prompt: 'Welchen Wert erhält res nach Expansion des Makros DOUBLE(x)?',
        code: `#define DOUBLE(x) x + x\n\nint res = ${m} * DOUBLE(${k});`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(result),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Textersetzung: ${m} * DOUBLE(${k}) → ${m} * ${k} + ${k} = ${m * k} + ${k} = ${result} (statt ${m * 2 * k}!). Auch der Gesamtausdruck im Makro muss geklammert werden: ((x) + (x)).`,
        scriptRef: 'Skript Kap. 4.6 · S. 120–122 (KGÜ 3.V.b)',
        points: 3,
        labPreset: null
      };
    }

    const v = randInt(rng, 2, 8);
    return {
      id: nextId('bits_control', 'if_assign'),
      categoryId: 'bits_control',
      moduleId: 'm1',
      topicId: TOPIC_MAP.control_flow,
      title: 'Kontrollfluss-Falle: if (a = b) statt ==',
      type: 'number',
      prompt: 'Achte genau auf die Bedingung im if! Welchen Wert hat out am Ende?',
      code: `int a = 0, b = ${v}, out = 1;\nif (a = b) {\n    out = a + 10;\n}`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(v + 10),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `In if (a = b) steht eine Zuweisung (=), kein Vergleich (==)! Zuerst wird a auf ${v} gesetzt; der Gesamtausdruck liefert ${v} != 0 (wahr), sodass out = ${v} + 10 = ${v + 10} ausgeführt wird.`,
      scriptRef: 'Skript Kap. 3.5 · S. 81–84 (KGÜ 3.P.b)',
      points: 2,
      labPreset: null
    };
  }

  function genFourBitAddOverflow(rng) {
    const pairs = [
      { a: 0b1011, b: 0b0001 }, // PDF S.8: 1011 (-5 / 11) + 0001 (1 / 1) = 1100 (-4 / 12) -> kein Überlauf
      { a: 0b1011, b: 0b0110 }, // PDF S.8: 1011 (-5 / 11) + 0110 (6 / 6) = 0001 (1 / 1) -> nur unsigned-Überlauf
      { a: 0b0110, b: 0b0101 }, // 0110 (+6 / 6) + 0101 (+5 / 5) = 1011 (-5 / 11) -> nur signed-Überlauf
      { a: 0b1010, b: 0b1001 }, // 1010 (-6 / 10) + 1001 (-7 / 9) = 0011 (+3 / 3) -> beide Überlauf
      { a: 0b0101, b: 0b0010 }, // 0101 (+5 / 5) + 0010 (+2 / 2) = 0111 (+7 / 7) -> kein Überlauf
      { a: 0b1100, b: 0b0111 }  // 1100 (-4 / 12) + 0111 (+7 / 7) = 0011 (+3 / 3) -> nur unsigned-Überlauf
    ];
    const p = pick(rng, pairs);
    const bin4 = (v) => (v & 0xf).toString(2).padStart(4, '0');
    const toSigned4 = (v) => ((v & 0xf) >= 8 ? (v & 0xf) - 16 : (v & 0xf));
    const ua = p.a;
    const ub = p.b;
    const sa = toSigned4(ua);
    const sb = toSigned4(ub);
    const sumRaw = ua + ub;
    const res4 = sumRaw & 0xf;
    const uRes = res4;
    const sRes = toSigned4(res4);
    const uOv = sumRaw > 15;
    const sOv = sa + sb < -8 || sa + sb > 7;

    const ovLabel =
      uOv && sOv
        ? 'Beide (signed- und unsigned-Überlauf)'
        : uOv
          ? 'Nur unsigned-Überlauf'
          : sOv
            ? 'Nur signed-Überlauf'
            : 'Kein Überlauf';

    const codeBlock =
      `   ${bin4(ua)}  (signed: ${sa}, unsigned: ${ua})\n` +
      ` + ${bin4(ub)}  (signed: ${sb}, unsigned: ${ub})\n` +
      ` ------`;

    if (rng() < 0.55) {
      const allOv = [
        'Kein Überlauf',
        'Nur unsigned-Überlauf',
        'Nur signed-Überlauf',
        'Beide (signed- und unsigned-Überlauf)'
      ];
      return buildMcQuestion(
        {
          id: nextId('bits_control', 'add4bit_ov'),
          categoryId: 'bits_control',
          moduleId: 'm1',
          topicId: TOPIC_MAP.bits_2comp,
          title: '4-Bit-Binäraddition & Überlauf (Verständnisfragen S. 7–8)',
          prompt: `Addiere die beiden 4-Bit-Zahlen ${bin4(ua)} und ${bin4(ub)} (Ergebnis auf 4 Bit begrenzt: ${bin4(res4)}, signed: ${sRes}, unsigned: ${uRes}). Welcher Überlauf tritt dabei auf?`,
          code: codeBlock,
          explanation: `Unsigned: ${ua} + ${ub} = ${ua + ub} (gültig 0..15 → ${uOv ? 'Überlauf!' : 'kein Überlauf'}). Signed (2er-Komplement): (${sa}) + (${sb}) = ${sa + sb} (gültig −8..+7 → ${sOv ? 'Überlauf!' : 'kein Überlauf'}). Ergebnis: ${ovLabel}.`,
          scriptRef: 'Skript Kap. 3.1–3.2 (Verständnisfragen S. 7–8)',
          points: 3,
          labPreset: null
        },
        ovLabel,
        allOv.filter((x) => x !== ovLabel),
        rng
      );
    }

    const expectedStr = `${sRes} ${uRes}`;
    return {
      id: nextId('bits_control', 'add4bit_val'),
      categoryId: 'bits_control',
      moduleId: 'm1',
      topicId: TOPIC_MAP.bits_2comp,
      title: '4-Bit-Binäraddition: signed- & unsigned-Ergebnis (Verständnisfragen)',
      type: 'text',
      prompt: `Addiere die beiden 4-Bit-Binärzahlen ${bin4(ua)} + ${bin4(ub)} (Ergebnis wird auf 4 Bit gekürzt). Gib das 4-Bit-Ergebnis zuerst als signed (−8..+7) und dann als unsigned (0..15) getrennt durch Leerzeichen an.`,
      code: codeBlock,
      options: null,
      placeholder: 'Zwei Dezimalzahlen mit Leerzeichen',
      expected: expectedStr,
      expectedIndex: null,
      acceptedFormats: [`${sRes}, ${uRes}`],
      explanation: `${bin4(ua)} + ${bin4(ub)} = ${bin4(res4)} (4-Bit-Summe). Als 4-Bit signed (2er-Komplement): ${sRes}; als 4-Bit unsigned: ${uRes} (${ovLabel}).`,
      scriptRef: 'Skript Kap. 3.1–3.2 (Verständnisfragen S. 7–8)',
      points: 3,
      labPreset: null
    };
  }

  function genAssignmentLValue(rng) {
    if (rng() < 0.5) {
      return buildMcQuestion(
        {
          id: nextId('bits_control', 'lvalue_assign_mc'),
          categoryId: 'bits_control',
          moduleId: 'm1',
          topicId: TOPIC_MAP.control_flow,
          title: 'Zuweisung & lValue-Falle in C (Verständnisfragen S. 9–10)',
          prompt: 'Gegeben sei `int a = 1, b = 2, c = 3;` in C. Welche der folgenden Anweisungen ist in C ein Compilerfehler wegen eines unzulässigen lValue?',
          code: 'int a = 1, b = 2, c = 3;',
          explanation: 'Der Zuweisungsoperator `=` ist rechtsassoziativ (`a = b = c` bedeutet `a = (b = c)` → OK). In C liefert `(a = b)` aber einen rValue (reinen Wert), keinen lValue — deshalb ist `(a = b) = c;` ein Compilerfehler! `(a += a) + b;` ist syntaktisch zulässig (`+ b` wird verworfen).',
          scriptRef: 'Skript Kap. 3.4 (Verständnisfragen S. 9–10)',
          points: 3,
          labPreset: null
        },
        '(a = b) = c;',
        ['a = b = c;', 'a += a + b;', '(a += a) + b;'],
        rng
      );
    }

    const a0 = pick(rng, [2, 3]);
    const b0 = pick(rng, [3, 4]);
    const c0 = pick(rng, [4, 5]);
    // Step 1: c += a * b
    let a = a0;
    let b = b0;
    let c = c0 + a * b;
    // Step 2: c = (a *= a) + b
    a = a * a;
    c = a + b;
    // Step 3: c = (a++) * (--b)
    b = b - 1;
    c = a * b;
    a = a + 1;

    return {
      id: nextId('bits_control', 'lvalue_assign_eval'),
      categoryId: 'bits_control',
      moduleId: 'm1',
      topicId: TOPIC_MAP.control_flow,
      title: 'Zuweisungs-Ketten & Prä-/Post-Inkrement (Verständnisfragen S. 7–8)',
      type: 'number',
      prompt: 'Welchen Wert besitzt die Variable `c` am Ende des folgenden C-Blocks?',
      code:
        `int a = ${a0}, b = ${b0}, c = ${c0};\n` +
        `c += a * b;\n` +
        `c = (a *= a) + b;\n` +
        `c = (a++) * (--b);`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(c),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `1. c = ${c0} + ${a0}*${b0} = ${c0 + a0 * b0}.\n2. a *= a setzt a = ${a0 * a0}, dann c = ${a0 * a0} + ${b0} = ${a0 * a0 + b0}.\n3. a++ liefert noch ${a0 * a0} (danach a = ${a}), --b dekrementiert zuerst auf ${b} → c = ${a0 * a0} * ${b} = ${c}.`,
      scriptRef: 'Skript Kap. 3.4 (Verständnisfragen S. 7–8)',
      points: 3,
      labPreset: null
    };
  }

  function generateBitsControlCategory(rng, forcedSub) {
    if (forcedSub === 'chain') return genBitwiseChain(rng);
    if (forcedSub === 'shift_macro') {
      return pick(rng, [
        genBitShiftTrap,
        genPreprocessorMacro,
        genTwoCompInspect,
        genFourBitAddOverflow,
        genAssignmentLValue
      ])(rng);
    }
    return pick(rng, [
      genTwoCompInspect,
      genBitShiftTrap,
      genBitwiseHexOp,
      genBitwiseChain,
      genBitMaskMc,
      genPreprocessorMacro,
      genFourBitAddOverflow,
      genAssignmentLValue
    ])(rng);
  }

  // ---------------------------------------------------------------------------
  // Category 5: O-Notation & Komplexitätsklassen (Kap. 6–7)
  // ---------------------------------------------------------------------------

  function genBigORules(rng) {
    const a = randInt(rng, 2, 9);
    const b = randInt(rng, 3, 25);
    const c = randInt(rng, 5, 50);
    const templates = [
      {
        expr: `T(n) = ${a}n² + ${b}n·log₂(n) + ${c}n + 17`,
        expected: 'O(n^2)',
        distractors: ['O(n log n)', 'O(n^3)', 'O(n)'],
        why: `Der quadratische Term ${a}n² dominiert für n → ∞ alle niedergradigen Terme (n log n, n, Konstanten); der konstante Faktor ${a} entfällt.`
      },
      {
        expr: `T(n) = ${a}n·log₂(n) + ${b}n + ${c}·log₂(n)`,
        expected: 'O(n log n)',
        distractors: ['O(n^2)', 'O(n)', 'O(log n)'],
        why: `n·log₂(n) wächst schneller als n und log₂(n), aber langsamer als n².`
      },
      {
        expr: `T(n) = ${a}·2ⁿ + ${b}n³ + ${c}n²`,
        expected: 'O(2^n)',
        distractors: ['O(n^3)', 'O(n!)', 'O(n^2)'],
        why: 'Exponentielles Wachstum 2ⁿ dominiert jedes Polynom (auch n³) für hinreichend große n.'
      },
      {
        expr: `T(n) = ${a}·log₂(n) + ${b}·log₁₀(n) + ${c}`,
        expected: 'O(log n)',
        distractors: ['O(1)', 'O(n)', 'O(n log n)'],
        why: 'Logarithmen verschiedener Basen unterscheiden sich nur um einen konstanten Faktor (Basiswechselformel) und fallen alle in O(log n).'
      },
      {
        expr: `T(n) = (${a}n + ${b}) · (${c}n² + 4)`,
        expected: 'O(n^3)',
        distractors: ['O(n^2)', 'O(n^4)', 'O(n log n)'],
        why: `Ausmultipliziert lautet der führende Term ${a * c}n³ → O(n³).`
      }
    ];

    const t = pick(rng, templates);
    if (rng() < 0.45) {
      return {
        id: nextId('complexity', 'o_text'),
        categoryId: 'complexity',
        moduleId: 'm3',
        topicId: TOPIC_MAP.complexity_o,
        title: 'O-Notation: Engste asymptotische Klasse (KGÜ 6.P.a)',
        type: 'text',
        prompt: 'Bestimme die engste asymptotische Aufwandsabschätzung in O-Notation für die gegebene Laufzeitfunktion T(n).',
        code: t.expr,
        options: null,
        placeholder: 'O-Notation, z. B. O(...)',
        expected: t.expected,
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `${t.why} Ergebnis: ${t.expected}.`,
        scriptRef: 'Skript Kap. 6.1–6.2 · S. 159–174 (KGÜ 6.P.a)',
        points: 2,
        labPreset: null
      };
    }

    return buildMcQuestion(
      {
        id: nextId('complexity', 'o_mc'),
        categoryId: 'complexity',
        moduleId: 'm3',
        topicId: TOPIC_MAP.complexity_o,
        title: 'O-Notation Rechenregeln (KGÜ 6.P.a)',
        prompt: 'Welche engste Komplexitätsklasse beschreibt die gegebene Laufzeitfunktion T(n)?',
        code: t.expr,
        explanation: `${t.why} Damit gilt T(n) ∈ ${t.expected}.`,
        scriptRef: 'Skript Kap. 6.1–6.2 · S. 159–174 (KGÜ 6.P.a)',
        points: 2,
        labPreset: null
      },
      t.expected,
      t.distractors,
      rng
    );
  }

  function genBigOProofCN0(rng) {
    const askC = rng() < 0.55;
    if (askC) {
      const a = randInt(rng, 2, 6);
      const b = randInt(rng, 2, 8);
      const d = randInt(rng, 1, 7);
      const minC = a + b + d;
      return {
        id: nextId('complexity', 'proof_c'),
        categoryId: 'complexity',
        moduleId: 'm3',
        topicId: TOPIC_MAP.complexity_o,
        title: 'O-Beweis: Kleinste Konstante c bei n₀ = 1 (KGÜ 6.P.b)',
        type: 'number',
        prompt: `Für den Nachweis f(n) ∈ O(n²) wird n₀ = 1 gewählt. Welcher kleinste ganzzahlige Faktor c erfüllt f(n) ≤ c · n² für ALLE n ≥ 1?`,
        code: `f(n) = ${a}n² + ${b}n + ${d},   g(n) = n²,   n₀ = 1`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(minC),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Division durch n² liefert f(n)/n² = ${a} + ${b}/n + ${d}/n². Für n ≥ 1 ist dieser Ausdruck streng monoton fallend und nimmt sein Maximum bei n = 1 an: ${a} + ${b} + ${d} = ${minC}. Daher ist c = ${minC} die kleinste ganzzahlige Konstante für n₀ = 1.`,
        scriptRef: 'Skript Kap. 6.1–6.2 · S. 159–174 (KGÜ 6.P.b)',
        points: 4,
        labPreset: null
      };
    }

    const k = randInt(rng, 4, 15);
    return {
      id: nextId('complexity', 'proof_n0'),
      categoryId: 'complexity',
      moduleId: 'm3',
      topicId: TOPIC_MAP.complexity_o,
      title: 'O-Beweis: Kleinstes n₀ bei gegebenem c (KGÜ 6.P.b)',
      type: 'number',
      prompt: `Für f(n) = n² + ${k}n und g(n) = n² wird c = 2 fest vorgegeben. Welches kleinste ganzzahlige n₀ ≥ 1 erfüllt f(n) ≤ 2 · n² für alle n ≥ n₀?`,
      code: `n² + ${k}n ≤ 2 · n²   für alle n ≥ n₀`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(k),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `Umformen: n² + ${k}n ≤ 2n² ⇔ ${k}n ≤ n². Für n > 0 durch n teilen: ${k} ≤ n. Das kleinste ganzzahlige n₀ ist somit n₀ = ${k}.`,
      scriptRef: 'Skript Kap. 6.1–6.2 · S. 159–174 (KGÜ 6.P.b)',
      points: 3,
      labPreset: null
    };
  }

  function genBigOFuncCompare(rng) {
    const cases = [
      {
        tag: 'cmp_n2_n',
        tA: 'T_A(n) = 2n²',
        tB: 'T_B(n) = 32n',
        nBreak: 16,
        fasterSmall: 'Algorithmus A (2n²)',
        fasterLarge: 'Algorithmus B (32n)',
        why: 'Gleichsetzen: 2n² = 32n ⇔ n = 16 (für n > 0). Für n < 16 gilt 2n² < 32n (A schneller), für n > 16 ist B (O(n)) schneller.'
      },
      {
        tag: 'cmp_n2_nlogn_8',
        tA: 'T_A(n) = n²',
        tB: 'T_B(n) = 8 · n · log₂(n)',
        nBreak: 32,
        fasterSmall: 'Algorithmus A (n²)',
        fasterLarge: 'Algorithmus B (8·n·log₂ n)',
        why: 'Prüfe n = 32: T_A(32) = 1024 und T_B(32) = 8 · 32 · log₂(32) = 8 · 32 · 5 = 1280? Moment: 8 · log₂(n) = n liefert bei n = 16: 8·4=32 (>16), bei n = 32: 8·5=40 (>32), bei n = 64: 8·6=48 (<64) — exakter Schnittpunkt bei T_B = 4·n·log₂(n) liegt bei n = 16!'
      }
    ];
    // Use exact integer break-even pairs only!
    const exactCases = [
      {
        tag: 'cmp_quad_lin1',
        tA: 'T_A(n) = 2n²',
        tB: 'T_B(n) = 32n',
        nBreak: 16,
        why: '2n² = 32n (n > 0) ⇔ n = 16. Für n < 16 ist A kleiner, ab n > 16 ist B (O(n)) schneller.'
      },
      {
        tag: 'cmp_quad_lin2',
        tA: 'T_A(n) = 3n²',
        tB: 'T_B(n) = 45n',
        nBreak: 15,
        why: '3n² = 45n (n > 0) ⇔ n = 15. Für n < 15 ist A schneller, ab n > 15 dominiert B (O(n)).'
      },
      {
        tag: 'cmp_n2_4nlogn',
        tA: 'T_A(n) = n²',
        tB: 'T_B(n) = 4 · n · log₂(n)',
        nBreak: 16,
        why: 'n² = 4·n·log₂(n) ⇔ n = 4·log₂(n). Für n = 16 gilt log₂(16) = 4 → 4 · 4 = 16! Exakter Schnittpunkt n = 16.'
      },
      {
        tag: 'cmp_n2_2nlogn',
        tA: 'T_A(n) = n²',
        tB: 'T_B(n) = 2 · n · log₂(n)',
        nBreak: 4,
        why: 'n² = 2·n·log₂(n) ⇔ n = 2·log₂(n). Für n = 4 gilt log₂(4) = 2 → 2 · 2 = 4! (Auch n = 2 ergibt 2 = 2·1; ab n > 4 ist B strikt schneller.)'
      },
      {
        tag: 'cmp_n2_quad_const',
        tA: 'T_A(n) = n²',
        tB: 'T_B(n) = 10n + 24',
        nBreak: 12,
        why: 'n² = 10n + 24 ⇔ n² − 10n − 24 = 0 ⇔ (n − 12)(n + 2) = 0 → für n > 0 ist n = 12 der Schnittpunkt (144 = 120 + 24).'
      }
    ];
    void cases;
    const item = pick(rng, exactCases);
    if (rng() < 0.65) {
      return {
        id: nextId('complexity', 'big_o_compare'),
        categoryId: 'complexity',
        moduleId: 'm3',
        topicId: TOPIC_MAP.complexity_o,
        title: 'Laufzeitvergleich: Schnittpunkt n von T_A(n) und T_B(n)',
        type: 'number',
        prompt: `Zwei Algorithmen besitzen die exakten Laufzeitfunktionen ${item.tA} und ${item.tB}. Bei welchem größten ganzzahligen n > 0 sind beide Algorithmen exakt gleich schnell (T_A(n) = T_B(n))?`,
        code: `${item.tA}\n${item.tB}\nGesucht: Break-even n > 0 mit T_A(n) = T_B(n)`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(item.nBreak),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `${item.why} Gesuchter Schnittpunkt: n = ${item.nBreak}.`,
        scriptRef: 'Skript Kap. 6.1–6.2 · S. 159–174 (Probeklausur G1)',
        points: 3,
        labPreset: null
      };
    }

    return buildMcQuestion(
      {
        id: nextId('complexity', 'big_o_compare_mc'),
        categoryId: 'complexity',
        moduleId: 'm3',
        topicId: TOPIC_MAP.complexity_o,
        title: 'Laufzeitvergleich: Wann ist der asymptotisch bessere Algorithmus schneller?',
        prompt: `Gegeben sind ${item.tA} und ${item.tB} mit Break-even-Punkt n = ${item.nBreak}. Welche Aussage trifft zu?`,
        code: `${item.tA}   vs.   ${item.tB}`,
        explanation: `${item.why} Große konstante Vorfaktoren können den asymptotisch besseren Algorithmus B für kleine Eingaben (n < ${item.nBreak}) zunächst langsamer machen.`,
        scriptRef: 'Skript Kap. 6.1–6.2 · S. 159–174 (Probeklausur G1)',
        points: 3,
        labPreset: null
      },
      `Für n > ${item.nBreak} ist B schneller; für kleine n < ${item.nBreak} kann A trotz schlechterer O-Klasse schneller sein`,
      [
        'Algorithmus B ist wegen der besseren O-Klasse für ausnahmslos jedes n ≥ 1 schneller als A',
        `Für n > ${item.nBreak} ist A schneller als B`,
        'Beide Algorithmen gehören zur selben Komplexitätsklasse O(n²)'
      ],
      rng
    );
  }

  function genNestedLoopComplexity(rng) {
    const patterns = [
      {
        tag: 'loop_tri',
        code: 'for (int i = 0; i < n; i++) {\n    for (int j = i; j < n; j++) {\n        sum += i + j;\n    }\n}',
        expected: 'O(n^2)',
        distractors: ['O(n log n)', 'O(n)', 'O(n^3)'],
        explanation: 'Die innere Schleife läuft n + (n-1) + … + 1 = n(n+1)/2 = 0.5n² + 0.5n Mal → O(n²).'
      },
      {
        tag: 'loop_log',
        code: 'for (int i = 1; i < n; i *= 2) {\n    count++;\n}',
        expected: 'O(log n)',
        distractors: ['O(n)', 'O(1)', 'O(n log n)'],
        explanation: 'i verdoppelt sich in jeder Iteration (1, 2, 4, …, 2ᵏ < n) → genau ceil(log₂ n) Durchläufe → O(log n).'
      },
      {
        tag: 'loop_nlogn',
        code: 'for (int i = 0; i < n; i++) {\n    for (int j = 1; j < n; j *= 2) {\n        count++;\n    }\n}',
        expected: 'O(n log n)',
        distractors: ['O(n^2)', 'O(n)', 'O(log n)'],
        explanation: 'Äußere Schleife: n Durchläufe. Innere Schleife verdoppelt j → O(log n) je äußerer Iteration. Produkt: O(n log n).'
      },
      {
        tag: 'loop_const_inner',
        code: 'for (int i = 0; i < n; i++) {\n    for (int j = 0; j < 256; j++) {\n        sum += j;\n    }\n}',
        expected: 'O(n)',
        distractors: ['O(n^2)', 'O(1)', 'O(n log n)'],
        explanation: 'Die innere Schleife hat eine konstante Obergrenze (256, unabhängig von n). 256 · n ∈ O(n)!'
      },
      {
        tag: 'loop_sqrt',
        code: 'for (int i = 1; i * i <= n; i++) {\n    sum += i;\n}',
        expected: 'O(sqrt(n))',
        distractors: ['O(log n)', 'O(n)', 'O(n^2)'],
        explanation: 'Die Abbruchbedingung i * i <= n entspricht i <= √n → genau floor(√n) Durchläufe → O(sqrt(n)).'
      },
      {
        tag: 'loop_n_pow_n',
        code: 'int limit = power(n, n); // n^n\nint m = 1;\nwhile (m < limit) {\n    for (int i = 0; i < n; i++) sum += i;\n    m = m * n;\n}',
        expected: 'O(n^2)',
        distractors: ['O(n log n)', 'O(n)', 'O(n^n)'],
        explanation: 'Prüfungsfalle (Probeklausur G1): m nimmt die Werte n⁰, n¹, …, n^(n−1) an → die while-Schleife läuft exakt log_n(n^n) = n Mal (NICHT log n!). Darin läuft die for-Schleife je n Mal → n · n = O(n²).'
      },
      {
        tag: 'loop_m_mul_n',
        code: 'long limit = power(n, n); // n^n\nlong m = 1;\nwhile (m < limit) {\n    m = m * n;\n    count++;\n}',
        expected: 'O(n)',
        distractors: ['O(log n)', 'O(n^2)', 'O(n^n)'],
        explanation: 'Da m bei jedem Schritt mit n multipliziert wird, erreicht m nach genau n Schritten n^n (log_n(n^n) = n) → O(n).'
      },
      {
        tag: 'loop_geo_half',
        code: 'for (int k = n; k >= 1; k /= 2) {\n    for (int j = 0; j < k; j++) {\n        sum++;\n    }\n}',
        expected: 'O(n)',
        distractors: ['O(n log n)', 'O(log n)', 'O(n^2)'],
        explanation: 'Geometrische Reihe: Die innere Schleife läuft n + n/2 + n/4 + … + 1 ≤ 2n Mal → insgesamt O(n) (nicht O(n log n)!).'
      }
    ];
    const p = pick(rng, patterns);
    return buildMcQuestion(
      {
        id: nextId('complexity', p.tag),
        categoryId: 'complexity',
        moduleId: 'm3',
        topicId: TOPIC_MAP.complexity_o,
        title: 'Laufzeitanalyse: Schleifenkomplexität',
        prompt: 'Welche engste Zeitkomplexität in Abhängigkeit von n besitzt das folgende Codefragment?',
        code: p.code,
        explanation: p.explanation,
        scriptRef: 'Skript Kap. 6.1–6.2 · S. 165–174',
        points: 3,
        labPreset: null
      },
      p.expected,
      p.distractors,
      rng
    );
  }

  function genSortingPropertiesMc(rng) {
    const bank = [
      {
        tag: 'sort_stab',
        title: 'Sortierverfahren: Stabilität (KGÜ 7.P.b)',
        prompt: 'Welche der folgenden Gruppen enthält AUSSCHLIESSLICH stabile Sortierverfahren (relative Reihenfolge gleicher Schlüssel bleibt garantiert erhalten)?',
        correct: 'Insertion Sort, Bubble Sort, Counting Sort',
        distractors: [
          'Quicksort, Heapsort, Selection Sort',
          'Insertion Sort, Heapsort, Bubble Sort',
          'Selection Sort, Quicksort, Counting Sort'
        ],
        explanation: 'Insertion Sort, Bubble Sort (bei striktem >) und Counting/Radix Sort sind stabil. Standard-Selection Sort, Hoare-Quicksort und Heapsort tauschen über größere Distanzen und sind i. d. R. nicht stabil.',
        scriptRef: 'Skript Kap. 7 · S. 195–228 (KGÜ 7.P.b)'
      },
      {
        tag: 'sort_best',
        title: 'Sortierverfahren: Best-Case bei bereits sortiertem Feld',
        prompt: 'Ein Eingabefeld der Länge n ist bereits vollständig aufsteigend sortiert. Welche Best-Case-Laufzeiten gelten für Insertion Sort, Selection Sort und Skript-Quicksort (Pivot = A[r])?',
        correct: 'Insertion Sort O(n), Selection Sort O(n²), Skript-Quicksort O(n²)',
        distractors: [
          'Insertion Sort O(n), Selection Sort O(n), Skript-Quicksort O(n log n)',
          'Insertion Sort O(n²), Selection Sort O(n), Skript-Quicksort O(n log n)',
          'Alle drei Verfahren laufen im Best Case in O(n log n)'
        ],
        explanation: 'Insertion Sort erkennt eine sortierte Folge in O(n). Selection Sort sucht stets das Minimum im gesamten Restfeld → immer O(n²). Skript-Quicksort mit Pivot = A[r] zerlegt ein bereits sortiertes Feld maximal unausgeglichen (n-1 vs. 0) → Worst Case O(n²)!',
        scriptRef: 'Skript Kap. 7.1–7.2 · S. 198–212'
      },
      {
        tag: 'sort_lower',
        title: 'Untere Schranke vergleichsbasiertes Sortieren',
        prompt: 'Warum kann kein vergleichsbasiertes Sortierverfahren im Worst Case schneller als Ω(n log n) sein, und welches Verfahren aus Kap. 7 umgeht diese Schranke?',
        correct: 'Der binäre Entscheidungsbaum hat n! Blätter (Tiefe ≥ log₂(n!) ∈ Ω(n log n)); Counting-/Radix-Sort arbeitet nicht-vergleichsbasiert',
        distractors: [
          'Weil Vergleiche in C immer O(log n) kosten; Quicksort umgeht die Schranke durch In-Place-Tausch',
          'Weil Arrays nur sequenziell gelesen werden können; Heapsort umgeht die Schranke per 1-Indizierung',
          'Die Schranke gilt nur für instabile Verfahren; Insertion Sort erreicht im Worst Case O(n)'
        ],
        explanation: 'Für n Elemente existieren n! Permutationen. Ein binärer Entscheidungsbaum mit n! Blättern besitzt mindestens Höhe log₂(n!) ∈ Ω(n log n). Counting Sort und Radix Sort vergleichen Schlüssel nicht paarweise, sondern nutzen deren Wertbereich/Ziffern → O(n + k).',
        scriptRef: 'Skript Kap. 7.3 · S. 227–228'
      },
      {
        tag: 'sort_heap_vs_qs',
        title: 'Heapsort vs. Quicksort: Worst-Case & Speicher',
        prompt: 'Welche Aussage vergleicht Skript-Heapsort (Kap. 7.3) und Skript-Quicksort (Kap. 7.2) korrekt?',
        correct: 'Heapsort garantiert O(n log n) auch im Worst Case (O(1) Zusatzspeicher), während Quicksort im Worst Case O(n²) und O(n) Rekursionsstack benötigt',
        distractors: [
          'Quicksort garantiert O(n log n) im Worst Case, während Heapsort bei Duplikaten auf O(n²) abfällt',
          'Heapsort benötigt O(n) Hilfsarray, während Quicksort strikt O(1) Speicher benötigt',
          'Beide Verfahren sind stabil und garantieren O(n log n) im Worst Case'
        ],
        explanation: 'Heapsort garantiert O(n log n) in allen Fällen und arbeitet in-place mit O(1) Zusatzspeicher. Quicksort ist im Mittel sehr schnell (O(n log n), O(log n) Stack), degradiert bei ungünstiger Pivotwahl jedoch zu O(n²) Zeit und O(n) Stack.',
        scriptRef: 'Skript Kap. 7.2–7.3 · S. 208–219'
      }
    ];

    const item = pick(rng, bank);
    return buildMcQuestion(
      {
        id: nextId('complexity', item.tag),
        categoryId: 'complexity',
        moduleId: 'm3',
        topicId: item.tag === 'sort_lower' || item.tag === 'sort_stab' ? TOPIC_MAP.complexity_lower : TOPIC_MAP.complexity_sort,
        title: item.title,
        prompt: item.prompt,
        code: null,
        explanation: item.explanation,
        scriptRef: item.scriptRef,
        points: 2,
        labPreset: null
      },
      item.correct,
      item.distractors,
      rng
    );
  }

  function generateComplexityCategory(rng, forcedSub) {
    if (forcedSub === 'loop') return genNestedLoopComplexity(rng);
    if (forcedSub === 'theory') {
      return pick(rng, [
        genBigOFuncCompare,
        genBigOProofCN0,
        genBigORules,
        genSortingPropertiesMc
      ])(rng);
    }
    return pick(rng, [
      genBigORules,
      genBigOProofCN0,
      genBigOFuncCompare,
      genNestedLoopComplexity,
      genSortingPropertiesMc
    ])(rng);
  }

  // ---------------------------------------------------------------------------
  // Category 6: Bäume, AVL, Stacks & Ringpuffer (Kap. 8–9) — via ALGOS
  // ---------------------------------------------------------------------------

  function genTreeTraversal(rng) {
    const ALGOS = getAlgos();
    const useAvl = rng() < 0.5;
    const keys = uniqueInts(rng, randInt(rng, 6, 7), 10, 89);
    const trace = ALGOS.bstAvlTrace(keys, { avl: useAvl, mode: 'incremental' });
    const orderKey = pick(rng, ['preorder', 'inorder', 'postorder']);
    const orderLabel = orderKey === 'preorder'
      ? 'Preorder (Wurzel – Links – Rechts)'
      : orderKey === 'inorder'
        ? 'Inorder (Links – Wurzel – Rechts)'
        : 'Postorder (Links – Rechts – Wurzel)';
    const seq = trace.traversals[orderKey];
    const expectedStr = seq.join(', ');
    const treeKind = useAvl ? 'AVL-Suchbaum (mit Ausgleich nach Kap. 9.4)' : 'Binärer Suchbaum (BST, ohne Ausgleich)';

    return {
      id: nextId('trees_linear', `trav_${orderKey}`),
      categoryId: 'trees_linear',
      moduleId: 'm4',
      topicId: useAvl ? TOPIC_MAP.trees_avl : TOPIC_MAP.trees_trav,
      title: `${useAvl ? 'AVL-Baum' : 'BST'}: ${orderKey.charAt(0).toUpperCase() + orderKey.slice(1)}-Traversierung`,
      type: 'text',
      prompt: `Die Schlüssel [${keys.join(', ')}] werden in dieser Reihenfolge in einen zunächst leeren ${treeKind} eingefügt. Gib die ${orderLabel}-Ausgabe des resultierenden Baums an.`,
      code: `Einfügereihenfolge: ${keys.join(', ')}\nBaumtyp: ${treeKind}`,
      options: null,
      placeholder: 'Knotenfolge mit Komma oder Leerzeichen',
      expected: expectedStr,
      expectedIndex: null,
      acceptedFormats: [seq.join(' ')],
      explanation: `Aus dem resultierenden ${useAvl ? 'AVL-Baum' : 'BST'} ergeben sich:\n• Preorder:  ${trace.traversals.preorder.join(', ')}\n• Inorder:   ${trace.traversals.inorder.join(', ')} (stets aufsteigend sortiert!)\n• Postorder: ${trace.traversals.postorder.join(', ')}`,
      scriptRef: useAvl ? 'Skript Kap. 9.4 · S. 354–364' : 'Skript Kap. 9.1–9.3 · S. 261–277',
      points: 4,
      labPreset: { lab: 'avl', data: { keys, avl: useAvl, mode: 'incremental' } }
    };
  }

  function genAvlHeightAndBf(rng) {
    const ALGOS = getAlgos();
    const useMonths = rng() < 0.25;

    if (useMonths) {
      const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'];
      const askBalanced = rng() < 0.5;
      const trace = askBalanced
        ? ALGOS.bstAvlTrace(months, { avl: true, mode: 'script_months' })
        : ALGOS.bstAvlTrace(months, { avl: false, mode: 'incremental' });
      const nodes = collectTreeNodes(trace.finalTree, []);
      const unb = nodes.filter((n) => Math.abs(n.bf) >= 2);
      const targetNode = askBalanced
        ? trace.finalTree
        : pick(rng, unb.length ? unb : [trace.finalTree]);
      const askHeight = askBalanced || rng() < 0.4;
      const expected = askHeight ? targetNode.h : targetNode.bf;

      return {
        id: nextId('trees_linear', 'avl_months'),
        categoryId: 'trees_linear',
        moduleId: 'm4',
        topicId: TOPIC_MAP.trees_avl,
        title: `Kap. 9.4 Monatsbaum: ${askHeight ? 'Höhe h' : 'Balancefaktor bf'} von ${targetNode.key}`,
        type: 'number',
        prompt: askBalanced
          ? `Im ausgeglichenen AVL-Monatsbaum aus Skript Kap. 9.4 (S. 364, Einfügereihenfolge JAN..DEZ, Konvention: Blatthöhe h = 1, leer = 0, bf = h_links − h_rechts): Welche Höhe h besitzt die Wurzel ${targetNode.key}?`
          : `Im unausgeglichenen BST-Monatsbaum aus Skript Kap. 9.4 (S. 356, lexikographische Ordnung, Einfügereihenfolge JAN..DEZ, Konvention: Blatt h = 1, bf = h_links − h_rechts): Welchen ${askHeight ? 'Höhenwert h' : 'Balancefaktor bf = h_links − h_rechts'} hat der Knoten "${targetNode.key}"?`,
        code: `Schlüssel: JAN, FEB, MAR, APR, MAI, JUN, JUL, AUG, SEP, OKT, NOV, DEZ\nKonvention Skript Kap. 9.4: h(Blatt) = 1, h(leer) = 0, bf = h_L - h_R`,
        options: null,
        placeholder: askHeight ? 'Ganze Zahl eingeben' : 'Zahl eingeben (ggf. mit Minus)',
        expected: String(expected),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Für Knoten "${targetNode.key}" gilt: h_links = ${targetNode.left ? targetNode.left.h : 0}, h_rechts = ${targetNode.right ? targetNode.right.h : 0} → h = 1 + max(${targetNode.left ? targetNode.left.h : 0}, ${targetNode.right ? targetNode.right.h : 0}) = ${targetNode.h}, bf = h_L − h_R = ${targetNode.bf}.`,
        scriptRef: 'Skript Kap. 9.4 · S. 354–364',
        points: 3,
        labPreset: { lab: 'avl', data: { keys: months, avl: askBalanced, mode: askBalanced ? 'script_months' : 'incremental' } }
      };
    }

    const keys = uniqueInts(rng, randInt(rng, 5, 7), 10, 85);
    const trace = ALGOS.bstAvlTrace(keys, { avl: false, mode: 'incremental' });
    const root = trace.finalTree;
    const askBf = rng() < 0.6;
    const hL = root.left ? root.left.h : 0;
    const hR = root.right ? root.right.h : 0;
    const expected = askBf ? root.bf : root.h;

    return {
      id: nextId('trees_linear', askBf ? 'avl_bf' : 'avl_h'),
      categoryId: 'trees_linear',
      moduleId: 'm4',
      topicId: TOPIC_MAP.trees_avl,
      title: `AVL-Konvention (Kap. 9.4): ${askBf ? 'Balancefaktor bf' : 'Höhe h'} der Wurzel`,
      type: 'number',
      prompt: `Die Schlüssel [${keys.join(', ')}] werden nacheinander in einen reinen BST (ohne Rotation) eingefügt. Berechne gemäß Skript Kap. 9.4 (Blatt h = 1, leer h = 0, bf = h_links − h_rechts) ${askBf ? `den Balancefaktor bf` : `die Höhe h`} der Wurzel ${root.key}.`,
      code: `Einfügereihenfolge: ${keys.join(', ')}\nWurzel: ${root.key}\nKonvention: h(Blatt) = 1, bf = h_links - h_rechts`,
      options: null,
      placeholder: askBf ? 'Zahl eingeben (ggf. mit Minus)' : 'Ganze Zahl eingeben',
      expected: String(expected),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `An der Wurzel ${root.key} hat der linke Teilbaum Höhe h_L = ${hL} und der rechte Teilbaum Höhe h_R = ${hR}.\nDamit gilt h(${root.key}) = 1 + max(${hL}, ${hR}) = ${root.h} und bf(${root.key}) = ${hL} − ${hR} = ${root.bf}.`,
      scriptRef: 'Skript Kap. 9.4 · S. 354–357',
      points: 3,
      labPreset: { lab: 'avl', data: { keys, avl: false, mode: 'incremental' } }
    };
  }

  function genAvlRotationMc(rng) {
    const ALGOS = getAlgos();
    const base = randInt(rng, 20, 60);
    const d1 = randInt(rng, 8, 16);
    const d2 = randInt(rng, 3, d1 - 2);
    const candidates = [
      [base, base - d1, base - d1 - d2],       // LL -> Rechtsrotation
      [base, base + d1, base + d1 + d2],       // RR -> Linksrotation
      [base, base - d1, base - d1 + d2],       // LR -> Links-Rechts-Doppelrotation
      [base, base + d1, base + d1 - d2]        // RL -> Rechts-Links-Doppelrotation
    ];
    const keys = pick(rng, candidates);
    const trace = ALGOS.bstAvlTrace(keys, { avl: true, mode: 'incremental' });
    const rotStep = trace.steps.find((s) => s.rotation);
    const rotCode = rotStep ? rotStep.rotation : 'LL';

    const labels = {
      LL: 'LL-Fall → einfache Rechtsrotation',
      RR: 'RR-Fall → einfache Linksrotation',
      LR: 'LR-Fall → Links-Rechts-Doppelrotation',
      RL: 'RL-Fall → Rechts-Links-Doppelrotation'
    };

    const allLabels = Object.values(labels);
    const correct = labels[rotCode];
    const distractors = allLabels.filter((l) => l !== correct);

    // Also compute pre-rotation BST bf for crystal-clear explanation
    const bstBefore = ALGOS.bstAvlTrace(keys, { avl: false, mode: 'incremental' });
    const rNode = bstBefore.finalTree;

    return buildMcQuestion(
      {
        id: nextId('trees_linear', `avl_rot_${rotCode}`),
        categoryId: 'trees_linear',
        moduleId: 'm4',
        topicId: TOPIC_MAP.trees_avl,
        title: 'AVL-Baum (Kap. 9.4): Erforderliche Rotation erkennen',
        prompt: `In einen leeren AVL-Baum werden nacheinander die Schlüssel [${keys.join(', ')}] eingefügt. Welche Rotation stellt die AVL-Bedingung nach dem Einfügen von ${keys[2]} wieder her?`,
        code: `Einfügen: ${keys[0]} → ${keys[1]} → ${keys[2]}`,
        explanation: `Unmittelbar nach Einfügen von ${keys[2]} besitzt die Wurzel ${rNode.key} den Balancefaktor bf = ${rNode.bf} (|bf| = 2). Der Pfad vom unausgeglichenen Knoten zum neuen Blatt entspricht dem ${rotCode}-Fall → ${correct}. Neue Wurzel nach Ausgleich: ${trace.finalTree.key}.`,
        scriptRef: 'Skript Kap. 9.4 · S. 358–364',
        points: 3,
        labPreset: { lab: 'avl', data: { keys, avl: true, mode: 'incremental' } }
      },
      correct,
      distractors,
      rng
    );
  }

  function genRingbufferQuestion(rng) {
    const ALGOS = getAlgos();
    const maxSize = pick(rng, [5, 6, 7]);
    const askCapacity = rng() < 0.25;

    if (askCapacity) {
      return {
        id: nextId('trees_linear', 'ring_cap'),
        categoryId: 'trees_linear',
        moduleId: 'm4',
        topicId: TOPIC_MAP.ringbuffer,
        title: `Ringpuffer Queue (S. 259): Maximale Kapazität bei MAX = ${maxSize}`,
        type: 'number',
        prompt: `Ein Ringpuffer nach Skript Kap. 8.3 (S. 259) nutzt ein Array der Größe MAX = ${maxSize} mit Initialzustand first = 0 und last = 1 (ein Feld bleibt als Unterscheidung zwischen leer und voll frei). Wie viele Elemente können maximal gleichzeitig gespeichert werden?`,
        code: `#define MAX ${maxSize}\nint buf[MAX];\nint first = 0, last = 1;`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(maxSize - 1),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Im Ringpuffer nach Skript S. 259 bleibt genau 1 Slot frei (auf Position first), damit „leer“ ((first + 1) % MAX == last) eindeutig von „voll“ (last == first) getrennt bleibt. Maximale Kapazität: MAX − 1 = ${maxSize} − 1 = ${maxSize - 1} Elemente.`,
        scriptRef: 'Skript Kap. 8.3 · S. 258–260',
        points: 2,
        labPreset: { lab: 'ringbuffer', data: { maxSize, ops: [{ type: 'put', value: 10 }, { type: 'put', value: 20 }] } }
      };
    }

    // Build a wrap-around Put/Get sequence and compute exact ground truth via ALGOS.ringbufferTrace
    const ops = [];
    const vals = uniqueInts(rng, 7, 10, 90);
    let vi = 0;
    let count = 0;
    const cap = maxSize - 1;

    // Put 3, Get 2, Put 3 -> guarantees wrap-around past index MAX-1!
    const pattern = ['put', 'put', 'put', 'get', 'get', 'put', 'put'];
    pattern.forEach((opType) => {
      if (opType === 'put' && count < cap) {
        ops.push({ type: 'put', value: vals[vi++] });
        count++;
      } else if (opType === 'get' && count > 0) {
        ops.push({ type: 'get' });
        count--;
      } else if (count < cap) {
        ops.push({ type: 'put', value: vals[vi++] });
        count++;
      }
    });

    const trace = ALGOS.ringbufferTrace(ops, maxSize);
    const finalStep = trace.steps[trace.steps.length - 1];
    const askLast = rng() < 0.5;
    const expectedIdx = askLast ? finalStep.last : finalStep.first;
    const opsText = ops.map((o) => (o.type === 'put' ? `Put(${o.value})` : 'Get()')).join(' → ');

    return {
      id: nextId('trees_linear', askLast ? 'ring_last' : 'ring_first'),
      categoryId: 'trees_linear',
      moduleId: 'm4',
      topicId: TOPIC_MAP.ringbuffer,
      title: `Ringpuffer (S. 259): Zeiger ${askLast ? 'last' : 'first'} nach Wrap-Around`,
      type: 'number',
      prompt: `Gegeben ist ein leerer Ringpuffer nach Skript Kap. 8.3 (S. 259) mit MAX = ${maxSize}, Startwerten first = 0 und last = 1 (Put schreibt auf buf[last] und setzt last = (last + 1) % MAX; Get setzt first = (first + 1) % MAX und liest buf[first]). Welchen Index hat ${askLast ? 'last' : 'first'} nach der Operationsfolge?`,
      code: `MAX = ${maxSize}, initial: first = 0, last = 1\nFolge: ${opsText}`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(expectedIdx),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `Jedes erfolgreiche Put rückt last um +1 mod ${maxSize} weiter, jedes erfolgreiche Get rückt first um +1 mod ${maxSize} weiter.\nEndzustand laut Simulation: first = ${finalStep.first}, last = ${finalStep.last}. Gesucht war ${askLast ? 'last' : 'first'} = ${expectedIdx}.`,
      scriptRef: 'Skript Kap. 8.3 · S. 258–260',
      points: 4,
      labPreset: { lab: 'ringbuffer', data: { maxSize, ops } }
    };
  }

  function genStackQueueLinkedList(rng) {
    if (rng() < 0.55) {
      const nums = uniqueInts(rng, 5, 1, 25);
      const stack = [];
      const popped = [];
      const ops = [
        `push(${nums[0]})`,
        `push(${nums[1]})`,
        'pop()',
        `push(${nums[2]})`,
        `push(${nums[3]})`,
        'pop()',
        `push(${nums[4]})`,
        'pop()',
        'pop()'
      ];
      stack.push(nums[0], nums[1]);
      popped.push(stack.pop());
      stack.push(nums[2], nums[3]);
      popped.push(stack.pop());
      stack.push(nums[4]);
      popped.push(stack.pop());
      popped.push(stack.pop());

      const expectedStr = popped.join(', ');
      return {
        id: nextId('trees_linear', 'stack_lifo'),
        categoryId: 'trees_linear',
        moduleId: 'm4',
        topicId: TOPIC_MAP.ringbuffer,
        title: 'Stack (LIFO): Ausgabe der pop()-Folge',
        type: 'text',
        prompt: 'Auf einem zunächst leeren Stack (LIFO – Last In, First Out) wird die folgende Sequenz ausgeführt. Gib die exakte Reihenfolge der von pop() zurückgelieferten Werte an.',
        code: ops.join(' → '),
        options: null,
        placeholder: 'Werte mit Komma oder Leerzeichen',
        expected: expectedStr,
        expectedIndex: null,
        acceptedFormats: [popped.join(' ')],
        explanation: `LIFO-Spur: push(${nums[0]}), push(${nums[1]}) → pop() liefert ${popped[0]}; push(${nums[2]}), push(${nums[3]}) → pop() liefert ${popped[1]}; push(${nums[4]}) → pop() liefert ${popped[2]}, dann ${popped[3]}. (Auf dem Stack verbleibt ${stack[0]}.)`,
        scriptRef: 'Skript Kap. 8.2 · S. 250–255',
        points: 2,
        labPreset: null
      };
    }

    return buildMcQuestion(
      {
        id: nextId('trees_linear', 'slist_ops'),
        categoryId: 'trees_linear',
        moduleId: 'm4',
        topicId: TOPIC_MAP.lists_stacks,
        title: 'Einfach verkettete Liste vs. Array: Laufzeiten',
        prompt: 'Welche Aussage vergleicht den Direktzugriff auf das k-te Element und das Einfügen am Listenanfang (head) bei einem Array und einer einfach verketteten Liste korrekt?',
        code: null,
        explanation: 'Arrays bieten O(1) Direktzugriff über Indexrechnung, erfordern aber O(n) Verschiebungen beim Einfügen am Anfang. Eine einfach verkettete Liste fügt am head in O(1) ein, benötigt aber O(n) für den Zugriff auf Position k.',
        scriptRef: 'Skript Kap. 8.1 · S. 232–248',
        points: 2,
        labPreset: null
      },
      'Array: Zugriff O(1), Einfügen vorn O(n) — Liste: Zugriff O(n), Einfügen am head O(1)',
      [
        'Array: Zugriff O(1), Einfügen vorn O(1) — Liste: Zugriff O(log n), Einfügen am head O(1)',
        'Array: Zugriff O(n), Einfügen vorn O(1) — Liste: Zugriff O(1), Einfügen am head O(n)',
        'Beide Strukturen benötigen O(1) für Zugriff und O(1) für Einfügen am Anfang'
      ],
      rng
    );
  }

  function genBstLeafCount(rng) {
    const ALGOS = getAlgos();
    const usePreset = rng() < 0.25;
    const keys = usePreset
      ? [34, 51, 75, 27, 0, 94, 69, 76, 42, 37]
      : uniqueInts(rng, randInt(rng, 7, 9), 5, 95);
    const trace = ALGOS.bstAvlTrace(keys, { avl: false, mode: 'incremental' });
    const nodes = collectTreeNodes(trace.finalTree, []);
    const leaves = nodes.filter((n) => !n.left && !n.right).map((n) => n.key);

    return {
      id: nextId('trees_linear', 'bst_leaves'),
      categoryId: 'trees_linear',
      moduleId: 'm4',
      topicId: TOPIC_MAP.trees_bst,
      title: 'Binärer Suchbaum (Kap. 9.3): Anzahl der Blätter',
      type: 'number',
      prompt: `Die Schlüssel [${keys.join(', ')}] werden in genau dieser Reihenfolge in einen zunächst leeren Binären Suchbaum (BST, ohne Ausgleich) eingefügt. Wie viele Blätter (Knoten ohne Kinder) besitzt der entstandene Baum?`,
      code: `Einfügereihenfolge: ${keys.join(', ')}\nBaumtyp: Binärer Suchbaum (BST, kein AVL-Ausgleich)`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(leaves.length),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `Nach schrittweisem Einfügen in den BST besitzen genau ${leaves.length} Knoten weder ein linkes noch ein rechtes Kind (Blätter: ${leaves.join(', ')}).`,
      scriptRef: 'Skript Kap. 9.3 · S. 269–277',
      points: 4,
      labPreset: { lab: 'avl', data: { keys, avl: false, mode: 'incremental' } }
    };
  }

  function genQueueOutputSequence(rng) {
    const usePreset = rng() < 0.25;
    const nums = usePreset
      ? [56, 90, 89, 80, 17, 68, 67]
      : uniqueInts(rng, 7, 11, 95);
    const q = [];
    const out = [];
    q.push(nums[0], nums[1]);
    out.push(q.shift());
    q.push(nums[2], nums[3], nums[4]);
    out.push(q.shift());
    q.push(nums[5]);
    out.push(q.shift());
    q.push(nums[6]);
    out.push(q.shift(), q.shift());

    const expectedStr = out.join(' ');
    const code =
      `put(q, ${nums[0]}); put(q, ${nums[1]});\n` +
      `printf("%d ", get(q));\n` +
      `put(q, ${nums[2]}); put(q, ${nums[3]}); put(q, ${nums[4]});\n` +
      `printf("%d ", get(q));\n` +
      `put(q, ${nums[5]});\n` +
      `printf("%d ", get(q));\n` +
      `put(q, ${nums[6]});\n` +
      `printf("%d %d", get(q), get(q));`;

    return {
      id: nextId('trees_linear', 'queue_fifo'),
      categoryId: 'trees_linear',
      moduleId: 'm4',
      topicId: TOPIC_MAP.ringbuffer,
      title: 'Queue (FIFO): Ausgabe der `put`/`get`-Sequenz',
      type: 'text',
      prompt: 'Auf einer zunächst leeren Queue (FIFO – First In, First Out) wird der folgende C-Code ausgeführt. Welche fünf Zahlen erscheinen nacheinander auf stdout?',
      code,
      options: null,
      placeholder: 'Werte mit Komma oder Leerzeichen',
      expected: expectedStr,
      expectedIndex: null,
      acceptedFormats: [out.join(', ')],
      explanation: `Eine Queue arbeitet nach FIFO (das älteste Element wird zuerst entnommen). Ausgabe der 5 get()-Aufrufe: ${expectedStr}. (In der Queue verbleiben ${q.join(', ')}.)`,
      scriptRef: 'Skript Kap. 8.3 · S. 256–260 (Probeklausur G1)',
      points: 3,
      labPreset: null
    };
  }

  function genTreeTraversalIdentify(rng) {
    const ALGOS = getAlgos();
    const keys = uniqueInts(rng, 6, 10, 89);
    const trace = ALGOS.bstAvlTrace(keys, { avl: false, mode: 'incremental' });
    const askStackDepth = rng() < 0.35;

    if (askStackDepth) {
      const h = trace.finalTree.h;
      return {
        id: nextId('trees_linear', 'tree_stack_depth'),
        categoryId: 'trees_linear',
        moduleId: 'm4',
        topicId: TOPIC_MAP.trees_trav,
        title: 'Baumdurchlauf (KGÜ 8.P.a): Maximale Rekursions-Stacktiefe',
        type: 'number',
        prompt: `In einen leeren BST werden die Schlüssel [${keys.join(', ')}] eingefügt. Anschließend wird der Baum rekursiv (Pre-/In-/Postorder, ohne NULL-Aufrufe) durchlaufen. Wie viele rekursive Funktionsaufrufe liegen MAXIMAL gleichzeitig auf dem Laufzeitstack (= Baumhöhe h mit Blatthöhe 1)?`,
        code: `Einfügereihenfolge BST: ${keys.join(', ')}`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(h),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Der rekursive Baumdurchlauf steigt maximal bis zu einem tiefsten Blatt ab. Die maximale Anzahl gleichzeitiger aktiver Knoten-Frames entspricht daher genau der Baumhöhe h = ${h} (Blatt h = 1).`,
        scriptRef: 'Skript Kap. 9.2 · S. 265–268 (KGÜ 8.P.a)',
        points: 3,
        labPreset: { lab: 'avl', data: { keys, avl: false, mode: 'incremental' } }
      };
    }

    const kind = pick(rng, ['preorder', 'inorder', 'postorder']);
    const seq = trace.traversals[kind];
    const labelMap = {
      preorder: 'Preorder (Wurzel – Links – Rechts)',
      inorder: 'Inorder (Links – Wurzel – Rechts)',
      postorder: 'Postorder (Links – Rechts – Wurzel)'
    };
    const correct = labelMap[kind];
    const distractors = Object.keys(labelMap)
      .filter((k) => k !== kind)
      .map((k) => labelMap[k])
      .concat(['Levelorder (Breitendurchlauf)']);

    return buildMcQuestion(
      {
        id: nextId('trees_linear', 'tree_ident'),
        categoryId: 'trees_linear',
        moduleId: 'm4',
        topicId: TOPIC_MAP.trees_trav,
        title: 'Baumdurchlauf (KGÜ 8.V.a): Durchlaufschema erkennen',
        prompt: `Gegeben ist der BST aus Einfügereihenfolge [${keys.join(', ')}] (Wurzel = ${keys[0]}). Welches Durchlaufschema erzeugt die folgende Knotenausgabe?`,
        code: `Ausgabe: ${seq.join(', ')}`,
        explanation: `Erkennungsmerkmal: Bei Preorder steht die Wurzel (${keys[0]}) GANZ VORN, bei Postorder GANZ HINTEN, und bei Inorder im BST ist die Folge stets streng aufsteigend sortiert → ${correct}.`,
        scriptRef: 'Skript Kap. 9.2 · S. 265–268 (KGÜ 8.V.a)',
        points: 2,
        labPreset: { lab: 'avl', data: { keys, avl: false, mode: 'incremental' } }
      },
      correct,
      distractors,
      rng
    );
  }

  function genBstDeleteQuestion(rng) {
    const ALGOS = getAlgos();
    if (rng() < 0.35) {
      return buildMcQuestion(
        {
          id: nextId('trees_linear', 'bst_delete_cases'),
          categoryId: 'trees_linear',
          moduleId: 'm4',
          topicId: TOPIC_MAP.trees_bst,
          title: 'BST-Löschen (Kap. 9.3): Die 3 Löschfälle',
          prompt: 'In einem Binären Suchbaum (BST) soll ein innerer Knoten `v` gelöscht werden, der ZWEI nicht-leere Teilbäume besitzt (Fall 3). Welcher Knoten ersetzt `v`, damit die Suchbaumeigenschaft erhalten bleibt?',
          code: 'Fall 1: Blatt -> direkt entfernen\nFall 2: 1 Kind -> Kind rückt nach\nFall 3: 2 Kinder -> ?',
          explanation: 'Bei 2 Kindern ersetzt man den Schlüssel von `v` durch den Inorder-Nachfolger (kleinster Schlüssel im rechten Teilbaum, d. h. einmal rechts, dann maximal links) oder symmetrisch durch den Inorder-Vorgänger (größter Schlüssel im linken Teilbaum). Dieser Ersatzknoten hat höchstens ein Kind und lässt sich nach Fall 1/2 entfernen.',
          scriptRef: 'Skript Kap. 9.3 · S. 274–277',
          points: 3,
          labPreset: { lab: 'bst', data: { keys: [30, 15, 45, 10, 20, 5, 25, 22], deleteKey: 15, avl: false } }
        },
        'Der Inorder-Nachfolger (kleinster Knoten im rechten Teilbaum) bzw. Inorder-Vorgänger (größter Knoten im linken Teilbaum)',
        [
          'Stets die Wurzel des gesamten Baums',
          'Das rechte Kind von v, wobei der linke Teilbaum verworfen wird',
          'Ein beliebiges Blatt des Baums, danach wird der Baum neu sortiert'
        ],
        rng
      );
    }

    const scenarios = [
      { keys: [50, 30, 70, 20, 40, 60, 80, 35, 45], delKey: 30 },
      { keys: [30, 15, 45, 10, 20, 5, 25, 22], delKey: 15 },
      { keys: [40, 20, 60, 10, 30, 50, 70, 55, 65], delKey: 40 },
      { keys: [45, 25, 65, 15, 35, 55, 75, 52, 60], delKey: 65 }
    ];
    const sc = pick(rng, scenarios);
    const trace = ALGOS.bstDeleteTrace(sc.keys, sc.delKey);
    const askReplacement = rng() < 0.55;

    if (askReplacement) {
      return {
        id: nextId('trees_linear', 'bst_delete_succ'),
        categoryId: 'trees_linear',
        moduleId: 'm4',
        topicId: TOPIC_MAP.trees_bst,
        title: `BST-Löschen (Kap. 9.3): Inorder-Nachfolger beim Löschen von ${sc.delKey}`,
        type: 'number',
        prompt: `In einen leeren Binären Suchbaum (BST) werden [${sc.keys.join(', ')}] nacheinander eingefügt. Nun wird der Knoten ${sc.delKey} (Fall 3: 2 Kinder) gelöscht und durch seinen Inorder-Nachfolger (kleinster Knoten im rechten Teilbaum) ersetzt. Welcher Schlüssel ersetzt ${sc.delKey}?`,
        code: `BST Einfügereihenfolge: ${sc.keys.join(', ')}\nLösche Knoten: ${sc.delKey} (mit Inorder-Nachfolger)`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(trace.replacementKey),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Der Inorder-Nachfolger von ${sc.delKey} ist der kleinste Schlüssel im rechten Teilbaum von ${sc.delKey} → ${trace.replacementKey}. Preorder danach: [${trace.traversals.preorder.join(', ')}].`,
        scriptRef: 'Skript Kap. 9.3 · S. 274–277',
        points: 4,
        labPreset: { lab: 'bst', data: { keys: sc.keys, deleteKey: sc.delKey, avl: false } }
      };
    }

    const expectedPre = trace.traversals.preorder.join(', ');
    return {
      id: nextId('trees_linear', 'bst_delete_pre'),
      categoryId: 'trees_linear',
      moduleId: 'm4',
      topicId: TOPIC_MAP.trees_bst,
      title: `BST-Löschen (Kap. 9.3): Preorder nach Löschen von ${sc.delKey}`,
      type: 'text',
      prompt: `In einen leeren BST werden [${sc.keys.join(', ')}] eingefügt. Danach wird ${sc.delKey} gelöscht (Fall 3: Ersetzen durch den Inorder-Nachfolger = Minimum im rechten Teilbaum). Gib die Preorder-Ausgabe (W-L-R) des resultierenden Baums an.`,
      code: `BST Einfügereihenfolge: ${sc.keys.join(', ')}\nLösche Knoten: ${sc.delKey} (Ersatz = Inorder-Nachfolger)`,
      options: null,
      placeholder: 'Knotenfolge mit Komma oder Leerzeichen',
      expected: expectedPre,
      expectedIndex: null,
      acceptedFormats: [trace.traversals.preorder.join(' ')],
      explanation: `${sc.delKey} wird durch seinen Inorder-Nachfolger ${trace.replacementKey} ersetzt. Ergebnis-Preorder: [${expectedPre}] (Inorder bleibt sortiert: [${trace.traversals.inorder.join(', ')}]).`,
      scriptRef: 'Skript Kap. 9.3 · S. 274–277',
      points: 4,
      labPreset: { lab: 'bst', data: { keys: sc.keys, deleteKey: sc.delKey, avl: false } }
    };
  }

  function generateTreesLinearCategory(rng, forcedSub) {
    if (forcedSub === 'linear') {
      return pick(rng, [genQueueOutputSequence, genRingbufferQuestion, genStackQueueLinkedList])(rng);
    }
    if (forcedSub === 'tree') {
      return pick(rng, [
        genTreeTraversal,
        genAvlHeightAndBf,
        genAvlRotationMc,
        genBstLeafCount,
        genBstDeleteQuestion,
        genTreeTraversalIdentify
      ])(rng);
    }
    return pick(rng, [
      genTreeTraversal,
      genAvlHeightAndBf,
      genAvlRotationMc,
      genRingbufferQuestion,
      genQueueOutputSequence,
      genStackQueueLinkedList,
      genBstLeafCount,
      genBstDeleteQuestion,
      genTreeTraversalIdentify
    ])(rng);
  }

  // ---------------------------------------------------------------------------
  // Category 7: Graphen & Algorithmenentwurf (Kap. 10–11) — via ALGOS
  // ---------------------------------------------------------------------------

  function buildPerturbedGraph(rng, directed) {
    const ALGOS = getAlgos();
    const base = ALGOS.PRESETS && ALGOS.PRESETS.graphDefault
      ? JSON.parse(JSON.stringify(ALGOS.PRESETS.graphDefault))
      : {
          directed: false,
          nodes: [
            { id: 'A', x: 80, y: 140 },
            { id: 'B', x: 220, y: 60 },
            { id: 'C', x: 220, y: 220 },
            { id: 'D', x: 380, y: 60 },
            { id: 'E', x: 380, y: 220 },
            { id: 'F', x: 520, y: 140 }
          ],
          edges: [
            { u: 'A', v: 'B', w: 4 },
            { u: 'A', v: 'C', w: 2 },
            { u: 'B', v: 'C', w: 1 },
            { u: 'B', v: 'D', w: 5 },
            { u: 'C', v: 'D', w: 8 },
            { u: 'C', v: 'E', w: 10 },
            { u: 'D', v: 'E', w: 2 },
            { u: 'D', v: 'F', w: 6 },
            { u: 'E', v: 'F', w: 3 }
          ]
        };

    base.directed = Boolean(directed);
    const keepDefault = rng() < 0.25 && !directed;
    if (!keepDefault) {
      // Assign distinct positive integer weights so MST / shortest paths are fresh & unambiguous
      const weights = uniqueInts(rng, base.edges.length, 1, 18);
      base.edges = base.edges.map((e, idx) => ({
        u: e.u,
        v: e.v,
        w: weights[idx]
      }));
    }
    return base;
  }

  function genDijkstraDistance(rng) {
    const ALGOS = getAlgos();
    const graph = buildPerturbedGraph(rng, false);
    const startNode = graph.nodes[0].id;
    const res = ALGOS.graphTrace('dijkstra', graph, startNode);
    const finalStep = res.steps[res.steps.length - 1];
    const distMap = (res.result && res.result.dist) || finalStep.dist;
    const predMap = (res.result && res.result.pred) || finalStep.pred || {};

    // 50% multi-target distance vector (like Probeklausur G1 E10), 50% single target
    const candidates = graph.nodes
      .map((n) => n.id)
      .filter((id) => id !== startNode && Number.isFinite(distMap[id]));

    if (candidates.length >= 4 && rng() < 0.5) {
      const targets = candidates.slice(-4);
      const distList = targets.map((id) => distMap[id]);
      const expectedStr = distList.join(', ');
      return {
        id: nextId('graphs_design', 'dijkstra_multi'),
        categoryId: 'graphs_design',
        moduleId: 'm4',
        topicId: TOPIC_MAP.graphs_dijkstra,
        title: `Dijkstra (Kap. 10.2): Distanzen ab ${startNode} zu (${targets.join(', ')})`,
        type: 'text',
        prompt: `Bestimme mit Dijkstra (Skript Kap. 10.2: BLUE/GREEN/ORANGE) die kürzesten Gesamtdistanzen ab Startknoten ${startNode} zu den 4 Knoten ${targets.join(', ')} in genau dieser Reihenfolge.`,
        code: `Startknoten: ${startNode}\nZielknoten (Reihenfolge): ${targets.join(', ')}\nKanten (ungerichtet):\n${formatGraphEdges(graph)}`,
        options: null,
        placeholder: 'Werte mit Komma oder Leerzeichen',
        expected: expectedStr,
        expectedIndex: null,
        acceptedFormats: [distList.join(' ')],
        explanation: `Enddistanzen ab ${startNode}: ${targets.map((id) => `${id}=${distMap[id]}`).join(', ')}.\nGesuchte Folge: ${expectedStr}.`,
        scriptRef: 'Skript Kap. 10.2 · S. 284–294 (Probeklausur G1)',
        points: 5,
        labPreset: { lab: 'graph', data: { algo: 'dijkstra', startNode, graph } }
      };
    }

    // Prefer farthest reachable node (e.g., last node F)
    const target = candidates[candidates.length - 1];
    const expectedDist = distMap[target];

    // Reconstruct path from ALGOS result.paths or pred map
    const path = (res.result && res.result.paths && res.result.paths[target]) || [];
    if (path.length === 0) {
      let cur = target;
      let guard = 0;
      while (cur && guard < 20) {
        path.unshift(cur);
        if (cur === startNode) break;
        cur = predMap[cur];
        guard++;
      }
    }

    return {
      id: nextId('graphs_design', 'dijkstra_dist'),
      categoryId: 'graphs_design',
      moduleId: 'm4',
      topicId: TOPIC_MAP.graphs_dijkstra,
      title: `Dijkstra (Kap. 10.2): Kürzeste Distanz ${startNode} → ${target}`,
      type: 'number',
      prompt: `Berechne mit dem Algorithmus von Dijkstra (Skript Kap. 10.2: BLUE/GREEN/ORANGE) die kürzeste Pfadlänge von Startknoten ${startNode} zu Knoten ${target} im folgenden ungerichteten gewichteten Graphen.`,
      code: `Knoten: ${graph.nodes.map((n) => n.id).join(', ')}\nKanten (ungerichtet):\n${formatGraphEdges(graph)}`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(expectedDist),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `Kürzester Pfad (ORANGE-Kanten): ${path.join(' → ')} mit Gesamtgewicht ${expectedDist}.\nAlle Enddistanzen ab ${startNode}: ${graph.nodes.map((n) => `${n.id}=${distMap[n.id]}`).join(', ')}.`,
      scriptRef: 'Skript Kap. 10.2 · S. 284–294',
      points: 5,
      labPreset: { lab: 'graph', data: { algo: 'dijkstra', startNode, graph } }
    };
  }

  function genDijkstraConceptMc(rng) {
    const bank = [
      {
        tag: 'dijk_colors',
        title: 'Dijkstra (Kap. 10.2): Bedeutung von BLUE, GREEN, ORANGE',
        prompt: 'Welche Bedeutung haben die drei Farben BLUE, GREEN und ORANGE im Dijkstra-Algorithmus nach Skript Kap. 10.2?',
        correct: 'BLUE = endgültig bestimmte Knoten, GREEN = entdeckte Randknoten (Kandidaten), ORANGE = Kanten des aktuellen Kürzeste-Wege-Baums',
        distractors: [
          'BLUE = unbesuchte Knoten, GREEN = fertige Knoten, ORANGE = verworfene Zykluskanten',
          'BLUE = Startknoten, GREEN = Zielknoten, ORANGE = alle noch nicht geprüften Kanten',
          'BLUE = bereits relaxierte Kanten, GREEN = Rückwärtskanten, ORANGE = MST-Kanten'
        ],
        explanation: 'Im Skript Kap. 10.2 markiert BLUE die Knoten mit final minimaler Distanz, GREEN die erreichbaren Nachbarknoten im Rand (Priority Queue) und ORANGE die Vorgängerkanten des aktuellen Kürzeste-Wege-Baums.',
        scriptRef: 'Skript Kap. 10.2 · S. 284–294'
      },
      {
        tag: 'dijk_neg',
        title: 'Dijkstra: Warum sind negative Kantengewichte unzulässig?',
        prompt: 'Warum funktioniert der Standard-Dijkstra-Algorithmus bei Graphen mit negativen Kantengewichten im Allgemeinen NICHT korrekt?',
        correct: 'Sobald ein Knoten als BLUE finalisiert wurde, kann eine später entdeckte negative Kante einen noch kürzeren Weg zu ihm erzeugen, der nicht mehr korrigiert wird',
        distractors: [
          'Weil negative Zahlen in C nicht in einer Adjazenzmatrix gespeichert werden können',
          'Weil Dijkstra stets alle Kanten nach Gewicht absteigend sortiert',
          'Negative Kantengewichte sind nur in ungerichteten Bäumen verboten, in gerichteten Graphen funktioniert Dijkstra immer'
        ],
        explanation: 'Die Greedy-Invariante von Dijkstra setzt voraus, dass ein verlängerter Pfad nie kürzer wird (Gewichte ≥ 0). Bei negativen Kanten ist diese Monotonie verletzt — ein bereits finalisierter BLUE-Knoten könnte nachträglich verbessert werden.',
        scriptRef: 'Skript Kap. 10.2 · S. 284–294'
      }
    ];
    const item = pick(rng, bank);
    const ALGOS = getAlgos();
    const g = ALGOS.PRESETS && ALGOS.PRESETS.graphDefault ? ALGOS.PRESETS.graphDefault : buildPerturbedGraph(rng, false);
    return buildMcQuestion(
      {
        id: nextId('graphs_design', item.tag),
        categoryId: 'graphs_design',
        moduleId: 'm4',
        topicId: TOPIC_MAP.graphs_dijkstra,
        title: item.title,
        prompt: item.prompt,
        code: null,
        explanation: item.explanation,
        scriptRef: item.scriptRef,
        points: 2,
        labPreset: { lab: 'graph', data: { algo: 'dijkstra', startNode: g.nodes[0].id, graph: g } }
      },
      item.correct,
      item.distractors,
      rng
    );
  }

  function genKruskalWeight(rng) {
    const ALGOS = getAlgos();
    const graph = buildPerturbedGraph(rng, false);
    const res = ALGOS.graphTrace('kruskal', graph, graph.nodes[0].id);
    const finalStep = res.steps[res.steps.length - 1];
    const totalWeight = res.result && typeof res.result.totalWeight === 'number'
      ? res.result.totalWeight
      : finalStep.totalWeight;
    const accepted = (res.result && res.result.acceptedEdges) || finalStep.acceptedEdges || [];

    return {
      id: nextId('graphs_design', 'kruskal_mst'),
      categoryId: 'graphs_design',
      moduleId: 'm4',
      topicId: TOPIC_MAP.graphs_kruskal,
      title: 'Kruskal MST (Kap. 10.5): Gesamtgewicht des Minimalen Spannbaums',
      type: 'number',
      prompt: `Berechne mit dem Algorithmus von Kruskal (Skript Kap. 10.5) das Gesamtgewicht eines Minimalen Spannbaums (MST) für den gegebenen zusammenhängenden, ungerichteten Graphen mit ${graph.nodes.length} Knoten.`,
      code: `Knoten (${graph.nodes.length}): ${graph.nodes.map((n) => n.id).join(', ')}\nKanten:\n${formatGraphEdges(graph)}`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(totalWeight),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: `Kruskal sortiert alle Kanten aufsteigend nach Gewicht und nimmt genau |V| − 1 = ${graph.nodes.length - 1} kreisfreie Kanten auf:\n${accepted.map((e) => `${e.u}--${e.v} (${e.w})`).join(', ')}.\nGesamtgewicht = ${totalWeight}.`,
      scriptRef: 'Skript Kap. 10.5 · S. 311–316',
      points: 5,
      labPreset: { lab: 'graph', data: { algo: 'kruskal', startNode: graph.nodes[0].id, graph } }
    };
  }

  function genGraphTraversalOrder(rng) {
    const ALGOS = getAlgos();
    const algo = pick(rng, ['bfs', 'dfs']);
    const graph = buildPerturbedGraph(rng, false);
    const startNode = pick(rng, ['A', 'B', 'C']);
    const res = ALGOS.graphTrace(algo, graph, startNode);
    const finalStep = res.steps[res.steps.length - 1];
    const order = (res.result && res.result.order) || finalStep.order;
    const expectedStr = order.join(', ');
    const algoName = algo === 'bfs' ? 'Breitensuche (BFS, Queue)' : 'Tiefensuche (DFS, Stack)';

    return {
      id: nextId('graphs_design', `graph_${algo}`),
      categoryId: 'graphs_design',
      moduleId: 'm4',
      topicId: TOPIC_MAP.graphs_traversal,
      title: `${algo.toUpperCase()} (Kap. 10.4): Besuchsreihenfolge ab ${startNode}`,
      type: 'text',
      prompt: `Bestimme die Besuchsreihenfolge der ${algoName} ab Startknoten ${startNode} (Nachbarn in alphabetischer Reihenfolge, bei DFS kleinster Nachbar zuerst oben auf dem Stack).`,
      code: `Startknoten: ${startNode}\nKanten (ungerichtet):\n${graph.edges.map((e) => `${e.u} -- ${e.v}`).join('\n')}`,
      options: null,
      placeholder: 'Knotenfolge mit Komma oder Leerzeichen',
      expected: expectedStr,
      expectedIndex: null,
      acceptedFormats: [order.join(' '), order.join('')],
      explanation: `Exakte ${algo.toUpperCase()}-Besuchsreihenfolge ab ${startNode}: ${expectedStr}.`,
      scriptRef: 'Skript Kap. 10.4 · S. 301–310',
      points: 4,
      labPreset: { lab: 'graph', data: { algo, startNode, graph } }
    };
  }

  function genAlgoDesignMc(rng) {
    const bank = [
      {
        tag: 'design_greedy',
        title: 'Algorithmenentwurf (Kap. 11): Greedy-Gegenbeispiel',
        prompt: 'Ein Münzsystem besitzt die Werte {1, 3, 4} und es soll der Betrag 6 mit möglichst wenigen Münzen gewechselt werden. Was liefert der Greedy-Algorithmus im Vergleich zur optimalen Lösung?',
        code: 'Münzen = {1, 3, 4},   Zielbetrag = 6',
        correct: 'Greedy wählt 4 + 1 + 1 (3 Münzen), optimal ist jedoch 3 + 3 (2 Münzen) → Greedy ist hier nicht optimal',
        distractors: [
          'Greedy findet stets die optimale Lösung 3 + 3 (2 Münzen)',
          'Greedy terminiert bei diesem Münzsystem nicht',
          'Optimal sind 4 + 1 + 1 (3 Münzen), weil stets die größte Münze enthalten sein muss'
        ],
        explanation: 'Greedy-Algorithmen treffen lokal optimale Entscheidungen ohne Rücknahme. Nur wenn das Problem die Greedy-Choice-Eigenschaft erfüllt (wie bei Kruskal, Dijkstra oder Euro-Münzen), ist Greedy global optimal. Bei {1, 3, 4} scheitert Greedy für Betrag 6.',
        scriptRef: 'Skript Kap. 11 · S. 336–342'
      },
      {
        tag: 'design_dc',
        title: 'Algorithmenentwurf (Kap. 11): Divide & Conquer',
        prompt: 'Welche der folgenden Algorithmen folgen alle dem Paradigma „Teile und Herrsche“ (Divide & Conquer)?',
        code: null,
        correct: 'Binäre Suche, Quicksort, fastpow (Exponentiation by Squaring)',
        distractors: [
          'Kruskal, Dijkstra, Bubble Sort',
          'Insertion Sort, Selection Sort, Lineare Suche',
          'Breitensuche (BFS), Tiefensuche (DFS), Counting Sort'
        ],
        explanation: 'Teile und Herrsche zerlegt ein Problem rekursiv in kleinere Teilprobleme derselben Struktur und kombiniert deren Lösungen — klassische GGI-1-Vertreter sind Binäre Suche, Quicksort und fastpow.',
        scriptRef: 'Skript Kap. 11 · S. 333–338'
      },
      {
        tag: 'design_dp',
        title: 'Algorithmenentwurf (Kap. 11): Dynamische Programmierung vs. Heuristik',
        prompt: 'Wodurch unterscheidet sich Dynamische Programmierung (DP) wesentlich von einer Heuristik?',
        code: null,
        correct: 'DP speichert Teilergebnisse überlappender Teilprobleme und liefert bei optimaler Teilstruktur exakte Lösungen; Heuristiken opfern die Optimalitätsgarantie für schnelle Laufzeit',
        distractors: [
          'DP liefert immer nur Näherungslösungen, während Heuristiken stets das globale Optimum garantieren',
          'DP erfordert zwingend Zufallszahlen, Heuristiken sind immer deterministisch',
          'Heuristiken haben stets exponentielle Laufzeit, DP stets O(1)'
        ],
        explanation: 'Dynamische Programmierung vermeidet Mehrfachberechnungen (z. B. Fibonacci von O(2ⁿ) auf O(n)) und findet exakte Optima. Heuristiken (z. B. Nearest-Neighbor beim TSP) liefern rasch gute, aber nicht garantiert optimale Lösungen.',
        scriptRef: 'Skript Kap. 11 · S. 343–353'
      }
    ];
    const item = pick(rng, bank);
    return buildMcQuestion(
      {
        id: nextId('graphs_design', item.tag),
        categoryId: 'graphs_design',
        moduleId: 'm4',
        topicId: TOPIC_MAP.algo_design,
        title: item.title,
        prompt: item.prompt,
        code: item.code,
        explanation: item.explanation,
        scriptRef: item.scriptRef,
        points: 3,
        labPreset: null
      },
      item.correct,
      item.distractors,
      rng
    );
  }

  function genAdjacencyMatrix(rng) {
    const directed = rng() < 0.5;
    const n = 4;
    const mat = Array.from({ length: n }, () => Array(n).fill(0));
    const edgeList = [];

    if (directed) {
      const allPairs = [];
      for (let u = 0; u < n; u++) {
        for (let v = 0; v < n; v++) {
          if (u !== v) allPairs.push([u, v]);
        }
      }
      const chosen = shuffle(rng, allPairs).slice(0, randInt(rng, 5, 6));
      chosen.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      chosen.forEach(([u, v]) => {
        mat[u][v] = 1;
        edgeList.push(`${u} -> ${v}`);
      });
    } else {
      const allPairs = [];
      for (let u = 0; u < n; u++) {
        for (let v = u + 1; v < n; v++) {
          allPairs.push([u, v]);
        }
      }
      const chosen = shuffle(rng, allPairs).slice(0, randInt(rng, 3, 5));
      chosen.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      chosen.forEach(([u, v]) => {
        mat[u][v] = 1;
        mat[v][u] = 1;
        edgeList.push(`${u} -- ${v}`);
      });
    }

    const rowIdx = randInt(rng, 0, n - 1);
    const askRow = rng() < 0.6;
    const row = mat[rowIdx];

    if (askRow) {
      const expectedStr = row.join(', ');
      return {
        id: nextId('graphs_design', 'adj_matrix_row'),
        categoryId: 'graphs_design',
        moduleId: 'm4',
        topicId: TOPIC_MAP.graphs_repr,
        title: `Adjazenzmatrix (Kap. 10.3): Zeile ${rowIdx} bestimmen`,
        type: 'text',
        prompt: `Gegeben ist ein ${directed ? 'gerichteter' : 'ungerichteter'}, ungewichteter Graph mit Knotenmenge V = {0, 1, 2, 3}. Wie lautet Zeile ${rowIdx} (Spalten 0 bis 3) der zugehörigen 4×4-Adjazenzmatrix A (1 = Kante vorhanden, 0 = keine Kante)?`,
        code: `Knoten: 0, 1, 2, 3 (${directed ? 'gerichtet: A[u][v] = 1 für u -> v' : 'ungerichtet: symmetrisch, A[u][v] = A[v][u] = 1'})\nKanten:\n${edgeList.join('\n')}`,
        options: null,
        placeholder: 'Werte mit Komma oder Leerzeichen',
        expected: expectedStr,
        expectedIndex: null,
        acceptedFormats: [row.join(' '), row.join('')],
        explanation: `In Zeile ${rowIdx} der Adjazenzmatrix steht an Spalte v genau dann eine 1, wenn eine Kante von ${rowIdx} nach v existiert${directed ? '' : ' (ungerichtet: beide Richtungen zählen)'}.\nZeile ${rowIdx}: [${expectedStr}].`,
        scriptRef: 'Skript Kap. 10.1 & 10.3 · S. 278–283, 295–300',
        points: 3,
        labPreset: null
      };
    }

    const onesTotal = mat.reduce((acc, r) => acc + r.reduce((s, v) => s + v, 0), 0);
    return {
      id: nextId('graphs_design', 'adj_matrix_ones'),
      categoryId: 'graphs_design',
      moduleId: 'm4',
      topicId: TOPIC_MAP.graphs_repr,
      title: 'Adjazenzmatrix (Kap. 10.3): Anzahl der 1-Einträge',
      type: 'number',
      prompt: `Ein ${directed ? 'gerichteter' : 'ungerichteter'}, ungewichteter Graph ohne Schlingen besitzt |V| = ${n} Knoten und |E| = ${edgeList.length} Kanten. Wie viele Einträge der gesamten 4×4-Adjazenzmatrix haben den Wert 1?`,
      code: `Graph: ${directed ? 'gerichtet' : 'ungerichtet'}, |V| = ${n}, |E| = ${edgeList.length}\nKanten:\n${edgeList.join('\n')}`,
      options: null,
      placeholder: 'Ganze Zahl eingeben',
      expected: String(onesTotal),
      expectedIndex: null,
      acceptedFormats: [],
      explanation: directed
        ? `In einem gerichteten Graphen entspricht jede Kante u -> v genau einem 1-Eintrag A[u][v] → insgesamt |E| = ${onesTotal} Einsen.`
        : `In einem ungerichteten Graphen (ohne Schlingen) ist die Adjazenzmatrix symmetrisch: jede Kante u -- v erzeugt zwei Einträge A[u][v] = A[v][u] = 1 → 2·|E| = ${onesTotal} Einsen.`,
      scriptRef: 'Skript Kap. 10.1 & 10.3 · S. 278–283, 295–300',
      points: 3,
      labPreset: null
    };
  }

  function genKruskalEdgeOrder(rng) {
    const ALGOS = getAlgos();
    // Always use distinct positive weights so Kruskal order is strictly unambiguous
    let graph = buildPerturbedGraph(rng, false);
    const weights = uniqueInts(rng, graph.edges.length, 1, 24);
    graph.edges = graph.edges.map((e, idx) => ({ u: e.u, v: e.v, w: weights[idx] }));

    const res = ALGOS.graphTrace('kruskal', graph, graph.nodes[0].id);
    const finalStep = res.steps[res.steps.length - 1];
    const accepted = (res.result && res.result.acceptedEdges) || finalStep.acceptedEdges || [];
    const rejected = (res.result && res.result.rejectedEdges) || finalStep.rejectedEdges || [];

    if (rejected.length >= 1 && rng() < 0.35) {
      const firstRej = rejected[0];
      const fmt = (e) => `${e.u}--${e.v} (${e.w})`;
      const correct = fmt(firstRej);
      const distractors = accepted
        .slice(0, 5)
        .map(fmt)
        .filter((s) => s !== correct);

      return buildMcQuestion(
        {
          id: nextId('graphs_design', 'kruskal_rej'),
          categoryId: 'graphs_design',
          moduleId: 'm4',
          topicId: TOPIC_MAP.graphs_kruskal,
          title: 'Kruskal MST (Kap. 10.5): Erste verworfene Zykluskante',
          prompt: `Der Algorithmus von Kruskal prüft alle Kanten streng nach aufsteigendem Gewicht. Welche Kante wird als ERSTE wegen Zyklusbildung verworfen (abgelehnt)?`,
          code: `Knoten (${graph.nodes.length}): ${graph.nodes.map((n) => n.id).join(', ')}\nKanten:\n${formatGraphEdges(graph)}`,
          explanation: `Kruskal sortiert alle Kanten aufsteigend. Bevor ${correct} geprüft wird, verbinden die leichteren aufgenommenen Kanten die Endpunkte ${firstRej.u} und ${firstRej.v} bereits in derselben Komponente → ${correct} würde einen Zyklus schließen und wird als erste Kante abgelehnt.`,
          scriptRef: 'Skript Kap. 10.5 · S. 311–316',
          points: 5,
          labPreset: { lab: 'graph', data: { algo: 'kruskal', startNode: graph.nodes[0].id, graph } }
        },
        correct,
        distractors,
        rng
      );
    }

    if (rng() < 0.55) {
      const edgeSeq = accepted.map((e) => `${e.u}-${e.v}`);
      const expectedStr = edgeSeq.join(', ');
      return {
        id: nextId('graphs_design', 'kruskal_edge_seq'),
        categoryId: 'graphs_design',
        moduleId: 'm4',
        topicId: TOPIC_MAP.graphs_kruskal,
        title: `Kruskal MST (Kap. 10.5): Alle ${accepted.length} MST-Kanten in Reihenfolge`,
        type: 'text',
        edgeSequenceCheck: true,
        prompt: `Führe den Algorithmus von Kruskal (Skript Kap. 10.5) auf dem Graphen aus. Gib alle |V| − 1 = ${accepted.length} aufgenommenen MST-Kanten in exakter Aufnahme-Reihenfolge an (Format: Kante als u-v, Reihenfolge der Endpunkte u-v / v-u beliebig).`,
        code: `Knoten (${graph.nodes.length}): ${graph.nodes.map((n) => n.id).join(', ')}\nKanten (alle Gewichte paarweise verschieden):\n${formatGraphEdges(graph)}`,
        options: null,
        placeholder: 'Kantenfolge als u-v mit Komma',
        expected: expectedStr,
        expectedIndex: null,
        acceptedFormats: [edgeSeq.join(' ')],
        explanation: `Kruskal nimmt genau |V| − 1 = ${accepted.length} kreisfreie Kanten aufsteigend nach Gewicht auf:\n${accepted.map((e, i) => `${i + 1}. ${e.u}-${e.v} (Gewicht ${e.w})`).join('\n')}${rejected.length ? `\nVerworfene Zykluskanten: ${rejected.map((e) => `${e.u}-${e.v}(${e.w})`).join(', ')}.` : ''}`,
        scriptRef: 'Skript Kap. 10.5 · S. 311–316 (Probeklausur G1)',
        points: 6,
        labPreset: { lab: 'graph', data: { algo: 'kruskal', startNode: graph.nodes[0].id, graph } }
      };
    }

    const first4 = accepted.slice(0, 4);
    const wList = first4.map((e) => e.w);
    const expectedStr = wList.join(', ');
    return {
      id: nextId('graphs_design', 'kruskal_order'),
      categoryId: 'graphs_design',
      moduleId: 'm4',
      topicId: TOPIC_MAP.graphs_kruskal,
      title: 'Kruskal MST (Kap. 10.5): Reihenfolge der ersten 4 MST-Kanten',
      type: 'text',
      prompt: `Führe den Algorithmus von Kruskal (Skript Kap. 10.5) auf dem Graphen aus. Gib die Gewichte der ersten 4 in den Minimalen Spannbaum aufgenommenen (kreisfreien) Kanten in exakter Aufnahme-Reihenfolge an.`,
      code: `Knoten (${graph.nodes.length}): ${graph.nodes.map((n) => n.id).join(', ')}\nKanten:\n${formatGraphEdges(graph)}`,
      options: null,
      placeholder: 'Werte mit Komma oder Leerzeichen',
      expected: expectedStr,
      expectedIndex: null,
      acceptedFormats: [wList.join(' ')],
      explanation: `Kruskal nimmt kreisfreie Kanten streng aufsteigend nach Gewicht auf:\n${first4.map((e, i) => `${i + 1}. ${e.u}--${e.v} (Gewicht ${e.w})`).join('\n')}${rejected.length ? `\nHinweis: Verworfene Zykluskanten werden übersprungen (z. B. ${rejected[0].u}--${rejected[0].v} mit ${rejected[0].w}).` : ''}`,
      scriptRef: 'Skript Kap. 10.5 · S. 311–316',
      points: 5,
      labPreset: { lab: 'graph', data: { algo: 'kruskal', startNode: graph.nodes[0].id, graph } }
    };
  }

  function genGraphTheoryBacktrackingMc(rng) {
    const bank = [
      {
        tag: 'kruskal_max_st',
        title: 'Spannbäume (KGÜ 10.V.a): Maximaler Spannbaum & Abbruch bei Kruskal',
        prompt: 'Welche Änderung am Kruskal-Algorithmus liefert einen MAXIMALEN Spannbaum, und ist die sortierte Kantenliste L bei Terminierung stets leer?',
        code: null,
        correct: 'Kanten absteigend nach Gewicht sortieren; L ist NICHT zwingend leer, da Kruskal abbricht sobald |V| − 1 Kanten aufgenommen wurden',
        distractors: [
          'Kanten absteigend sortieren; L ist am Ende stets leer, weil immer alle Kanten geprüft werden müssen',
          'Startknoten mit maximalem Grad wählen; L ist stets leer',
          'Kruskal kann nur minimale Spannbäume berechnen, keine maximalen'
        ],
        explanation: 'Absteigende Sortierung der Kanten liefert den maximalen Spannbaum. Da Kruskal terminiert, sobald |T| = |V| − 1 Kanten erreicht sind, bleiben schwerere Restkanten oft ungeprüft in L zurück.',
        scriptRef: 'Skript Kap. 10.5 · S. 309–316 (KGÜ 10.V.a)'
      },
      {
        tag: 'graph_tree_char',
        title: 'Grapheigenschaften (KGÜ 9.V.b): Wann ist ein Graph ein Baum?',
        prompt: 'Ein ungerichteter Graph G = (V, E) besitzt |V| = 8 Knoten. Welche Bedingung garantiert, dass G ein Baum ist?',
        code: null,
        correct: 'G ist zusammenhängend und zyklenfrei (äquivalent: zusammenhängend mit exakt |E| = 7 Kanten)',
        distractors: [
          'G besitzt mindestens 8 Kanten und keine Schlingen',
          'G ist zyklenfrei mit |E| = 5 Kanten',
          'Jeder Knoten in G hat Grad 2'
        ],
        explanation: 'Ein Baum ist ein zusammenhängender, zyklenfreier ungerichteter Graph. Auf |V| Knoten hat jeder Baum exakt |V| − 1 Kanten (bei |E| = 5 zerfällt der Graph in einen Wald aus mehreren Komponenten).',
        scriptRef: 'Skript Kap. 10.1 & 10.5 · S. 278–283 (KGÜ 9.V.b)'
      },
      {
        tag: 'design_bt_bb',
        title: 'Algorithmenentwurf (KGÜ 11.P.b): Backtracking vs. Branch-and-Bound',
        prompt: 'Beim Springerweg- oder N-Damen-Problem werden Teilbelegungen schrittweise erweitert und bei Regelverstoß zurückgenommen. Wie heißt dieses Verfahren und wie ergänzt Branch-and-Bound es bei Optimierungsproblemen?',
        code: null,
        correct: 'Backtracking (Tiefensuche mit Rücknahme); Branch-and-Bound beschneidet zusätzlich Teilbäume, deren Schranke nicht besser als die beste bekannte Lösung sein kann',
        distractors: [
          'Greedy-Suche; Branch-and-Bound ersetzt jeden Rekursionsschritt durch eine Hash-Tabelle',
          'Dynamische Programmierung; Branch-and-Bound sortiert alle Kanten absteigend',
          'Teile und Herrsche; Branch-and-Bound garantiert stets lineare Laufzeit O(n)'
        ],
        explanation: 'Backtracking durchsucht systematisch gültige Teilbelegungen und geht bei Sackgassen zurück. Branch-and-Bound nutzt zusätzlich obere/untere Schranken (Bounds), um ganze Teilbäume frühzeitig abzuschneiden (Pruning).',
        scriptRef: 'Skript Kap. 11.2 & 11.6 · S. 324–330, 347–353 (KGÜ 11.P.b)'
      }
    ];
    const item = pick(rng, bank);
    return buildMcQuestion(
      {
        id: nextId('graphs_design', item.tag),
        categoryId: 'graphs_design',
        moduleId: 'm4',
        topicId: item.tag === 'design_bt_bb' ? TOPIC_MAP.algo_design : TOPIC_MAP.graphs_kruskal,
        title: item.title,
        prompt: item.prompt,
        code: item.code,
        explanation: item.explanation,
        scriptRef: item.scriptRef,
        points: 3,
        labPreset: null
      },
      item.correct,
      item.distractors,
      rng
    );
  }

  function generateGraphsDesignCategory(rng, forcedSub) {
    if (forcedSub === 'light') {
      return pick(rng, [
        genGraphTraversalOrder,
        genAdjacencyMatrix,
        genAlgoDesignMc,
        genGraphTheoryBacktrackingMc
      ])(rng);
    }
    if (forcedSub === 'dijkstra') {
      return genDijkstraDistance(rng);
    }
    if (forcedSub === 'kruskal') {
      return pick(rng, [genKruskalWeight, genKruskalEdgeOrder])(rng);
    }
    if (forcedSub === 'heavy') {
      return pick(rng, [genDijkstraDistance, genKruskalWeight, genKruskalEdgeOrder])(rng);
    }
    return pick(rng, [
      genDijkstraDistance,
      genDijkstraConceptMc,
      genKruskalWeight,
      genKruskalEdgeOrder,
      genGraphTraversalOrder,
      genAdjacencyMatrix,
      genAlgoDesignMc,
      genGraphTheoryBacktrackingMc
    ])(rng);
  }

  // ---------------------------------------------------------------------------
  // Category 8: C/C++ Code-Ausgabe-Challenge (stdout) — 15 g++-verified templates
  // ---------------------------------------------------------------------------

  const CODE_OUTPUT_GENERATORS = [
    // 1. Folie 129: auto elm vs auto& elm
    function genStdoutRangeFor(rng) {
      const triple = pick(rng, [[1, 2, 3], [2, 4, 5], [3, 5, 7], [2, 3, 6]]);
      const mult = pick(rng, [2, 3]);
      const out = triple.map((v) => v * mult).join(' ');
      return {
        id: nextId('code_output', 'f129_range_for'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.arrays_sizeof,
        title: 'stdout-Challenge: Range-for `auto` vs. `auto&` (Folie 129)',
        type: 'text',
        prompt: 'Welche exakte Ausgabe schreibt das folgende C++-Programm auf stdout?',
        code: `#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n    vector<int> v = {${triple.join(', ')}};\n    for (auto elm : v)  elm += 10;\n    for (auto& elm : v) elm *= ${mult};\n    for (size_t i = 0; i < v.size(); ++i)\n        cout << (i ? " " : "") << v[i];\n}`,
        options: null,
        placeholder: 'Ausgabe mit Leerzeichen trennen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [triple.map((v) => v * mult).join(', ')],
        explanation: `1. Schleife (auto elm : v): Kopie jedes Elements — elm += 10 verändert v NICHT ({${triple.join(', ')}}).\n2. Schleife (auto& elm : v): Referenz auf jedes Element — alle Einträge werden mit ${mult} multipliziert → ${out}.`,
        scriptRef: 'Skript Kap. 5.1 · Folie 129 (S. 129)',
        points: 3,
        labPreset: null
      };
    },

    // 2. Folie 153: myInt operator+
    function genStdoutMyIntOp(rng) {
      const [x, y, z] = pick(rng, [[3, 4, 5], [2, 5, 6], [4, 1, 7], [5, 3, 2]]);
      const bonus = pick(rng, [1, 2]);
      const out = x + y + z + 2 * bonus;
      return {
        id: nextId('code_output', 'f153_myint'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.polymorphism,
        title: 'stdout-Challenge: Operatorüberladung `myInt::operator+` (Folie 153)',
        type: 'number',
        prompt: 'Welche Ausgabe erzeugt das folgende C++-Programm auf stdout?',
        code: `#include <iostream>\nusing namespace std;\n\nclass myInt {\n    int val;\npublic:\n    myInt(int v) : val(v) {}\n    myInt operator+(const myInt& rhs) const {\n        return myInt(val + rhs.val + ${bonus});\n    }\n    int get() const { return val; }\n};\n\nint main() {\n    myInt a(${x}), b(${y}), c(${z});\n    myInt d = a + b + c;\n    cout << d.get();\n}`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(out),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `operator+ ist linksassoziativ und wird ZWEIMAL aufgerufen:\n1. (a + b) → myInt(${x} + ${y} + ${bonus}) = myInt(${x + y + bonus})\n2. Ergebnis + c → myInt(${x + y + bonus} + ${z} + ${bonus}) = myInt(${out}).`,
        scriptRef: 'Skript Kap. 5.4 · Folie 153 (S. 153)',
        points: 3,
        labPreset: null
      };
    },

    // 3. KGÜ 4: Scope shadowing & Call-by-Value vs * vs &
    function genStdoutScopeShadow(rng) {
      const init = pick(rng, [5, 3, 4, 6]);
      const d1 = pick(rng, [10, 8, 6]);
      const d4 = pick(rng, [4, 3, 5]);
      const finalVal = (init + d1 + d4) * 2;
      return {
        id: nextId('code_output', 'kgue4_scope'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.scope_ref,
        title: 'stdout-Challenge: Scope-Shadowing & Wert/Zeiger/Referenz (KGÜ 4)',
        type: 'number',
        prompt: 'Welchen Wert gibt das Programm (angelehnt an KGÜ 4.P.b) auf stdout aus?',
        code: `#include <iostream>\nusing namespace std;\n\nint i = ${init};\nvoid f1()       { i += ${d1}; }\nvoid f2()       { int i = 2; i += 10; }\nvoid f3(int i)  { i += 30; }\nvoid f4(int* p) { *p += ${d4}; }\nvoid f5(int& r) { r *= 2; }\n\nint main() {\n    f1(); f2(); f3(i); f4(&i); f5(i);\n    cout << i;\n}`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(finalVal),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Start: globales i = ${init}.\n• f1(): ändert globales i → ${init + d1}.\n• f2(): lokales int i verdeckt globales i → global bleibt ${init + d1}.\n• f3(i): Call-by-Value-Kopie → global bleibt ${init + d1}.\n• f4(&i): Dereferenzierung ändert globales i → ${init + d1 + d4}.\n• f5(i): Referenz verdoppelt globales i → ${finalVal}.`,
        scriptRef: 'Skript Kap. 4.1–4.2 · KGÜ 4.P.b',
        points: 4,
        labPreset: null
      };
    },

    // 4. KGÜ 5: Lambda [x] vs [&x]
    function genStdoutLambdaCapture(rng) {
      const x0 = pick(rng, [10, 8, 12]);
      const x1 = pick(rng, [25, 30, 20]);
      const arg = pick(rng, [5, 4, 7]);
      const out = `${arg + x0} ${arg + x1}`;
      return {
        id: nextId('code_output', 'kgue5_lambda'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.lambdas,
        title: 'stdout-Challenge: C++ Lambda `[x]` vs. `[&x]` (KGÜ 5)',
        type: 'text',
        prompt: 'Welche zwei Zahlen (durch Leerzeichen getrennt) gibt dieses C++-Programm aus?',
        code: `#include <iostream>\nusing namespace std;\n\nint main() {\n    int x = ${x0};\n    auto byVal = [x](int a)  { return a + x; };\n    auto byRef = [&x](int a) { return a + x; };\n    x = ${x1};\n    cout << byVal(${arg}) << " " << byRef(${arg});\n}`,
        options: null,
        placeholder: 'Ausgabe mit Leerzeichen trennen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [`${arg + x0}, ${arg + x1}`],
        explanation: `byVal erfasst x = ${x0} per Wert zum Definitionszeitpunkt → byVal(${arg}) = ${arg} + ${x0} = ${arg + x0}.\nbyRef erfasst x per Referenz und sieht die spätere Änderung x = ${x1} → byRef(${arg}) = ${arg} + ${x1} = ${arg + x1}.`,
        scriptRef: 'Skript Kap. 4.5 · S. 118–119 (KGÜ 5.P.b / 5.N.b)',
        points: 4,
        labPreset: null
      };
    },

    // 5. virtual vs non-virtual dispatch
    function genStdoutVirtualDispatch(rng) {
      const [bf, df, bg, dg] = pick(rng, [
        [1, 2, 10, 20],
        [3, 7, 30, 70],
        [5, 9, 12, 24]
      ]);
      const out = `${bf} ${dg}`;
      return {
        id: nextId('code_output', 'oop_virtual'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.polymorphism,
        title: 'stdout-Challenge: Statische vs. dynamische Bindung (`virtual`)',
        type: 'text',
        prompt: 'Welche Ausgabe erzeugt das Programm über den Basisklassenzeiger `Base* p`?',
        code: `#include <iostream>\nusing namespace std;\n\nstruct Base {\n    int f() { return ${bf}; }\n    virtual int g() { return ${bg}; }\n};\nstruct Derived : Base {\n    int f() { return ${df}; }\n    int g() override { return ${dg}; }\n};\n\nint main() {\n    Derived d;\n    Base* p = &d;\n    cout << p->f() << " " << p->g();\n}`,
        options: null,
        placeholder: 'Ausgabe mit Leerzeichen trennen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [`${bf}, ${dg}`],
        explanation: `p hat den statischen Typ Base* und den dynamischen Typ Derived*.\n• f() ist NICHT virtual → statische Bindung ruft Base::f() = ${bf}.\n• g() IST virtual → dynamische Bindung (vtable) ruft Derived::g() = ${dg}.\nAusgabe: ${out}.`,
        scriptRef: 'Skript Kap. 5.4 · S. 150–158',
        points: 4,
        labPreset: null
      };
    },

    // 6. #define SQR(x) x*x
    function genStdoutMacroSqr(rng) {
      const [a, b] = pick(rng, [[2, 3], [3, 4], [2, 5], [4, 2]]);
      const out = a + b * a + b;
      return {
        id: nextId('code_output', 'macro_sqr'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.preprocessor,
        title: 'stdout-Challenge: Makro-Falle `#define SQR(x) x*x`',
        type: 'number',
        prompt: 'Welche Zahl gibt das C-Programm auf stdout aus?',
        code: `#include <stdio.h>\n#define SQR(x) x*x\n\nint main() {\n    int a = ${a}, b = ${b};\n    printf("%d", SQR(a + b));\n}`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(out),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Der Präprozessor ersetzt SQR(a + b) wörtlich durch a + b*a + b. Wegen Punkt-vor-Strich gilt: ${a} + (${b} * ${a}) + ${b} = ${a} + ${b * a} + ${b} = ${out} (statt ${(a + b) * (a + b)}!).`,
        scriptRef: 'Skript Kap. 4.6 · S. 120–122 (KGÜ 3.V.b)',
        points: 3,
        labPreset: null
      };
    },

    // 7. Pointer arithmetic *p++ vs (*p)++
    function genStdoutPtrInc(rng) {
      const [v0, v1, v2] = pick(rng, [[10, 20, 30], [5, 15, 25], [12, 40, 80]]);
      const out = `${v0} ${v1} ${v1 + 1}`;
      return {
        id: nextId('code_output', 'ptr_inc'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.pointers,
        title: 'stdout-Challenge: Zeigerpräzedenz `*p++` vs. `(*p)++`',
        type: 'text',
        prompt: 'Welche drei Zahlen (durch Leerzeichen getrennt) gibt das C-Programm auf stdout aus?',
        code: `#include <stdio.h>\n\nint main() {\n    int arr[] = {${v0}, ${v1}, ${v2}};\n    int *p = arr;\n    int a = *p++;\n    int b = (*p)++;\n    printf("%d %d %d", a, b, arr[1]);\n}`,
        options: null,
        placeholder: 'Ausgabe mit Leerzeichen trennen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [`${v0}, ${v1}, ${v1 + 1}`],
        explanation: `1. *p++ bindet als *(p++): a erhält *(&arr[0]) = ${v0}, und p rückt auf &arr[1] vor.\n2. (*p)++ liest zuerst b = arr[1] = ${v1} und erhöht dann arr[1] auf ${v1 + 1}.\nAusgabe: ${out}.`,
        scriptRef: 'Skript Kap. 3.3 · S. 59–69 (KGÜ 5)',
        points: 4,
        labPreset: null
      };
    },

    // 8. Short-circuit && / || side-effect
    function genStdoutShortCircuit(rng) {
      const b0 = pick(rng, [5, 7, 9]);
      const inc = pick(rng, [2, 3, 4]);
      const out = `${b0} ${1 + inc}`;
      return {
        id: nextId('code_output', 'short_circuit'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.control_flow,
        title: 'stdout-Challenge: Short-Circuit `&&` / `||` Seiteneffekt',
        type: 'text',
        prompt: 'Welche zwei Zahlen gibt dieses C-Programm unter Berücksichtigung von Short-Circuit-Auswertung aus?',
        code: `#include <stdio.h>\n\nint main() {\n    int a = 0, b = ${b0}, c = 1;\n    if (a && ++b) c = 9;\n    if (c || ++b) c += ${inc};\n    printf("%d %d", b, c);\n}`,
        options: null,
        placeholder: 'Ausgabe mit Leerzeichen trennen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [`${b0}, ${1 + inc}`],
        explanation: `1. (a && ++b): Da a == 0 (falsch), bricht && sofort ab → ++b wird NICHT ausgewertet (b = ${b0}, c = 1).\n2. (c || ++b): Da c == 1 (wahr), bricht || sofort ab → ++b wird erneut NICHT ausgewertet; c += ${inc} liefert c = ${1 + inc}.\nAusgabe: ${out}.`,
        scriptRef: 'Skript Kap. 3.5 · S. 81–88',
        points: 3,
        labPreset: null
      };
    },

    // 9. shared_ptr::use_count()
    function genStdoutSharedPtrCount(rng) {
      const extraCopy = rng() < 0.5;
      const midCount = extraCopy ? 3 : 2;
      const out = `1 ${midCount} 1`;
      const extraLine = extraCopy ? '\n        auto p3 = p2;' : '';
      return {
        id: nextId('code_output', 'shared_ptr'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.smart_ptr,
        title: 'stdout-Challenge: `std::shared_ptr::use_count()` & `weak_ptr`',
        type: 'text',
        prompt: 'Welche drei Referenzzähler gibt das folgende C++-Programm auf stdout aus?',
        code: `#include <iostream>\n#include <memory>\nusing namespace std;\n\nint main() {\n    auto p1 = make_shared<int>(42);\n    cout << p1.use_count() << " ";\n    {\n        auto p2 = p1;${extraLine}\n        weak_ptr<int> w = p1;\n        cout << p1.use_count() << " ";\n    }\n    cout << p1.use_count();\n}`,
        options: null,
        placeholder: 'Ausgabe mit Leerzeichen trennen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [`1, ${midCount}, 1`],
        explanation: `• Nach make_shared: use_count = 1.\n• Im inneren Block existieren ${midCount} shared_ptr (weak_ptr w erhöht use_count NICHT!) → ${midCount}.\n• Nach Blockende werden die lokalen shared_ptr zerstört → use_count fällt zurück auf 1.`,
        scriptRef: 'Skript Kap. 3.3 · S. 70–73',
        points: 4,
        labPreset: null
      };
    },

    // 10. signed char overflow / 2's complement wrap
    function genStdoutSignedCharWrap(rng) {
      const [s0, ds, u0, du] = pick(rng, [
        [120, 15, 250, 10],
        [125, 6, 252, 8],
        [115, 20, 248, 12]
      ]);
      const sRes = (s0 + ds) - 256;
      const uRes = (u0 + du) % 256;
      const out = `${sRes} ${uRes}`;
      return {
        id: nextId('code_output', 'signed_char'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.bits_2comp,
        title: 'stdout-Challenge: 8-Bit `signed char` vs. `unsigned char` Wrap',
        type: 'text',
        prompt: 'Welche zwei Zahlen gibt das folgende C-Programm auf einem 8-Bit-2er-Komplement-System aus?',
        code: `#include <stdio.h>\n\nint main() {\n    signed char s = ${s0};\n    s = s + ${ds};\n    unsigned char u = ${u0};\n    u = u + ${du};\n    printf("%d %u", (int)s, (unsigned)u);\n}`,
        options: null,
        placeholder: 'Ausgabe mit Leerzeichen trennen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [`${sRes}, ${uRes}`],
        explanation: `• s + ${ds} = ${s0 + ds} (in int berechnet), zurück in 8-Bit signed char konvertiert: ${s0 + ds} − 256 = ${sRes}.\n• u + ${du} = ${u0 + du}, modulo 256 in unsigned char: ${uRes}.\nAusgabe: ${out}.`,
        scriptRef: 'Skript Kap. 3.1–3.2 · S. 52–60',
        points: 3,
        labPreset: { lab: 'bits', data: { val: sRes, shift: 1, op: '&', valB: 0xff } }
      };
    },

    // 11. switch missing break fallthrough
    function genStdoutSwitchFallthrough(rng) {
      const x = pick(rng, [1, 2]);
      const expected = x === 2 ? 110 : 111;
      return {
        id: nextId('code_output', 'switch_fall'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.control_flow,
        title: 'stdout-Challenge: `switch` ohne `break` (Fallthrough)',
        type: 'number',
        prompt: 'Welche Zahl gibt das C-Programm auf stdout aus?',
        code: `#include <stdio.h>\n\nint main() {\n    int x = ${x}, sum = 0;\n    switch (x) {\n        case 1: sum += 1;\n        case 2: sum += 10;\n        case 3: sum += 100; break;\n        default: sum += 1000;\n    }\n    printf("%d", sum);\n}`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(expected),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Einstieg bei case ${x}. Da vor case 3 kein break steht, fällt die Ausführung durch bis zum break in case 3: sum = ${x === 1 ? '1 + 10 + 100' : '10 + 100'} = ${expected}. default wird nicht erreicht.`,
        scriptRef: 'Skript Kap. 3.5 · S. 88–90 (GÜ 05)',
        points: 2,
        labPreset: null
      };
    },

    // 12. for-loop semicolon trap
    function genStdoutForSemicolon(rng) {
      const limit = pick(rng, [4, 5, 6]);
      const out = `${limit + 1} ${limit + 1}`;
      return {
        id: nextId('code_output', 'for_semi'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.loops,
        title: 'stdout-Challenge: `for`-Schleife mit Semikolon-Falle',
        type: 'text',
        prompt: 'Achte auf jedes Zeichen in der `for`-Zeile! Welche zwei Zahlen gibt das Programm aus?',
        code: `#include <stdio.h>\n\nint main() {\n    int i, sum = 0;\n    for (i = 1; i <= ${limit}; i++);\n        sum += i;\n    printf("%d %d", i, sum);\n}`,
        options: null,
        placeholder: 'Ausgabe mit Leerzeichen trennen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [`${limit + 1}, ${limit + 1}`],
        explanation: `Das Semikolon direkt hinter for (i = 1; i <= ${limit}; i++); bildet einen LEEREN Schleifenrumpf! Die Schleife zählt i bis ${limit + 1} hoch und bricht ab. Danach wird sum += i genau EINMAL ausgeführt → i = ${limit + 1}, sum = ${limit + 1}.`,
        scriptRef: 'Skript Kap. 3.5 · S. 91–96 (KGÜ 2)',
        points: 3,
        labPreset: null
      };
    },

    // 13. Integer division vs double cast
    function genStdoutIntDiv(rng) {
      const a = pick(rng, [5, 7, 9, 11]);
      const d1 = Math.floor(a / 2).toFixed(1);
      const d2 = (a / 2).toFixed(1);
      const out = `${d1} ${d2}`;
      return {
        id: nextId('code_output', 'int_div'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.loops,
        title: 'stdout-Challenge: Integer-Division vs. Cast (KGÜ 2)',
        type: 'text',
        prompt: 'Welche exakte Ausgabe (inkl. einer Nachkommastelle) schreibt printf auf stdout?',
        code: `#include <stdio.h>\n\nint main() {\n    int a = ${a}, b = 2;\n    double d1 = a / b;\n    double d2 = (double)a / b;\n    printf("%.1f %.1f", d1, d2);\n}`,
        options: null,
        placeholder: 'Ausgabe mit Leerzeichen trennen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [`${d1}, ${d2}`],
        explanation: `a / b dividiert zwei int-Werte ganzzahlig (${a} / 2 = ${Math.floor(a / 2)}), bevor nach double konvertiert wird → ${d1}. Durch (double)a erfolgt Gleitkommadivision → ${d2}.`,
        scriptRef: 'Skript Kap. 3.4 · S. 74–76 (KGÜ 2.P.a)',
        points: 2,
        labPreset: null
      };
    },

    // 14. for-loop comma operator & continue
    function genStdoutForCommaContinue(rng) {
      const startJ = pick(rng, [6, 8, 9]);
      let sum = 0;
      const trace = [];
      for (let i = 0, j = startJ; i < j; i++, j -= 2) {
        if (i === 1) {
          trace.push(`(i=${i}, j=${j}): continue`);
          continue;
        }
        sum += i + j;
        trace.push(`(i=${i}, j=${j}): sum += ${i + j} → ${sum}`);
      }
      return {
        id: nextId('code_output', 'for_comma'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.loops,
        title: 'stdout-Challenge: `for` mit Komma-Operator & `continue`',
        type: 'number',
        prompt: 'Welchen Wert gibt das folgende C-Programm auf stdout aus?',
        code: `#include <stdio.h>\n\nint main() {\n    int sum = 0;\n    for (int i = 0, j = ${startJ}; i < j; i++, j -= 2) {\n        if (i == 1) continue;\n        sum += i + j;\n    }\n    printf("%d", sum);\n}`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(sum),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Auch bei continue wird der Fortschaltteil (i++, j -= 2) ausgeführt!\nSpur: ${trace.join(' | ')}.\nErgebnis: ${sum}.`,
        scriptRef: 'Skript Kap. 3.5 · S. 91–96',
        points: 3,
        labPreset: null
      };
    },

    // 15. C++ RAII constructor/destructor LIFO order
    function genStdoutRaiiOrder(rng) {
      const [c1, c2, c3] = pick(rng, [['A', 'B', 'C'], ['X', 'Y', 'Z']]);
      const out = `+${c1}+${c2}-${c2}+${c3}-${c3}-${c1}`;
      return {
        id: nextId('code_output', 'oop_raii'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.structs_oop,
        title: 'stdout-Challenge: Konstruktor-/Destruktor-Reihenfolge (RAII)',
        type: 'text',
        prompt: 'Welche exakte Zeichenfolge schreibt dieses C++-Programm (ohne Leerzeichen) auf stdout?',
        code: `#include <iostream>\nusing namespace std;\n\nstruct Box {\n    char id;\n    Box(char c) : id(c) { cout << '+' << id; }\n    ~Box() { cout << '-' << id; }\n};\n\nint main() {\n    Box a('${c1}');\n    {\n        Box b('${c2}');\n    }\n    Box c('${c3}');\n}`,
        options: null,
        placeholder: 'Zeichenfolge ohne Leerzeichen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Stack-Objekte werden beim Verlassen ihres Scopes in umgekehrter Konstruktionsreihenfolge (LIFO) zerstört: +${c1} → innerer Block +${c2}, -${c2} → +${c3} → Ende von main: zuerst -${c3}, zuletzt -${c1}.`,
        scriptRef: 'Skript Kap. 5.4 · S. 139–146',
        points: 3,
        labPreset: null
      };
    },

    // 16. Probeklausur G1 E6: Nested for + while mutating outer index i
    function genStdoutNestedSharedLoop(rng) {
      const preset = pick(rng, [
        { ar: [1, 1, 1, 2, 2, 2, 3, 3, 3, 4], limit: 3, sum0: 7 },
        { ar: [5, 5, 6, 6, 6, 7, 8, 8], limit: 4, sum0: 3 },
        { ar: [2, 2, 2, 2, 3, 3, 4, 5], limit: 5, sum0: 1 }
      ]);
      let sum = preset.sum0;
      const trace = [];
      for (let i = 0; i < preset.limit; i++) {
        while (i + 1 < preset.ar.length && preset.ar[i] === preset.ar[i + 1]) {
          i++;
        }
        sum += i;
        trace.push(`Ende Durchlauf: i=${i}, sum=${sum}`);
      }
      return {
        id: nextId('code_output', 'nested_shared_i'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.loops,
        title: 'stdout-Challenge: Verschachtelte `for`+`while`-Schleife (geteiltes `i`)',
        type: 'number',
        prompt: 'Welchen Wert gibt das folgende C-Programm aus? Achte darauf, dass die innere while-Schleife dieselbe Laufvariable i erhöht!',
        code: `#include <stdio.h>\n\nint main() {\n    int ar[] = {${preset.ar.join(', ')}};\n    int sum = ${preset.sum0};\n    for (int i = 0; i < ${preset.limit}; i++) {\n        while (ar[i] == ar[i + 1]) ++i;\n        sum += i;\n    }\n    printf("%d", sum);\n}`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(sum),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Spur (das for-Inkrement i++ läuft nach jedem Rumpf zusätzlich!):\n${trace.join(' | ')}.\nEndergebnis: ${sum}.`,
        scriptRef: 'Skript Kap. 3.5 · S. 91–96 (Probeklausur G1)',
        points: 3,
        labPreset: null
      };
    },

    // 17. Probeklausur G1 E7: Pointer backward loop while (*ptr) { ++*ptr; ptr--; }
    function genStdoutPtrBackward(rng) {
      const ar = pick(rng, [
        [0, 1, 2, 3, 4, 5],
        [0, 2, 4, 1, 3, 6],
        [0, 3, 0, 5, 2, 4]
      ]).slice();
      const orig = ar.slice();
      let idx = ar.length - 1;
      while (idx >= 0 && ar[idx] !== 0) {
        ar[idx] += 1;
        idx--;
      }
      const out = ar.join('');
      return {
        id: nextId('code_output', 'ptr_backward'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.pointers,
        title: 'stdout-Challenge: Zeiger-Rückwärtslauf `++*ptr; ptr--;`',
        type: 'text',
        prompt: 'Welche exakte Ziffernfolge (ohne Leerzeichen) gibt das Programm auf stdout aus?',
        code: `#include <stdio.h>\n\nint main() {\n    int ar[] = {${orig.join(', ')}};\n    int *ptr = &ar[${orig.length - 1}];\n    while (*ptr) {\n        ++*ptr;\n        ptr--;\n    }\n    for (int i = 0; i < ${orig.length}; i++) printf("%d", ar[i]);\n}`,
        options: null,
        placeholder: 'Ziffernfolge ohne Leerzeichen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [ar.join(' '), ar.join(', ')],
        explanation: `++*ptr erhöht den WERT im Array um 1, ptr-- geht danach ein Element nach links. Sobald *ptr == 0 erreicht wird, bricht while (*ptr) ab (Elemente links davon bleiben unverändert) → ${out}.`,
        scriptRef: 'Skript Kap. 3.3 · S. 59–69 (Probeklausur G1)',
        points: 2,
        labPreset: null
      };
    },

    // 18. Probeklausur G1 E8: Two converging pointers (*p1 < *p2)
    function genStdoutTwoPointers(rng) {
      const endIdx = pick(rng, [6, 8, 10]);
      const ar = Array.from({ length: 11 }, (_, i) => i);
      let p1 = 0;
      let p2 = endIdx;
      let count = 0;
      while (ar[p1] < ar[p2]) {
        p1++;
        p2--;
        count++;
      }
      return {
        id: nextId('code_output', 'two_pointers'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.pointers,
        title: 'stdout-Challenge: Zwei gegenläufige Zeiger (`*p1 < *p2`)',
        type: 'number',
        prompt: 'Welchen Wert gibt `printf("%d", i);` am Ende des folgenden C-Programms aus?',
        code: `#include <stdio.h>\n\nint main() {\n    int ar[] = {0,1,2,3,4,5,6,7,8,9,10};\n    int *p1 = ar, *p2 = &ar[${endIdx}], i;\n    for (i = 0; *p1 < *p2; p1++, p2--, i++);\n    printf("%d", i);\n}`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(count),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `p1 startet bei ar[0]=0 und läuft vorwärts, p2 startet bei ar[${endIdx}]=${endIdx} und läuft rückwärts. Nach ${count} Schritten treffen sich beide bei *p1 == *p2 == ${endIdx / 2} → Bedingung *p1 < *p2 wird falsch, i = ${count}.`,
        scriptRef: 'Skript Kap. 3.3 & 3.5 · S. 59–69 (Probeklausur G1)',
        points: 2,
        labPreset: null
      };
    },

    // 19. Probeklausur G1 E4: Macro division + negative sign
    function genStdoutMacroDivSign(rng) {
      const [a, b, div] = pick(rng, [[3, 1, 5], [4, 2, 5], [6, 1, 4]]);
      const res = a + Math.trunc((-b) / div) * a - b;
      return {
        id: nextId('code_output', 'macro_div_sign'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.preprocessor,
        title: 'stdout-Challenge: Makro `#define DEF(x) x/' + div + '*x`',
        type: 'number',
        prompt: 'Welche ganze Zahl gibt das C-Programm auf stdout aus?',
        code: `#include <stdio.h>\n#define DEF(x) x/${div}*x\n\nint main() {\n    printf("%d", DEF((${a})+(-${b})));\n}`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(res),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `Textersetzung: (${a})+(-${b})/${div}*(${a})+(-${b}). Integer-Division (-${b})/${div} = 0, daher 0*(${a}) = 0 → ${a} + 0 - ${b} = ${res}.`,
        scriptRef: 'Skript Kap. 4.6 · S. 120–122 (Probeklausur G1)',
        points: 2,
        labPreset: null
      };
    },

    // 20. Verständnisfragen: Short-Circuit with post-increment/pre-decrement
    function genStdoutShortCircuitMut(rng) {
      const b0 = pick(rng, [4, 6, 8]);
      // a = 0: (a++ && --b) -> a++ yields 0 (false), a becomes 1, --b NOT evaluated!
      // next: (a && --b) -> a is 1 (true), --b yields b0-1 (true), b becomes b0-1
      const out = `1 ${b0 - 1}`;
      return {
        id: nextId('code_output', 'short_circuit_mut'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.control_flow,
        title: 'stdout-Challenge: Short-Circuit mit `a++` & `--b` (Verständnisfragen)',
        type: 'text',
        prompt: 'Welche zwei Zahlen (a und b) gibt dieses C-Programm aus?',
        code: `#include <stdio.h>\n\nint main() {\n    int a = 0, b = ${b0};\n    if (a++ && --b) b = 99;\n    if (a && --b)   a = a;\n    printf("%d %d", a, b);\n}`,
        options: null,
        placeholder: 'Ausgabe mit Leerzeichen trennen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [`1, ${b0 - 1}`],
        explanation: `1. if: a++ liefert alten Wert 0 (falsch), erhöht a aber auf 1! Wegen Short-Circuit wird --b NICHT ausgeführt (b bleibt ${b0}).\n2. if: a ist jetzt 1 (wahr) → --b WIRD ausgeführt → b = ${b0 - 1}. Ausgabe: ${out}.`,
        scriptRef: 'Skript Kap. 3.4–3.5 · S. 79–84 (Verständnisfragen)',
        points: 3,
        labPreset: null
      };
    },

    // 21. WS 26/27 C++: Templates & Function Overloading
    function genStdoutTemplateOverload(rng) {
      const a = pick(rng, [3, 4, 5]);
      const b = pick(rng, [6, 7, 8]);
      const sumInt = a + b + 10; // non-template exact int overload wins over template!
      const sumDbl = (a + 0.5) + (b + 0.5); // template<double> runs
      const out = `${sumInt} ${sumDbl}`;
      return {
        id: nextId('code_output', 'cpp_template_ovl'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.polymorphism,
        title: 'stdout-Challenge: C++ Template vs. Überladung (Kap. 4.3–4.4)',
        type: 'text',
        prompt: 'Welche zwei Zahlen gibt dieses C++-Programm auf stdout aus?',
        code: `#include <iostream>\nusing namespace std;\n\ntemplate <typename T>\nT combine(T x, T y) { return x + y; }\n\nint combine(int x, int y) { return x + y + 10; }\n\nint main() {\n    cout << combine(${a}, ${b}) << " " << combine(${a}.5, ${b}.5);\n}`,
        options: null,
        placeholder: 'Ausgabe mit Leerzeichen trennen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [`${sumInt}, ${sumDbl}`],
        explanation: `Bei exakter Typübereinstimmung bevorzugt C++ die normale überladene Funktion int combine(int, int) vor dem Template → ${a} + ${b} + 10 = ${sumInt}. Für double-Argumente wird das Template instanziiert → ${a}.5 + ${b}.5 = ${sumDbl}.`,
        scriptRef: 'Skript Kap. 4.3–4.4 · S. 112–117',
        points: 3,
        labPreset: null
      };
    },

    // 22. KGÜ 11.V.a: Recursive array mean (mystery_function)
    function genStdoutRecursiveMean(rng) {
      const preset = pick(rng, [
        { ar: [3, 6, 4, 12, 5], mean: 6 },
        { ar: [2, 8, 6, 4], mean: 5 },
        { ar: [10, 4, 8, 6], mean: 7 }
      ]);
      return {
        id: nextId('code_output', 'rec_mystery'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.algo_design,
        title: 'stdout-Challenge: Rekursive Funktion `mystery` (KGÜ 11.V.a)',
        type: 'number',
        prompt: 'Welchen ganzzahligen Wert gibt das folgende C-Programm auf stdout aus?',
        code: `#include <stdio.h>\n\nfloat mystery(int *a, int b) {\n    if (b <= 0) return a[0];\n    return (a[b] + b * mystery(a, b - 1)) / (b + 1);\n}\n\nint main() {\n    int a[] = {${preset.ar.join(', ')}};\n    printf("%.0f", mystery(a, ${preset.ar.length - 1}));\n}`,
        options: null,
        placeholder: 'Ganze Zahl eingeben',
        expected: String(preset.mean),
        expectedIndex: null,
        acceptedFormats: [],
        explanation: `mystery(a, b) berechnet rekursiv das arithmetische Mittel über a[0..b]: (${preset.ar.join(' + ')}) / ${preset.ar.length} = ${preset.ar.reduce((s, v) => s + v, 0)} / ${preset.ar.length} = ${preset.mean}.`,
        scriptRef: 'Skript Kap. 11.1 · S. 317–323 (KGÜ 11.V.a)',
        points: 3,
        labPreset: null
      };
    },

    // 23. Verständnisfragen S. 11-12: 2D-Array & Pointer Arithmetic
    function genStdout2DMatrixPtr(rng) {
      const shift = rng() < 0.4 ? 0 : pick(rng, [1, 2, 3]);
      const r0 = [1 + shift, 2 + shift, 3 + shift];
      const r1 = [11 + shift, 12 + shift, 13 + shift];
      const v = [21 + shift, 22 + shift, 23 + shift];
      // p = &matrix[0][1] -> r0[1]; *(++p) -> r0[2]; p = vektor + 1 -> *(p--) -> v[1], then *p -> v[0]
      const out = `${r0[1]} ${r0[2]} ${v[1]} ${v[0]}`;
      return {
        id: nextId('code_output', 'matrix_2d_ptr'),
        categoryId: 'code_output',
        moduleId: 'm2',
        topicId: TOPIC_MAP.pointers,
        title: 'stdout-Challenge: 2D-Array & `*(++p)` vs. `*(p--)` (Verständnisfragen)',
        type: 'text',
        prompt: 'Welche vier Zahlen (durch Leerzeichen getrennt) gibt das folgende C-Programm aus?',
        code:
          `#include <stdio.h>\n\n` +
          `int main() {\n` +
          `    int matrix[2][3] = {{${r0.join(', ')}}, {${r1.join(', ')}}};\n` +
          `    int vektor[3] = {${v.join(', ')}};\n` +
          `    int *p = &matrix[0][1];\n` +
          `    printf("%d ", *p);\n` +
          `    printf("%d ", *(++p));\n` +
          `    p = vektor + 1;\n` +
          `    printf("%d ", *(p--));\n` +
          `    printf("%d", *p);\n` +
          `}`,
        options: null,
        placeholder: 'Vier Zahlen mit Leerzeichen',
        expected: out,
        expectedIndex: null,
        acceptedFormats: [`${r0[1]}, ${r0[2]}, ${v[1]}, ${v[0]}`],
        explanation: `1. p zeigt auf matrix[0][1] → *p = ${r0[1]}.\n2. *(++p): erst p inkrementieren (&matrix[0][2]), dann dereferenzieren → ${r0[2]}.\n3. p = vektor + 1 (&vektor[1]): *(p--) dereferenziert ERST vektor[1] (${v[1]}) und dekrementiert p danach auf &vektor[0].\n4. *p liefert vektor[0] = ${v[0]}.`,
        scriptRef: 'Skript Kap. 3.3 & 5.1 (Verständnisfragen S. 11–12)',
        points: 3,
        labPreset: null
      };
    }
  ];

  function generateCodeOutputCategory(rng, forcedIndex) {
    if (typeof forcedIndex === 'number' && forcedIndex >= 0 && forcedIndex < CODE_OUTPUT_GENERATORS.length) {
      return CODE_OUTPUT_GENERATORS[forcedIndex](rng);
    }
    return pick(rng, CODE_OUTPUT_GENERATORS)(rng);
  }

  // ---------------------------------------------------------------------------
  // Category 9: Teil 2: C/C++-Lückencode & Codescape — 12 exam-verified templates
  // ---------------------------------------------------------------------------

  const C_CODING_GENERATORS = [
    // 1. maxProduct O(n^2) — exact RWTH signature & 4 multi-gaps with partial credit
    function genCCodeMaxProductO2(_rng) {
      const gaps = [
        {
          label: 'Lücke 1 (innere for-Initialisierung, ohne Semikolon)',
          expected: 'j = i + 1',
          acceptedFormats: ['j = 1 + i', 'int j = i + 1', 'int j = 1 + i'],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'C-Ausdruck eingeben'
        },
        {
          label: 'Lücke 2 (neues Maximum speichern, mit Semikolon)',
          expected: 'best = prod;',
          acceptedFormats: [],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'C-Anweisung eingeben'
        },
        {
          label: 'Lücke 3 (ersten Faktor über Zeiger speichern, mit Semikolon)',
          expected: '*zahl1 = arr[best_i];',
          acceptedFormats: [],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'C-Anweisung eingeben'
        },
        {
          label: 'Lücke 4 (Rückgabewert liefern, mit Semikolon)',
          expected: 'return best;',
          acceptedFormats: [],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'return-Anweisung eingeben'
        }
      ];
      return {
        id: nextId('c_coding', 'max_prod_o2'),
        categoryId: 'c_coding',
        moduleId: 'm2',
        topicId: TOPIC_MAP.arrays_sizeof,
        title: 'Teil 2 (C-Lückencode): `long maxProduct` in O(n²) (4 Lücken)',
        type: 'code',
        codeCheck: true,
        prompt: 'Ergänze die 4 Lücken in der offiziellen RWTH-Funktion `long maxProduct(...)`, die für `n >= 2` das maximale Produkt zweier verschiedener Elemente (`i != j`) bestimmt, beide Faktoren über Zeiger ausgibt und das Produkt als `long` zurückliefert (Teilpunkte pro Lücke).',
        code:
          'long maxProduct(const int arr[], int n, int* zahl1, int* zahl2) {\n' +
          '    long best = (long) arr[0] * arr[1];\n' +
          '    int best_i = 0, best_j = 1;\n' +
          '    for (int i = 0; i < n; ++i) {\n' +
          '        for (int /* LÜCKE 1 */; j < n; ++j) {\n' +
          '            long prod = (long) arr[i] * arr[j];\n' +
          '            if (prod > best) {\n' +
          '                /* LÜCKE 2 */\n' +
          '                best_i = i;\n' +
          '                best_j = j;\n' +
          '            }\n' +
          '        }\n' +
          '    }\n' +
          '    /* LÜCKE 3 */\n' +
          '    *zahl2 = arr[best_j];\n' +
          '    /* LÜCKE 4 */\n' +
          '}',
        options: null,
        placeholder: 'C-Ausdruck / Codezeile eingeben',
        expected: gaps.map((g) => g.expected).join(' | '),
        expectedIndex: null,
        acceptedFormats: [],
        gaps,
        freeWrite: {
          signature: 'long maxProduct(const int arr[], int n, int* zahl1, int* zahl2);',
          requirements: [
            'Bestimme für n >= 2 das maximale Produkt zweier verschiedener Feldelemente (i != j) in O(n²).',
            'Vermeide int-Overflow per (long)-Cast, schreibe beide Faktoren über *zahl1 / *zahl2 und gib best als long zurück.'
          ],
          solution:
            'long maxProduct(const int arr[], int n, int* zahl1, int* zahl2) {\n' +
            '    long best = (long) arr[0] * arr[1];\n' +
            '    int best_i = 0, best_j = 1;\n' +
            '    for (int i = 0; i < n; ++i) {\n' +
            '        for (int j = i + 1; j < n; ++j) {\n' +
            '            long prod = (long) arr[i] * arr[j];\n' +
            '            if (prod > best) {\n' +
            '                best = prod;\n' +
            '                best_i = i;\n' +
            '                best_j = j;\n' +
            '            }\n' +
            '        }\n' +
            '    }\n' +
            '    *zahl1 = arr[best_i];\n' +
            '    *zahl2 = arr[best_j];\n' +
            '    return best;\n' +
            '}',
          checklist: [
            'Initialisierung mit (long)arr[0] * arr[1] (funktioniert auch bei rein negativen Produkten)',
            'Innere Schleife startet bei j = i + 1 (kein Paar doppelt, kein i == j)',
            '(long)-Cast bei der Multiplikation gegen int-Overflow',
            '*zahl1 und *zahl2 dereferenziert und best per return zurückgegeben'
          ]
        },
        explanation: 'Lücke 1: `j = i + 1` prüft jedes ungeordnete Paar genau einmal (Laufzeit O(n²)). Lücke 2: `best = prod;` aktualisiert das beste long-Produkt (Cast `(long)` verhindert int-Overflow!). Lücke 3: `*zahl1 = arr[best_i];` schreibt über den Ausgabeparameter. Lücke 4: `return best;`.',
        scriptRef: 'Teil 2 Probeklausur · Kap. 4.2, 5.1 & 6.1',
        points: 8,
        labPreset: null
      };
    },

    // 2. maxProductOpt O(n) — exact RWTH signature with <limits.h> & 4 multi-gaps
    function genCCodeMaxProductOpt(_rng) {
      const gaps = [
        {
          label: 'Lücke 1 (aktuelles Element lesen, ohne Semikolon)',
          expected: 'arr[i]',
          acceptedFormats: ['*(arr + i)'],
          points: 1,
          type: 'code',
          codeCheck: true,
          placeholder: 'C-Ausdruck eingeben'
        },
        {
          label: 'Lücke 2 (altes Maximum nach max2 schieben, mit Semikolon)',
          expected: 'max2 = max1;',
          acceptedFormats: [],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'C-Anweisung eingeben'
        },
        {
          label: 'Lücke 3 (Vergleich Positiv- vs. Negativ-Produkt, ohne Klammern)',
          expected: '(long)max1 * max2 > (long)min1 * min2',
          acceptedFormats: [
            'max1 * max2 > min1 * min2',
            'max1 * max2 >= min1 * min2',
            '(long)max1 * max2 >= (long)min1 * min2',
            '(long)max1 * (long)max2 > (long)min1 * (long)min2',
            '(long)max1 * (long)max2 >= (long)min1 * (long)min2',
            'min1 * min2 < max1 * max2',
            'min1 * min2 <= max1 * max2',
            '(long)min1 * min2 < (long)max1 * max2',
            '(long)min1 * min2 <= (long)max1 * max2',
            'max2 * max1 > min2 * min1',
            'max2 * max1 >= min2 * min1'
          ],
          points: 3,
          type: 'code',
          codeCheck: true,
          placeholder: 'Vergleichsausdruck eingeben'
        },
        {
          label: 'Lücke 4 (Produkt zurückliefern, mit Semikolon)',
          expected: 'return prod;',
          acceptedFormats: [],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'return-Anweisung eingeben'
        }
      ];
      return {
        id: nextId('c_coding', 'max_prod_opt'),
        categoryId: 'c_coding',
        moduleId: 'm2',
        topicId: TOPIC_MAP.complexity_o,
        title: 'Teil 2 (C-Lückencode): `long maxProductOpt` in O(n) (4 Lücken)',
        type: 'code',
        codeCheck: true,
        prompt: 'Ergänze die 4 Lücken in `maxProductOpt` (ein Durchlauf in O(n) mit den 2 größten und 2 kleinsten Zahlen, inkl. `#include <limits.h>` und Negativ-Produkt-Falle).',
        code:
          '#include <limits.h>\n\n' +
          'long maxProductOpt(const int arr[], int n, int* zahl1, int* zahl2) {\n' +
          '    int max1 = arr[0], max2 = INT_MIN;\n' +
          '    int min1 = arr[0], min2 = INT_MAX;\n' +
          '    long prod = 0;\n' +
          '    for (int i = 1; i < n; ++i) {\n' +
          '        int x = /* LÜCKE 1 */;\n' +
          '        if (x > max1) {\n' +
          '            /* LÜCKE 2 */\n' +
          '            max1 = x;\n' +
          '        } else if (x > max2) { max2 = x; }\n' +
          '        if (x < min1) { min2 = min1; min1 = x; }\n' +
          '        else if (x < min2) { min2 = x; }\n' +
          '    }\n' +
          '    if (/* LÜCKE 3 */) {\n' +
          '        *zahl1 = max1; *zahl2 = max2;\n' +
          '        prod = (long)max1 * max2;\n' +
          '    } else {\n' +
          '        *zahl1 = min1; *zahl2 = min2;\n' +
          '        prod = (long)min1 * min2;\n' +
          '    }\n' +
          '    /* LÜCKE 4 */\n' +
          '}',
        options: null,
        placeholder: 'C-Ausdruck / Codezeile eingeben',
        expected: gaps.map((g) => g.expected).join(' | '),
        expectedIndex: null,
        acceptedFormats: [],
        gaps,
        freeWrite: {
          signature: '#include <limits.h>\nlong maxProductOpt(const int arr[], int n, int* zahl1, int* zahl2);',
          requirements: [
            'Ermittle in EINEM Durchgang (O(n)) die zwei größten (max1, max2) und zwei kleinsten (min1, min2) Werte.',
            'Vergleiche (long)max1 * max2 mit (long)min1 * min2 (Negativ-Produkt-Falle!), setze *zahl1/*zahl2 und gib das Produkt zurück.'
          ],
          solution:
            '#include <limits.h>\n\n' +
            'long maxProductOpt(const int arr[], int n, int* zahl1, int* zahl2) {\n' +
            '    int max1 = arr[0], max2 = INT_MIN;\n' +
            '    int min1 = arr[0], min2 = INT_MAX;\n' +
            '    long prod = 0;\n' +
            '    for (int i = 1; i < n; ++i) {\n' +
            '        int x = arr[i];\n' +
            '        if (x > max1) { max2 = max1; max1 = x; }\n' +
            '        else if (x > max2) { max2 = x; }\n' +
            '        if (x < min1) { min2 = min1; min1 = x; }\n' +
            '        else if (x < min2) { min2 = x; }\n' +
            '    }\n' +
            '    if ((long)max1 * max2 > (long)min1 * min2) {\n' +
            '        *zahl1 = max1; *zahl2 = max2;\n' +
            '        prod = (long)max1 * max2;\n' +
            '    } else {\n' +
            '        *zahl1 = min1; *zahl2 = min2;\n' +
            '        prod = (long)min1 * min2;\n' +
            '    }\n' +
            '    return prod;\n' +
            '}',
          checklist: [
            '#include <limits.h> sowie max1 = arr[0], max2 = INT_MIN, min1 = arr[0], min2 = INT_MAX',
            'Schleife läuft von i = 1 bis n - 1 (O(n))',
            'Vor Überschreiben von max1/min1 wird der alte Wert nach max2/min2 gesichert',
            'Vergleich (long)max1 * max2 > (long)min1 * min2 und return prod;'
          ]
        },
        explanation: 'In O(n) genügen die 2 größten (`max1, max2`) und die 2 kleinsten (`min1, min2`, wegen minus × minus = plus!). Wichtig: `max1 = arr[0]` und `i = 1`, vor `max1 = x` erst `max2 = max1;` retten, am Ende `(long)max1 * max2 > (long)min1 * min2` vergleichen und `return prod;`.',
        scriptRef: 'Teil 2 Probeklausur · Kap. 6.1',
        points: 8,
        labPreset: null
      };
    },

    // 3. Codescape XOR C-string decryption — exact 2-buffer signature & '\0' trap (4 multi-gaps)
    function genCCodeCodescapeXor(_rng) {
      const gaps = [
        {
          label: 'Lücke 1 (Abbruchbedingung while, ohne Klammern)',
          expected: "pw_en[i] != '\\0'",
          acceptedFormats: ['pw_en[i] != 0', 'pw_en[i]', "*(pw_en + i) != '\\0'", '*(pw_en + i) != 0'],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'Laufbedingung eingeben'
        },
        {
          label: 'Lücke 2 (Zeichen per XOR in Zielpuffer schreiben, mit Semikolon)',
          expected: 'pw_de[i] = pw_en[i] ^ key;',
          acceptedFormats: ['pw_de[i] = key ^ pw_en[i];'],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'C-Anweisung eingeben'
        },
        {
          label: 'Lücke 3 (Stringendezeichen setzen, mit Semikolon)',
          expected: "pw_de[i] = '\\0';",
          acceptedFormats: ['pw_de[i] = 0;'],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'Nullterminator setzen'
        },
        {
          label: 'Lücke 4 (entschlüsseltes Passwort im 2. Terminal ausgeben, mit Semikolon)',
          expected: 'write(pw_decrypt);',
          acceptedFormats: [],
          points: 1,
          type: 'code',
          codeCheck: true,
          placeholder: 'Funktionsaufruf eingeben'
        }
      ];
      return {
        id: nextId('c_coding', 'codescape_xor'),
        categoryId: 'c_coding',
        moduleId: 'm2',
        topicId: TOPIC_MAP.arrays_sizeof,
        title: 'Teil 2 (Codescape): XOR-Entschlüsselung mit 2 Puffern (4 Lücken)',
        type: 'code',
        codeCheck: true,
        prompt: 'Ergänze die 4 Lücken im offiziellen Codescape-Level: `decrypt` liest das verschlüsselte Passwort aus `pw_en` und schreibt das entschlüsselte Ergebnis als nullterminierten C-String in `pw_de` (`N = 10`, Puffergröße `N + 1`).',
        code:
          '#define N 10\n\n' +
          'void decrypt(char* pw_en, char* pw_de, char key) {\n' +
          '    int i = 0;\n' +
          '    while (/* LÜCKE 1 */) {\n' +
          '        /* LÜCKE 2 */\n' +
          '        i++;\n' +
          '    }\n' +
          '    /* LÜCKE 3 */\n' +
          '}\n\n' +
          'void run(char key) {\n' +
          '    char pw_encrypt[N + 1], pw_decrypt[N + 1];\n' +
          '    move(); turnLeft();\n' +
          '    read(pw_encrypt);\n' +
          '    decrypt(pw_encrypt, pw_decrypt, key);\n' +
          '    turnRight(); move(); move(); turnLeft();\n' +
          '    /* LÜCKE 4 */\n' +
          '    turnRight(); move();\n' +
          '}',
        options: null,
        placeholder: 'C-Ausdruck / Codezeile eingeben',
        expected: gaps.map((g) => g.expected).join(' | '),
        expectedIndex: null,
        acceptedFormats: [],
        gaps,
        freeWrite: {
          signature: '#define N 10\nvoid decrypt(char* pw_en, char* pw_de, char key);\nvoid run(char key); // Codescape API: move(), turnLeft(), turnRight(), read(char*), write(char*)',
          requirements: [
            'Schreibe decrypt(pw_en, pw_de, key), die jeden Buchstaben bis \'\\0\' per XOR mit key in pw_de speichert.',
            'Vergiss das abschließende Nullterminator-Zeichen pw_de[i] = \'\\0\'; nicht und rufe in run() read, decrypt und write mit Puffern der Größe N + 1 auf.'
          ],
          solution:
            '#define N 10\n\n' +
            'void decrypt(char* pw_en, char* pw_de, char key) {\n' +
            '    int i = 0;\n' +
            "    while (pw_en[i] != '\\0') {\n" +
            '        pw_de[i] = pw_en[i] ^ key;\n' +
            '        i++;\n' +
            '    }\n' +
            "    pw_de[i] = '\\0';\n" +
            '}\n\n' +
            'void run(char key) {\n' +
            '    char pw_encrypt[N + 1], pw_decrypt[N + 1];\n' +
            '    move(); turnLeft();\n' +
            '    read(pw_encrypt);\n' +
            '    decrypt(pw_encrypt, pw_decrypt, key);\n' +
            '    turnRight(); move(); move(); turnLeft();\n' +
            '    write(pw_decrypt);\n' +
            '    turnRight(); move();\n' +
            '}',
          checklist: [
            'Puffergröße N + 1 für maximal N Zeichen + Nullterminator',
            'Abbruchbedingung while (pw_en[i] != \'\\0\')',
            'XOR-Verknüpfung pw_de[i] = pw_en[i] ^ key;',
            'Nullterminator pw_de[i] = \'\\0\'; nach der Schleife explizit gesetzt'
          ]
        },
        explanation: "Klausurfalle: Da `pw_de` ein separater uninitialisierter Zielpuffer ist, muss nach der Schleife zwingend `pw_de[i] = '\\0';` gesetzt werden! Ohne Nullterminator liest `write(pw_decrypt)` Speicher-Müll hinter dem Passwort.",
        scriptRef: 'Teil 2 Probeklausur (Codescape) · Kap. 3.4 & 5.1',
        points: 7,
        labPreset: null
      };
    },

    // 4. Codescape Queue Pathfinder — exact struct queue** API & 'M'/'L'/'R' (4 multi-gaps)
    function genCCodeCodescapeQueue(_rng) {
      const gaps = [
        {
          label: 'Lücke 1 (while-Bedingung für nicht-leere Queue, ohne Klammern)',
          expected: 'path',
          acceptedFormats: ['path != NULL', 'NULL != path', '!IsEmpty(path)', 'IsEmpty(path) == 0'],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'Laufbedingung eingeben'
        },
        {
          label: 'Lücke 2 (Element entnehmen mit Doppelzeiger, ohne Semikolon)',
          expected: 'get(&path)',
          acceptedFormats: [],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'Funktionsaufruf eingeben'
        },
        {
          label: 'Lücke 3 (Zeichen im switch dereferenzieren, ohne Klammern)',
          expected: '*c',
          acceptedFormats: ['c[0]'],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'C-Ausdruck eingeben'
        },
        {
          label: 'Lücke 4 (Bewegungsbefehl für case \'L\', mit Semikolon)',
          expected: 'turnLeft();',
          acceptedFormats: [],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'Befehl eingeben'
        }
      ];
      return {
        id: nextId('c_coding', 'codescape_queue'),
        categoryId: 'c_coding',
        moduleId: 'm2',
        topicId: TOPIC_MAP.struct_arrow,
        title: 'Teil 2 (Codescape): Queue-Pfadfinder `struct queue**` (4 Lücken)',
        type: 'code',
        codeCheck: true,
        prompt: 'Ergänze die 4 Lücken im offiziellen Codescape-Queue-Pfadfinder (`char* get(struct queue**)` erwartet einen Doppelzeiger! Befehle: `\'M\' = move()`, `\'L\' = turnLeft()`, `\'R\' = turnRight()`).',
        code:
          'struct queue { char* step; struct queue* next; };\n' +
          'char* get(struct queue**);\n' +
          'int IsEmpty(struct queue*);\n\n' +
          'void run(struct queue* path) {\n' +
          '    move(); turnRight();\n' +
          '    while (/* LÜCKE 1 */) {\n' +
          '        char* c = /* LÜCKE 2 */;\n' +
          '        switch (/* LÜCKE 3 */) {\n' +
          "            case 'M': move(); break;\n" +
          "            case 'L': /* LÜCKE 4 */ break;\n" +
          "            case 'R': turnRight(); break;\n" +
          '            default: break;\n' +
          '        }\n' +
          '    }\n' +
          '    move(); turnLeft(); move();\n' +
          '}',
        options: null,
        placeholder: 'C-Ausdruck / Codezeile eingeben',
        expected: gaps.map((g) => g.expected).join(' | '),
        expectedIndex: null,
        acceptedFormats: [],
        gaps,
        freeWrite: {
          signature: 'struct queue { char* step; struct queue* next; };\nchar* get(struct queue**);\nint IsEmpty(struct queue*);\nvoid run(struct queue* path); // Befehle: \'M\'=move(), \'L\'=turnLeft(), \'R\'=turnRight()',
          requirements: [
            'Entnimm alle Elemente aus path mit get(&path) solange die Queue nicht leer ist.',
            'Dereferenziere den zurückgegebenen char*-Zeiger (*c) im switch und führe move(), turnLeft() oder turnRight() aus.'
          ],
          solution:
            'void run(struct queue* path) {\n' +
            '    move(); turnRight();\n' +
            '    while (path) {\n' +
            '        char* c = get(&path);\n' +
            '        switch (*c) {\n' +
            "            case 'M': move(); break;\n" +
            "            case 'L': turnLeft(); break;\n" +
            "            case 'R': turnRight(); break;\n" +
            '            default: break;\n' +
            '        }\n' +
            '    }\n' +
            '    move(); turnLeft(); move();\n' +
            '}',
          checklist: [
            'Schleifenbedingung prüft auf nicht-leere Queue (while (path) oder while (!IsEmpty(path)))',
            'Doppelzeiger korrekt übergeben: get(&path)',
            'Zeiger c im switch dereferenziert: switch (*c)',
            'Alle 3 Bewegungsbefehle \'M\'/\'L\'/\'R\' mit break abgeschlossen'
          ]
        },
        explanation: 'Weil `get` den Kopfzeiger `path` selbst weitersetzen muss, erwartet es `struct queue**` → Aufruf zwingend `get(&path)`! `c` ist ein `char*`, daher `switch (*c)`. Zusatzwissen: Bei verketteter Queue mit Kopf- und Endzeiger laufen sowohl `put` als auch `get` in O(1).',
        scriptRef: 'Teil 2 Probeklausur (Codescape) · Kap. 5.2 & 8.3',
        points: 8,
        labPreset: null
      };
    },

    // 5. Pointer swap(int *a, int *b)
    function genCCodePointerSwap(_rng) {
      return {
        id: nextId('c_coding', 'ptr_swap'),
        categoryId: 'c_coding',
        moduleId: 'm2',
        topicId: TOPIC_MAP.scope_ref,
        title: 'Teil 2 (C-Lückencode): Zeiger-swap — fehlende Dereferenzierung',
        type: 'code',
        codeCheck: true,
        prompt: 'Die C-Funktion swap soll die Werte an den Adressen a und b tauschen. Ergänze die fehlende mittlere Zeile (mit Semikolon).',
        code: `void swap(int *a, int *b) {\n    int tmp = *a;\n    /* LÜCKE */\n    *b = tmp;\n}`,
        options: null,
        placeholder: 'C-Ausdruck / Codezeile eingeben',
        expected: '*a = *b;',
        expectedIndex: null,
        acceptedFormats: [],
        freeWrite: {
          signature: 'void swap(int *a, int *b);',
          requirements: [
            'Vertausche die beiden int-Werte an den Adressen a und b über Zeiger-Dereferenzierung.'
          ],
          solution: 'void swap(int *a, int *b) {\n    int tmp = *a;\n    *a = *b;\n    *b = tmp;\n}',
          checklist: [
            'Hilfsvariable tmp speichert *a (nicht die Adresse a)',
            '*a = *b; überschreibt Zielwert an Adresse a',
            '*b = tmp; schreibt gesicherten Wert an Adresse b'
          ]
        },
        explanation: 'Nach dem Sichern von *a in tmp muss der Wert an Adresse b an Adresse a kopiert werden: *a = *b;. Ohne * würden nur lokale Zeigerkopien vertauscht.',
        scriptRef: 'Skript Kap. 4.2 · S. 112–114 (KGÜ 4.P.a)',
        points: 7,
        labPreset: null
      };
    },

    // 6. Dynamic malloc(n * sizeof(int)) + NULL check + free (2 multi-gaps)
    function genCCodeMalloc(_rng) {
      const gaps = [
        {
          label: 'Lücke 1 (Heap-Speicher für n int anfordern, mit Semikolon)',
          expected: 'malloc(n * sizeof(int));',
          acceptedFormats: [
            '(int*)malloc(n * sizeof(int));',
            '(int *)malloc(n * sizeof(int));',
            'malloc(sizeof(int) * n);',
            '(int*)malloc(sizeof(int) * n);',
            'malloc(n * sizeof(*arr));',
            '(int*)malloc(n * sizeof(*arr));'
          ],
          points: 5,
          type: 'code',
          codeCheck: true,
          placeholder: 'malloc-Aufruf eingeben'
        },
        {
          label: 'Lücke 2 (Speicher sauber freigeben, mit Semikolon)',
          expected: 'free(arr);',
          acceptedFormats: [],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'Freigabe eingeben'
        }
      ];
      return {
        id: nextId('c_coding', 'malloc_arr'),
        categoryId: 'c_coding',
        moduleId: 'm2',
        topicId: TOPIC_MAP.pointers,
        title: 'Teil 2 (C-Lückencode): Dynamisches Feld mit `malloc` & `free` (2 Lücken)',
        type: 'code',
        codeCheck: true,
        prompt: 'Ergänze den `malloc`-Aufruf für `n` Elemente vom Typ `int` und die abschließende Speicherfreigabe (jeweils mit Semikolon).',
        code: `#include <stdlib.h>\n\nint process(size_t n) {\n    int *arr = /* LÜCKE 1 */\n    if (arr == NULL) return -1;\n    arr[0] = 42;\n    /* LÜCKE 2 */\n    return 0;\n}`,
        options: null,
        placeholder: 'C-Ausdruck / Codezeile eingeben',
        expected: gaps.map((g) => g.expected).join(' | '),
        expectedIndex: null,
        acceptedFormats: [],
        gaps,
        freeWrite: {
          signature: '#include <stdlib.h>\nint process(size_t n);',
          requirements: [
            'Reserviere dynamisch Speicher für n int-Elemente auf dem Heap, prüfe auf NULL (Rückgabe -1), setze arr[0] = 42 und gib den Speicher sauber frei.'
          ],
          solution:
            '#include <stdlib.h>\n\n' +
            'int process(size_t n) {\n' +
            '    int *arr = malloc(n * sizeof(int));\n' +
            '    if (arr == NULL) return -1;\n' +
            '    arr[0] = 42;\n' +
            '    free(arr);\n' +
            '    return 0;\n' +
            '}',
          checklist: [
            'Byte-Größe mit n * sizeof(int) berechnet',
            'NULL-Prüfung direkt nach malloc vor dem ersten Zugriff',
            'Speicher mit free(arr); vor return 0; freigegeben'
          ]
        },
        explanation: 'malloc erwartet die Byte-Anzahl `n * sizeof(int)`. Nach der NULL-Prüfung und Nutzung muss der Heap-Speicher zwingend per `free(arr);` freigegeben werden (sonst Memory Leak).',
        scriptRef: 'Skript Kap. 3.3 · S. 66–69 (KGÜ 10.P.b)',
        points: 7,
        labPreset: null
      };
    },

    // 7. Linked list head-insert OR appendLast (KGÜ 7)
    function genCCodeListHeadInsert(rng) {
      if (rng() < 0.5) {
        const gaps = [
          {
            label: 'Lücke 1 (bisheriges Ende mit neuem Knoten verketten, mit Semikolon)',
            expected: 'l->last->next = neu;',
            acceptedFormats: [],
            points: 4,
            type: 'code',
            codeCheck: true,
            placeholder: 'C-Anweisung eingeben'
          },
          {
            label: 'Lücke 2 (Endzeiger auf neuen Knoten setzen, mit Semikolon)',
            expected: 'l->last = neu;',
            acceptedFormats: [],
            points: 3,
            type: 'code',
            codeCheck: true,
            placeholder: 'C-Anweisung eingeben'
          }
        ];
        return {
          id: nextId('c_coding', 'list_append_last'),
          categoryId: 'c_coding',
          moduleId: 'm2',
          topicId: TOPIC_MAP.lists_stacks,
          title: 'Teil 2 (C-Lückencode): Verkettete Liste `appendLast` in O(1) (KGÜ 7)',
          type: 'code',
          codeCheck: true,
          prompt: 'Ergänze die 2 Lücken im else-Zweig von `appendLast` (nicht-leere Liste mit `first` und `last`), damit der neue Knoten `neu` in O(1) am Listenende angehängt wird.',
          code:
            'struct Node { int data; struct Node *next; };\n' +
            'struct List { struct Node *first; struct Node *last; };\n\n' +
            'void appendLast(struct List *l, struct Node *neu) {\n' +
            '    neu->next = NULL;\n' +
            '    if (l->first == NULL) {\n' +
            '        l->first = neu; l->last = neu;\n' +
            '    } else {\n' +
            '        /* LÜCKE 1 */\n' +
            '        /* LÜCKE 2 */\n' +
            '    }\n' +
            '}',
          options: null,
          placeholder: 'C-Ausdruck / Codezeile eingeben',
          expected: gaps.map((g) => g.expected).join(' | '),
          expectedIndex: null,
          acceptedFormats: [],
          gaps,
          freeWrite: {
            signature: 'struct Node { int data; struct Node *next; };\nstruct List { struct Node *first; struct Node *last; };\nvoid appendLast(struct List *l, struct Node *neu);',
            requirements: [
              'Hänge den Knoten neu in O(1) ans Ende der verketteten Liste l an.',
              'Berücksichtige sowohl den Fall einer leeren Liste (l->first == NULL) als auch einer nicht-leeren Liste.'
            ],
            solution:
              'void appendLast(struct List *l, struct Node *neu) {\n' +
              '    neu->next = NULL;\n' +
              '    if (l->first == NULL) {\n' +
              '        l->first = neu;\n' +
              '        l->last = neu;\n' +
              '    } else {\n' +
              '        l->last->next = neu;\n' +
              '        l->last = neu;\n' +
              '    }\n' +
              '}',
            checklist: [
              'neu->next = NULL; gesetzt',
              'Sonderfall leere Liste (l->first == NULL) setzt first und last auf neu',
              'Im else-Fall zuerst l->last->next = neu; und erst danach l->last = neu;'
            ]
          },
          explanation: 'Dank direktem Endzeiger `l->last` läuft `appendLast` in O(1): Zuerst hängt man `neu` an den bisherigen letzten Knoten (`l->last->next = neu;`), danach aktualisiert man `l->last = neu;`.',
          scriptRef: 'Skript Kap. 8.1 · S. 232–241 (KGÜ 7.P.b)',
          points: 7,
          labPreset: null
        };
      }

      return {
        id: nextId('c_coding', 'list_head_ins'),
        categoryId: 'c_coding',
        moduleId: 'm2',
        topicId: TOPIC_MAP.lists_stacks,
        title: 'Teil 2 (C-Lückencode): Verkettete Liste — Einfügen am Kopf (O(1))',
        type: 'code',
        codeCheck: true,
        prompt: 'Der neue Knoten neu soll in O(1) am Anfang der einfach verketteten Liste (*head) eingefügt werden. Ergänze die fehlende Zeile VOR *head = neu; (mit Semikolon), damit die Restliste nicht verloren geht.',
        code: `struct Node {\n    int data;\n    struct Node *next;\n};\n\nvoid push_front(struct Node **head, struct Node *neu) {\n    /* LÜCKE */\n    *head = neu;\n}`,
        options: null,
        placeholder: 'C-Ausdruck / Codezeile eingeben',
        expected: 'neu->next = *head;',
        expectedIndex: null,
        acceptedFormats: ['(*neu).next = *head;'],
        freeWrite: {
          signature: 'struct Node { int data; struct Node *next; };\nvoid push_front(struct Node **head, struct Node *neu);',
          requirements: [
            'Füge den Knoten neu in O(1) an den Anfang der einfach verketteten Liste (*head) ein, ohne die Restliste zu verlieren.'
          ],
          solution:
            'void push_front(struct Node **head, struct Node *neu) {\n' +
            '    neu->next = *head;\n' +
            '    *head = neu;\n' +
            '}',
          checklist: [
            'Reihenfolge: ZUERST neu->next = *head;',
            'DANACH *head = neu; über den Doppelzeiger umgebogen'
          ]
        },
        explanation: 'Zuerst muss neu->next auf den bisherigen Listenanfang *head zeigen; erst danach darf *head = neu; umgebogen werden. In umgekehrter Reihenfolge entstünde ein Memory Leak bzw. Selbstzyklus.',
        scriptRef: 'Skript Kap. 8.1 · S. 232–238',
        points: 7,
        labPreset: null
      };
    },

    // 8. Bit-mask C function (bit_check / bit_clear)
    function genCCodeBitmask(rng) {
      const askCheck = rng() < 0.5;
      if (askCheck) {
        return {
          id: nextId('c_coding', 'bitmask_check'),
          categoryId: 'c_coding',
          moduleId: 'm2',
          topicId: TOPIC_MAP.bits_ops,
          title: 'Teil 2 (C-Lückencode): Bit-Funktion bit_check (KGÜ 5.N.d)',
          type: 'code',
          codeCheck: true,
          prompt: 'Ergänze die fehlende return-Anweisung (mit Semikolon), die exakt 1 zurückgibt, falls Bit bit (0-basiert) in val gesetzt ist, und sonst 0.',
          code: `unsigned int bit_check(unsigned char val, int bit) {\n    /* LÜCKE */\n}`,
          options: null,
          placeholder: 'C-Ausdruck / Codezeile eingeben',
          expected: 'return (val >> bit) & 1;',
          expectedIndex: null,
          acceptedFormats: [
            'return (val >> bit) & 1u;',
            'return ((val >> bit) & 1);',
            'return ((val >> bit) & 1u);',
            'return (val & (1 << bit)) != 0;',
            'return (val & (1u << bit)) != 0;'
          ],
          explanation: '(val >> bit) schiebt das gesuchte Bit an Position 0; & 1 blendet alle übrigen Bits aus und liefert exakt 0 oder 1.',
          freeWrite: {
            signature: 'unsigned int bit_check(unsigned char val, int bit);',
            requirements: [
              'Gib exakt 1 zurück, wenn Bit bit (0-basiert) in val gesetzt ist, sonst 0.'
            ],
            solution: 'unsigned int bit_check(unsigned char val, int bit) {\n    return (val >> bit) & 1u;\n}',
            checklist: [
              'Bit per Rechtsshift (val >> bit) an Position 0 geschoben (oder Maske (1u << bit) != 0)',
              'Rückgabewert ist exakt 0 oder 1 (nicht 2^bit!)'
            ]
          },
          scriptRef: 'Skript Kap. 3.4 · S. 74–80 (KGÜ 5.N.d)',
          points: 7,
          labPreset: null
        };
      }

      return {
        id: nextId('c_coding', 'bitmask_clear'),
        categoryId: 'c_coding',
        moduleId: 'm2',
        topicId: TOPIC_MAP.bits_ops,
        title: 'Teil 2 (C-Lückencode): Bit-Funktion bit_clear (KGÜ 5.N.d)',
        type: 'code',
        codeCheck: true,
        prompt: 'Ergänze die fehlende Anweisung (mit Semikolon), die gezielt Bit bit (0-basiert) in val auf 0 setzt und alle anderen Bits unverändert lässt.',
        code: `unsigned char bit_clear(unsigned char val, int bit) {\n    /* LÜCKE */\n    return val;\n}`,
        options: null,
        placeholder: 'C-Ausdruck / Codezeile eingeben',
        expected: 'val &= ~(1u << bit);',
        expectedIndex: null,
        acceptedFormats: [
          'val &= ~(1 << bit);',
          'val = val & ~(1u << bit);',
          'val = val & ~(1 << bit);'
        ],
        explanation: 'Die invertierte Maske ~(1u << bit) trägt an Position bit eine 0 und überall sonst eine 1. Bitweises UND löscht genau dieses Bit.',
        freeWrite: {
          signature: 'unsigned char bit_clear(unsigned char val, int bit);',
          requirements: [
            'Lösche gezielt Bit bit (0-basiert) in val und gib das modifizierte Byte zurück.'
          ],
          solution: 'unsigned char bit_clear(unsigned char val, int bit) {\n    val &= ~(1u << bit);\n    return val;\n}',
          checklist: [
            'Invertierte Maske ~(1u << bit) verwendet',
            'Bitweises UND (&=) statt ODER genutzt und Ergebnis zurückgegeben'
          ]
        },
        scriptRef: 'Skript Kap. 3.4 · S. 74–80 (KGÜ 5.N.d)',
        points: 7,
        labPreset: null
      };
    },

    // 9. WS 26/27 C++: Lambda Reference-Capture OR Virtual/Override Polymorphism (3 multi-gaps)
    function genCCodeCppClassLambda(rng) {
      if (rng() < 0.5) {
        const gaps = [
          {
            label: 'Lücke 1 (Capture-Liste für limit per Wert, sum & count per Referenz)',
            expected: '[limit, &sum, &count]',
            acceptedFormats: [
              '[limit, &count, &sum]',
              '[=, &sum, &count]',
              '[=, &count, &sum]',
              '[&]',
              '[&sum, &count, limit]',
              '[&count, &sum, limit]'
            ],
            points: 3,
            type: 'code',
            codeCheck: true,
            placeholder: 'Capture-Liste mit [] eingeben'
          },
          {
            label: 'Lücke 2 (x auf sum addieren, mit Semikolon)',
            expected: 'sum += x;',
            acceptedFormats: ['sum = sum + x;'],
            points: 2,
            type: 'code',
            codeCheck: true,
            placeholder: 'C++-Anweisung eingeben'
          },
          {
            label: 'Lücke 3 (Zähler count erhöhen, mit Semikolon)',
            expected: 'count++;',
            acceptedFormats: ['++count;', 'count += 1;', 'count = count + 1;'],
            points: 2,
            type: 'code',
            codeCheck: true,
            placeholder: 'C++-Anweisung eingeben'
          }
        ];
        return {
          id: nextId('c_coding', 'cpp_lambda_ref'),
          categoryId: 'c_coding',
          moduleId: 'm2',
          topicId: TOPIC_MAP.lambdas,
          title: 'Teil 2 (C++ Lückencode): Lambda mit Referenz-Capture (KGÜ 5.N.b)',
          type: 'code',
          codeCheck: true,
          prompt: 'Ergänze die 3 Lücken im C++-Lambda (angelehnt an KGÜ 5.N.b), sodass alle Werte `x > limit` in `sum` aufsummiert und in `count` gezählt werden.',
          code:
            'int sum = 0, count = 0, limit = 10;\n' +
            'std::for_each(v.begin(), v.end(), /* LÜCKE 1 */(int x) {\n' +
            '    if (x > limit) {\n' +
            '        /* LÜCKE 2 */\n' +
            '        /* LÜCKE 3 */\n' +
            '    }\n' +
            '});',
          options: null,
          placeholder: 'C-Ausdruck / Codezeile eingeben',
          expected: gaps.map((g) => g.expected).join(' | '),
          expectedIndex: null,
          acceptedFormats: [],
          gaps,
          freeWrite: {
            signature: 'int sum = 0, count = 0, limit = 10;\n// std::for_each über std::vector<int> v mit Lambda',
            requirements: [
              'Schreibe den std::for_each-Aufruf mit C++-Lambda, das limit per Wert sowie sum und count per Referenz erfasst und alle x > limit summiert und zählt.'
            ],
            solution:
              'std::for_each(v.begin(), v.end(), [limit, &sum, &count](int x) {\n' +
              '    if (x > limit) {\n' +
              '        sum += x;\n' +
              '        count++;\n' +
              '    }\n' +
              '});',
            checklist: [
              'sum und count per Referenz (&sum, &count oder [&]) gecaptured',
              'Bedingung x > limit geprüft',
              'sum += x; und count++; im Rumpf aktualisiert'
            ]
          },
          explanation: 'Damit das Lambda `sum` und `count` von außen verändern darf, müssen beide per Referenz (`&sum`, `&count` oder `[&]`) erfasst werden; `limit` wird nur gelesen (Wert-Capture).',
          scriptRef: 'Skript Kap. 4.5 · S. 118–119 (KGÜ 5.N.b)',
          points: 7,
          labPreset: null
        };
      }

      const gaps = [
        {
          label: 'Lücke 1 (rein virtuelle Methode in abstrakter Basisklasse, mit Semikolon)',
          expected: 'virtual double area() const = 0;',
          acceptedFormats: ['virtual double area() = 0;'],
          points: 3,
          type: 'code',
          codeCheck: true,
          placeholder: 'Methodendeklaration eingeben'
        },
        {
          label: 'Lücke 2 (Schlüsselwort zur Überschreibungsprüfung)',
          expected: 'override',
          acceptedFormats: [],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'C++-Schlüsselwort eingeben'
        },
        {
          label: 'Lücke 3 (unique_ptr auf Circle(r) erzeugen, mit Semikolon)',
          expected: 'std::make_unique<Circle>(r);',
          acceptedFormats: ['make_unique<Circle>(r);', 'std::unique_ptr<Shape>(new Circle(r));'],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'Smart-Pointer-Erzeugung eingeben'
        }
      ];
      return {
        id: nextId('c_coding', 'cpp_oop_virtual'),
        categoryId: 'c_coding',
        moduleId: 'm2',
        topicId: TOPIC_MAP.polymorphism,
        title: 'Teil 2 (C++ Lückencode): Abstrakte Klasse, `override` & `unique_ptr`',
        type: 'code',
        codeCheck: true,
        prompt: 'Ergänze die 3 Lücken für dynamische Polymorphie mit abstrakter Basisklasse `Shape` und `std::unique_ptr` (WS-26/27-C++-Stoff).',
        code:
          'class Shape {\n' +
          'public:\n' +
          '    virtual ~Shape() = default;\n' +
          '    /* LÜCKE 1 */\n' +
          '};\n\n' +
          'class Circle : public Shape {\n' +
          '    double r;\n' +
          'public:\n' +
          '    Circle(double rad) : r(rad) {}\n' +
          '    double area() const /* LÜCKE 2 */ { return 3.14159 * r * r; }\n' +
          '};\n\n' +
          'std::unique_ptr<Shape> s = /* LÜCKE 3 */',
        options: null,
        placeholder: 'C-Ausdruck / Codezeile eingeben',
        expected: gaps.map((g) => g.expected).join(' | '),
        expectedIndex: null,
        acceptedFormats: [],
        gaps,
        freeWrite: {
          signature: 'class Shape { /* abstrakte Basisklasse */ };\nclass Circle : public Shape { double r; ... };',
          requirements: [
            'Definiere Shape mit virtuellem Destruktor und rein virtueller Methode area() const = 0.',
            'Überschreibe area() in Circle mit override und erzeuge einen std::unique_ptr<Shape> via std::make_unique<Circle>(r).'
          ],
          solution:
            'class Shape {\n' +
            'public:\n' +
            '    virtual ~Shape() = default;\n' +
            '    virtual double area() const = 0;\n' +
            '};\n\n' +
            'class Circle : public Shape {\n' +
            '    double r;\n' +
            'public:\n' +
            '    Circle(double rad) : r(rad) {}\n' +
            '    double area() const override { return 3.14159 * r * r; }\n' +
            '};\n\n' +
            'std::unique_ptr<Shape> s = std::make_unique<Circle>(r);',
          checklist: [
            'Rein virtuelle Methode mit virtual ... = 0; in Shape',
            'Virtueller Destruktor in der Basisklasse',
            'override in Circle::area() const',
            'Smart Pointer per std::make_unique<Circle>(r) erzeugt'
          ]
        },
        explanation: 'Eine rein virtuelle Methode (`= 0`) macht `Shape` abstrakt. `override` prüft zur Compile-Zeit die Signatur. `std::make_unique<Circle>(r)` erzeugt den Smart Pointer sicher ohne rohes `new`.',
        scriptRef: 'Skript Kap. 3.3 & 5.4 · S. 70–73, 146–152',
        points: 7,
        labPreset: null
      };
    },

    // 10. KGÜ 11.P.a: Iterative TreeTraverse with explicit Stack (3 multi-gaps)
    function genCCodeTreeStackIter(_rng) {
      const gaps = [
        {
          label: 'Lücke 1 (Geschwisterknoten auf dem Stack sichern, mit Semikolon)',
          expected: 'Push(cur->pSibling);',
          acceptedFormats: [],
          points: 3,
          type: 'code',
          codeCheck: true,
          placeholder: 'Push-Aufruf eingeben'
        },
        {
          label: 'Lücke 2 (zum ersten Kindknoten absteigen, mit Semikolon)',
          expected: 'cur = cur->pFirstSon;',
          acceptedFormats: [],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'Zeiger-Zuweisung eingeben'
        },
        {
          label: 'Lücke 3 (nächsten offenen Knoten vom Stack holen, ohne Klammern)',
          expected: 'cur = Pop()',
          acceptedFormats: ['(cur = Pop()) != NULL'],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'Pop-Ausdruck eingeben'
        }
      ];
      return {
        id: nextId('c_coding', 'tree_stack_iter'),
        categoryId: 'c_coding',
        moduleId: 'm2',
        topicId: TOPIC_MAP.algo_design,
        title: 'Teil 2 (C-Lückencode): Rekursion → Iteration mit Stack (KGÜ 11.P.a)',
        type: 'code',
        codeCheck: true,
        prompt: 'Ergänze die 3 Lücken in der iterativen `TreeTraverse`-Funktion (Child-Sibling-Baum aus KGÜ 11.P.a), die mithilfe von `Push`/`Pop` den Zielknoten `target` sucht.',
        code:
          'int TreeTraverse(Node *cur, Node *target) {\n' +
          '    while (cur != target) {\n' +
          '        if (cur->pSibling) {\n' +
          '            /* LÜCKE 1 */\n' +
          '        }\n' +
          '        if (cur->pFirstSon) {\n' +
          '            /* LÜCKE 2 */\n' +
          '        } else if (/* LÜCKE 3 */) {\n' +
          '            continue;\n' +
          '        } else {\n' +
          '            return 0;\n' +
          '        }\n' +
          '    }\n' +
          '    return 1;\n' +
          '}',
        options: null,
        placeholder: 'C-Ausdruck / Codezeile eingeben',
        expected: gaps.map((g) => g.expected).join(' | '),
        expectedIndex: null,
        acceptedFormats: [],
        gaps,
        freeWrite: {
          signature: 'struct Node { struct Node *pSibling; struct Node *pFirstSon; };\nvoid Push(Node *n); Node* Pop();\nint TreeTraverse(Node *cur, Node *target);',
          requirements: [
            'Implementiere TreeTraverse iterativ mit explizitem Stack (Push/Pop): suche target ab cur und gib 1 (gefunden) bzw. 0 (nicht gefunden) zurück.'
          ],
          solution:
            'int TreeTraverse(Node *cur, Node *target) {\n' +
            '    while (cur != target) {\n' +
            '        if (cur->pSibling) Push(cur->pSibling);\n' +
            '        if (cur->pFirstSon) cur = cur->pFirstSon;\n' +
            '        else if ((cur = Pop()) != NULL) continue;\n' +
            '        else return 0;\n' +
            '    }\n' +
            '    return 1;\n' +
            '}',
          checklist: [
            'Geschwisterknoten cur->pSibling vor dem Abstieg per Push() gesichert',
            'Abstieg zum ersten Kind über cur = cur->pFirstSon;',
            'Sackgasse holt nächsten Knoten per cur = Pop() und gibt 0 zurück, wenn Stack leer ist'
          ]
        },
        explanation: 'Um Rekursion iterativ nachzubauen, legt man offene Alternativen (`cur->pSibling`) auf den Stack (`Push`), steigt zuerst nach `cur->pFirstSon` ab und holt in Sackgassen den letzten gesicherten Knoten per `cur = Pop()` zurück.',
        scriptRef: 'Skript Kap. 8.2 & 11.1 · S. 242–250, 317–323 (KGÜ 11.P.a)',
        points: 7,
        labPreset: null
      };
    },

    // 11. Linked List: Delete Node (with prev & free) OR insertBefore (KGÜ 7/8)
    function genCCodeListDeleteOrInsertBefore(rng) {
      if (rng() < 0.5) {
        const gaps = [
          {
            label: 'Lücke 1 (Vorgänger an Nachfolger umhängen, mit Semikolon)',
            expected: 'prev->next = cur->next;',
            acceptedFormats: [],
            points: 3,
            type: 'code',
            codeCheck: true,
            placeholder: 'Zeiger umhängen'
          },
          {
            label: 'Lücke 2 (Endzeiger aktualisieren falls cur das letzte Element war, mit Semikolon)',
            expected: 'l->last = prev;',
            acceptedFormats: [],
            points: 2,
            type: 'code',
            codeCheck: true,
            placeholder: 'Endzeiger anpassen'
          },
          {
            label: 'Lücke 3 (Speicher des gelöschten Knotens freigeben, mit Semikolon)',
            expected: 'free(cur);',
            acceptedFormats: [],
            points: 2,
            type: 'code',
            codeCheck: true,
            placeholder: 'free-Aufruf eingeben'
          }
        ];
        return {
          id: nextId('c_coding', 'list_del_ins'),
          categoryId: 'c_coding',
          moduleId: 'm2',
          topicId: TOPIC_MAP.lists_stacks,
          title: 'Teil 2 (C-Lückencode): Verkettete Liste — Knoten löschen & `free` (KGÜ 7/8)',
          type: 'code',
          codeCheck: true,
          prompt: 'Ergänze die 3 Lücken beim Löschen eines inneren bzw. letzten Knotens `cur` (mit bekanntem Vorgänger `prev != NULL`) in einer einfach verketteten Liste, sodass kein Memory Leak und kein Dangling Pointer entsteht.',
          code:
            'struct Node { int key; struct Node *next; };\n' +
            'struct List { struct Node *first; struct Node *last; };\n\n' +
            'void deleteAfter(struct List *l, struct Node *prev, struct Node *cur) {\n' +
            '    if (!l || !prev || !cur) return;\n' +
            '    /* LÜCKE 1 */\n' +
            '    if (cur == l->last) {\n' +
            '        /* LÜCKE 2 */\n' +
            '    }\n' +
            '    /* LÜCKE 3 */\n' +
            '}',
          options: null,
          placeholder: 'C-Ausdruck / Codezeile eingeben',
          expected: gaps.map((g) => g.expected).join(' | '),
          expectedIndex: null,
          acceptedFormats: [],
          gaps,
          freeWrite: {
            signature: 'struct Node { int key; struct Node *next; };\nstruct List { struct Node *first; struct Node *last; };\nvoid deleteAfter(struct List *l, struct Node *prev, struct Node *cur);',
            requirements: [
              'Entferne Knoten cur (mit Vorgänger prev != NULL) aus der Liste l.',
              'Hänge prev->next korrekt um, aktualisiere l->last falls cur das letzte Element war, und gib cur mit free(cur) frei.'
            ],
            solution:
              'void deleteAfter(struct List *l, struct Node *prev, struct Node *cur) {\n' +
              '    if (!l || !prev || !cur) return;\n' +
              '    prev->next = cur->next;\n' +
              '    if (cur == l->last) {\n' +
              '        l->last = prev;\n' +
              '    }\n' +
              '    free(cur);\n' +
              '}',
            checklist: [
              'NULL-Schutz für l, prev und cur',
              'prev->next = cur->next; VOR free(cur); (sonst Use-after-Free!)',
              'Randfall cur == l->last aktualisiert l->last = prev;',
              'free(cur); verhindert Memory Leak'
            ]
          },
          explanation: 'Reihenfolge ist entscheidend: Zuerst `prev->next = cur->next;` umhängen, dann den Randfall `cur == l->last` mit `l->last = prev;` behandeln und ERST ZULETZT `free(cur);` aufrufen (sonst Use-after-Free!).',
          scriptRef: 'Skript Kap. 8.1 · S. 232–241 (KGÜ 7.P.b / 8)',
          points: 7,
          labPreset: null
        };
      }

      const gaps = [
        {
          label: 'Lücke 1 (Laufzeiger prev und cur weitersetzen, mit Semikolon)',
          expected: 'prev = cur; cur = cur->next;',
          acceptedFormats: [],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'Zeiger weitersetzen'
        },
        {
          label: 'Lücke 2 (neuen Knoten vor cur verketten, mit Semikolon)',
          expected: 'neu->next = cur;',
          acceptedFormats: [],
          points: 3,
          type: 'code',
          codeCheck: true,
          placeholder: 'Nachfolger von neu setzen'
        },
        {
          label: 'Lücke 3 (Vorgänger auf neu zeigen lassen, mit Semikolon)',
          expected: 'prev->next = neu;',
          acceptedFormats: [],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'Vorgänger umhängen'
        }
      ];
      return {
        id: nextId('c_coding', 'list_del_ins'),
        categoryId: 'c_coding',
        moduleId: 'm2',
        topicId: TOPIC_MAP.lists_stacks,
        title: 'Teil 2 (C-Lückencode): Verkettete Liste `insertBefore` (KGÜ 7.P.b)',
        type: 'code',
        codeCheck: true,
        prompt: 'Ergänze die 3 Lücken in `insertBefore` (einfach verkettete Liste), um Knoten `neu` vor dem Knoten mit Schlüssel `targetKey` einzufügen.',
        code:
          'void insertBefore(struct List *l, int targetKey, struct Node *neu) {\n' +
          '    struct Node *prev = NULL, *cur = l->first;\n' +
          '    while (cur != NULL && cur->key != targetKey) {\n' +
          '        /* LÜCKE 1 */\n' +
          '    }\n' +
          '    if (cur == NULL) return;\n' +
          '    /* LÜCKE 2 */\n' +
          '    if (prev == NULL) l->first = neu;\n' +
          '    else /* LÜCKE 3 */\n' +
          '}',
        options: null,
        placeholder: 'C-Ausdruck / Codezeile eingeben',
        expected: gaps.map((g) => g.expected).join(' | '),
        expectedIndex: null,
        acceptedFormats: [],
        gaps,
        freeWrite: {
          signature: 'struct Node { int key; struct Node *next; };\nstruct List { struct Node *first; struct Node *last; };\nvoid insertBefore(struct List *l, int targetKey, struct Node *neu);',
          requirements: [
            'Suche targetKey mit zwei Laufzeigern prev und cur in O(n).',
            'Füge neu vor cur ein (inkl. Sonderfall prev == NULL am Listenanfang).'
          ],
          solution:
            'void insertBefore(struct List *l, int targetKey, struct Node *neu) {\n' +
            '    struct Node *prev = NULL, *cur = l->first;\n' +
            '    while (cur != NULL && cur->key != targetKey) {\n' +
            '        prev = cur;\n' +
            '        cur = cur->next;\n' +
            '    }\n' +
            '    if (cur == NULL) return;\n' +
            '    neu->next = cur;\n' +
            '    if (prev == NULL) l->first = neu;\n' +
            '    else prev->next = neu;\n' +
            '}',
          checklist: [
            'Schleife prüft cur != NULL VOR cur->key != targetKey (Short-Circuit!)',
            'prev = cur; cur = cur->next; in richtiger Reihenfolge',
            'neu->next = cur; gesetzt und Sonderfall prev == NULL behandelt'
          ]
        },
        explanation: 'Da eine einfach verkettete Liste keine Rückwärtszeiger hat, führt man `prev` mit (`prev = cur; cur = cur->next;`). Beim Einfügen zeigt `neu->next = cur;` und anschließend `prev->next = neu;` (bzw. `l->first = neu;` am Kopf).',
        scriptRef: 'Skript Kap. 8.1 · S. 232–241 (KGÜ 7.P.b)',
        points: 7,
        labPreset: null
      };
    },

    // 12. File I/O (fopen/fgets/fclose) OR qsort Comparator (GÜ 12 / trap_20)
    function genCCodeFileIoOrQsort(rng) {
      if (rng() < 0.5) {
        const gaps = [
          {
            label: 'Lücke 1 (Datei im Lesemodus öffnen, ohne Semikolon)',
            expected: 'fopen(path, "r")',
            acceptedFormats: [],
            points: 2,
            type: 'code',
            codeCheck: true,
            placeholder: 'fopen-Aufruf eingeben'
          },
          {
            label: 'Lücke 2 (while-Bedingung mit fgets bis EOF, ohne äußere Klammern)',
            expected: 'fgets(buf, sizeof(buf), fp) != NULL',
            acceptedFormats: [
              'fgets(buf, 128, fp) != NULL',
              'fgets(buf, sizeof(buf), fp)',
              'fgets(buf, 128, fp)',
              'NULL != fgets(buf, sizeof(buf), fp)'
            ],
            points: 3,
            type: 'code',
            codeCheck: true,
            placeholder: 'fgets-Bedingung eingeben'
          },
          {
            label: 'Lücke 3 (Datei sauber schließen, mit Semikolon)',
            expected: 'fclose(fp);',
            acceptedFormats: [],
            points: 2,
            type: 'code',
            codeCheck: true,
            placeholder: 'fclose-Aufruf eingeben'
          }
        ];
        return {
          id: nextId('c_coding', 'fileio_qsort'),
          categoryId: 'c_coding',
          moduleId: 'm2',
          topicId: TOPIC_MAP.pointers,
          title: 'Teil 2 (C-Lückencode): Datei-I/O (`fopen`, `fgets`, `fclose` · GÜ 12)',
          type: 'code',
          codeCheck: true,
          prompt: 'Ergänze die 3 Lücken in `count_lines`, um eine Textdatei sicher zum Lesen zu öffnen, zeilenweise bis Dateiende einzulesen und wieder zu schließen.',
          code:
            '#include <stdio.h>\n\n' +
            'int count_lines(const char *path) {\n' +
            '    FILE *fp = /* LÜCKE 1 */;\n' +
            '    if (fp == NULL) return -1;\n' +
            '    char buf[128];\n' +
            '    int lines = 0;\n' +
            '    while (/* LÜCKE 2 */) {\n' +
            '        lines++;\n' +
            '    }\n' +
            '    /* LÜCKE 3 */\n' +
            '    return lines;\n' +
            '}',
          options: null,
          placeholder: 'C-Ausdruck / Codezeile eingeben',
          expected: gaps.map((g) => g.expected).join(' | '),
          expectedIndex: null,
          acceptedFormats: [],
          gaps,
          freeWrite: {
            signature: '#include <stdio.h>\nint count_lines(const char *path);',
            requirements: [
              'Öffne path im Lesemodus "r" und gib bei Fehler (fp == NULL) -1 zurück.',
              'Lies die Datei zeilenweise mit fgets(buf, sizeof(buf), fp), zähle die Zeilen und schließe die Datei mit fclose(fp).'
            ],
            solution:
              '#include <stdio.h>\n\n' +
              'int count_lines(const char *path) {\n' +
              '    FILE *fp = fopen(path, "r");\n' +
              '    if (fp == NULL) return -1;\n' +
              '    char buf[128];\n' +
              '    int lines = 0;\n' +
              '    while (fgets(buf, sizeof(buf), fp) != NULL) {\n' +
              '        lines++;\n' +
              '    }\n' +
              '    fclose(fp);\n' +
              '    return lines;\n' +
              '}',
            checklist: [
              'FILE *fp = fopen(path, "r"); mit Modus "r"',
              'NULL-Prüfung direkt nach fopen vor dem Lesen',
              'fgets(buf, sizeof(buf), fp) != NULL als Schleifenbedingung',
              'fclose(fp); vor return lines;'
            ]
          },
          explanation: 'Datei-I/O-Grundmuster (GÜ 12 / trap_20): `fopen(path, "r")` → `NULL`-Prüfung → `while (fgets(buf, sizeof(buf), fp) != NULL)` → `fclose(fp);`.',
          scriptRef: 'Globalübung 12 · Standardbibliothek <stdio.h>',
          points: 7,
          labPreset: null
        };
      }

      const gaps = [
        {
          label: 'Lücke 1 (generische Parameterliste für qsort, ohne Klammern)',
          expected: 'const void *a, const void *b',
          acceptedFormats: ['const void* a, const void* b'],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'Parameterliste eingeben'
        },
        {
          label: 'Lücke 2 (ersten int-Wert per Cast dereferenzieren, ohne Semikolon)',
          expected: '*(const int*)a',
          acceptedFormats: ['*(int*)a', '*((const int*)a)', '*((int*)a)'],
          points: 3,
          type: 'code',
          codeCheck: true,
          placeholder: 'Cast & Dereferenzierung'
        },
        {
          label: 'Lücke 3 (überlaufsichere Rückgabe <0, 0, >0 für aufsteigend, mit Semikolon)',
          expected: 'return (x > y) - (x < y);',
          acceptedFormats: [
            'return (x < y) ? -1 : (x > y) ? 1 : 0;',
            'return (x < y) ? -1 : ((x > y) ? 1 : 0);',
            'return (x > y) ? 1 : (x < y) ? -1 : 0;'
          ],
          points: 2,
          type: 'code',
          codeCheck: true,
          placeholder: 'return-Anweisung eingeben'
        }
      ];
      return {
        id: nextId('c_coding', 'fileio_qsort'),
        categoryId: 'c_coding',
        moduleId: 'm2',
        topicId: TOPIC_MAP.pointers,
        title: 'Teil 2 (C-Lückencode): `qsort`-Comparator ohne Overflow (GÜ 12)',
        type: 'code',
        codeCheck: true,
        prompt: 'Ergänze die 3 Lücken im `qsort`-Comparator zum aufsteigenden Sortieren eines `int`-Arrays (achte auf `const void*` und vermeide den Überlauf von `x - y`!).',
        code:
          '#include <stdlib.h>\n\n' +
          'int cmp_int(/* LÜCKE 1 */) {\n' +
          '    int x = /* LÜCKE 2 */;\n' +
          '    int y = *(const int*)b;\n' +
          '    /* LÜCKE 3 */\n' +
          '}',
        options: null,
        placeholder: 'C-Ausdruck / Codezeile eingeben',
        expected: gaps.map((g) => g.expected).join(' | '),
        expectedIndex: null,
        acceptedFormats: [],
        gaps,
        freeWrite: {
          signature: '#include <stdlib.h>\nint cmp_int(const void *a, const void *b);',
          requirements: [
            'Schreibe einen qsort-Comparator für aufsteigendes Sortieren von int-Werten.',
            'Caste die const void*-Zeiger korrekt auf const int* und gib <0, 0 oder >0 ohne int-Overflow (kein x - y!) zurück.'
          ],
          solution:
            'int cmp_int(const void *a, const void *b) {\n' +
            '    int x = *(const int*)a;\n' +
            '    int y = *(const int*)b;\n' +
            '    return (x > y) - (x < y);\n' +
            '}',
          checklist: [
            'Exakte Signatur int cmp_int(const void *a, const void *b)',
            'Korrekter Cast & Dereferenzierung *(const int*)a und *(const int*)b',
            'Überlaufsicherer Vergleich (x > y) - (x < y) bzw. if/ternary statt x - y'
          ]
        },
        explanation: '`qsort` verlangt exakt `int cmp(const void *a, const void *b)`. Innen wird auf `const int*` gecastet und dereferenziert. `(x > y) - (x < y)` (oder `if/ternary`) liefert sicher -1, 0 oder +1 ohne Integer-Overflow bei z. B. `INT_MAX - (-1)`.',
        scriptRef: 'Globalübung 12 · Standardbibliothek <stdlib.h> (qsort)',
        points: 7,
        labPreset: null
      };
    }
  ];

  function generateCCodingCategory(rng, forcedIndex) {
    if (typeof forcedIndex === 'number' && forcedIndex >= 0 && forcedIndex < C_CODING_GENERATORS.length) {
      return C_CODING_GENERATORS[forcedIndex](rng);
    }
    return pick(rng, C_CODING_GENERATORS)(rng);
  }

  // ---------------------------------------------------------------------------
  // Public Question & Exam Generators
  // ---------------------------------------------------------------------------

  const CATEGORY_DISPATCH = {
    quicksort: generateQuicksortCategory,
    binsearch_fastpow: generateBinsearchFastpowCategory,
    pointers_memory: generatePointersMemoryCategory,
    bits_control: generateBitsControlCategory,
    complexity: generateComplexityCategory,
    trees_linear: generateTreesLinearCategory,
    graphs_design: generateGraphsDesignCategory,
    code_output: generateCodeOutputCategory,
    c_coding: generateCCodingCategory
  };

  function generateQuestion(categoryId, rng) {
    const r = makeRng(rng);
    let targetCat = categoryId;
    if (!targetCat || targetCat === 'all' || targetCat === 'mixed') {
      targetCat = pick(r, CATEGORIES).id;
    }
    const fn = CATEGORY_DISPATCH[targetCat];
    if (!fn) {
      throw new Error(`Unbekannte Quiz-Kategorie: ${String(categoryId)}`);
    }
    return fn(r);
  }

  function buildUniqueForCategory(categoryId, seenPrompts, r, extraArg) {
    const fn = CATEGORY_DISPATCH[categoryId];
    for (let attempt = 0; attempt < 25; attempt++) {
      const q = extraArg !== undefined ? fn(r, extraArg) : fn(r);
      const key = `${q.prompt}\n---\n${q.code || ''}`;
      if (!seenPrompts.has(key)) {
        seenPrompts.add(key);
        return q;
      }
    }
    // Fallback: return freshly generated question even if prompt structure repeated
    return extraArg !== undefined ? fn(r, extraArg) : fn(r);
  }

  function generateExam(count = 20, rng) {
    const r = makeRng(rng);
    const total = Math.max(1, Math.floor(Number(count) || 20));
    const seenPrompts = new Set();
    const exam = [];

    if (total === 20) {
      // Realistic 90-pt RWTH GGI 1 exam: 16 Teil-1 questions across all 8 Teil-1 categories
      // + 4 distinct Teil-2 c_coding blocks (with multi-gap partial credit) -> ~84-94 P. (~90 P.)
      // m1 (4): Call-Stack/Memory + Pointer/SmartPtr + 3-stage Bit-Chain + Shift/Macro
      exam.push(buildUniqueForCategory('pointers_memory', seenPrompts, r, 'stack_mem'));
      exam.push(buildUniqueForCategory('pointers_memory', seenPrompts, r));
      exam.push(buildUniqueForCategory('bits_control', seenPrompts, r, 'chain'));
      exam.push(buildUniqueForCategory('bits_control', seenPrompts, r, 'shift_macro'));

      // m2 Teil 1 (2): 1 classic C trap (Nested Loop / Pointer Loop / 2D Matrix / Macro) + 1 WS 26/27 C++ trap
      const cClassicPool = [5, 6, 7, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19, 21, 22];
      const cppPool = [0, 1, 2, 3, 4, 8, 14, 20];
      exam.push(buildUniqueForCategory('code_output', seenPrompts, r, pick(r, cClassicPool)));
      exam.push(buildUniqueForCategory('code_output', seenPrompts, r, pick(r, cppPool)));

      // m3 (5): 1 Quicksort + 1 Heapsort + 1 binsearch_fastpow + 2 complexity (loop + theory)
      exam.push(buildUniqueForCategory('quicksort', seenPrompts, r, 'qs'));
      exam.push(buildUniqueForCategory('quicksort', seenPrompts, r, 'hs'));
      exam.push(buildUniqueForCategory('binsearch_fastpow', seenPrompts, r));
      exam.push(buildUniqueForCategory('complexity', seenPrompts, r, 'loop'));
      exam.push(buildUniqueForCategory('complexity', seenPrompts, r, 'theory'));

      // m4 (5): 1 linear (Queue/Ringpuffer) + 1 tree (BST/AVL/Delete) + 1 light graph (DFS/BFS/AdjMatrix) + 1 Dijkstra + 1 Kruskal
      exam.push(buildUniqueForCategory('trees_linear', seenPrompts, r, 'linear'));
      exam.push(buildUniqueForCategory('trees_linear', seenPrompts, r, 'tree'));
      exam.push(buildUniqueForCategory('graphs_design', seenPrompts, r, 'light'));
      exam.push(buildUniqueForCategory('graphs_design', seenPrompts, r, 'dijkstra'));
      exam.push(buildUniqueForCategory('graphs_design', seenPrompts, r, 'kruskal'));

      // Teil 2 (4): 1x maxProduct/Opt (8 P.) + 1x Codescape XOR (7 P.) + 1x Codescape Queue (8 P.) + 1x List/FileIO/qsort/C++ (7 P.) = 30 P.
      exam.push(buildUniqueForCategory('c_coding', seenPrompts, r, pick(r, [0, 1])));
      exam.push(buildUniqueForCategory('c_coding', seenPrompts, r, 2));
      exam.push(buildUniqueForCategory('c_coding', seenPrompts, r, 3));
      exam.push(buildUniqueForCategory('c_coding', seenPrompts, r, pick(r, [4, 5, 6, 7, 8, 9, 10, 11])));

      // Fine-tune Teil-1 point total cleanly into [86, 94] (target ~90 P. = ~60 P. Teil 1 + 30 P. Teil 2)
      let totalPts = exam.reduce((s, q) => s + (Number(q.points) || 0), 0);
      for (let i = 0; i < 16 && totalPts < 88; i++) {
        if (exam[i].points < 5 && !Array.isArray(exam[i].gaps)) {
          exam[i].points += 1;
          totalPts += 1;
        }
      }
      for (let i = 15; i >= 0 && totalPts > 92; i--) {
        if (exam[i].points > 2 && !Array.isArray(exam[i].gaps)) {
          exam[i].points -= 1;
          totalPts -= 1;
        }
      }

      return exam;
    }

    if (total === 18) {
      // Legacy balanced 18-question exam: m1: 4, m2: 4, m3: 5, m4: 5 (~50–70 points)
      exam.push(buildUniqueForCategory('pointers_memory', seenPrompts, r));
      exam.push(buildUniqueForCategory('pointers_memory', seenPrompts, r));
      exam.push(buildUniqueForCategory('bits_control', seenPrompts, r));
      exam.push(buildUniqueForCategory('bits_control', seenPrompts, r));

      const codeIndices = shuffle(r, Array.from({ length: CODE_OUTPUT_GENERATORS.length }, (_, i) => i)).slice(0, 4);
      codeIndices.forEach((idx) => {
        exam.push(buildUniqueForCategory('code_output', seenPrompts, r, idx));
      });

      exam.push(buildUniqueForCategory('quicksort', seenPrompts, r, 'qs'));
      exam.push(buildUniqueForCategory('quicksort', seenPrompts, r, 'hs'));
      exam.push(buildUniqueForCategory('binsearch_fastpow', seenPrompts, r));
      exam.push(buildUniqueForCategory('complexity', seenPrompts, r));
      exam.push(buildUniqueForCategory(r() < 0.5 ? 'binsearch_fastpow' : 'complexity', seenPrompts, r));

      exam.push(buildUniqueForCategory('trees_linear', seenPrompts, r));
      exam.push(buildUniqueForCategory('trees_linear', seenPrompts, r));
      exam.push(buildUniqueForCategory('trees_linear', seenPrompts, r));
      exam.push(buildUniqueForCategory('graphs_design', seenPrompts, r));
      exam.push(buildUniqueForCategory('graphs_design', seenPrompts, r));

      return exam;
    }

    // General count: cycle proportionally across modules m1, m2, m3, m4
    const modulePools = {
      m1: ['pointers_memory', 'bits_control'],
      m2: ['code_output', 'c_coding'],
      m3: ['quicksort', 'binsearch_fastpow', 'complexity'],
      m4: ['trees_linear', 'graphs_design']
    };
    const moduleOrder = ['m1', 'm2', 'm3', 'm4'];
    for (let i = 0; i < total; i++) {
      const mod = moduleOrder[i % moduleOrder.length];
      const cat = pick(r, modulePools[mod]);
      exam.push(buildUniqueForCategory(cat, seenPrompts, r));
    }
    return exam;
  }

  // ---------------------------------------------------------------------------
  // Answer Normalization & Checking
  // ---------------------------------------------------------------------------

  function collapseSpaces(str) {
    return String(str).trim().replace(/\s+/g, ' ');
  }

  function parseStrictNumber(raw) {
    if (typeof raw === 'number') {
      return Number.isFinite(raw) ? raw : null;
    }
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return null;
    // Allow German decimal comma only if it's a single decimal number (not a comma-separated list)
    const normalized = /^[+-]?\d+,\d+$/.test(s) ? s.replace(',', '.') : s;
    if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(normalized)) return null;
    const n = Number(normalized);
    return Number.isFinite(n) ? n : null;
  }

  function normalizeSequence(raw) {
    let s = String(raw == null ? '' : raw).trim();
    // Strip single matching outer pair of brackets/parens/braces
    if (
      (s.startsWith('[') && s.endsWith(']')) ||
      (s.startsWith('(') && s.endsWith(')')) ||
      (s.startsWith('{') && s.endsWith('}'))
    ) {
      s = s.slice(1, -1).trim();
    }
    s = s.replace(/->|→/g, ' ');
    const tokens = s
      .split(/[\s,;]+/)
      .map((t) => t.trim().replace(/^\+(?=\d)/, ''))
      .filter(Boolean);
    return tokens.join(' ').toLowerCase();
  }

  function isHexCandidate(str) {
    return /^0x[0-9a-f]+$/i.test(String(str).trim());
  }

  function parseHexValue(str) {
    const s = String(str == null ? '' : str).trim();
    if (!/^(0x)?[0-9a-f]+$/i.test(s)) return null;
    return parseInt(s.replace(/^0x/i, ''), 16);
  }

  function isBinaryCandidate(str) {
    const s = String(str).trim().replace(/^0b/i, '').replace(/[\s_]+/g, '');
    return s.length >= 4 && /^[01]+$/.test(s);
  }

  function normalizeBinary(str) {
    const s = String(str == null ? '' : str).trim().replace(/^0b/i, '').replace(/[\s_]+/g, '');
    if (!/^[01]+$/.test(s)) return null;
    return s;
  }

  function isBigOCandidate(str) {
    return /^[oOΩΘ]\s*\(/.test(String(str).trim());
  }

  function normalizeBigO(str) {
    let s = String(str == null ? '' : str).trim().toLowerCase();
    // Normalize unicode superscripts & operators without eating outer closing parens
    s = s
      .replace(/²/g, '^2')
      .replace(/³/g, '^3')
      .replace(/⁴/g, '^4')
      .replace(/ⁿ/g, '^n')
      .replace(/₂/g, '2')
      .replace(/₁₀/g, '10')
      .replace(/√\s*\(?\s*n\s*\)?/g, 'sqrt(n)')
      .replace(/[·×*]/g, '')
      .replace(/\s+/g, '')
      .replace(/\|([a-z])\|/g, '$1')
      .replace(/(?:log_?2|log_?10|ld)(?:\(n\)|n)/g, 'logn')
      .replace(/log\(n\)/g, 'logn')
      .replace(/log\(([a-z])\)/g, 'log$1')
      .replace(/n\*?n(?!\^)/g, 'n^2');
    return s;
  }

  function normalizeCCode(str) {
    const raw = String(str == null ? '' : str).trim();
    if (!raw) return '';
    // Split into string/char literals vs code segments so literals stay exact
    const parts = raw.split(/('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")/g);
    let out = '';
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!part) continue;
      if (i % 2 === 1) {
        // Quoted literal: preserve verbatim
        out += part;
      } else {
        let seg = part.replace(/\s+/g, ' ');
        seg = seg.replace(
          /\s*(->|<<=|>>=|<=|>=|==|!=|&&|\|\||<<|>>|\+\+|--|\+=|-=|\*=|\/=|%=|&=|\|=|\^=|[=+\-*/%<>!&|^~?:;,()[\]{}])\s*/g,
          '$1'
        );
        out += seg;
      }
    }
    return out.trim();
  }

  function normalizeEdgeSequence(raw) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    // Match undirected edge pairs like A-B, A--B, {A,B}, (A,B), 1-2, etc.
    const edgeRe = /[\{\(\[]?\s*([a-z0-9]+)\s*(?:--|-|,)\s*([a-z0-9]+)\s*[\}\)\]]?/gi;
    const edges = [];
    let match;
    while ((match = edgeRe.exec(s)) !== null) {
      const a = match[1].toLowerCase();
      const b = match[2].toLowerCase();
      edges.push(a <= b ? `${a}-${b}` : `${b}-${a}`);
    }
    return edges.join(' ');
  }

  function checkAnswer(question, rawUserAnswer) {
    if (!question || typeof question !== 'object') {
      return { correct: false, normalizedUser: '', expectedDisplay: '', earnedPoints: 0, maxPoints: 0 };
    }

    const maxPoints = Number(question.points) || 0;
    const expectedDisplay = question.expected != null ? String(question.expected) : '';

    // Multi-gap questions with per-gap partial credit (Teil 2 Dynexite-style)
    if (Array.isArray(question.gaps) && question.gaps.length > 0) {
      const userParts = Array.isArray(rawUserAnswer)
        ? rawUserAnswer
        : rawUserAnswer == null
          ? []
          : String(rawUserAnswer).split('|');

      let earnedPoints = 0;
      let totalGapPoints = 0;
      const gapResults = question.gaps.map((g, i) => {
        const gPts = Number(g.points) || 1;
        totalGapPoints += gPts;
        const singleQ = {
          type: g.type || question.type || 'code',
          codeCheck: g.codeCheck !== undefined ? g.codeCheck : Boolean(question.codeCheck),
          expected: g.expected,
          acceptedFormats: Array.isArray(g.acceptedFormats) ? g.acceptedFormats : [],
          caseSensitive: g.caseSensitive,
          points: gPts
        };
        const sub = checkAnswer(singleQ, userParts[i] != null ? userParts[i] : '');
        const ptsGot = sub.correct ? gPts : 0;
        earnedPoints += ptsGot;
        return {
          label: g.label || `Lücke ${i + 1}`,
          correct: sub.correct,
          normalizedUser: sub.normalizedUser,
          expectedDisplay: sub.expectedDisplay,
          pointsEarned: ptsGot,
          pointsMax: gPts
        };
      });

      const allCorrect = earnedPoints === totalGapPoints && totalGapPoints > 0;
      return {
        correct: allCorrect,
        partial: earnedPoints > 0 && !allCorrect,
        earnedPoints,
        maxPoints: totalGapPoints,
        gapResults,
        normalizedUser: gapResults.map((r) => r.normalizedUser || '–').join(' | '),
        expectedDisplay
      };
    }

    if (rawUserAnswer === null || rawUserAnswer === undefined) {
      return { correct: false, normalizedUser: '', expectedDisplay, earnedPoints: 0, maxPoints };
    }

    const wrapResult = (correct, normalizedUser) => ({
      correct,
      normalizedUser,
      expectedDisplay,
      earnedPoints: correct ? maxPoints : 0,
      maxPoints
    });

    // Multiple Choice
    if (question.type === 'mc') {
      const options = Array.isArray(question.options) ? question.options : [];
      const expectedIdx = typeof question.expectedIndex === 'number'
        ? question.expectedIndex
        : options.indexOf(expectedDisplay);

      if (typeof rawUserAnswer === 'number') {
        const valid = Number.isInteger(rawUserAnswer) && rawUserAnswer >= 0 && rawUserAnswer < options.length;
        const chosen = valid ? options[rawUserAnswer] : String(rawUserAnswer);
        return wrapResult(valid && rawUserAnswer === expectedIdx, chosen);
      }

      const trimmed = collapseSpaces(rawUserAnswer);
      if (!trimmed) {
        return wrapResult(false, '');
      }

      const lower = trimmed.toLowerCase();
      // 1. Check if rawUserAnswer matches any option text directly (avoids index/option collisions like '1' vs index 1)
      const matchedOptIdx = options.findIndex((opt) => collapseSpaces(opt).toLowerCase() === lower);
      if (matchedOptIdx !== -1) {
        return wrapResult(matchedOptIdx === expectedIdx, options[matchedOptIdx]);
      }

      // 2. Otherwise check 0-based index string "0".."3"
      if (/^[0-9]+$/.test(trimmed)) {
        const idx = Number(trimmed);
        if (idx >= 0 && idx < options.length) {
          return wrapResult(idx === expectedIdx, options[idx]);
        }
      }

      // 3. Otherwise check letter A..D
      if (/^[a-d]$/i.test(trimmed)) {
        const idx = lower.charCodeAt(0) - 97;
        if (idx >= 0 && idx < options.length) {
          return wrapResult(idx === expectedIdx, options[idx]);
        }
      }

      return wrapResult(false, trimmed);
    }

    const userRawStr = String(rawUserAnswer).trim();
    if (!userRawStr) {
      return wrapResult(false, '');
    }

    const candidates = [expectedDisplay].concat(
      Array.isArray(question.acceptedFormats) ? question.acceptedFormats.map(String) : []
    );

    // Numeric questions
    if (question.type === 'number') {
      const userNum = parseStrictNumber(userRawStr);
      if (userNum !== null) {
        for (let i = 0; i < candidates.length; i++) {
          const candNum = parseStrictNumber(candidates[i]);
          if (candNum !== null && Math.abs(userNum - candNum) < 1e-9) {
            return wrapResult(true, String(userNum));
          }
        }
      }
      return wrapResult(false, collapseSpaces(userRawStr));
    }

    // C-Code gap questions (whitespace-forgiving around operators, strict on syntax/case/semicolons)
    if (question.type === 'code' || question.codeCheck) {
      const normUser = normalizeCCode(userRawStr);
      for (let i = 0; i < candidates.length; i++) {
        if (normUser && normUser === normalizeCCode(candidates[i])) {
          return wrapResult(true, collapseSpaces(userRawStr));
        }
      }
      return wrapResult(false, collapseSpaces(userRawStr));
    }

    // Undirected edge-sequence questions (e.g. Kruskal MST edge list u-v == v-u)
    if (question.edgeSequenceCheck) {
      const normUserEdges = normalizeEdgeSequence(userRawStr);
      for (let i = 0; i < candidates.length; i++) {
        const normCandEdges = normalizeEdgeSequence(candidates[i]);
        if (normCandEdges && normUserEdges === normCandEdges) {
          return wrapResult(true, collapseSpaces(userRawStr));
        }
      }
      return wrapResult(false, collapseSpaces(userRawStr));
    }

    // Text questions (sequences, hex, binary, O-notation, C/C++ stdout)
    const userCollapsed = collapseSpaces(userRawStr);
    const userLower = userCollapsed.toLowerCase();

    // 1. Direct collapsed-whitespace match
    for (let i = 0; i < candidates.length; i++) {
      const cand = collapseSpaces(candidates[i]);
      if (question.caseSensitive ? userCollapsed === cand : userLower === cand.toLowerCase()) {
        return wrapResult(true, userCollapsed);
      }
    }

    // 2. Hex comparison (ONLY when an expected candidate is explicitly 0x-prefixed)
    const hexCandidates = candidates.filter(isHexCandidate);
    if (hexCandidates.length > 0) {
      const userHex = parseHexValue(userRawStr);
      if (userHex !== null) {
        for (let i = 0; i < hexCandidates.length; i++) {
          if (userHex === parseHexValue(hexCandidates[i])) {
            return wrapResult(true, formatHex8(userHex));
          }
        }
      }
    }

    // 3. Binary comparison (when candidate is an explicit binary string)
    const binCandidates = candidates.filter((c) => /^0b[01\s_]+$/i.test(c.trim()) || (isBinaryCandidate(c) && !isHexCandidate(c) && c.trim().length >= 8));
    if (binCandidates.length > 0) {
      const userBin = normalizeBinary(userRawStr);
      if (userBin !== null) {
        for (let i = 0; i < binCandidates.length; i++) {
          if (userBin === normalizeBinary(binCandidates[i])) {
            return wrapResult(true, userBin);
          }
        }
      }
    }

    // 4. Asymptotic O-Notation comparison
    const bigOCandidates = candidates.filter(isBigOCandidate);
    if (bigOCandidates.length > 0) {
      const userBigO = normalizeBigO(userRawStr);
      for (let i = 0; i < bigOCandidates.length; i++) {
        if (userBigO === normalizeBigO(bigOCandidates[i])) {
          return wrapResult(true, userCollapsed);
        }
      }
    }

    // 5. Sequence / Array / Traversal / Multi-token stdout normalization
    if (!question.caseSensitive) {
      const userSeq = normalizeSequence(userRawStr);
      for (let i = 0; i < candidates.length; i++) {
        const candSeq = normalizeSequence(candidates[i]);
        if (candSeq && userSeq === candSeq) {
          return wrapResult(true, userSeq);
        }
      }
    }

    return wrapResult(false, userCollapsed);
  }

  // ---------------------------------------------------------------------------
  // RWTH Grade Estimation (Official GGI 1 90-pt scale: 45.0 P. = 4,0 -> 82.5 P. = 1,0)
  // ---------------------------------------------------------------------------

  function estimateGrade(scoreRatio) {
    const r = Number.isFinite(scoreRatio) ? Math.max(0, Math.min(1, scoreRatio)) : 0;
    const scale = [
      { min: 82.5 / 90, grade: '1,0', description: 'sehr gut' },
      { min: 78.8 / 90, grade: '1,3', description: 'sehr gut' },
      { min: 75.0 / 90, grade: '1,7', description: 'gut' },
      { min: 71.3 / 90, grade: '2,0', description: 'gut' },
      { min: 67.5 / 90, grade: '2,3', description: 'gut' },
      { min: 63.8 / 90, grade: '2,7', description: 'befriedigend' },
      { min: 60.0 / 90, grade: '3,0', description: 'befriedigend' },
      { min: 56.3 / 90, grade: '3,3', description: 'befriedigend' },
      { min: 50.6 / 90, grade: '3,7', description: 'ausreichend' },
      { min: 45.0 / 90, grade: '4,0', description: 'ausreichend' }
    ];
    const hit = scale.find((row) => r >= row.min);
    const passed = r >= 0.50;
    const grade = hit ? hit.grade : '5,0';
    const description = hit ? hit.description : 'nicht bestanden';
    const label = passed ? `${grade} (${description})` : '5,0 (nicht bestanden)';

    return {
      grade,
      label,
      description,
      passed,
      percent: Math.round(r * 100),
      toString() {
        return label;
      }
    };
  }

  const QUIZZES = {
    CATEGORIES,
    generateQuestion,
    generateExam,
    checkAnswer,
    estimateGrade
  };

  global.GGI1 = global.GGI1 || {};
  global.GGI1.QUIZZES = QUIZZES;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = QUIZZES;
  }
})(typeof window !== 'undefined' ? window : globalThis);
