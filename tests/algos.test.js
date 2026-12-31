'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const ALGOS = require('../js/algos.js');

/* =========================================================================
 * Helper: validate AVL tree invariants & BST property
 * ========================================================================= */
function assertTreeMetricsAndOrder(node, comparator) {
  if (!node) return { h: 0, keys: [] };
  const left = assertTreeMetricsAndOrder(node.left, comparator);
  const right = assertTreeMetricsAndOrder(node.right, comparator);
  const expectedH = 1 + Math.max(left.h, right.h);
  const expectedBf = left.h - right.h;
  assert.equal(node.h, expectedH, `Height mismatch at node ${node.key}`);
  assert.equal(node.bf, expectedBf, `Balance factor mismatch at node ${node.key}`);
  for (const k of left.keys) {
    assert.ok(comparator(k, node.key) < 0, `BST violation: ${k} not < ${node.key}`);
  }
  for (const k of right.keys) {
    assert.ok(comparator(k, node.key) > 0, `BST violation: ${k} not > ${node.key}`);
  }
  return { h: expectedH, keys: [...left.keys, node.key, ...right.keys] };
}

function assertAvlBalanced(node) {
  if (!node) return;
  assert.ok(Math.abs(node.bf) <= 1, `Node ${node.key} unbalanced with bf=${node.bf}`);
  assertAvlBalanced(node.left);
  assertAvlBalanced(node.right);
}

function numCmp(a, b) { return a - b; }
function strCmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

/* =========================================================================
 * 1. Quicksort (Kap. 7.2) & Lomuto Comparison
 * ========================================================================= */

test('Quicksort Kap. 7.2: OpenForum array returns k = 5, 4, 3 while Lomuto returns k = 5, 0, 1', () => {
  const input = ALGOS.PRESETS.quicksortOpenForum.slice();
  const rwth = ALGOS.quicksortTrace(input);
  const lomuto = ALGOS.lomutoComparison(input);

  // Input must not be mutated
  assert.deepEqual(input, [28, 29, 79, 71, 78, 44, 60, 62, 34, 87, 16, 46]);

  assert.equal(rwth.algorithm, 'quicksort');
  assert.ok(rwth.codeLines.length > 10);
  assert.ok(rwth.steps.length > 5);

  const firstThreeRwth = rwth.partitionCalls.slice(0, 3).map((c) => c.returnedK);
  const firstThreeLomuto = lomuto.partitionCalls.slice(0, 3).map((c) => c.returnedK);

  assert.deepEqual(firstThreeRwth, [5, 4, 3]);
  assert.deepEqual(firstThreeLomuto, [5, 0, 1]);

  const expectedSorted = [16, 28, 29, 34, 44, 46, 60, 62, 71, 78, 79, 87];
  assert.deepEqual(rwth.sorted, expectedSorted);
  assert.deepEqual(lomuto.sorted, expectedSorted);

  // Every step line number is valid 1-based index into codeLines
  for (const s of rwth.steps) {
    assert.ok(s.line >= 1 && s.line <= rwth.codeLines.length, `Invalid line ${s.line}`);
    assert.equal(s.array.length, input.length);
  }
});

test('Quicksort Kap. 7.2: KGÜ 7.P.a [5, 2, 8, 1, 7] returns k = 3, 0, 2 and sorted [1, 2, 5, 7, 8]', () => {
  const res = ALGOS.quicksortTrace(ALGOS.PRESETS.quicksortKgue7);
  assert.deepEqual(res.partitionCalls.map((c) => c.returnedK), [3, 0, 2]);
  assert.deepEqual(res.sorted, [1, 2, 5, 7, 8]);
  assert.equal(res.stats.partitions, 3);
  assert.ok(res.stats.comparisons > 0);
  assert.ok(res.stats.swaps > 0);
});

test('Quicksort Kap. 7.2: duplicate, already-sorted, reverse-sorted, single, and empty edge cases', () => {
  const cases = [
    [],
    [42],
    [5, 5, 5, 5, 5],
    [3, 1, 3, 2, 3, 1, 3],
    [1, 2, 3, 4, 5, 6],
    [9, 8, 7, 6, 5, 4, 3, 2, 1],
    [2, 1, 2, 1, 2, 1]
  ];
  for (const arr of cases) {
    const res = ALGOS.quicksortTrace(arr);
    const expected = arr.slice().sort((a, b) => a - b);
    assert.deepEqual(res.sorted, expected);
  }
});

