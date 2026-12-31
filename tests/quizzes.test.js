'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const QUIZZES = require('../data/quizzes.js');
const ALGOS = require('../js/algos.js');
const PLAYLIST = require('../data/playlist.js');
const SYLLABUS_MOD = require('../data/syllabus.js');
const { SYLLABUS } = SYLLABUS_MOD;

const VALID_TOPIC_IDS = new Set();
SYLLABUS.modules.forEach((mod) => {
  mod.topics.forEach((t) => VALID_TOPIC_IDS.add(t.id));
});

const VALID_CATEGORY_IDS = new Set(QUIZZES.CATEGORIES.map((c) => c.id));
const VALID_LABS = new Set(['quicksort', 'heapsort', 'avl', 'bst', 'graph', 'bits', 'ringbuffer']);

function assertNoSpoilerPlaceholder(q, label) {
  assert.equal(typeof q.placeholder, 'string', `${label}: placeholder must be string`);
  assert.ok(q.placeholder.trim().length > 0, `${label}: placeholder must be non-empty`);
  assert.ok(!q.placeholder.includes('${'), `${label}: placeholder contains raw interpolation`);

  if (q.type === 'mc') {
    assert.equal(q.placeholder, 'Option wählen', `${label}: MC placeholder must be neutral`);
    return;
  }

  const ph = q.placeholder.trim();
  const phLower = ph.toLowerCase();
  const exp = String(q.expected || '').trim();
  const expLower = exp.toLowerCase();

  // Never start with "z. B. ..." concrete example answers
  assert.ok(
    !/^z\.\s*b\./i.test(ph),
    `${label}: placeholder must not start with "z. B." concrete example (got "${ph}")`
  );

  // Never contain the full expected answer
  assert.ok(
    !phLower.includes(expLower),
    `${label}: placeholder "${ph}" leaks expected answer "${exp}"`
  );

  // Never contain any numeric token from expected (decimal numbers or hex payload)
  if (/^0x[0-9a-f]+$/i.test(exp)) {
    const hexBody = exp.slice(2).toLowerCase();
    assert.ok(
      !phLower.includes(hexBody),
      `${label}: placeholder "${ph}" leaks hex payload "${hexBody}" from "${exp}"`
    );
  } else {
    const numTokens = exp.match(/\b\d+(?:\.\d+)?\b/g) || [];
    numTokens.forEach((tok) => {
      const re = new RegExp(`(?<![0-9a-zA-Z])${tok.replace('.', '\\.')}(?![0-9a-zA-Z])`);
      assert.ok(
        !re.test(ph),
        `${label}: placeholder "${ph}" leaks numeric token "${tok}" from expected "${exp}"`
      );
    });
  }
}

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
  assert.ok(['number', 'text', 'mc', 'code'].includes(q.type), `invalid type: ${q.type}`);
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

  const maxPts = q.categoryId === 'c_coding' ? 8 : 6;
  assert.ok(
    Number.isInteger(q.points) && q.points >= 2 && q.points <= maxPts,
    `points out of range for ${q.id}: ${q.points}`
  );

  if (Array.isArray(q.gaps)) {
    assert.ok(q.gaps.length >= 2, `${q.id}: multi-gap question must have >= 2 gaps`);
    let sumPts = 0;
    q.gaps.forEach((g, gi) => {
      assert.equal(typeof g.label, 'string');
      assert.ok(g.label.trim().length > 0, `${q.id} gap ${gi}: label required`);
      assert.equal(typeof g.expected, 'string');
      assert.ok(g.expected.trim().length > 0, `${q.id} gap ${gi}: expected required`);
      assert.ok(Number.isInteger(g.points) && g.points >= 1, `${q.id} gap ${gi}: points >= 1`);
      sumPts += g.points;
      assertNoSpoilerPlaceholder(
        { type: g.type || 'code', placeholder: g.placeholder || '', expected: g.expected },
        `${q.id}/gap${gi}`
      );
    });
    assert.equal(sumPts, q.points, `${q.id}: sum of gap points (${sumPts}) must equal q.points (${q.points})`);
  }

  if (q.labPreset !== null) {
    assert.equal(typeof q.labPreset, 'object');
    assert.ok(VALID_LABS.has(q.labPreset.lab), `invalid labPreset.lab: ${q.labPreset.lab}`);
    assert.ok(
      q.labPreset.data !== undefined || q.labPreset.preset !== undefined,
      'labPreset must specify data or preset'
    );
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

test('QUIZZES exports 9 CATEGORIES (incl. c_coding), drops dead CUSTOM_SLOT, and syllabus drops EXAM_DATES', () => {
  assert.ok(Array.isArray(QUIZZES.CATEGORIES));
  assert.equal(QUIZZES.CATEGORIES.length, 9);
  const ids = QUIZZES.CATEGORIES.map((c) => c.id);
  assert.deepEqual(ids, [
    'quicksort',
    'binsearch_fastpow',
    'pointers_memory',
    'bits_control',
    'complexity',
    'trees_linear',
    'graphs_design',
    'code_output',
    'c_coding'
  ]);

  assert.equal('CUSTOM_SLOT' in QUIZZES, false, 'dead CUSTOM_SLOT export should be removed');
  assert.equal('EXAM_DATES' in SYLLABUS_MOD, false, 'dead EXAM_DATES export should be removed');
  assert.equal(SYLLABUS.modules.length, 4);
  assert.equal(VALID_TOPIC_IDS.size, 30);
  assert.equal(SYLLABUS.kgues.length, 12);

  assert.equal(typeof QUIZZES.generateQuestion, 'function');
  assert.equal(typeof QUIZZES.generateExam, 'function');
  assert.equal(typeof QUIZZES.checkAnswer, 'function');
  assert.equal(typeof QUIZZES.estimateGrade, 'function');
});

test('No-Spoiler Placeholder Regression Test across 270 generated questions (30 per category) + all playlist mini-quizzes', () => {
  const seenIds = new Set();
  let totalGenerated = 0;

  QUIZZES.CATEGORIES.forEach((cat, catIdx) => {
    for (let i = 0; i < 30; i++) {
      const q = QUIZZES.generateQuestion(cat.id, 1000 + catIdx * 100 + i);
      assertValidQuestionShape(q, cat.id);
      assert.equal(q.moduleId, cat.moduleId);
      assert.ok(!seenIds.has(q.id), `duplicate question id: ${q.id}`);
      seenIds.add(q.id);

      assertNoSpoilerPlaceholder(q, `${cat.id}/${q.id}`);

      const res = QUIZZES.checkAnswer(q, q.expected);
      assert.equal(res.correct, true, `expected answer failed for ${q.id} (${q.title}): expected="${q.expected}"`);
      assert.equal(res.expectedDisplay, q.expected);

      if (q.type === 'mc') {
        assert.equal(QUIZZES.checkAnswer(q, q.expectedIndex).correct, true);
        q.options.forEach((opt, idx) => {
          const optRes = QUIZZES.checkAnswer(q, opt);
          assert.equal(optRes.correct, idx === q.expectedIndex, `MC option check mismatch for ${q.id}`);
        });
      }

      assert.equal(QUIZZES.checkAnswer(q, '').correct, false);
      totalGenerated++;
    }
  });

  assert.equal(totalGenerated, 270);

  // Also audit every mini-quiz in data/playlist.js
  let playlistQuizCount = 0;
  PLAYLIST.EPISODES.forEach((ep) => {
    ep.quiz.forEach((qz, idx) => {
      assertNoSpoilerPlaceholder(qz, `playlist/${ep.id}/q${idx}`);
      assert.equal(QUIZZES.checkAnswer(qz, qz.expected).correct, true, `playlist ${ep.id} q${idx} expected failed`);
      playlistQuizCount++;
    });
  });
  assert.ok(playlistQuizCount >= 35, `expected >= 35 playlist mini-quizzes, got ${playlistQuizCount}`);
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

test('generateExam(20) default produces realistic ~90-pt GGI-1 exam with 4 distinct c_coding Teil-2 tasks', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const exam = QUIZZES.generateExam(undefined, seed * 777);
    assert.equal(exam.length, 20);

    const promptKeys = new Set();
    const catSet = new Set();
    let teil1Points = 0;
    let teil2Points = 0;
    let codingCount = 0;

    exam.forEach((q) => {
      assertValidQuestionShape(q);
      assertNoSpoilerPlaceholder(q, `exam20/${seed}/${q.id}`);
      const key = `${q.prompt}\n---\n${q.code || ''}`;
      assert.ok(!promptKeys.has(key), `duplicate prompt in exam20 seed=${seed}: ${q.title}`);
      promptKeys.add(key);

      catSet.add(q.categoryId);
      if (q.categoryId === 'c_coding') {
        codingCount++;
        teil2Points += q.points;
      } else {
        teil1Points += q.points;
      }

      assert.equal(QUIZZES.checkAnswer(q, q.expected).correct, true);
    });

    const totalPoints = teil1Points + teil2Points;
    assert.equal(codingCount, 4, 'exam(20) must have 4 distinct c_coding questions');
    assert.equal(catSet.size, 9, 'exam(20) must touch all 9 categories');
    assert.ok(teil2Points >= 28 && teil2Points <= 32, `teil2Points=${teil2Points} should be 28..32`);
    assert.ok(totalPoints >= 72 && totalPoints <= 98, `totalPoints=${totalPoints} should be near ~90`);
  }
});

test('generateExam(18) still produces 18 distinct balanced Teil-1 questions across all 4 modules', () => {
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
      assert.ok(!promptKeys.has(key), `duplicate prompt in exam18 seed=${seed}: ${q.title}`);
      promptKeys.add(key);

      modCounts[q.moduleId] += 1;
      catSet.add(q.categoryId);
      totalPoints += q.points;

      assert.equal(QUIZZES.checkAnswer(q, q.expected).correct, true);
    });

    assert.deepEqual(modCounts, { m1: 4, m2: 4, m3: 5, m4: 5 });
    assert.equal(catSet.size, 8, 'exam(18) should touch all 8 Teil-1 categories');
    assert.ok(totalPoints >= 48 && totalPoints <= 74, `totalPoints=${totalPoints} should be near ~60`);
  }
});

