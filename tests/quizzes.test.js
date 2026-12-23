'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const QUIZZES = require('../data/quizzes.js');
const ALGOS = require('../js/algos.js');
const { SYLLABUS } = require('../data/syllabus.js');

const VALID_TOPIC_IDS = new Set();
SYLLABUS.modules.forEach((mod) => {
  mod.topics.forEach((t) => VALID_TOPIC_IDS.add(t.id));
});

const VALID_LABS = new Set(['quicksort', 'heapsort', 'avl', 'graph', 'bits', 'ringbuffer']);

function assertValidQuestionShape(q, expectedCategoryId) {
  assert.equal(typeof q, 'object');
  assert.ok(q !== null);
  assert.equal(typeof q.id, 'string');
  assert.ok(q.id.length > 0, 'id must be non-empty');
  if (expectedCategoryId) {
    assert.equal(q.categoryId, expectedCategoryId);
  }
  assert.ok(['m1', 'm2', 'm3', 'm4'].includes(q.moduleId), `invalid moduleId: ${q.moduleId}`);
  assert.equal(typeof q.topicId, 'string');
  assert.ok(VALID_TOPIC_IDS.has(q.topicId), `topicId "${q.topicId}" must exist in syllabus.js`);
  assert.equal(typeof q.title, 'string');
  assert.ok(q.title.trim().length > 0, 'title must be non-empty');
  assert.ok(['number', 'text', 'mc'].includes(q.type), `invalid type: ${q.type}`);
  assert.equal(typeof q.prompt, 'string');
  assert.ok(q.prompt.trim().length > 0, 'prompt must be non-empty');
  assert.ok(q.code === null || typeof q.code === 'string', 'code must be string or null');
  assert.equal(typeof q.placeholder, 'string');
  assert.equal(typeof q.expected, 'string');
  assert.ok(q.expected.trim().length > 0, 'expected must be non-empty');
  assert.ok(Array.isArray(q.acceptedFormats), 'acceptedFormats must be array');
  assert.equal(typeof q.explanation, 'string');
  assert.ok(q.explanation.trim().length > 10, 'explanation must be meaningful');
  assert.equal(typeof q.scriptRef, 'string');
  assert.ok(q.scriptRef.trim().length > 0, 'scriptRef must be non-empty');
  assert.ok(Number.isInteger(q.points) && q.points >= 2 && q.points <= 5, `points out of range: ${q.points}`);

  if (q.labPreset !== null) {
    assert.equal(typeof q.labPreset, 'object');
    assert.ok(VALID_LABS.has(q.labPreset.lab), `invalid labPreset.lab: ${q.labPreset.lab}`);
    assert.ok(q.labPreset.data !== undefined && q.labPreset.data !== null);
  }

  if (q.type === 'mc') {
    assert.ok(Array.isArray(q.options), 'mc must have options array');
    assert.equal(q.options.length, 4, `mc must have 4 options, got ${q.options.length} for ${q.id}`);
    assert.equal(new Set(q.options).size, 4, `mc options must be distinct for ${q.id}: ${JSON.stringify(q.options)}`);
    assert.ok(Number.isInteger(q.expectedIndex) && q.expectedIndex >= 0 && q.expectedIndex < 4);
    assert.equal(q.options[q.expectedIndex], q.expected);
  } else {
    assert.equal(q.options, null);
    assert.equal(q.expectedIndex, null);
  }
}

test('QUIZZES exports exact CATEGORIES, CUSTOM_SLOT, and API functions', () => {
  assert.ok(Array.isArray(QUIZZES.CATEGORIES));
  assert.equal(QUIZZES.CATEGORIES.length, 8);
  const ids = QUIZZES.CATEGORIES.map((c) => c.id);
  assert.deepEqual(ids, [
    'quicksort',
    'binsearch_fastpow',
    'pointers_memory',
    'bits_control',
    'complexity',
    'trees_linear',
    'graphs_design',
    'code_output'
  ]);

  assert.equal(typeof QUIZZES.CUSTOM_SLOT, 'object');
  assert.equal(typeof QUIZZES.CUSTOM_SLOT.label, 'string');
  assert.ok(Array.isArray(QUIZZES.CUSTOM_SLOT.items));

  assert.equal(typeof QUIZZES.generateQuestion, 'function');
  assert.equal(typeof QUIZZES.generateExam, 'function');
  assert.equal(typeof QUIZZES.checkAnswer, 'function');
  assert.equal(typeof QUIZZES.estimateGrade, 'function');
});