/* =========================================================================
 * 2. Min-Heapsort (Kap. 7.3 & Musterloesung 7.P.a.pdf)
 * ========================================================================= */

test('Min-Heapsort Kap. 7.3: KGÜ 7.P.a.2 [56,27,22,95,79,45,45,96] matches Musterloesung verbatim', () => {
  const input = ALGOS.PRESETS.heapsortKgue7.slice();
  const res = ALGOS.heapsortTrace(input);

  assert.equal(res.algorithm, 'heapsort');
  assert.deepEqual(res.heapAfterBuild, [22, 27, 45, 95, 79, 45, 56, 96]);
  assert.deepEqual(res.sorted, [96, 95, 79, 56, 45, 45, 27, 22]);

  // Verify 1-indexed array1Based[0] === null on every step
  for (const s of res.steps) {
    assert.equal(s.array1Based[0], null);
    assert.equal(s.array1Based.length, input.length + 1);
    assert.ok(s.line >= 1 && s.line <= res.codeLines.length);
  }
  assert.ok(res.stats.comparisons > 0);
  assert.ok(res.stats.swaps > 0);
});

test('Min-Heapsort Kap. 7.3: edge cases (empty, single, duplicates, ascending)', () => {
  for (const arr of [[], [7], [4, 4, 4, 4], [1, 2, 3, 4, 5]]) {
    const res = ALGOS.heapsortTrace(arr);
    const expectedDesc = arr.slice().sort((a, b) => b - a);
    assert.deepEqual(res.sorted, expectedDesc);
  }
});

/* =========================================================================
 * 3. BST & AVL Tree (Kap. 9.4, S. 354–364)
 * ========================================================================= */

test('AVL Kap. 9.4: leaf height h = 1, bf = hL - hR, and all 4 rotations (LL, RR, LR, RL)', () => {
  // Single leaf
  const leafRes = ALGOS.bstAvlTrace([10], { avl: true, mode: 'incremental' });
  assert.equal(leafRes.finalTree.h, 1);
  assert.equal(leafRes.finalTree.bf, 0);

  // LL -> Rechtsrotation
  const ll = ALGOS.bstAvlTrace([30, 20, 10], { avl: true, mode: 'incremental' });
  assert.ok(ll.steps.some((s) => s.rotation === 'LL'));
  assert.equal(ll.finalTree.key, 20);
  assert.equal(ll.finalTree.h, 2);
  assert.equal(ll.finalTree.bf, 0);
  assertTreeMetricsAndOrder(ll.finalTree, numCmp);
  assertAvlBalanced(ll.finalTree);

  // RR -> Linksrotation
  const rr = ALGOS.bstAvlTrace([10, 20, 30], { avl: true, mode: 'incremental' });
  assert.ok(rr.steps.some((s) => s.rotation === 'RR'));
  assert.equal(rr.finalTree.key, 20);
  assert.equal(rr.finalTree.h, 2);
  assertTreeMetricsAndOrder(rr.finalTree, numCmp);
  assertAvlBalanced(rr.finalTree);

  // LR -> Links-Rechts-Doppelrotation
  const lr = ALGOS.bstAvlTrace([30, 10, 20], { avl: true, mode: 'incremental' });
  assert.ok(lr.steps.some((s) => s.rotation === 'LR'));
  assert.equal(lr.finalTree.key, 20);
  assert.equal(lr.finalTree.left.key, 10);
  assert.equal(lr.finalTree.right.key, 30);
  assertTreeMetricsAndOrder(lr.finalTree, numCmp);
  assertAvlBalanced(lr.finalTree);

  // RL -> Rechts-Links-Doppelrotation
  const rl = ALGOS.bstAvlTrace([10, 30, 20], { avl: true, mode: 'incremental' });
  assert.ok(rl.steps.some((s) => s.rotation === 'RL'));
  assert.equal(rl.finalTree.key, 20);
  assert.equal(rl.finalTree.left.key, 10);
  assert.equal(rl.finalTree.right.key, 30);
  assertTreeMetricsAndOrder(rl.finalTree, numCmp);
  assertAvlBalanced(rl.finalTree);

  // Preset avlNumbers
  const numPreset = ALGOS.bstAvlTrace(ALGOS.PRESETS.avlNumbers, { avl: true, mode: 'incremental' });
  assertTreeMetricsAndOrder(numPreset.finalTree, numCmp);
  assertAvlBalanced(numPreset.finalTree);
  assert.deepEqual(numPreset.traversals.inorder, [5, 10, 15, 20, 22, 25, 30, 45]);
});