test('c_coding category covers 12 distinct Teil-2 templates, freeWrite metadata & strict C-code / multi-gap scoring', () => {
  const distinctTags = new Set();
  let multiGapCount = 0;
  for (let i = 0; i < 180; i++) {
    const q = QUIZZES.generateQuestion('c_coding', 12000 + i);
    assertValidQuestionShape(q, 'c_coding');
    assert.equal(q.type, 'code');
    assert.equal(q.codeCheck, true);
    assert.equal(q.placeholder, 'C-Ausdruck / Codezeile eingeben');
    // Every Teil-2 task must provide complete freeWrite (Frei schreiben / Klausur-Modus)
    assert.ok(q.freeWrite && typeof q.freeWrite === 'object', `${q.id} missing freeWrite`);
    assert.ok(typeof q.freeWrite.signature === 'string' && q.freeWrite.signature.trim().length > 5);
    assert.ok(Array.isArray(q.freeWrite.requirements) && q.freeWrite.requirements.length >= 1);
    assert.ok(typeof q.freeWrite.solution === 'string' && q.freeWrite.solution.trim().length > 10);
    assert.ok(!q.freeWrite.solution.includes('/* LÜCKE'), `${q.id} freeWrite.solution must not contain gap markers`);
    assert.ok(Array.isArray(q.freeWrite.checklist) && q.freeWrite.checklist.length >= 2);
    const tag = q.id
      .replace(/^q_c_coding_/, '')
      .replace(/_\d+$/, '')
      .replace(/_(check|clear|ref|virtual)$/, '');
    distinctTags.add(tag);
    const fullCheck = QUIZZES.checkAnswer(q, q.expected);
    assert.equal(fullCheck.correct, true);
    assert.equal(fullCheck.earnedPoints, q.points);
    if (Array.isArray(q.gaps) && q.gaps.length > 0) {
      multiGapCount++;
      const arrAns = q.gaps.map((g) => g.expected);
      assert.equal(QUIZZES.checkAnswer(q, arrAns).correct, true);
      // Partial credit test: first gap right, remaining gaps wrong
      const partialAns = q.gaps.map((g, gi) => (gi === 0 ? g.expected : 'WRONG_CODE'));
      const pRes = QUIZZES.checkAnswer(q, partialAns);
      assert.equal(pRes.correct, false);
      assert.equal(pRes.partial, true);
      assert.equal(pRes.earnedPoints, q.gaps[0].points);
      assert.equal(pRes.maxPoints, q.points);
      // Verify authentic RWTH APIs on Codescape & maxProduct
      if (q.id.includes('codescape_queue')) {
        assert.ok(q.code.includes('struct queue**'), 'Codescape queue must use struct queue**');
        assert.ok(q.code.includes("case 'M':"), 'Codescape queue must use M/L/R commands');
      }
      if (q.id.includes('codescape_xor')) {
        assert.ok(q.code.includes('char* pw_en, char* pw_de'), 'Codescape XOR must use 2-buffer signature');
        assert.ok(q.expected.includes("pw_de[i] = '\\0';"), 'Codescape XOR must test null terminator');
      }
      if (q.id.includes('max_prod_o2') || q.id.includes('max_prod_opt')) {
        assert.ok(q.code.includes('long maxProduct'), 'maxProduct must return long');
      }
    }
  }
  assert.ok(distinctTags.size >= 12, `expected >= 12 distinct c_coding templates, got ${distinctTags.size}: ${[...distinctTags].join(', ')}`);
  assert.ok(multiGapCount >= 60, `expected many multi-gap Teil-2 questions, got ${multiGapCount}`);

  // Whitespace-forgiving around operators, strict on syntax/operators/case/semicolons
  const swapQ = { type: 'code', codeCheck: true, expected: '*a = *b;', acceptedFormats: [] };
  assert.equal(QUIZZES.checkAnswer(swapQ, '*a = *b;').correct, true);
  assert.equal(QUIZZES.checkAnswer(swapQ, '*a=*b;').correct, true);
  assert.equal(QUIZZES.checkAnswer(swapQ, '  *a  =  *b ; ').correct, true);
  assert.equal(QUIZZES.checkAnswer(swapQ, '*a = *b').correct, false, 'missing semicolon must fail');
  assert.equal(QUIZZES.checkAnswer(swapQ, 'a = b;').correct, false, 'missing pointer dereference must fail');
  assert.equal(QUIZZES.checkAnswer(swapQ, '*a == *b;').correct, false, 'wrong operator == must fail');
  assert.equal(QUIZZES.checkAnswer(swapQ, '*A = *B;').correct, false, 'wrong identifier case must fail');

  const listQ = { type: 'code', codeCheck: true, expected: 'neu->next = *head;', acceptedFormats: [] };
  assert.equal(QUIZZES.checkAnswer(listQ, 'neu -> next = *head ;').correct, true);
  assert.equal(QUIZZES.checkAnswer(listQ, 'neu->next=*head;').correct, true);
  assert.equal(QUIZZES.checkAnswer(listQ, 'neu.next = *head;').correct, false);
  assert.equal(QUIZZES.checkAnswer(listQ, 'neu->next = head;').correct, false);

  const xorQ = {
    type: 'code',
    codeCheck: true,
    expected: "str[i] != '\\0'",
    acceptedFormats: ['str[i] != 0']
  };
  assert.equal(QUIZZES.checkAnswer(xorQ, "str[i]!='\\0'").correct, true);
  assert.equal(QUIZZES.checkAnswer(xorQ, "str[ i ] != '\\0'").correct, true);
  assert.equal(QUIZZES.checkAnswer(xorQ, "str[i] == '\\0'").correct, false);
  assert.equal(QUIZZES.checkAnswer(xorQ, "str[i] != ' '").correct, false, 'quoted char literal must stay exact');

  const bitQ = {
    type: 'code',
    codeCheck: true,
    expected: 'return (val >> bit) & 1;',
    acceptedFormats: ['return (val >> bit) & 1u;']
  };
  assert.equal(QUIZZES.checkAnswer(bitQ, 'return(val>>bit)&1;').correct, true);
  assert.equal(QUIZZES.checkAnswer(bitQ, 'return (val >> bit) & 1u;').correct, true);
  assert.equal(QUIZZES.checkAnswer(bitQ, 'return (val << bit) & 1;').correct, false);
  assert.equal(QUIZZES.checkAnswer(bitQ, 'return (val >> bit) & 1').correct, false);
});

