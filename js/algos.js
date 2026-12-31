/**
 * Algorithmen-Engines für GGI 1 (Quicksort, Min-Heapsort, BST/AVL, Graphen,
 * Binäre Suche, fastpow, 8-Bit-Arithmetik und Ringpuffer-Queue).
 * Alle step.line Werte sind 1-basierte Zeilennummern in `codeLines`.
 */
(function (root) {
  'use strict';

  /* =========================================================================
   * Shared Helpers
   * ========================================================================= */

  function compareKeys(a, b) {
    if (typeof a === 'number' && typeof b === 'number') {
      return a < b ? -1 : a > b ? 1 : 0;
    }
    const sa = String(a);
    const sb = String(b);
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  }

  function compareIds(a, b) {
    const sa = String(a);
    const sb = String(b);
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  }

  /* =========================================================================
   * 1. Quicksort (Skript Kap. 7.2, S. 208–209 & QuickSort_ausSkript.c)
   * ========================================================================= */

  const QUICKSORT_CODE = [
    'void quick_sort(int A[], int l, int r) {',
    '    if (r <= l) return;',
    '    int k = partition(A, l, r);',
    '    quick_sort(A, l, k - 1);',
    '    quick_sort(A, k + 1, r);',
    '}',
    'int partition(int A[], int l, int r) {',
    '    int k = r, v = A[k], i = l, j = r - 1;',
    '    while (1) {',
    '        while (i < r && A[i] <= v) i++;',
    '        while (j >= l && A[j] >= v) j--;',
    '        if (i >= j) break;',
    '        exchange(A[i], A[j]);',
    '    }',
    '    exchange(A[i], A[k]);',
    '    return i;',
    '}'
  ];

  function quicksortTrace(inputArr) {
    const arr = Array.isArray(inputArr) ? inputArr.slice() : [];
    const n = arr.length;
    const steps = [];
    const partitionCalls = [];
    const fixed = new Set();
    const stack = [];
    const stats = { comparisons: 0, swaps: 0, partitions: 0 };

    function snapshotFixed() {
      return Array.from(fixed).sort((a, b) => a - b);
    }

    function snapshotStack() {
      return stack.map((frame) => ({ l: frame.l, r: frame.r }));
    }

    function pushStep(partial) {
      steps.push({
        array: arr.slice(),
        l: partial.l !== undefined ? partial.l : null,
        r: partial.r !== undefined ? partial.r : null,
        i: partial.i !== undefined ? partial.i : null,
        j: partial.j !== undefined ? partial.j : null,
        pivotIdx: partial.pivotIdx !== undefined ? partial.pivotIdx : null,
        pivotVal: partial.pivotVal !== undefined ? partial.pivotVal : null,
        highlightSwap: partial.highlightSwap || null,
        fixedIndices: snapshotFixed(),
        callNo: partial.callNo !== undefined ? partial.callNo : stats.partitions,
        returnedK: partial.returnedK !== undefined ? partial.returnedK : null,
        line: partial.line,
        message: partial.message,
        stack: snapshotStack()
      });
    }

    pushStep({
      l: n > 0 ? 0 : null,
      r: n > 0 ? n - 1 : null,
      callNo: 0,
      line: 1,
      message: n > 0
        ? `Startzustand: quick_sort(A, 0, ${n - 1}) nach RWTH-Skript Kap. 7.2 (Hoare/Sedgewick, Pivot = A[r]).`
        : 'Leeres Array, nichts zu sortieren.'
    });

    function partition(l, r) {
      stats.partitions++;
      const callNo = stats.partitions;
      const k = r;
      const v = arr[k];
      let i = l;
      let j = r - 1;

      pushStep({
        l, r, i, j, pivotIdx: k, pivotVal: v, callNo,
        line: 8,
        message: `partition #${callNo}(l=${l}, r=${r}): Pivot v = A[${k}] = ${v}, Start i = ${i}, j = ${j}.`
      });

      while (true) {
        while (i < r) {
          stats.comparisons++;
          if (arr[i] <= v) {
            i++;
          } else {
            break;
          }
        }
        while (j >= l) {
          stats.comparisons++;
          if (arr[j] >= v) {
            j--;
          } else {
            break;
          }
        }

        if (i >= j) {
          pushStep({
            l, r, i, j, pivotIdx: k, pivotVal: v, callNo,
            line: 12,
            message: `Zeiger gekreuzt (i = ${i} >= j = ${j}) → Abbruch der while-Schleife.`
          });
          break;
        }

        pushStep({
          l, r, i, j, pivotIdx: k, pivotVal: v, callNo,
          highlightSwap: [i, j],
          line: 13,
          message: `Suche stoppt bei i = ${i} (A[${i}] = ${arr[i]} > ${v}) und j = ${j} (A[${j}] = ${arr[j]} < ${v}) → tausche A[${i}] ↔ A[${j}].`
        });

        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
        stats.swaps++;

        pushStep({
          l, r, i, j, pivotIdx: k, pivotVal: v, callNo,
          highlightSwap: [i, j],
          line: 13,
          message: `Nach Tausch: A[${i}] = ${arr[i]}, A[${j}] = ${arr[j]}.`
        });
      }

      const tmp = arr[i];
      arr[i] = arr[k];
      arr[k] = tmp;
      stats.swaps++;
      fixed.add(i);

      partitionCalls.push({
        callNo,
        l,
        r,
        pivotVal: v,
        returnedK: i,
        arrayAfter: arr.slice()
      });

      pushStep({
        l, r, i, j, pivotIdx: i, pivotVal: v, callNo,
        highlightSwap: [i, k],
        returnedK: i,
        line: 16,
        message: `Pivot-Tausch A[${i}] ↔ A[${k}]: Pivot ${v} liegt final an Position k = ${i} (Rückgabewert k = ${i}).`
      });

      return i;
    }

    function quickSort(l, r) {
      stack.push({ l, r });
      if (r <= l) {
        if (l === r && l >= 0 && l < n && !fixed.has(l)) {
          fixed.add(l);
          pushStep({
            l, r,
            line: 2,
            message: `Basisfall quick_sort(A, ${l}, ${r}): Einzelelement A[${l}] = ${arr[l]} steht final.`
          });
        }
        stack.pop();
        return;
      }

      const k = partition(l, r);
      quickSort(l, k - 1);
      quickSort(k + 1, r);
      stack.pop();
    }

    if (n > 0) {
      quickSort(0, n - 1);
      for (let idx = 0; idx < n; idx++) fixed.add(idx);
      pushStep({
        l: 0,
        r: n - 1,
        line: 6,
        message: `Quicksort abgeschlossen: [${arr.join(', ')}] (${stats.partitions} Partition-Aufrufe, ${stats.swaps} Vertauschungen).`
      });
    }

    return {
      algorithm: 'quicksort',
      codeLines: QUICKSORT_CODE.slice(),
      steps,
      partitionCalls,
      sorted: arr.slice(),
      stats
    };
  }

  /* =========================================================================
   * 2. Lomuto Comparison (educational counter-example vs. RWTH Skript Kap. 7.2)
   * ========================================================================= */

  function lomutoComparison(inputArr) {
    const arr = Array.isArray(inputArr) ? inputArr.slice() : [];
    const partitionCalls = [];
    let callNo = 0;

    function lomutoPartition(l, r) {
      callNo++;
      const pivot = arr[r];
      let i = l - 1;
      for (let j = l; j < r; j++) {
        if (arr[j] <= pivot) {
          i++;
          const tmp = arr[i];
          arr[i] = arr[j];
          arr[j] = tmp;
        }
      }
      const k = i + 1;
      const tmp = arr[k];
      arr[k] = arr[r];
      arr[r] = tmp;

      partitionCalls.push({
        callNo,
        l,
        r,
        pivotVal: pivot,
        returnedK: k,
        arrayAfter: arr.slice()
      });
      return k;
    }

    function sort(l, r) {
      if (r <= l) return;
      const k = lomutoPartition(l, r);
      sort(l, k - 1);
      sort(k + 1, r);
    }

    if (arr.length > 0) {
      sort(0, arr.length - 1);
    }

    return {
      partitionCalls,
      sorted: arr.slice()
    };
  }

  /* =========================================================================
   * 3. Min-Heapsort (Skript Kap. 7.3, S. 222–225 & Musterloesung 7.P.a.pdf)
   * ========================================================================= */

  const HEAPSORT_CODE = [
    'void heap_sort(int A[], int N) { // A[0] nicht benutzt',
    '    for (int i = N / 2; i > 0; i--)',
    '        sink(A, i, N); // Min-Heap aufbauen',
    '    for (int i = N; i > 1; i--) {',
    '        exchange(A[1], A[i]); // Min. ans Heap-Ende',
    '        sink(A, 1, i - 1);    // Heap reparieren',
    '    }',
    '}',
    'void sink(int A[], int k, int N) {',
    '    int child;',
    '    while (1) {',
    '        if (2 * k > N) break;',
    '        if (2 * k + 1 <= N) {',
    '            if (A[2 * k] < A[2 * k + 1]) child = 2 * k;',
    '            else child = 2 * k + 1; // Gleichstand -> rechts',
    '        } else child = 2 * k;',
    '        if (A[k] > A[child]) {',
    '            exchange(A[k], A[child]); k = child;',
    '        } else break;',
    '    }',
    '}'
  ];

  function heapsortTrace(inputArr) {
    const src = Array.isArray(inputArr) ? inputArr.slice() : [];
    const N = src.length;
    const A = [null, ...src];
    const steps = [];
    const stats = { comparisons: 0, swaps: 0 };

    function pushStep(partial) {
      steps.push({
        array1Based: A.slice(),
        heapSize: partial.heapSize,
        activeIdx: partial.activeIdx !== undefined ? partial.activeIdx : null,
        compareIndices: partial.compareIndices ? partial.compareIndices.slice() : [],
        swapIndices: partial.swapIndices ? partial.swapIndices.slice() : null,
        phase: partial.phase,
        line: partial.line,
        message: partial.message
      });
    }

    pushStep({
      heapSize: N,
      activeIdx: null,
      compareIndices: [],
      swapIndices: null,
      phase: 'init',
      line: 1,
      message: N > 0
        ? `Start: 1-indiziertes Array A[1..${N}] (A[0] = null unbenutzt). Min-Heapsort sortiert absteigend!`
        : 'Leeres Array, nichts zu sortieren.'
    });

    function sink(startK, heapSize, phase) {
      let k = startK;
      pushStep({
        heapSize,
        activeIdx: k,
        compareIndices: [],
        swapIndices: null,
        phase,
        line: 9,
        message: `sink(A, k=${k}, N=${heapSize}): Prüfe Knoten A[${k}] = ${A[k]}.`
      });

      while (true) {
        if (2 * k > heapSize) {
          pushStep({
            heapSize,
            activeIdx: k,
            compareIndices: [],
            swapIndices: null,
            phase,
            line: 12,
            message: `2*${k} = ${2 * k} > ${heapSize}: Knoten A[${k}] = ${A[k]} hat keine Kinder mehr → Abbruch.`
          });
          break;
        }

        let child;
        const left = 2 * k;
        const right = 2 * k + 1;
        if (right <= heapSize) {
          stats.comparisons++;
          if (A[left] < A[right]) {
            child = left;
          } else {
            child = right;
          }
          const tieNote = A[left] === A[right]
            ? ` (Gleichstand: A[${left}] == A[${right}] → Skript S. 225 wählt rechtes Kind ${right})`
            : '';
          pushStep({
            heapSize,
            activeIdx: k,
            compareIndices: [left, right],
            swapIndices: null,
            phase,
            line: A[left] < A[right] ? 14 : 15,
            message: `Vergleiche Kinder A[${left}]=${A[left]} und A[${right}]=${A[right]} → kleinstes Kind ist A[${child}]=${A[child]}${tieNote}.`
          });
        } else {
          child = left;
          pushStep({
            heapSize,
            activeIdx: k,
            compareIndices: [left],
            swapIndices: null,
            phase,
            line: 16,
            message: `Nur linkes Kind vorhanden: child = ${child} (A[${child}] = ${A[child]}).`
          });
        }

        stats.comparisons++;
        if (A[k] > A[child]) {
          const parentVal = A[k];
          const childVal = A[child];
          A[k] = childVal;
          A[child] = parentVal;
          stats.swaps++;

          pushStep({
            heapSize,
            activeIdx: child,
            compareIndices: [k, child],
            swapIndices: [k, child],
            phase,
            line: 18,
            message: `A[${k}]=${parentVal} > A[${child}]=${childVal} → tausche A[${k}] ↔ A[${child}], weiter bei k = ${child}.`
          });
          k = child;
        } else {
          pushStep({
            heapSize,
            activeIdx: k,
            compareIndices: [k, child],
            swapIndices: null,
            phase,
            line: 19,
            message: `A[${k}]=${A[k]} <= A[${child}]=${A[child]} → Min-Heap-Bedingung erfüllt, Abbruch.`
          });
          break;
        }
      }
    }

    // Phase 1: Build Min-Heap (i = floor(N/2) down to 1)
    for (let i = Math.floor(N / 2); i > 0; i--) {
      sink(i, N, 'build');
    }

    const heapAfterBuild = A.slice(1);
    if (N > 0) {
      pushStep({
        heapSize: N,
        activeIdx: 1,
        compareIndices: [],
        swapIndices: null,
        phase: 'build',
        line: 3,
        message: `Min-Heap aufgebaut: A[1..${N}] = [${heapAfterBuild.join(', ')}]. Minimum A[1] = ${A[1]}.`
      });
    }

    // Phase 2: Extract Min to back (i = N down to 2) -> descending order
    const extractSnapshots = [];
    for (let end = N; end > 1; end--) {
      const minVal = A[1];
      const backVal = A[end];
      A[1] = backVal;
      A[end] = minVal;
      stats.swaps++;

      pushStep({
        heapSize: end - 1,
        activeIdx: 1,
        compareIndices: [1, end],
        swapIndices: [1, end],
        phase: 'extract',
        line: 5,
        message: `Extrahiere Minimum A[1]=${minVal} ↔ A[${end}]=${backVal}. A[${end}]=${minVal} ist final, neuer Heap hat Größe ${end - 1}.`
      });

      sink(1, end - 1, 'extract');
      extractSnapshots.push({
        step: N - end + 1,
        heapSize: end - 1,
        array: A.slice(1)
      });
    }

    const sorted = A.slice(1);
    pushStep({
      heapSize: 0,
      activeIdx: null,
      compareIndices: [],
      swapIndices: null,
      phase: 'done',
      line: 8,
      message: N > 0
        ? `Min-Heapsort fertig (absteigend!): [${sorted.join(', ')}].`
        : 'Fertig.'
    });

    return {
      algorithm: 'heapsort',
      codeLines: HEAPSORT_CODE.slice(),
      steps,
      heapAfterBuild,
      extractSnapshots,
      sorted,
      stats
    };
  }

  /* =========================================================================
   * 4. BST & AVL Tree (Skript Kap. 9.1–9.4, S. 354–364)
   *    Leaf h = 1, Empty h = 0, h = 1 + max(hL, hR), bf = hL - hR
   * ========================================================================= */

  const AVL_CODE = [
    '// Skript Kap. 9.4 (S. 357): Blatt h = 1, leer h = 0, bf = hL - hR',
    'int height(Node* n) { return n ? n->h : 0; }',
    'void update(Node* n) {',
    '    n->h  = 1 + max(height(n->left), height(n->right));',
    '    n->bf = height(n->left) - height(n->right);',
    '}',
    'Node* insert(Node* node, Key k) {',
    '    if (!node) return new Node(k); // Blatt: h = 1, bf = 0',
    '    if (k < node->key) node->left  = insert(node->left, k);',
    '    else if (k > node->key) node->right = insert(node->right, k);',
    '    update(node);',
    '    if (node->bf > 1  && node->left->bf >= 0)  return rotateRight(node); // LL',
    '    if (node->bf < -1 && node->right->bf <= 0) return rotateLeft(node);  // RR',
    '    if (node->bf > 1  && node->left->bf < 0)   return rotateLR(node);    // LR',
    '    if (node->bf < -1 && node->right->bf > 0)  return rotateRL(node);    // RL',
    '    return node;',
    '}'
  ];

  function nodeHeight(n) {
    return n ? n.h : 0;
  }

  function recomputeNode(n) {
    if (!n) return 0;
    const hL = nodeHeight(n.left);
    const hR = nodeHeight(n.right);
    n.h = 1 + Math.max(hL, hR);
    n.bf = hL - hR;
    return n.h;
  }

  function recomputeAll(n) {
    if (!n) return 0;
    recomputeAll(n.left);
    recomputeAll(n.right);
    return recomputeNode(n);
  }

  function cloneTree(n) {
    if (!n) return null;
    const left = cloneTree(n.left);
    const right = cloneTree(n.right);
    const hL = left ? left.h : 0;
    const hR = right ? right.h : 0;
    return {
      key: n.key,
      h: 1 + Math.max(hL, hR),
      bf: hL - hR,
      left,
      right
    };
  }

  function getTraversals(rootNode) {
    const preorder = [];
    const inorder = [];
    const postorder = [];
    function walk(n) {
      if (!n) return;
      preorder.push(n.key);
      walk(n.left);
      inorder.push(n.key);
      walk(n.right);
      postorder.push(n.key);
    }
    walk(rootNode);
    return { preorder, inorder, postorder };
  }

  function findUnbalancedKeys(rootNode) {
    const out = [];
    function walk(n) {
      if (!n) return;
      walk(n.left);
      if (Math.abs(n.bf) >= 2) out.push(n.key);
      walk(n.right);
    }
    walk(rootNode);
    return out;
  }

  function rotateRight(z) {
    const y = z.left;
    const t2 = y.right;
    y.right = z;
    z.left = t2;
    recomputeNode(z);
    recomputeNode(y);
    return y;
  }

  function rotateLeft(z) {
    const y = z.right;
    const t2 = y.left;
    y.left = z;
    z.right = t2;
    recomputeNode(z);
    recomputeNode(y);
    return y;
  }

  function bstInsertRaw(node, key) {
    if (!node) {
      return { node: { key, h: 1, bf: 0, left: null, right: null }, inserted: true };
    }
    const cmp = compareKeys(key, node.key);
    if (cmp < 0) {
      const res = bstInsertRaw(node.left, key);
      node.left = res.node;
      recomputeNode(node);
      return { node, inserted: res.inserted };
    }
    if (cmp > 0) {
      const res = bstInsertRaw(node.right, key);
      node.right = res.node;
      recomputeNode(node);
      return { node, inserted: res.inserted };
    }
    return { node, inserted: false };
  }

  function rotateAtKey(node, targetKey, dir) {
    if (!node) return null;
    const cmp = compareKeys(targetKey, node.key);
    if (cmp < 0) {
      node.left = rotateAtKey(node.left, targetKey, dir);
      recomputeNode(node);
      return node;
    }
    if (cmp > 0) {
      node.right = rotateAtKey(node.right, targetKey, dir);
      recomputeNode(node);
      return node;
    }
    if (dir === 'RR') return rotateLeft(node);
    if (dir === 'LL') return rotateRight(node);
    if (dir === 'LR') {
      node.left = rotateLeft(node.left);
      return rotateRight(node);
    }
    if (dir === 'RL') {
      node.right = rotateRight(node.right);
      return rotateLeft(node);
    }
    return node;
  }

  function bstAvlTrace(keys, options) {
    const opts = Object.assign({ avl: true, mode: 'incremental' }, options || {});
    const mode = opts.mode || 'incremental';
    const useAvl = opts.avl !== false;
    const inputKeys = (Array.isArray(keys) && keys.length > 0)
      ? keys.slice()
      : (mode === 'script_months' ? PRESETS.avlMonths.slice() : []);

    let rootNode = null;
    const steps = [];

    function pushStep(highlightKey, rotation, line, message) {
      recomputeAll(rootNode);
      const cloned = cloneTree(rootNode);
      steps.push({
        tree: cloned,
        highlightKey: highlightKey !== undefined ? highlightKey : null,
        rotation: rotation || null,
        unbalancedKeys: findUnbalancedKeys(cloned),
        traversals: getTraversals(cloned),
        line,
        message
      });
    }

    if (mode === 'script_months') {
      for (const k of inputKeys) {
        const res = bstInsertRaw(rootNode, k);
        rootNode = res.node;
      }
      recomputeAll(rootNode);

      const isExactScriptMonths =
        inputKeys.length === 12 &&
        inputKeys.every((k, idx) => k === PRESETS.avlMonths[idx]);

      pushStep(
        rootNode ? rootNode.key : null,
        null,
        7,
        `Skript Kap. 9.4 (S. 356–358): Binärer Suchbaum nach Einfügen von ${inputKeys.join(', ')}. Höhe Wurzel h(${rootNode ? rootNode.key : '-'}) = ${nodeHeight(rootNode)}, unausgeglichene Knoten: ${findUnbalancedKeys(rootNode).join(', ') || 'keine'}.`
      );

      if (isExactScriptMonths) {
        const scriptRotations = [
          {
            key: 'APR',
            rot: 'RR',
            line: 13,
            msg: 'S. 359–361: Linksrotation (RR) an APR (bf = -2) → AUG ersetzt APR; FEB bleibt mit bf = +2 unausgeglichen.'
          },
          {
            key: 'FEB',
            rot: 'LL',
            line: 12,
            msg: 'S. 361–363: Rechtsrotation (LL) an FEB (bf = +2, vollendet große Doppeldrehung) → AUG wird linkes Kind von JAN, DEZ wechselt nach FEB.left.'
          },
          {
            key: 'MAI',
            rot: 'LL',
            line: 12,
            msg: 'S. 363–364: Rechtsrotation (LL) an MAI (bf = +2) → JUN wird linkes Kind von MAR mit Kindern JUL und MAI.'
          },
          {
            key: 'SEP',
            rot: 'LL',
            line: 12,
            msg: 'S. 364: Rechtsrotation (LL) an SEP (bf = +2) → OKT wird rechtes Kind von MAR mit Kindern NOV und SEP. Gesamter AVL-Baum ausgeglichen (h(JAN) = 4)!'
          }
        ];

        for (const stepSpec of scriptRotations) {
          rootNode = rotateAtKey(rootNode, stepSpec.key, stepSpec.rot);
          pushStep(stepSpec.key, stepSpec.rot, stepSpec.line, stepSpec.msg);
        }
      } else {
        // Fallback for custom keys in script_months mode: rebalance bottom-up until balanced
        let guard = 0;
        while (guard++ < 64) {
          recomputeAll(rootNode);
          let target = null;
          function findDeepestUnbalanced(n) {
            if (!n || target) return;
            findDeepestUnbalanced(n.left);
            findDeepestUnbalanced(n.right);
            if (!target && Math.abs(n.bf) >= 2) target = n;
          }
          findDeepestUnbalanced(rootNode);
          if (!target) break;

          let rot;
          let line;
          if (target.bf > 1) {
            if (target.left && target.left.bf < 0) {
              rot = 'LR';
              line = 14;
            } else {
              rot = 'LL';
              line = 12;
            }
          } else {
            if (target.right && target.right.bf > 0) {
              rot = 'RL';
              line = 15;
            } else {
              rot = 'RR';
              line = 13;
            }
          }
          const tKey = target.key;
          rootNode = rotateAtKey(rootNode, tKey, rot);
          pushStep(tKey, rot, line, `Ausgleich (${rot}) an Knoten ${tKey}.`);
        }
      }
    } else {
      // Incremental mode (BST or AVL)
      pushStep(
        null,
        null,
        7,
        useAvl
          ? 'Leerer AVL-Baum (Blatthöhe h = 1, bf = hL - hR). Füge Schlüssel schrittweise ein.'
          : 'Leerer binärer Suchbaum (BST ohne Ausgleich, Blatthöhe h = 1, bf = hL - hR).'
      );

      function findLowestUnbalancedOnPath(node, key) {
        const path = [];
        let cur = node;
        while (cur) {
          path.push(cur);
          const cmp = compareKeys(key, cur.key);
          if (cmp < 0) cur = cur.left;
          else if (cmp > 0) cur = cur.right;
          else break;
        }
        for (let idx = path.length - 1; idx >= 0; idx--) {
          if (Math.abs(path[idx].bf) >= 2) return path[idx];
        }
        return null;
      }

      for (const k of inputKeys) {
        const res = bstInsertRaw(rootNode, k);
        rootNode = res.node;
        recomputeAll(rootNode);

        if (!res.inserted) {
          pushStep(k, null, 9, `Schlüssel ${k} ist bereits im Baum enthalten (übersprungen).`);
          continue;
        }

        const unbList = findUnbalancedKeys(rootNode);
        pushStep(
          k,
          null,
          8,
          unbList.length > 0 && useAvl
            ? `Füge ${k} als Blatt (h = 1) ein → Unbalance erkannt bei: ${unbList.join(', ')} (|bf| >= 2).`
            : `Füge ${k} als Blatt (h = 1) ein. Wurzelhöhe h = ${nodeHeight(rootNode)}.`
        );

        if (useAvl) {
          let guard = 0;
          while (guard++ < 32) {
            recomputeAll(rootNode);
            const unb = findLowestUnbalancedOnPath(rootNode, k);
            if (!unb) break;

            const uKey = unb.key;
            const uBf = unb.bf;
            let rot;
            let line;
            let rotLabel;
            if (uBf > 1) {
              if (unb.left && unb.left.bf < 0) {
                rot = 'LR';
                line = 14;
                rotLabel = 'LR Links-Rechts-Doppelrotation';
              } else {
                rot = 'LL';
                line = 12;
                rotLabel = 'LL Rechtsrotation';
              }
            } else {
              if (unb.right && unb.right.bf > 0) {
                rot = 'RL';
                line = 15;
                rotLabel = 'RL Rechts-Links-Doppelrotation';
              } else {
                rot = 'RR';
                line = 13;
                rotLabel = 'RR Linksrotation';
              }
            }

            rootNode = rotateAtKey(rootNode, uKey, rot);
            recomputeAll(rootNode);
            pushStep(
              uKey,
              rot,
              line,
              `${rotLabel} an Knoten ${uKey} (zuvor bf = ${uBf > 0 ? '+' + uBf : uBf}) → Teilbaum wieder ausgeglichen.`
            );
          }
        }
      }
    }

    const finalTree = cloneTree(rootNode);
    const traversals = getTraversals(finalTree);

    return {
      algorithm: 'avl',
      mode,
      avl: useAvl,
      codeLines: AVL_CODE.slice(),
      steps,
      finalTree,
      traversals
    };
  }

  const BST_DELETE_CODE = [
    'Node* remove(Node* n, Key k) {',
    '    if (!n) return nullptr; // Nicht gefunden',
    '    if (k < n->key)      { n->left  = remove(n->left, k);  return n; }',
    '    else if (k > n->key) { n->right = remove(n->right, k); return n; }',
    '    // Knoten n gefunden -> 3 Löschfälle (Kap. 9.3):',
    '    if (!n->left && !n->right) { delete n; return nullptr; }     // Fall 1: Blatt',
    '    if (!n->left || !n->right) { Node* c = n->left ? n->left : n->right; delete n; return c; } // Fall 2: 1 Kind',
    '    // Fall 3: 2 Kinder -> Inorder-Nachfolger (Min. im rechten Teilbaum)',
    '    Node* succ = n->right;',
    '    while (succ->left) succ = succ->left;',
    '    n->key = succ->key;',
    '    n->right = remove(n->right, succ->key);',
    '    return n;',
    '}'
  ];

  function bstDeleteTrace(keys, deleteKey) {
    const inputKeys = Array.isArray(keys) ? keys.slice() : [];
    let rootNode = null;
    for (const k of inputKeys) {
      const res = bstInsertRaw(rootNode, k);
      rootNode = res.node;
    }
    recomputeAll(rootNode);

    const steps = [];
    function pushStep(highlightKey, line, message) {
      recomputeAll(rootNode);
      const cloned = cloneTree(rootNode);
      steps.push({
        tree: cloned,
        highlightKey: highlightKey !== undefined ? highlightKey : null,
        rotation: null,
        unbalancedKeys: findUnbalancedKeys(cloned),
        traversals: getTraversals(cloned),
        line,
        message
      });
    }

    pushStep(
      rootNode ? rootNode.key : null,
      1,
      `Ausgangs-BST aufgebaut (${inputKeys.length} Schlüssel). Suche zu löschenden Schlüssel ${deleteKey} ab Wurzel.`
    );

    let parent = null;
    let parentSide = null;
    let cur = rootNode;

    while (cur) {
      const cmp = compareKeys(deleteKey, cur.key);
      if (cmp === 0) break;
      if (cmp < 0) {
        pushStep(cur.key, 3, `${deleteKey} < ${cur.key} → steige in den linken Teilbaum ab.`);
        parent = cur;
        parentSide = 'left';
        cur = cur.left;
      } else {
        pushStep(cur.key, 4, `${deleteKey} > ${cur.key} → steige in den rechten Teilbaum ab.`);
        parent = cur;
        parentSide = 'right';
        cur = cur.right;
      }
    }

    let deleted = false;
    let caseType = 'not_found';
    let replacementKey = null;

    if (!cur) {
      pushStep(null, 2, `Schlüssel ${deleteKey} ist nicht im BST vorhanden – Baum bleibt unverändert.`);
    } else if (!cur.left && !cur.right) {
      caseType = 'leaf';
      deleted = true;
      pushStep(cur.key, 6, `Fall 1 (Blatt): Knoten ${cur.key} hat keine Kinder → kann direkt entfernt werden.`);
      if (!parent) rootNode = null;
      else parent[parentSide] = null;
      pushStep(parent ? parent.key : null, 6, `Blatt ${deleteKey} gelöscht. Baumstruktur bleibt gültiger BST.`);
    } else if (!cur.left || !cur.right) {
      caseType = 'one_child';
      deleted = true;
      const child = cur.left || cur.right;
      replacementKey = child.key;
      pushStep(
        cur.key,
        7,
        `Fall 2 (1 Kind): Knoten ${cur.key} hat genau ein Kind (${child.key}) → Kind rückt direkt nach.`
      );
      if (!parent) rootNode = child;
      else parent[parentSide] = child;
      pushStep(child.key, 7, `Knoten ${deleteKey} entfernt; einziges Kind ${child.key} wurde an dessen Stelle eingehängt.`);
    } else {
      caseType = 'two_children';
      deleted = true;
      pushStep(
        cur.key,
        8,
        `Fall 3 (2 Kinder): Knoten ${cur.key} hat zwei Teilbäume → suche Inorder-Nachfolger (Minimum im rechten Teilbaum).`
      );
      let succParent = cur;
      let succ = cur.right;
      while (succ.left) {
        succParent = succ;
        succ = succ.left;
      }
      replacementKey = succ.key;
      pushStep(
        succ.key,
        10,
        `Inorder-Nachfolger gefunden: ${succ.key} (kleinster Schlüssel im rechten Teilbaum von ${cur.key}).`
      );
      cur.key = succ.key;
      if (succParent === cur) {
        cur.right = succ.right;
      } else {
        succParent.left = succ.right;
      }
      pushStep(
        cur.key,
        12,
        `Schlüssel ${deleteKey} durch Inorder-Nachfolger ${replacementKey} ersetzt und Originalknoten entfernt → gültiger BST.`
      );
    }

    const finalTree = cloneTree(rootNode);
    const traversals = getTraversals(finalTree);

    return {
      algorithm: 'bst_delete',
      mode: 'bst_delete',
      avl: false,
      deleteKey,
      deleted,
      caseType,
      replacementKey,
      codeLines: BST_DELETE_CODE.slice(),
      steps,
      finalTree,
      traversals
    };
  }

  /* =========================================================================
   * 5. Graph Algorithms (Skript Kap. 10: Dijkstra, DFS, BFS, Kruskal)
   * ========================================================================= */

  const DIJKSTRA_CODE = [
    'void shortest_path(graph G = (V, E), node v0) {',
    '    set BLUE = {}, GREEN = {v0}, ORANGE = {}; dist[v0] = 0;',
    '    while (GREEN != {}) {',
    '        v = MinDist(GREEN);',
    '        Insert(v, BLUE); Delete(v, GREEN);',
    '        for (u in Succ(v)) {',
    '            if (!(u in GREEN U BLUE)) {',
    '                Insert({v, u}, ORANGE); Insert(u, GREEN);',
    '                dist[u] = dist[v] + cost(v, u);',
    '            } else if (u in GREEN && dist[v] + cost(v, u) < dist[u]) {',
    '                Delete(PreviousEdge(u), ORANGE); Insert({v, u}, ORANGE);',
    '                dist[u] = dist[v] + cost(v, u);',
    '            }',
    '        }',
    '    }',
    '}'
  ];

  const DFS_CODE = [
    'void dfs(int v) {',
    '    visited[v] = 1; // markiere v als besucht',
    '    process(v);     // Verarbeitung von v',
    '    for ({v, w} in E) {',
    '        if (!visited[w]) dfs(w);',
    '    }',
    '}'
  ];

  const BFS_CODE = [
    'void bfs(int v0) {',
    '    visited[v0] = 1; process(v0); Put(v0, Q);',
    '    while (!IsEmpty(Q)) {',
    '        v = Get(Q);',
    '        for ({v, w} in E) {',
    '            if (!visited[w]) {',
    '                visited[w] = 1; process(w); Put(w, Q);',
    '            }',
    '        }',
    '    }',
    '}'
  ];

  const KRUSKAL_CODE = [
    'Graph MinSpanningTree(Graph G = (V, E)) {',
    '    T = {}; L = Sort(E); // aufsteigend nach Gewicht',
    '    while (|T| < |V| - 1 && !IsEmpty(L)) {',
    '        e = FirstElem(L); Delete(e, L);',
    '        if (!Cycle(e, T)) {',
    '            T = T U {e};',
    '        }',
    '    }',
    '    if (|T| < |V| - 1) printf("Fehler - kein Spannbaum!");',
    '    return T;',
    '}'
  ];

  function buildAdjacency(graph) {
    const adj = {};
    for (const node of graph.nodes) {
      adj[node.id] = [];
    }
    for (const edge of graph.edges) {
      const w = edge.w !== undefined ? edge.w : 1;
      if (adj[edge.u]) adj[edge.u].push({ to: edge.v, w });
      if (!graph.directed && adj[edge.v]) {
        adj[edge.v].push({ to: edge.u, w });
      }
    }
    for (const id of Object.keys(adj)) {
      adj[id].sort((a, b) => compareIds(a.to, b.to) || a.w - b.w);
    }
    return adj;
  }

  function runDijkstra(graph, startId) {
    const adj = buildAdjacency(graph);
    const blue = new Set();
    const green = new Set();
    const dist = {};
    const pred = {};
    const orangeMap = {}; // targetNodeId -> { u: pred, v: target, w }

    for (const n of graph.nodes) {
      dist[n.id] = Infinity;
      pred[n.id] = null;
    }

    const steps = [];
    function snapshotOrange() {
      return Object.values(orangeMap).map((e) => ({ u: e.u, v: e.v, w: e.w }));
    }
    function pushStep(activeNode, activeEdge, line, message) {
      steps.push({
        blue: Array.from(blue),
        green: Array.from(green),
        orangeEdges: snapshotOrange(),
        dist: Object.assign({}, dist),
        pred: Object.assign({}, pred),
        activeNode,
        activeEdge: activeEdge ? { u: activeEdge.u, v: activeEdge.v, w: activeEdge.w } : null,
        line,
        message
      });
    }

    dist[startId] = 0;
    green.add(startId);
    pushStep(
      startId,
      null,
      2,
      `Initialisierung: BLUE = {}, GREEN = {${startId}}, ORANGE = {}, dist[${startId}] = 0.`
    );

    while (green.size > 0) {
      // MinDist(GREEN) with deterministic lexicographic tie-breaking
      let v = null;
      for (const candidate of green) {
        if (
          v === null ||
          dist[candidate] < dist[v] ||
          (dist[candidate] === dist[v] && compareIds(candidate, v) < 0)
        ) {
          v = candidate;
        }
      }

      green.delete(v);
      blue.add(v);
      pushStep(
        v,
        null,
        5,
        `MinDist(GREEN) = ${v} (dist = ${dist[v]}) → verschiebe ${v} von GREEN nach BLUE (kürzester Pfad final!).`
      );

      for (const { to: u, w } of adj[v] || []) {
        const edgeObj = { u: v, v: u, w };
        if (!blue.has(u) && !green.has(u)) {
          dist[u] = dist[v] + w;
          pred[u] = v;
          green.add(u);
          orangeMap[u] = edgeObj;
          pushStep(
            v,
            edgeObj,
            9,
            `Neuer Nachfolger ${u} über (${v}, ${u}, w=${w}): in GREEN aufgenommen, ORANGE += (${v}→${u}), dist[${u}] = ${dist[u]}.`
          );
        } else if (green.has(u)) {
          const alt = dist[v] + w;
          if (alt < dist[u]) {
            const oldDist = dist[u];
            const oldPred = pred[u];
            dist[u] = alt;
            pred[u] = v;
            orangeMap[u] = edgeObj;
            pushStep(
              v,
              edgeObj,
              12,
              `Relaxation für ${u} ∈ GREEN: ${dist[v]} + ${w} = ${alt} < ${oldDist} → ersetze ORANGE-Kante (${oldPred}→${u}) durch (${v}→${u}), dist[${u}] = ${alt}.`
            );
          } else {
            pushStep(
              v,
              edgeObj,
              10,
              `Prüfe ${u} ∈ GREEN über (${v}, ${u}, w=${w}): ${dist[v]} + ${w} = ${alt} >= ${dist[u]} (keine Verbesserung).`
            );
          }
        }
      }
    }

    pushStep(
      null,
      null,
      16,
      `Dijkstra abgeschlossen: alle von ${startId} erreichbaren Knoten sind in BLUE.`
    );

    // Reconstruct shortest paths from startId
    const paths = {};
    for (const n of graph.nodes) {
      if (dist[n.id] === Infinity) {
        paths[n.id] = null;
      } else {
        const p = [];
        let cur = n.id;
        while (cur !== null) {
          p.unshift(cur);
          cur = pred[cur];
        }
        paths[n.id] = p;
      }
    }

    return {
      algorithm: 'dijkstra',
      codeLines: DIJKSTRA_CODE.slice(),
      steps,
      result: {
        startNode: startId,
        dist: Object.assign({}, dist),
        pred: Object.assign({}, pred),
        blue: Array.from(blue),
        orangeEdges: snapshotOrange(),
        paths
      }
    };
  }

  function runDfs(graph, startId) {
    const adj = buildAdjacency(graph);
    const visited = new Set();
    const order = [];
    const callStack = [];
    const treeEdges = [];
    const steps = [];

    function pushStep(activeNode, line, message) {
      steps.push({
        visited: Array.from(visited),
        frontier: callStack.slice(),
        order: order.slice(),
        activeNode,
        treeEdges: treeEdges.map((e) => ({ u: e.u, v: e.v })),
        line,
        message
      });
    }

    pushStep(null, 1, `Start DFS (Tiefensuche, Skript Kap. 10.4) ab Startknoten ${startId}.`);

    function dfsVisit(v, parent) {
      visited.add(v);
      order.push(v);
      callStack.push(v);
      if (parent !== null) {
        treeEdges.push({ u: parent, v });
      }
      pushStep(
        v,
        3,
        parent !== null
          ? `Besuche ${v} über Kante (${parent}→${v}): visited[${v}] = 1, process(${v}). Stack: [${callStack.join(', ')}].`
          : `Starte dfs(${v}): visited[${v}] = 1, process(${v}). Stack: [${callStack.join(', ')}].`
      );

      for (const { to: w } of adj[v] || []) {
        if (!visited.has(w)) {
          dfsVisit(w, v);
        }
      }

      callStack.pop();
      pushStep(
        callStack.length > 0 ? callStack[callStack.length - 1] : null,
        7,
        `Alle Nachbarn von ${v} abgearbeitet → Backtracking (Stack: [${callStack.join(', ') || 'leer'}]).`
      );
    }

    dfsVisit(startId, null);

    pushStep(
      null,
      7,
      `DFS abgeschlossen. Besuchsreihenfolge: ${order.join(' → ')}.`
    );

    return {
      algorithm: 'dfs',
      codeLines: DFS_CODE.slice(),
      steps,
      result: {
        startNode: startId,
        order: order.slice(),
        visited: Array.from(visited),
        treeEdges: treeEdges.map((e) => ({ u: e.u, v: e.v }))
      }
    };
  }

  function runBfs(graph, startId) {
    const adj = buildAdjacency(graph);
    const visited = new Set();
    const queue = [];
    const order = [];
    const treeEdges = [];
    const steps = [];

    function pushStep(activeNode, line, message) {
      steps.push({
        visited: Array.from(visited),
        frontier: queue.slice(),
        order: order.slice(),
        activeNode,
        treeEdges: treeEdges.map((e) => ({ u: e.u, v: e.v })),
        line,
        message
      });
    }

    pushStep(null, 1, `Start BFS (Breitensuche, Skript Kap. 10.4) ab Startknoten ${startId}.`);

    visited.add(startId);
    order.push(startId);
    queue.push(startId);
    pushStep(
      startId,
      2,
      `visited[${startId}] = 1, process(${startId}), Put(${startId}, Q). Queue: [${queue.join(', ')}].`
    );

    while (queue.length > 0) {
      const v = queue.shift();
      pushStep(
        v,
        4,
        `Get(Q) liefert ${v}. Untersuche Nachbarn von ${v} (Queue: [${queue.join(', ') || 'leer'}]).`
      );

      for (const { to: w } of adj[v] || []) {
        if (!visited.has(w)) {
          visited.add(w);
          order.push(w);
          queue.push(w);
          treeEdges.push({ u: v, v: w });
          pushStep(
            v,
            7,
            `Entdecke unbesuchten Nachbarn ${w} von ${v}: visited[${w}] = 1, process(${w}), Put(${w}, Q). Queue: [${queue.join(', ')}].`
          );
        }
      }
    }

    pushStep(
      null,
      11,
      `BFS abgeschlossen (Queue leer). Ebenenweise Reihenfolge: ${order.join(' → ')}.`
    );

    return {
      algorithm: 'bfs',
      codeLines: BFS_CODE.slice(),
      steps,
      result: {
        startNode: startId,
        order: order.slice(),
        visited: Array.from(visited),
        treeEdges: treeEdges.map((e) => ({ u: e.u, v: e.v }))
      }
    };
  }

  function runKruskal(graph) {
    const sortedEdges = graph.edges
      .map((e) => ({ u: e.u, v: e.v, w: e.w !== undefined ? e.w : 1 }))
      .sort((a, b) => a.w - b.w || compareIds(a.u, b.u) || compareIds(a.v, b.v));

    const parent = {};
    const rank = {};
    for (const n of graph.nodes) {
      parent[n.id] = n.id;
      rank[n.id] = 0;
    }

    function find(x) {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    }

    function union(a, b) {
      const ra = find(a);
      const rb = find(b);
      if (ra === rb) return false;
      if (rank[ra] < rank[rb]) parent[ra] = rb;
      else if (rank[ra] > rank[rb]) parent[rb] = ra;
      else {
        parent[rb] = ra;
        rank[ra]++;
      }
      return true;
    }

    const acceptedEdges = [];
    const rejectedEdges = [];
    let totalWeight = 0;
    const steps = [];
    const targetCount = Math.max(0, graph.nodes.length - 1);

    function cloneEdges(list) {
      return list.map((e) => ({ u: e.u, v: e.v, w: e.w }));
    }

    function pushStep(currentEdge, line, message) {
      steps.push({
        sortedEdges: cloneEdges(sortedEdges),
        acceptedEdges: cloneEdges(acceptedEdges),
        rejectedEdges: cloneEdges(rejectedEdges),
        currentEdge: currentEdge ? { u: currentEdge.u, v: currentEdge.v, w: currentEdge.w } : null,
        totalWeight,
        line,
        message
      });
    }

    pushStep(
      null,
      2,
      `Kruskal (Skript Kap. 10.5): ${sortedEdges.length} Kanten aufsteigend nach Gewicht sortiert. Ziel: |T| = |V| - 1 = ${targetCount} Kanten.`
    );

    for (const e of sortedEdges) {
      if (acceptedEdges.length >= targetCount) break;
      if (union(e.u, e.v)) {
        acceptedEdges.push(e);
        totalWeight += e.w;
        pushStep(
          e,
          6,
          `Kante {${e.u}, ${e.v}} (w = ${e.w}): kein Zyklus → in Spannbaum T aufgenommen (|T| = ${acceptedEdges.length}/${targetCount}, Summe = ${totalWeight}).`
        );
      } else {
        rejectedEdges.push(e);
        pushStep(
          e,
          5,
          `Kante {${e.u}, ${e.v}} (w = ${e.w}): würde einen Zyklus bilden → verworfen!`
        );
      }
    }

    const connected = acceptedEdges.length === targetCount;
    pushStep(
      null,
      connected ? 10 : 9,
      connected
        ? `Minimaler Spannbaum (MST) vollständig: ${acceptedEdges.length} Kanten, Gesamtgewicht = ${totalWeight}.`
        : `Fehler – kein Spannbaum möglich! Graph ist nicht zusammenhängend (${acceptedEdges.length}/${targetCount} Kanten).`
    );

    return {
      algorithm: 'kruskal',
      codeLines: KRUSKAL_CODE.slice(),
      steps,
      result: {
        acceptedEdges: cloneEdges(acceptedEdges),
        rejectedEdges: cloneEdges(rejectedEdges),
        totalWeight,
        connected
      }
    };
  }

  function graphTrace(algo, graph, startNode) {
    const g = graph && Array.isArray(graph.nodes) ? graph : PRESETS.graphDefault;
    const validNodeIds = new Set(g.nodes.map((n) => n.id));
    const startId = (startNode !== undefined && validNodeIds.has(startNode))
      ? startNode
      : (g.nodes.length > 0 ? g.nodes[0].id : null);

    switch (algo) {
      case 'dijkstra':
        return runDijkstra(g, startId);
      case 'dfs':
        return runDfs(g, startId);
      case 'bfs':
        return runBfs(g, startId);
      case 'kruskal':
        return runKruskal(g);
      default:
        throw new Error(`Unbekannter Graph-Algorithmus: ${algo}`);
    }
  }

  /* =========================================================================
   * 6. Binary Search (Loesung6.P.c.c) & fastpow (Skript Kap. 6.3, S. 178)
   * ========================================================================= */

  const BINSEARCH_CODE = [
    'int binaersuch(int A[], int gesucht, int l, int r, int* zaehler) {',
    '    *zaehler = 0;',
    '    while (r >= l) {',
    '        *zaehler = *zaehler + 1;',
    '        int k = (l + r) / 2;',
    '        if (gesucht == A[k]) return k;',
    '        if (gesucht < A[k]) r = k - 1;',
    '        else l = k + 1;',
    '    }',
    '    return -1;',
    '}'
  ];

  function binsearchTrace(sortedArr, key) {
    const arr = Array.isArray(sortedArr) ? sortedArr.slice() : [];
    const steps = [];
    let l = 0;
    let r = arr.length - 1;
    let comparisons = 0;
    let foundIndex = -1;

    while (r >= l) {
      comparisons++;
      const k = Math.floor((l + r) / 2);
      const midVal = arr[k];
      const cmp = compareKeys(key, midVal);

      if (cmp === 0) {
        foundIndex = k;
        steps.push({
          l,
          r,
          k,
          midVal,
          comparisons,
          outcome: 'found',
          line: 6,
          message: `Vergleich #${comparisons}: k = floor((${l}+${r})/2) = ${k}, A[${k}] = ${midVal} == ${key} → Gefunden an Index ${k}!`
        });
        break;
      } else if (cmp < 0) {
        steps.push({
          l,
          r,
          k,
          midVal,
          comparisons,
          outcome: 'go_left',
          line: 7,
          message: `Vergleich #${comparisons}: k = ${k}, ${key} < A[${k}] = ${midVal} → linke Hälfte, setze r = ${k - 1}.`
        });
        r = k - 1;
      } else {
        steps.push({
          l,
          r,
          k,
          midVal,
          comparisons,
          outcome: 'go_right',
          line: 8,
          message: `Vergleich #${comparisons}: k = ${k}, ${key} > A[${k}] = ${midVal} → rechte Hälfte, setze l = ${k + 1}.`
        });
        l = k + 1;
      }
    }

    return {
      algorithm: 'binsearch',
      codeLines: BINSEARCH_CODE.slice(),
      steps,
      foundIndex,
      comparisons
    };
  }

  const FASTPOW_CODE = [
    'float sqr(float x) { return x * x; }',
    'float fastpow(float b, int n) {',
    '    if (n == 0) {',
    '        return 1;',
    '    } else if (n % 2 == 0) {',
    '        return sqr(fastpow(b, n / 2));',
    '    } else {',
    '        return b * fastpow(b, n - 1);',
    '    }',
    '}'
  ];

  function fastpowTrace(base, exp) {
    const b = Number(base);
    const n0 = Math.trunc(Number(exp));
    const isNeg = n0 < 0;
    const absExp = Math.abs(n0);
    const steps = [];
    let callCount = 0;
    let multiplications = 0;

    function rec(n, depth) {
      callCount++;
      if (n === 0) {
        steps.push({
          depth,
          n,
          branch: 'base',
          phase: 'return',
          result: 1,
          expression: `fastpow(${b}, 0) = 1`,
          line: 4,
          message: `Aufruf #${callCount}: fastpow(${b}, 0) → Basisfall liefert 1.`
        });
        return 1;
      }

      if (n % 2 === 0) {
        steps.push({
          depth,
          n,
          branch: 'even',
          phase: 'call',
          result: null,
          expression: `sqr(fastpow(${b}, ${n / 2}))`,
          line: 6,
          message: `Aufruf #${callCount}: n = ${n} ist gerade → berechne sqr(fastpow(${b}, ${n / 2})).`
        });
        const half = rec(n / 2, depth + 1);
        multiplications++;
        const val = half * half;
        steps.push({
          depth,
          n,
          branch: 'even',
          phase: 'return',
          result: val,
          expression: `sqr(${half}) = ${val}`,
          line: 6,
          message: `Rückkehr fastpow(${b}, ${n}): sqr(${half}) = ${val}.`
        });
        return val;
      }

      steps.push({
        depth,
        n,
        branch: 'odd',
        phase: 'call',
        result: null,
        expression: `${b} * fastpow(${b}, ${n - 1})`,
        line: 8,
        message: `Aufruf #${callCount}: n = ${n} ist ungerade → berechne ${b} * fastpow(${b}, ${n - 1}).`
      });
      const sub = rec(n - 1, depth + 1);
      multiplications++;
      const val = b * sub;
      steps.push({
        depth,
        n,
        branch: 'odd',
        phase: 'return',
        result: val,
        expression: `${b} * ${sub} = ${val}`,
        line: 8,
        message: `Rückkehr fastpow(${b}, ${n}): ${b} * ${sub} = ${val}.`
      });
      return val;
    }

    const posValue = rec(absExp, 0);
    const value = isNeg ? 1 / posValue : posValue;

    return {
      algorithm: 'fastpow',
      codeLines: FASTPOW_CODE.slice(),
      base: b,
      exp: n0,
      steps,
      callCount,
      multiplications,
      value
    };
  }

  /* =========================================================================
   * 7. 8-Bit Inspector (Skript Kap. 3, S. 78–79)
   * ========================================================================= */

  function toUint8(x) {
    return (Math.trunc(Number(x) || 0) & 0xFF) >>> 0;
  }

  function toInt8(u8) {
    const u = u8 & 0xFF;
    return u >= 128 ? u - 256 : u;
  }

  function toBin8(u8) {
    return toUint8(u8).toString(2).padStart(8, '0');
  }

  function toHex8(u8) {
    return '0x' + toUint8(u8).toString(16).toUpperCase().padStart(2, '0');
  }

  function toBits8(u8) {
    const u = toUint8(u8);
    const bits = [];
    for (let bit = 7; bit >= 0; bit--) {
      bits.push((u >>> bit) & 1);
    }
    return bits;
  }

  function packByte(u8) {
    const unsigned = toUint8(u8);
    const signed = toInt8(unsigned);
    const bin = toBin8(unsigned);
    const hex = toHex8(unsigned);
    const bits = toBits8(unsigned);
    return { signed, unsigned, bin, hex, bits, signBit: bits[0] };
  }

  function bitInspect(val8, shift, op, valB) {
    const s = shift === undefined ? 1 : Math.max(0, Math.min(8, Math.trunc(Number(shift) || 0)));
    const operation = op === undefined ? '&' : String(op);
    const bRaw = valB === undefined ? 0x0F : valB;

    const a = packByte(val8);
    const b = packByte(bRaw);

    const onesU = (~a.unsigned) & 0xFF;
    const twosU = (onesU + 1) & 0xFF;

    // Arithmetic right shift on 8-bit signed (sign-extending)
    const arithSigned = s >= 8 ? (a.signed < 0 ? -1 : 0) : (a.signed >> s);
    const arithPacked = packByte(arithSigned);

    // Logical right shift on 8-bit unsigned (zero-filling)
    const logicUnsigned = s >= 8 ? 0 : (a.unsigned >>> s);
    const logicPacked = packByte(logicUnsigned);

    // Left shift on 8-bit (truncated to 8 bits)
    const leftUnsigned = s >= 8 ? 0 : ((a.unsigned << s) & 0xFF);
    const leftPacked = packByte(leftUnsigned);

    const andPacked = packByte(a.unsigned & b.unsigned);
    const orPacked = packByte(a.unsigned | b.unsigned);
    const xorPacked = packByte(a.unsigned ^ b.unsigned);
    const notPacked = packByte(onesU);

    let selectedBitwise;
    switch (operation) {
      case '|':
        selectedBitwise = orPacked;
        break;
      case '^':
        selectedBitwise = xorPacked;
        break;
      case '~':
        selectedBitwise = notPacked;
        break;
      case '&':
      default:
        selectedBitwise = andPacked;
        break;
    }

    return {
      input: a,
      operandB: b,
      shift: s,
      op: operation,
      signed: a.signed,
      unsigned: a.unsigned,
      bin: a.bin,
      hex: a.hex,
      bits: a.bits.slice(),
      onesComplement: notPacked,
      twosComplement: Object.assign(packByte(twosU), { overflow: a.unsigned === 128 }),
      arithmeticRightShift: arithPacked,
      logicalRightShift: logicPacked,
      leftShift: leftPacked,
      bitwise: Object.assign({}, selectedBitwise, {
        op: operation,
        and: andPacked,
        or: orPacked,
        xor: xorPacked,
        not: notPacked
      })
    };
  }

  /* =========================================================================
   * 8. Ringpuffer Queue (Skript Kap. 8.3, S. 259–260)
   *    first = 0, last = 1, capacity = MAX - 1
   * ========================================================================= */

  const RINGBUFFER_CODE = [
    'void Init(queue* q) { q->first = 0; q->last = 1; }',
    'void Put(T* item, queue* q) {',
    '    if (q->last == q->first) overflow();',
    '    else {',
    '        q->elems[q->last] = item;',
    '        q->last = (q->last + 1) % MAX;',
    '    }',
    '}',
    'T* Get(queue* q) {',
    '    int next = (q->first + 1) % MAX;',
    '    if (next == q->last) underflow();',
    '    else { q->first = next; return q->elems[q->first]; }',
    '}'
  ];

  function ringbufferTrace(ops, maxSize) {
    const MAX = Math.max(2, Math.trunc(Number(maxSize) || 6));
    const capacity = MAX - 1;
    const buffer = new Array(MAX).fill(null);
    let first = 0;
    let last = 1;
    const steps = [];

    function getActiveIndices() {
      const indices = [];
      let idx = (first + 1) % MAX;
      while (idx !== last) {
        indices.push(idx);
        idx = (idx + 1) % MAX;
      }
      return indices;
    }

    function snapshotState() {
      const activeIndices = getActiveIndices();
      const items = activeIndices.map((idx) => buffer[idx]);
      return {
        buffer: buffer.slice(),
        first,
        last,
        count: activeIndices.length,
        capacity,
        activeIndices,
        items,
        isFull: last === first,
        isEmpty: (first + 1) % MAX === last
      };
    }

    function pushStep(op, input, returned, status, error, line, message) {
      const st = snapshotState();
      steps.push(Object.assign({
        stepNo: steps.length,
        op,
        input: input !== undefined ? input : null,
        returned: returned !== undefined ? returned : null,
        status,
        error: error || null,
        line,
        message
      }, st));
    }

    pushStep(
      'init',
      null,
      null,
      'ok',
      null,
      1,
      `Init(q): MAX = ${MAX}, first = 0, last = 1 → nutzbare Kapazität = MAX - 1 = ${capacity} Elemente (1 Wächter-Slot).`
    );

    const opList = Array.isArray(ops) ? ops : [];
    for (const rawOp of opList) {
      const kind = String((rawOp && (rawOp.type || rawOp.op)) || '').toLowerCase();
      if (kind === 'init' || kind === 'reset') {
        buffer.fill(null);
        first = 0;
        last = 1;
        pushStep('init', null, null, 'ok', null, 1, 'Init(q): Ringpuffer zurückgesetzt (first = 0, last = 1).');
      } else if (kind === 'put') {
        const val = rawOp.value !== undefined ? rawOp.value : rawOp.val;
        if (last === first) {
          pushStep(
            'put',
            val,
            null,
            'overflow',
            'overflow',
            3,
            `Put(${val}) → OVERFLOW! last (${last}) == first (${first}) – alle ${capacity} Plätze belegt.`
          );
        } else {
          const writeIdx = last;
          buffer[writeIdx] = val;
          last = (last + 1) % MAX;
          const wrapNote = last === 0 ? ' (zyklischer Umbruch auf Index 0!)' : '';
          pushStep(
            'put',
            val,
            null,
            'ok',
            null,
            6,
            `Put(${val}): schreibe elems[${writeIdx}] = ${val}, last = (${writeIdx}+1) % ${MAX} = ${last}${wrapNote}.`
          );
        }
      } else if (kind === 'get') {
        const nextFirst = (first + 1) % MAX;
        if (nextFirst === last) {
          pushStep(
            'get',
            null,
            null,
            'underflow',
            'underflow',
            11,
            `Get() → UNDERFLOW! (first + 1) % ${MAX} = ${nextFirst} == last (${last}) – Queue ist leer.`
          );
        } else {
          first = nextFirst;
          const val = buffer[first];
          buffer[first] = null;
          pushStep(
            'get',
            null,
            val,
            'ok',
            null,
            12,
            `Get(): first = ${first}, liefert elems[${first}] = ${val}.`
          );
        }
      }
    }

    return {
      algorithm: 'ringbuffer',
      maxSize: MAX,
      capacity,
      codeLines: RINGBUFFER_CODE.slice(),
      steps,
      finalState: snapshotState()
    };
  }

  /* =========================================================================
   * 9. Official RWTH Presets
   * ========================================================================= */

  const GRAPH_DEFAULT = {
    id: 'rwth-default',
    label: 'RWTH Standard-Graph (7 Knoten, ungerichtet)',
    directed: false,
    nodes: [
      { id: 'A', x: 75,  y: 175 },
      { id: 'B', x: 205, y: 75  },
      { id: 'C', x: 205, y: 275 },
      { id: 'D', x: 345, y: 175 },
      { id: 'E', x: 465, y: 75  },
      { id: 'F', x: 465, y: 275 },
      { id: 'G', x: 550, y: 175 }
    ],
    edges: [
      { u: 'A', v: 'B', w: 4  },
      { u: 'A', v: 'C', w: 2  },
      { u: 'B', v: 'C', w: 6  },
      { u: 'B', v: 'D', w: 10 },
      { u: 'B', v: 'E', w: 4  },
      { u: 'C', v: 'D', w: 3  },
      { u: 'C', v: 'F', w: 11 },
      { u: 'D', v: 'E', w: 2  },
      { u: 'D', v: 'F', w: 5  },
      { u: 'E', v: 'G', w: 6  },
      { u: 'F', v: 'G', w: 1  }
    ]
  };

  const GRAPH_DIRECTED = {
    id: 'rwth-directed',
    label: 'Gerichteter Netzwerk-Graph (6 Knoten)',
    directed: true,
    nodes: [
      { id: 'S', x: 80,  y: 175 },
      { id: 'A', x: 220, y: 80  },
      { id: 'B', x: 220, y: 270 },
      { id: 'C', x: 380, y: 80  },
      { id: 'D', x: 380, y: 270 },
      { id: 'T', x: 520, y: 175 }
    ],
    edges: [
      { u: 'S', v: 'A', w: 5 },
      { u: 'S', v: 'B', w: 2 },
      { u: 'B', v: 'A', w: 1 },
      { u: 'A', v: 'C', w: 4 },
      { u: 'B', v: 'D', w: 7 },
      { u: 'A', v: 'D', w: 6 },
      { u: 'C', v: 'D', w: 1 },
      { u: 'C', v: 'T', w: 5 },
      { u: 'D', v: 'T', w: 2 }
    ]
  };

  const PRESETS = {
    quicksortOpenForum: [28, 29, 79, 71, 78, 44, 60, 62, 34, 87, 16, 46],
    quicksortKgue7: [5, 2, 8, 1, 7],
    heapsortKgue7: [56, 27, 22, 95, 79, 45, 45, 96],
    avlMonths: ['JAN', 'FEB', 'MAR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'],
    avlNumbers: [30, 15, 45, 10, 20, 5, 25, 22],
    binsearchKgue6: [2, 5, 9, 18, 23, 34, 36, 99],
    signedShift: { val8: -128, shift: 1, op: '&', valB: 0x0F },
    graphDefault: GRAPH_DEFAULT,
    graphs: {
      default: GRAPH_DEFAULT,
      directed: GRAPH_DIRECTED
    },
    ringOpsDefault: [
      { type: 'put', value: 'A' },
      { type: 'put', value: 'B' },
      { type: 'put', value: 'C' },
      { type: 'get' },
      { type: 'put', value: 'D' },
      { type: 'put', value: 'E' },
      { type: 'put', value: 'F' },
      { type: 'put', value: 'G' },
      { type: 'get' },
      { type: 'put', value: 'G' }
    ]
  };

  /* =========================================================================
   * Export
   * ========================================================================= */

  const ALGOS = {
    quicksortTrace,
    lomutoComparison,
    heapsortTrace,
    bstAvlTrace,
    bstDeleteTrace,
    graphTrace,
    binsearchTrace,
    fastpowTrace,
    bitInspect,
    ringbufferTrace,
    PRESETS
  };

  if (typeof window !== 'undefined') {
    window.GGI1 = window.GGI1 || {};
    window.GGI1.ALGOS = ALGOS;
  } else if (root && typeof root === 'object') {
    root.GGI1 = root.GGI1 || {};
    root.GGI1.ALGOS = ALGOS;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ALGOS;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