test('AVL Kap. 9.4 script_months: exact S. 356–364 trace (unbalanced h=5 -> balanced h(JAN)=4)', () => {
  const res = ALGOS.bstAvlTrace(ALGOS.PRESETS.avlMonths, { avl: true, mode: 'script_months' });

  // Initial unbalanced BST (S. 356–358)
  const initStep = res.steps[0];
  assert.equal(initStep.tree.key, 'JAN');
  assert.equal(initStep.tree.h, 5);
  assert.deepEqual(initStep.unbalancedKeys, ['APR', 'FEB', 'MAI', 'SEP']);

  // Exact 4 rotations: RR(APR) -> LL(FEB) -> LL(MAI) -> LL(SEP)
  const rotSteps = res.steps.filter((s) => s.rotation !== null);
  assert.deepEqual(
    rotSteps.map((s) => ({ key: s.highlightKey, rot: s.rotation })),
    [
      { key: 'APR', rot: 'RR' },
      { key: 'FEB', rot: 'LL' },
      { key: 'MAI', rot: 'LL' },
      { key: 'SEP', rot: 'LL' }
    ]
  );

  // Final AVL tree matches S. 364 verbatim
  const root = res.finalTree;
  assert.equal(root.key, 'JAN');
  assert.equal(root.h, 4);
  assert.equal(root.bf, 0);
  assert.equal(root.left.key, 'AUG');
  assert.equal(root.left.h, 3);
  assert.equal(root.left.bf, -1);
  assert.equal(root.right.key, 'MAR');
  assert.equal(root.right.h, 3);
  assert.equal(root.right.bf, 0);
  assert.equal(root.right.left.key, 'JUN');
  assert.equal(root.right.right.key, 'OKT');

  assertTreeMetricsAndOrder(root, strCmp);
  assertAvlBalanced(root);
  assert.deepEqual(
    res.traversals.inorder,
    ['APR', 'AUG', 'DEZ', 'FEB', 'JAN', 'JUL', 'JUN', 'MAI', 'MAR', 'NOV', 'OKT', 'SEP']
  );
});

test('Pure BST mode (avl: false) preserves unbalanced tree structure', () => {
  const bst = ALGOS.bstAvlTrace(ALGOS.PRESETS.avlMonths, { avl: false, mode: 'incremental' });
  assert.equal(bst.finalTree.key, 'JAN');
  assert.equal(bst.finalTree.h, 5);
  assert.ok(bst.steps.every((s) => s.rotation === null));
});

/* =========================================================================
 * 4. Graph Algorithms (Kap. 10: Dijkstra, DFS, BFS, Kruskal)
 * ========================================================================= */

test('Dijkstra Kap. 10.2: BLUE/GREEN/ORANGE sets and exact shortest distances on default graph', () => {
  const res = ALGOS.graphTrace('dijkstra', ALGOS.PRESETS.graphDefault, 'A');
  assert.equal(res.algorithm, 'dijkstra');
  assert.deepEqual(res.result.dist, { A: 0, B: 4, C: 2, D: 5, E: 7, F: 10, G: 11 });
  assert.deepEqual(res.result.pred, { A: null, B: 'A', C: 'A', D: 'C', E: 'D', F: 'D', G: 'F' });
  assert.deepEqual(res.result.paths.G, ['A', 'C', 'D', 'F', 'G']);
  assert.equal(res.result.blue.length, 7);
  assert.equal(res.result.orangeEdges.length, 6);

  // Verify relaxation occurred (ORANGE edge replacement)
  assert.ok(res.steps.some((s) => s.line === 12));
  assert.deepEqual(res.steps[0].green, ['A']);
  assert.deepEqual(res.steps[0].blue, []);
});