test('Generating 10 questions per category (80 total): valid shapes, syllabus topicIds, and 100% checkAnswer self-consistency', () => {
  const seenIds = new Set();
  let totalGenerated = 0;

  QUIZZES.CATEGORIES.forEach((cat, catIdx) => {
    for (let i = 0; i < 10; i++) {
      const q = QUIZZES.generateQuestion(cat.id, 1000 + catIdx * 100 + i);
      assertValidQuestionShape(q, cat.id);
      assert.equal(q.moduleId, cat.moduleId);
      assert.ok(!seenIds.has(q.id), `duplicate question id: ${q.id}`);
      seenIds.add(q.id);

      // Canonical expected answer MUST pass checkAnswer
      const res = QUIZZES.checkAnswer(q, q.expected);
      assert.equal(res.correct, true, `expected answer failed for ${q.id} (${q.title}): expected="${q.expected}"`);
      assert.equal(res.expectedDisplay, q.expected);

      // For MC, index must also pass and every other option must fail
      if (q.type === 'mc') {
        assert.equal(QUIZZES.checkAnswer(q, q.expectedIndex).correct, true);
        q.options.forEach((opt, idx) => {
          const optRes = QUIZZES.checkAnswer(q, opt);
          assert.equal(optRes.correct, idx === q.expectedIndex, `MC option check mismatch for ${q.id}`);
        });
      }

      // Empty answer must always fail
      assert.equal(QUIZZES.checkAnswer(q, '').correct, false);
      totalGenerated++;
    }
  });

  assert.equal(totalGenerated, 80);
});

test('Mixed category generation ("all" / omitted) works with deterministic RNG', () => {
  const q1 = QUIZZES.generateQuestion('all', 42);
  const q2 = QUIZZES.generateQuestion(null, 42);
  assertValidQuestionShape(q1);
  assertValidQuestionShape(q2);
  assert.equal(q1.categoryId, q2.categoryId);
  assert.equal(q1.prompt, q2.prompt);
  assert.equal(q1.expected, q2.expected);
});

test('generateExam(18) produces 18 distinct questions balanced across all 4 modules (~60 pts)', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const exam = QUIZZES.generateExam(18, seed * 777);
    assert.equal(exam.length, 18);

    const promptKeys = new Set();
    const modCounts = { m1: 0, m2: 0, m3: 0, m4: 0 };
    const catSet = new Set();
    let totalPoints = 0;

    exam.forEach((q) => {
      assertValidQuestionShape(q);
      const key = `${q.prompt}\n---\n${q.code || ''}`;
      assert.ok(!promptKeys.has(key), `duplicate prompt in exam seed=${seed}: ${q.title}`);
      promptKeys.add(key);

      modCounts[q.moduleId] += 1;
      catSet.add(q.categoryId);
      totalPoints += q.points;

      assert.equal(QUIZZES.checkAnswer(q, q.expected).correct, true);
    });

    assert.deepEqual(modCounts, { m1: 4, m2: 4, m3: 5, m4: 5 });
    assert.equal(catSet.size, 8, 'exam should touch all 8 categories');
    assert.ok(totalPoints >= 48 && totalPoints <= 70, `totalPoints=${totalPoints} should be near ~60`);
  }
});