test('New Teil-1 generators (Heap-Classifier, Insertion Sort, Adjazenzmatrix t4_6, Kruskal Order, BST Leaves) are reachable and accurate', () => {
  const seen = {
    hs_prop: 0,
    ins_sort: 0,
    adj_matrix: 0,
    kruskal_ext: 0,
    bst_leaves: 0
  };

  for (let i = 0; i < 80; i++) {
    const qSort = QUIZZES.generateQuestion('quicksort', 20000 + i);
    if (qSort.id.includes('hs_prop')) {
      seen.hs_prop++;
      assert.equal(qSort.points, 4);
      assert.equal(qSort.type, 'mc');
      assert.ok(qSort.options.includes('Min-Heap'));
      assert.ok(qSort.options.includes('Max-Heap'));
      assert.ok(qSort.options.includes('Kein Heap'));
    }
    if (qSort.id.includes('ins_sort')) {
      seen.ins_sort++;
      assert.equal(qSort.points, 2);
      assert.equal(qSort.topicId, 't3_4');
    }

    const qGraph = QUIZZES.generateQuestion('graphs_design', 21000 + i);
    if (qGraph.id.includes('adj_matrix')) {
      seen.adj_matrix++;
      assert.ok(qGraph.points >= 2 && qGraph.points <= 3);
      assert.equal(qGraph.topicId, 't4_6');
    }
    if (qGraph.id.includes('kruskal_order') || qGraph.id.includes('kruskal_rej') || qGraph.id.includes('kruskal_edge_seq')) {
      seen.kruskal_ext++;
      assert.ok(qGraph.points >= 5 && qGraph.points <= 6);
      assert.equal(qGraph.labPreset.lab, 'graph');
      assert.equal(qGraph.labPreset.data.algo, 'kruskal');
    }

    const qTree = QUIZZES.generateQuestion('trees_linear', 22000 + i);
    if (qTree.id.includes('bst_leaves')) {
      seen.bst_leaves++;
      assert.ok(qTree.points >= 3 && qTree.points <= 4);
      assert.equal(qTree.topicId, 't4_4');
      const tr = ALGOS.bstAvlTrace(qTree.labPreset.data.keys, { avl: false, mode: 'incremental' });
      const countLeaves = (node) => (!node ? 0 : !node.left && !node.right ? 1 : countLeaves(node.left) + countLeaves(node.right));
      assert.equal(qTree.expected, String(countLeaves(tr.finalTree)));
    }
  }

  assert.ok(seen.hs_prop >= 3, `expected hs_prop, got ${seen.hs_prop}`);
  assert.ok(seen.ins_sort >= 3, `expected ins_sort, got ${seen.ins_sort}`);
  assert.ok(seen.adj_matrix >= 3, `expected adj_matrix (t4_6), got ${seen.adj_matrix}`);
  assert.ok(seen.kruskal_ext >= 3, `expected kruskal_order/rej, got ${seen.kruskal_ext}`);
  assert.ok(seen.bst_leaves >= 3, `expected bst_leaves, got ${seen.bst_leaves}`);
});