test('DFS and BFS Kap. 10.4: exact deterministic visit orders on default graph', () => {
  const dfs = ALGOS.graphTrace('dfs', ALGOS.PRESETS.graphDefault, 'A');
  const bfs = ALGOS.graphTrace('bfs', ALGOS.PRESETS.graphDefault, 'A');

  assert.equal(dfs.algorithm, 'dfs');
  assert.equal(bfs.algorithm, 'bfs');
  assert.deepEqual(dfs.result.order, ['A', 'B', 'C', 'D', 'E', 'G', 'F']);
  assert.deepEqual(bfs.result.order, ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  assert.equal(dfs.result.treeEdges.length, 6);
  assert.equal(bfs.result.treeEdges.length, 6);
});

test('Kruskal Kap. 10.5: MST total weight, edge count, and cycle rejection', () => {
  const res = ALGOS.graphTrace('kruskal', ALGOS.PRESETS.graphDefault);
  assert.equal(res.algorithm, 'kruskal');
  assert.equal(res.result.connected, true);
  assert.equal(res.result.acceptedEdges.length, 6);
  assert.equal(res.result.totalWeight, 17);
  assert.ok(res.result.rejectedEdges.length >= 1, 'Expected at least one cycle-forming edge to be rejected');
});

/* =========================================================================
 * 5. Binary Search (KGÜ 6.P.c) & fastpow (Skript S. 178)
 * ========================================================================= */

test('Binary Search KGÜ 6.P.c: exact index and comparison counts', () => {
  const arr = ALGOS.PRESETS.binsearchKgue6;

  const r99 = ALGOS.binsearchTrace(arr, 99);
  assert.equal(r99.foundIndex, 7);
  assert.equal(r99.comparisons, 4);
  assert.equal(r99.steps.length, 4);

  const r18 = ALGOS.binsearchTrace(arr, 18);
  assert.equal(r18.foundIndex, 3);
  assert.equal(r18.comparisons, 1);

  const rMissing = ALGOS.binsearchTrace(arr, 10);
  assert.equal(rMissing.foundIndex, -1);
  assert.equal(rMissing.comparisons, 3);
});

test('fastpow Kap. 6.3 (S. 178): exact value and call counts', () => {
  const p2_10 = ALGOS.fastpowTrace(2, 10);
  assert.equal(p2_10.value, 1024);
  assert.equal(p2_10.callCount, 6); // n = 10, 5, 4, 2, 1, 0

  const p10_5 = ALGOS.fastpowTrace(10, 5);
  assert.equal(p10_5.value, 100000);
  assert.equal(p10_5.callCount, 5); // n = 5, 4, 2, 1, 0 (matches S. 178 verbatim!)

  const p5_0 = ALGOS.fastpowTrace(5, 0);
  assert.equal(p5_0.value, 1);
  assert.equal(p5_0.callCount, 1);
});

/* =========================================================================
 * 6. 8-Bit Inspector (Kap. 3, S. 78–79)
 * ========================================================================= */

test('bitInspect: signed arithmetic >> vs unsigned logical >>> shift & 2s complement', () => {
  const res = ALGOS.bitInspect(-64, 2, '&', 0x0F);
  assert.equal(res.signed, -64);
  assert.equal(res.unsigned, 192);
  assert.equal(res.bin, '11000000');
  assert.equal(res.hex, '0xC0');
  assert.equal(res.twosComplement.signed, 64);
  assert.equal(res.twosComplement.bin, '01000000');
  assert.equal(res.arithmeticRightShift.signed, -16);
  assert.equal(res.arithmeticRightShift.bin, '11110000');
  assert.equal(res.logicalRightShift.unsigned, 48);
  assert.equal(res.logicalRightShift.bin, '00110000');
  assert.equal(res.bitwise.unsigned, 0);

  // Skript S. 78 example: -128 (0x80) >> 1
  const s78 = ALGOS.bitInspect(-128, 1, '|', 0x01);
  assert.equal(s78.arithmeticRightShift.signed, -64);
  assert.equal(s78.logicalRightShift.unsigned, 64);
  assert.equal(s78.twosComplement.overflow, true);
  assert.equal(s78.bitwise.unsigned, 129);
});

/* =========================================================================
 * 7. Ringpuffer Queue (Kap. 8.3, S. 259)
 * ========================================================================= */

test('Ringpuffer Kap. 8.3 (S. 259): holds MAX-1 elements, detects overflow, underflow, and wrap-around', () => {
  // Underflow on empty queue
  const emptyRes = ALGOS.ringbufferTrace([{ type: 'get' }], 6);
  assert.equal(emptyRes.capacity, 5);
  assert.equal(emptyRes.steps[1].status, 'underflow');
  assert.equal(emptyRes.finalState.first, 0);
  assert.equal(emptyRes.finalState.last, 1);
  assert.equal(emptyRes.finalState.isEmpty, true);

  // Fill to MAX - 1 = 5, trigger overflow on 6th put, then get + wrap-around put
  const ops = [
    { type: 'put', value: 10 },
    { type: 'put', value: 20 },
    { type: 'put', value: 30 },
    { type: 'put', value: 40 },
    { type: 'put', value: 50 }, // full: first=0, last=0
    { type: 'put', value: 60 }, // overflow!
    { type: 'get' },            // returns 10, first=1
    { type: 'put', value: 60 }, // wraps into index 0, last=1 -> full again!
    { type: 'get' },            // returns 20
    { type: 'get' },            // returns 30
    { type: 'get' },            // returns 40
    { type: 'get' },            // returns 50
    { type: 'get' },            // returns 60
    { type: 'get' }             // underflow!
  ];

  const res = ALGOS.ringbufferTrace(ops, 6);
  assert.equal(res.steps[5].isFull, true);
  assert.equal(res.steps[5].count, 5);
  assert.equal(res.steps[6].status, 'overflow');
  assert.equal(res.steps[7].returned, 10);
  assert.equal(res.steps[8].status, 'ok');
  assert.equal(res.steps[8].isFull, true);
  assert.deepEqual(res.steps[8].items, [20, 30, 40, 50, 60]);
  assert.deepEqual(
    res.steps.slice(9, 14).map((s) => s.returned),
    [20, 30, 40, 50, 60]
  );
  assert.equal(res.steps[14].status, 'underflow');
  assert.equal(res.finalState.isEmpty, true);
});

/* =========================================================================
 * 8. Directed Graph, Disconnected Kruskal, Browser Global & Presets Sanity
 * ========================================================================= */

test('Directed Dijkstra and disconnected Kruskal handle edge cases cleanly', () => {
  const dir = ALGOS.graphTrace('dijkstra', ALGOS.PRESETS.graphs.directed, 'S');
  assert.deepEqual(dir.result.dist, { S: 0, A: 3, B: 2, C: 7, D: 8, T: 10 });
  assert.deepEqual(dir.result.paths.T, ['S', 'B', 'A', 'C', 'D', 'T']);

  const disconnected = {
    directed: false,
    nodes: [
      { id: 'A', x: 0, y: 0 },
      { id: 'B', x: 1, y: 0 },
      { id: 'C', x: 2, y: 0 }
    ],
    edges: [{ u: 'A', v: 'B', w: 3 }]
  };
  const mst = ALGOS.graphTrace('kruskal', disconnected);
  assert.equal(mst.result.connected, false);
  assert.equal(mst.result.acceptedEdges.length, 1);
  assert.equal(mst.result.totalWeight, 3);
});

test('Browser script load attaches window.GGI1.ALGOS with all presets', () => {
  const vm = require('node:vm');
  const fs = require('node:fs');
  const path = require('node:path');
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'algos.js'), 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(src, sandbox);

  const browserAlgos = sandbox.window.GGI1 && sandbox.window.GGI1.ALGOS;
  assert.ok(browserAlgos, 'window.GGI1.ALGOS must be attached in browser context');
  for (const fn of [
    'quicksortTrace',
    'lomutoComparison',
    'heapsortTrace',
    'bstAvlTrace',
    'bstDeleteTrace',
    'graphTrace',
    'binsearchTrace',
    'fastpowTrace',
    'bitInspect',
    'ringbufferTrace'
  ]) {
    assert.equal(typeof browserAlgos[fn], 'function', `Missing function ${fn}`);
  }
  for (const preset of [
    'quicksortOpenForum',
    'quicksortKgue7',
    'heapsortKgue7',
    'avlMonths',
    'avlNumbers',
    'binsearchKgue6',
    'signedShift',
    'graphDefault',
    'graphs',
    'ringOpsDefault'
  ]) {
    assert.ok(browserAlgos.PRESETS[preset] !== undefined, `Missing PRESETS.${preset}`);
  }
});