test('Algorithm-backed questions match ALGOS ground truth dynamically and attach labPreset', () => {
  // Check Quicksort & Heapsort
  let qsChecked = 0;
  let hsChecked = 0;
  for (let i = 0; i < 40; i++) {
    const q = QUIZZES.generateQuestion('quicksort', 5000 + i);
    assert.ok(q.labPreset !== null);
    if (q.labPreset.lab === 'quicksort') {
      qsChecked++;
      const trace = ALGOS.quicksortTrace(q.labPreset.data.array);
      if (q.id.includes('qs_arr1')) {
        assert.equal(q.expected, trace.partitionCalls[0].arrayAfter.join(', '));
      } else if (q.id.includes('qs_seq_mc')) {
        const expectedSeq = trace.partitionCalls.slice(0, 3).map((c) => c.returnedK).join(', ');
        assert.equal(q.expected, expectedSeq);
      }
    } else if (q.labPreset.lab === 'heapsort') {
      hsChecked++;
      const trace = ALGOS.heapsortTrace(q.labPreset.data.array);
      if (q.id.includes('hs_build')) {
        assert.equal(q.expected, trace.heapAfterBuild.join(', '));
      }
    }
  }
  assert.ok(qsChecked >= 5 && hsChecked >= 5, `expected both QS (${qsChecked}) and HS (${hsChecked})`);

  // Check AVL / Ringpuffer lab presets
  let avlCount = 0;
  let ringCount = 0;
  for (let i = 0; i < 40; i++) {
    const q = QUIZZES.generateQuestion('trees_linear', 6000 + i);
    if (q.labPreset && q.labPreset.lab === 'avl') avlCount++;
    if (q.labPreset && q.labPreset.lab === 'ringbuffer') ringCount++;
  }
  assert.ok(avlCount >= 5 && ringCount >= 3);

  // Check Graph lab presets
  let graphCount = 0;
  for (let i = 0; i < 30; i++) {
    const q = QUIZZES.generateQuestion('graphs_design', 7000 + i);
    if (q.labPreset && q.labPreset.lab === 'graph') graphCount++;
  }
  assert.ok(graphCount >= 10);

  // Check Bits lab presets
  let bitsCount = 0;
  for (let i = 0; i < 30; i++) {
    const q = QUIZZES.generateQuestion('bits_control', 8000 + i);
    if (q.labPreset && q.labPreset.lab === 'bits') bitsCount++;
  }
  assert.ok(bitsCount >= 10);
});

test('code_output includes at least 12 distinct verified GGI-1 C/C++ snippets', () => {
  const distinctTags = new Set();
  for (let i = 0; i < 120; i++) {
    const q = QUIZZES.generateQuestion('code_output', 9000 + i);
    assertValidQuestionShape(q, 'code_output');
    assert.ok(q.code && q.code.includes('main()'), 'code_output must contain complete C/C++ main()');
    const tag = q.id.replace(/^q_code_output_/, '').replace(/_\d+$/, '');
    distinctTags.add(tag);
    assert.equal(QUIZZES.checkAnswer(q, q.expected).correct, true);
  }
  assert.ok(distinctTags.size >= 12, `expected >= 12 distinct code_output templates, got ${distinctTags.size}`);
});