test('Algorithm-backed questions match ALGOS ground truth dynamically and attach labPreset', () => {
  let qsChecked = 0;
  let hsChecked = 0;
  for (let i = 0; i < 60; i++) {
    const q = QUIZZES.generateQuestion('quicksort', 5000 + i);
    if (
      !q.id.includes('ins_sort') &&
      !q.id.includes('sel_sort') &&
      !q.id.includes('bub_sort') &&
      !q.id.includes('str_sort_ptr') &&
      !q.id.includes('counting_sort')
    ) {
      assert.ok(q.labPreset !== null, `expected labPreset on ${q.id}`);
    }
    if (q.labPreset && q.labPreset.lab === 'quicksort') {
      qsChecked++;
      const trace = ALGOS.quicksortTrace(q.labPreset.data.array);
      if (q.id.includes('qs_arr1')) {
        assert.equal(q.expected, trace.partitionCalls[0].arrayAfter.join(', '));
      } else if (q.id.includes('qs_seq_mc')) {
        const expectedSeq = trace.partitionCalls.slice(0, 3).map((c) => c.returnedK).join(', ');
        assert.equal(q.expected, expectedSeq);
      }
    } else if (q.labPreset && q.labPreset.lab === 'heapsort') {
      hsChecked++;
      const trace = ALGOS.heapsortTrace(q.labPreset.data.array);
      if (q.id.includes('hs_build')) {
        assert.equal(q.expected, trace.heapAfterBuild.join(', '));
      }
    }
  }
  assert.ok(qsChecked >= 5 && hsChecked >= 5, `expected both QS (${qsChecked}) and HS (${hsChecked})`);

  let avlCount = 0;
  let ringCount = 0;
  for (let i = 0; i < 40; i++) {
    const q = QUIZZES.generateQuestion('trees_linear', 6000 + i);
    if (q.labPreset && q.labPreset.lab === 'avl') avlCount++;
    if (q.labPreset && q.labPreset.lab === 'ringbuffer') ringCount++;
  }
  assert.ok(avlCount >= 5 && ringCount >= 3);

  let graphCount = 0;
  for (let i = 0; i < 30; i++) {
    const q = QUIZZES.generateQuestion('graphs_design', 7000 + i);
    if (q.labPreset && q.labPreset.lab === 'graph') graphCount++;
  }
  assert.ok(graphCount >= 10);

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

test('data/playlist.js schema: 4 blocks, 22 episodes, valid topicIds, drillCategory, labPreset, YouTube IDs & mini-quizzes', () => {
  assert.ok(Array.isArray(PLAYLIST.BLOCKS));
  assert.equal(PLAYLIST.BLOCKS.length, 4);
  const blockIds = new Set(PLAYLIST.BLOCKS.map((b) => b.id));
  PLAYLIST.BLOCKS.forEach((b) => {
    assert.ok(['m1', 'm2', 'm3', 'm4'].includes(b.moduleId), `invalid block moduleId: ${b.moduleId}`);
    assert.ok(typeof b.title === 'string' && b.title.length > 0);
  });

  assert.ok(Array.isArray(PLAYLIST.EPISODES));
  assert.equal(PLAYLIST.EPISODES.length, 22);

  const epIds = new Set();
  let totalVideos = 0;

  PLAYLIST.EPISODES.forEach((ep, idx) => {
    assert.equal(ep.id, `ep${String(idx + 1).padStart(2, '0')}`);
    assert.equal(ep.num, String(idx + 1).padStart(2, '0'));
    assert.ok(!epIds.has(ep.id));
    epIds.add(ep.id);

    assert.ok(blockIds.has(ep.blockId), `invalid blockId on ${ep.id}: ${ep.blockId}`);
    assert.ok(typeof ep.title === 'string' && ep.title.trim().length > 0);
    assert.ok(typeof ep.chapter === 'string' && ep.chapter.trim().length > 0);
    assert.ok(typeof ep.duration === 'string' && ep.duration.trim().length > 0);
    assert.ok(Number.isInteger(ep.examPoints) && ep.examPoints >= 1);

    assert.ok(Array.isArray(ep.topicIds) && ep.topicIds.length >= 1, `${ep.id}: topicIds required`);
    ep.topicIds.forEach((tid) => {
      assert.ok(VALID_TOPIC_IDS.has(tid), `${ep.id}: invalid topicId "${tid}"`);
    });

    assert.ok(
      VALID_CATEGORY_IDS.has(ep.drillCategory),
      `${ep.id}: invalid drillCategory "${ep.drillCategory}"`
    );

    if (ep.labPreset !== null) {
      assert.equal(typeof ep.labPreset, 'object');
      assert.ok(VALID_LABS.has(ep.labPreset.lab), `${ep.id}: invalid labPreset.lab "${ep.labPreset.lab}"`);
      assert.ok(
        ep.labPreset.preset !== undefined || ep.labPreset.data !== undefined,
        `${ep.id}: labPreset must have preset or data`
      );
    }

    assert.ok(Array.isArray(ep.videos) && ep.videos.length >= 1, `${ep.id}: at least 1 video required`);
    ep.videos.forEach((v) => {
      assert.match(v.id, /^[A-Za-z0-9_-]{11}$/, `${ep.id}: invalid YouTube ID "${v.id}"`);
      assert.ok(['EN', 'DE'].includes(v.lang), `${ep.id}: invalid video lang "${v.lang}"`);
      assert.ok(typeof v.label === 'string' && v.label.length > 0);
      assert.ok(typeof v.channel === 'string' && v.channel.length > 0);
      totalVideos++;
    });

    assert.ok(Array.isArray(ep.summary) && ep.summary.length >= 3);
    ep.summary.forEach((line) => {
      assert.ok(!/<\/?(?:code|strong|em|b|i|br)\b/i.test(line), `${ep.id}: summary should not contain raw HTML tags`);
    });
    assert.ok(typeof ep.code === 'string' && ep.code.length > 0);
    assert.ok(ep.trap && typeof ep.trap.title === 'string' && typeof ep.trap.text === 'string');
    assert.ok(!/<\/?(?:code|strong|em|b|i|br)\b/i.test(ep.trap.text), `${ep.id}: trap.text should not contain raw HTML tags`);

    assert.ok(Array.isArray(ep.quiz) && ep.quiz.length >= 1);
    ep.quiz.forEach((qz, qIdx) => {
      assert.ok(['mc', 'number', 'text', 'code'].includes(qz.type), `${ep.id} q${qIdx}: invalid type`);
      assert.ok(typeof qz.q === 'string' && qz.q.length > 0);
      assert.ok(typeof qz.explain === 'string' && qz.explain.length > 5);
      assert.ok(Array.isArray(qz.acceptedFormats));
      if (qz.type === 'mc') {
        assert.ok(Array.isArray(qz.options) && qz.options.length === 4);
        assert.equal(qz.options[qz.expectedIndex], qz.expected);
      } else {
        assert.equal(qz.options, null);
        assert.equal(qz.expectedIndex, null);
      }
      assertNoSpoilerPlaceholder(qz, `${ep.id} q${qIdx}`);
      assert.equal(QUIZZES.checkAnswer(qz, qz.expected).correct, true);
    });
  });

  assert.ok(totalVideos >= 41, `expected >= 41 curated videos, got ${totalVideos}`);
});

test('checkAnswer handles forgiving formats and strictly rejects wrong answers', () => {
  const seqQ = { type: 'text', expected: '10, 5, 15', acceptedFormats: [] };
  assert.equal(QUIZZES.checkAnswer(seqQ, '10, 5, 15').correct, true);
  assert.equal(QUIZZES.checkAnswer(seqQ, '10 5 15').correct, true);
  assert.equal(QUIZZES.checkAnswer(seqQ, '  [10,5,15] ').correct, true);
  assert.equal(QUIZZES.checkAnswer(seqQ, '10 -> 5 -> 15').correct, true);
  assert.equal(QUIZZES.checkAnswer(seqQ, '10 → 5 → 15').correct, true);
  assert.equal(QUIZZES.checkAnswer(seqQ, '10, 15, 5').correct, false);
  assert.equal(QUIZZES.checkAnswer(seqQ, '10515').correct, false);
  assert.equal(QUIZZES.checkAnswer(seqQ, '10, 5').correct, false);

  const hexQ = { type: 'text', expected: '0xF0', acceptedFormats: ['F0'] };
  assert.equal(QUIZZES.checkAnswer(hexQ, '0xF0').correct, true);
  assert.equal(QUIZZES.checkAnswer(hexQ, '0xf0').correct, true);
  assert.equal(QUIZZES.checkAnswer(hexQ, 'F0').correct, true);
  assert.equal(QUIZZES.checkAnswer(hexQ, 'f0').correct, true);
  assert.equal(QUIZZES.checkAnswer(hexQ, '0x0F').correct, false);
  assert.equal(QUIZZES.checkAnswer(hexQ, 'F1').correct, false);
  assert.equal(QUIZZES.checkAnswer(hexQ, '240').correct, false);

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

  assert.equal(QUIZZES.checkAnswer(seqQ, null).correct, false);
  assert.equal(QUIZZES.checkAnswer(seqQ, undefined).correct, false);
});

test('estimateGrade returns official RWTH GGI 1 90-pt grades (45.0 P. = 4,0 -> 82.5 P. = 1,0)', () => {
  const g10 = QUIZZES.estimateGrade(82.5 / 90);
  assert.equal(g10.grade, '1,0');
  assert.equal(g10.passed, true);
  assert.ok(String(g10).includes('1,0'));

  const g20 = QUIZZES.estimateGrade(71.3 / 90);
  assert.equal(g20.grade, '2,0');
  assert.equal(g20.passed, true);

  const g40 = QUIZZES.estimateGrade(45.0 / 90);
  assert.equal(g40.grade, '4,0');
  assert.equal(g40.passed, true);

  const g50 = QUIZZES.estimateGrade(44.9 / 90);
  assert.equal(g50.grade, '5,0');
  assert.equal(g50.passed, false);
  assert.ok(g50.label.includes('nicht bestanden'));

  const g0 = QUIZZES.estimateGrade(0);
  assert.equal(g0.grade, '5,0');
  assert.equal(g0.passed, false);
});

test('P1 exam generators, undirected Kruskal edge normalization, exam(20) graph coverage & privacy guard', () => {
  const fs = require('node:fs');
  const path = require('node:path');

  // 1. Undirected Kruskal edge sequence normalization
  const edgeQ = { type: 'text', edgeSequenceCheck: true, expected: 'B-C, A-C, D-E, E-F, B-D', acceptedFormats: [], points: 5 };
  assert.equal(QUIZZES.checkAnswer(edgeQ, 'B-C, A-C, D-E, E-F, B-D').correct, true);
  assert.equal(QUIZZES.checkAnswer(edgeQ, 'C-B, C-A, E-D, F-E, D-B').correct, true);
  assert.equal(QUIZZES.checkAnswer(edgeQ, '{c,b} {a,c} {d,e} {e,f} {d,b}').correct, true);
  assert.equal(QUIZZES.checkAnswer(edgeQ, 'A-C, B-C, D-E, E-F, B-D').correct, false, 'wrong order must fail');

  // 2. Reachability of all new P1 generators
  const hit = {
    hs_after_k: 0,
    counting_sort: 0,
    call_stack: 0,
    mem_layout: 0,
    char_table: 0,
    bit_chain: 0,
    big_o_compare: 0,
    loop_n_pow_n: 0,
    queue_fifo: 0,
    tree_ident: 0,
    kruskal_edge_seq: 0,
    dijkstra_multi: 0,
    new_stdout: new Set()
  };

  for (let i = 0; i < 120; i++) {
    const q1 = QUIZZES.generateQuestion('quicksort', 30000 + i);
    if (q1.id.includes('hs_after_k')) hit.hs_after_k++;
    if (q1.id.includes('counting_sort')) hit.counting_sort++;

    const q2 = QUIZZES.generateQuestion('pointers_memory', 31000 + i);
    if (q2.id.includes('call_stack')) hit.call_stack++;
    if (q2.id.includes('mem_')) hit.mem_layout++;
    if (q2.id.includes('char_table')) hit.char_table++;

    const q3 = QUIZZES.generateQuestion('bits_control', 32000 + i);
    if (q3.id.includes('bit_chain')) hit.bit_chain++;

    const q4 = QUIZZES.generateQuestion('complexity', 33000 + i);
    if (q4.id.includes('big_o_compare')) hit.big_o_compare++;
    if (q4.id.includes('loop_n_pow_n')) hit.loop_n_pow_n++;

    const q5 = QUIZZES.generateQuestion('trees_linear', 34000 + i);
    if (q5.id.includes('queue_fifo')) hit.queue_fifo++;
    if (q5.id.includes('tree_ident') || q5.id.includes('tree_stack_depth')) hit.tree_ident++;

    const q6 = QUIZZES.generateQuestion('graphs_design', 35000 + i);
    if (q6.id.includes('kruskal_edge_seq')) hit.kruskal_edge_seq++;
    if (q6.id.includes('dijkstra_multi')) hit.dijkstra_multi++;

    const q7 = QUIZZES.generateQuestion('code_output', 36000 + i);
    for (const tag of ['nested_shared_i', 'ptr_backward', 'two_pointers', 'macro_div_sign', 'short_circuit_mut', 'cpp_template_ovl', 'rec_mystery']) {
      if (q7.id.includes(tag)) hit.new_stdout.add(tag);
    }
  }

  assert.ok(hit.hs_after_k >= 3, 'hs_after_k must be reachable');
  assert.ok(hit.counting_sort >= 3, 'counting_sort must be reachable');
  assert.ok(hit.call_stack >= 3, 'call_stack must be reachable');
  assert.ok(hit.mem_layout >= 3, 'mem_layout must be reachable');
  assert.ok(hit.char_table >= 3, 'char_table must be reachable');
  assert.ok(hit.bit_chain >= 3, 'bit_chain must be reachable');
  assert.ok(hit.big_o_compare >= 3, 'big_o_compare must be reachable');
  assert.ok(hit.loop_n_pow_n >= 1, 'loop_n_pow_n must be reachable');
  assert.ok(hit.queue_fifo >= 3, 'queue_fifo must be reachable');
  assert.ok(hit.tree_ident >= 3, 'tree_ident must be reachable');
  assert.ok(hit.kruskal_edge_seq >= 3, 'kruskal_edge_seq must be reachable');
  assert.ok(hit.dijkstra_multi >= 3, 'dijkstra_multi must be reachable');
  assert.equal(hit.new_stdout.size, 7, `expected all 7 new stdout templates, got ${[...hit.new_stdout].join(', ')}`);

  // 3. generateExam(20) must unlock light graph tasks (DFS/BFS/AdjMatrix/Design) alongside Dijkstra & Kruskal
  let sawLightGraph = false;
  let sawDijkstra = false;
  let sawKruskal = false;
  let sawBitChain = false;
  for (let s = 1; s <= 10; s++) {
    const exam = QUIZZES.generateExam(20, 40000 + s);
    exam.forEach((q) => {
      if (q.id.includes('graph_dfs') || q.id.includes('graph_bfs') || q.id.includes('adj_matrix') || q.id.includes('design_') || q.id.includes('kruskal_max_st') || q.id.includes('graph_tree_char')) sawLightGraph = true;
      if (q.id.includes('dijkstra')) sawDijkstra = true;
      if (q.id.includes('kruskal_mst') || q.id.includes('kruskal_order') || q.id.includes('kruskal_edge_seq') || q.id.includes('kruskal_rej')) sawKruskal = true;
      if (q.id.includes('bit_chain')) sawBitChain = true;
    });
  }
  assert.ok(sawLightGraph, 'exam(20) must include DFS/BFS/AdjMatrix/Design');
  assert.ok(sawDijkstra, 'exam(20) must include Dijkstra');
  assert.ok(sawKruskal, 'exam(20) must include Kruskal');
  assert.ok(sawBitChain, 'exam(20) must include 3-stage Bit-Chain');

  // 4. Privacy guard: no local drive paths or personal names leaked into public repo data/js files
  const rootDir = path.join(__dirname, '..');
  const checkFiles = [
    'data/quizzes.js',
    'data/cheatsheet.js',
    'data/syllabus.js',
    'data/playlist.js',
    'js/trainer.js',
    'js/algos.js'
  ];
  checkFiles.forEach((rel) => {
    const txt = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.ok(!/[A-Z]:\\(?:Users|Meine Ablage|Dev)/i.test(txt), `local path leaked in ${rel}`);
  });
});

test('New exam-gap generators (BST delete, Selection/Bubble/String sort, 4-Bit add, lValue, 2D matrix, List delete/insertBefore, FileIO/qsort) & 30-seed 90-pt calibration', () => {
  const seen = {
    bst_delete: 0,
    sel_sort: 0,
    bub_sort: 0,
    str_sort_ptr: 0,
    add4bit: 0,
    lvalue_assign: 0,
    matrix_2d_ptr: 0,
    list_del_ins: 0,
    fileio_qsort: 0
  };

  for (let i = 0; i < 160; i++) {
    const qSort = QUIZZES.generateQuestion('quicksort', 50000 + i);
    if (qSort.id.includes('sel_sort')) seen.sel_sort++;
    if (qSort.id.includes('bub_sort')) seen.bub_sort++;
    if (qSort.id.includes('str_sort_ptr')) seen.str_sort_ptr++;

    const qBits = QUIZZES.generateQuestion('bits_control', 51000 + i);
    if (qBits.id.includes('add4bit')) seen.add4bit++;
    if (qBits.id.includes('lvalue_assign')) seen.lvalue_assign++;

    const qTree = QUIZZES.generateQuestion('trees_linear', 52000 + i);
    if (qTree.id.includes('bst_delete')) seen.bst_delete++;

    const qOut = QUIZZES.generateQuestion('code_output', 53000 + i);
    if (qOut.id.includes('matrix_2d_ptr')) seen.matrix_2d_ptr++;

    const qCode = QUIZZES.generateQuestion('c_coding', 54000 + i);
    if (qCode.id.includes('list_del_ins')) seen.list_del_ins++;
    if (qCode.id.includes('fileio_qsort')) seen.fileio_qsort++;
  }

  Object.keys(seen).forEach((k) => {
    assert.ok(seen[k] >= 3, `expected >= 3 hits for new generator ${k}, got ${seen[k]}`);
  });

  // 30-seed 90-pt exam calibration test: every seed in [86, 94], Teil 2 = 30 P., average in [88, 92]
  let sumTotal = 0;
  for (let s = 1; s <= 30; s++) {
    const exam = QUIZZES.generateExam(20, 60000 + s * 37);
    assert.equal(exam.length, 20);
    let t1 = 0;
    let t2 = 0;
    exam.forEach((q) => {
      assertValidQuestionShape(q);
      assertNoSpoilerPlaceholder(q, `calib/${s}/${q.id}`);
      if (q.categoryId === 'c_coding') t2 += q.points;
      else t1 += q.points;
    });
    const tot = t1 + t2;
    sumTotal += tot;
    assert.equal(t2, 30, `seed ${s}: Teil 2 should be 30 P., got ${t2}`);
    assert.ok(tot >= 86 && tot <= 94, `seed ${s}: totalPoints=${tot} outside [86, 94]`);
  }
  const avg = sumTotal / 30;
  assert.ok(avg >= 88 && avg <= 92, `average totalPoints=${avg.toFixed(2)} outside [88, 92]`);
});

test('Regression: leading + on numeric sequence tokens accepted without breaking RAII +A/-A, and multi-gap markers are top-to-bottom', () => {
  // Leading + on numeric tokens (e.g. two's complement / C integer output)
  const seqQ = { type: 'sequence', expected: '1 1', acceptedFormats: [] };
  assert.equal(QUIZZES.checkAnswer(seqQ, '+1 1').correct, true);
  assert.equal(QUIZZES.checkAnswer(seqQ, '+1, +1').correct, true);
  assert.equal(QUIZZES.checkAnswer(seqQ, '-1 1').correct, false);

  // Non-numeric signed tokens (e.g. C++ RAII ctor/dtor trace) must stay strictly sign-sensitive
  const raiiQ = { type: 'sequence', expected: '+A+B-B+C-C-A', acceptedFormats: ['+A +B -B +C -C -A'] };
  assert.equal(QUIZZES.checkAnswer(raiiQ, '+A +B -B +C -C -A').correct, true);
  assert.equal(QUIZZES.checkAnswer(raiiQ, 'A B -B C -C -A').correct, false);

  // Every multi-gap c_coding question must display /* LÜCKE 1 */, /* LÜCKE 2 */, ... in ascending source order
  let sawInsertBefore = false;
  for (let i = 0; i < 120; i++) {
    const q = QUIZZES.generateQuestion('c_coding', 70000 + i);
    if (!Array.isArray(q.gaps) || q.gaps.length < 2 || !q.code) continue;
    if (q.title.includes('insertBefore')) sawInsertBefore = true;
    const markers = [...q.code.matchAll(/\/\*\s*LÜCKE\s+(\d+)\s*\*\//g)].map((m) => Number(m[1]));
    if (markers.length > 0) {
      const expectedOrder = q.gaps.map((_, idx) => idx + 1);
      assert.deepEqual(markers, expectedOrder, `${q.id} (${q.title}) markers out of order: ${markers.join(',')}`);
    }
  }
  assert.ok(sawInsertBefore, 'must verify insertBefore gap ordering');
});