test('Official mock exam verification vectors: Quicksort k=1 (3rd call) & Min-Heapsort extractSnapshots[2]', () => {
  const qs = ALGOS.quicksortTrace([22, 47, 81, 89, 79, 93, 60, 80, 71, 8, 73, 59]);
  assert.equal(qs.partitionCalls[0].returnedK, 3);
  assert.equal(qs.partitionCalls[1].returnedK, 0);
  assert.equal(qs.partitionCalls[2].returnedK, 1);

  const hs = ALGOS.heapsortTrace([47, 71, 60, 79, 93, 89, 80, 81]);
  assert.deepEqual(hs.heapAfterBuild, [47, 71, 60, 79, 93, 89, 80, 81]);
  assert.ok(Array.isArray(hs.extractSnapshots) && hs.extractSnapshots.length === 7);
  assert.deepEqual(hs.extractSnapshots[0].array, [60, 71, 80, 79, 93, 89, 81, 47]);
  assert.deepEqual(hs.extractSnapshots[1].array, [71, 79, 80, 81, 93, 89, 60, 47]);
  assert.deepEqual(hs.extractSnapshots[2].array, [79, 81, 80, 89, 93, 71, 60, 47]);
});

test('BST Delete (Kap. 9.3): all 3 cases (leaf, 1 child, 2 children with inorder successor) & not_found', () => {
  const keys = [30, 15, 45, 10, 20, 5, 25, 22];

  // Case 1: Leaf (5)
  const delLeaf = ALGOS.bstDeleteTrace(keys, 5);
  assert.equal(delLeaf.deleted, true);
  assert.equal(delLeaf.caseType, 'leaf');
  assert.equal(delLeaf.replacementKey, null);
  assert.deepEqual(delLeaf.traversals.inorder, [10, 15, 20, 22, 25, 30, 45]);
  assert.ok(delLeaf.steps.length >= 3);

  // Case 2: One child (10 -> child 5)
  const delOne = ALGOS.bstDeleteTrace(keys, 10);
  assert.equal(delOne.deleted, true);
  assert.equal(delOne.caseType, 'one_child');
  assert.equal(delOne.replacementKey, 5);
  assert.deepEqual(delOne.traversals.inorder, [5, 15, 20, 22, 25, 30, 45]);

  // Case 3a: Two children (15 -> inorder successor 20)
  const delTwo = ALGOS.bstDeleteTrace(keys, 15);
  assert.equal(delTwo.deleted, true);
  assert.equal(delTwo.caseType, 'two_children');
  assert.equal(delTwo.replacementKey, 20);
  assert.deepEqual(delTwo.traversals.inorder, [5, 10, 20, 22, 25, 30, 45]);
  assert.equal(delTwo.finalTree.left.key, 20);
  assert.equal(delTwo.finalTree.left.right.key, 25);

  // Case 3b: Two children at root (30 -> inorder successor 45)
  const delRoot = ALGOS.bstDeleteTrace(keys, 30);
  assert.equal(delRoot.deleted, true);
  assert.equal(delRoot.caseType, 'two_children');
  assert.equal(delRoot.replacementKey, 45);
  assert.equal(delRoot.finalTree.key, 45);
  assert.deepEqual(delRoot.traversals.inorder, [5, 10, 15, 20, 22, 25, 45]);

  // Not found
  const delMiss = ALGOS.bstDeleteTrace(keys, 999);
  assert.equal(delMiss.deleted, false);
  assert.equal(delMiss.caseType, 'not_found');
  assert.deepEqual(delMiss.traversals.inorder, [5, 10, 15, 20, 22, 25, 30, 45]);
});