test('checkAnswer handles forgiving formats and strictly rejects wrong answers', () => {
  // 1. Comma / space / bracket / arrow sequence equivalence
  const seqQ = { type: 'text', expected: '10, 5, 15', acceptedFormats: [] };
  assert.equal(QUIZZES.checkAnswer(seqQ, '10, 5, 15').correct, true);
  assert.equal(QUIZZES.checkAnswer(seqQ, '10 5 15').correct, true);
  assert.equal(QUIZZES.checkAnswer(seqQ, '  [10,5,15] ').correct, true);
  assert.equal(QUIZZES.checkAnswer(seqQ, '10 -> 5 -> 15').correct, true);
  assert.equal(QUIZZES.checkAnswer(seqQ, '10 → 5 → 15').correct, true);
  assert.equal(QUIZZES.checkAnswer(seqQ, '10, 15, 5').correct, false);
  assert.equal(QUIZZES.checkAnswer(seqQ, '10515').correct, false);
  assert.equal(QUIZZES.checkAnswer(seqQ, '10, 5').correct, false);

  // 2. Hex prefix & case insensitivity
  const hexQ = { type: 'text', expected: '0xF0', acceptedFormats: ['F0'] };
  assert.equal(QUIZZES.checkAnswer(hexQ, '0xF0').correct, true);
  assert.equal(QUIZZES.checkAnswer(hexQ, '0xf0').correct, true);
  assert.equal(QUIZZES.checkAnswer(hexQ, 'F0').correct, true);
  assert.equal(QUIZZES.checkAnswer(hexQ, 'f0').correct, true);
  assert.equal(QUIZZES.checkAnswer(hexQ, '0x0F').correct, false);
  assert.equal(QUIZZES.checkAnswer(hexQ, 'F1').correct, false);
  assert.equal(QUIZZES.checkAnswer(hexQ, '240').correct, false);

  // 3. Numeric equality & rejection
  const numQ = { type: 'number', expected: '-16', acceptedFormats: [] };
  assert.equal(QUIZZES.checkAnswer(numQ, '-16').correct, true);
  assert.equal(QUIZZES.checkAnswer(numQ, '  -16  ').correct, true);
  assert.equal(QUIZZES.checkAnswer(numQ, -16).correct, true);
  assert.equal(QUIZZES.checkAnswer(numQ, '16').correct, false);
  assert.equal(QUIZZES.checkAnswer(numQ, '-16abc').correct, false);
  assert.equal(QUIZZES.checkAnswer(numQ, '').correct, false);

  const floatQ = { type: 'number', expected: '3.5', acceptedFormats: [] };
  assert.equal(QUIZZES.checkAnswer(floatQ, '3,5').correct, true);
  assert.equal(QUIZZES.checkAnswer(floatQ, '+3.5').correct, true);
  assert.equal(QUIZZES.checkAnswer(floatQ, '3.6').correct, false);

  // 4. Big-O notation formats
  const bigOQ = { type: 'text', expected: 'O(n log n)', acceptedFormats: [] };
  assert.equal(QUIZZES.checkAnswer(bigOQ, 'O(n log n)').correct, true);
  assert.equal(QUIZZES.checkAnswer(bigOQ, 'O(n*log(n))').correct, true);
  assert.equal(QUIZZES.checkAnswer(bigOQ, 'o(n log2 n)').correct, true);
  assert.equal(QUIZZES.checkAnswer(bigOQ, 'O(n · log_2(n))').correct, true);
  assert.equal(QUIZZES.checkAnswer(bigOQ, 'O(n^2)').correct, false);
  assert.equal(QUIZZES.checkAnswer(bigOQ, 'O(n)').correct, false);
  assert.equal(QUIZZES.checkAnswer(bigOQ, 'O(log n)').correct, false);

  const sqQ = { type: 'text', expected: 'O(n^2)', acceptedFormats: [] };
  assert.equal(QUIZZES.checkAnswer(sqQ, 'O(n²)').correct, true);
  assert.equal(QUIZZES.checkAnswer(sqQ, 'o(n*n)').correct, true);
  assert.equal(QUIZZES.checkAnswer(sqQ, 'O(n^3)').correct, false);

  // 5. MC option text vs index collision guard
  const mcNumQ = {
    type: 'mc',
    options: ['1', '2', '3', '4'],
    expected: '2',
    expectedIndex: 1,
    acceptedFormats: []
  };
  assert.equal(QUIZZES.checkAnswer(mcNumQ, '2').correct, true);
  assert.equal(QUIZZES.checkAnswer(mcNumQ, 1).correct, true);
  assert.equal(QUIZZES.checkAnswer(mcNumQ, '1').correct, false, 'selecting option text "1" must not be confused with index 1');
  assert.equal(QUIZZES.checkAnswer(mcNumQ, 0).correct, false);

  const mcTextQ = {
    type: 'mc',
    options: ['LL-Fall', 'RR-Fall', 'LR-Fall', 'RL-Fall'],
    expected: 'LR-Fall',
    expectedIndex: 2,
    acceptedFormats: []
  };
  assert.equal(QUIZZES.checkAnswer(mcTextQ, 'LR-Fall').correct, true);
  assert.equal(QUIZZES.checkAnswer(mcTextQ, '2').correct, true);
  assert.equal(QUIZZES.checkAnswer(mcTextQ, 2).correct, true);
  assert.equal(QUIZZES.checkAnswer(mcTextQ, '0').correct, false);
  assert.equal(QUIZZES.checkAnswer(mcTextQ, 'LL-Fall').correct, false);

  // 6. Null / undefined inputs
  assert.equal(QUIZZES.checkAnswer(seqQ, null).correct, false);
  assert.equal(QUIZZES.checkAnswer(seqQ, undefined).correct, false);
});

test('estimateGrade returns accurate RWTH grades and passed flag at >= 0.50', () => {
  const g10 = QUIZZES.estimateGrade(0.98);
  assert.equal(g10.grade, '1,0');
  assert.equal(g10.passed, true);
  assert.ok(String(g10).includes('1,0'));

  const g40 = QUIZZES.estimateGrade(0.50);
  assert.equal(g40.grade, '4,0');
  assert.equal(g40.passed, true);

  const g50 = QUIZZES.estimateGrade(0.49);
  assert.equal(g50.grade, '5,0');
  assert.equal(g50.passed, false);
  assert.ok(g50.label.includes('nicht bestanden'));

  const g0 = QUIZZES.estimateGrade(0);
  assert.equal(g0.grade, '5,0');
  assert.equal(g0.passed, false);
});
