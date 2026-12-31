'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2'
};

function findChromiumBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean);

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.join(ROOT, rel);
      fs.readFile(full, (err, data) => {
        if (err) {
          res.writeHead(404);
          return res.end('Not found');
        }
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(full)] || 'application/octet-stream'
        });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

function launchChrome(binary, userDataDir) {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      binary,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-extensions',
        '--remote-debugging-port=0',
        '--user-data-dir=' + userDataDir,
        'about:blank'
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );
    let buf = '';
    const timer = setTimeout(
      () => reject(new Error('Chromium startup timeout: ' + buf)),
      15000
    );
    proc.stderr.on('data', (chunk) => {
      buf += chunk.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve({ proc, wsUrl: m[1] });
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error('Chromium exited early (' + code + '): ' + buf));
    });
  });
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.exceptions = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const details = msg.params && msg.params.exceptionDetails;
        this.exceptions.push(
          details && details.exception && details.exception.description
            ? details.exception.description
            : JSON.stringify(details)
        );
      }
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evalJs(expr) {
    const res = await this.send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: true
    });
    if (res.exceptionDetails) {
      throw new Error(JSON.stringify(res.exceptionDetails));
    }
    return res.result ? res.result.value : undefined;
  }
}

async function connectTarget(browserWsUrl) {
  const port = new URL(browserWsUrl).port;
  const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res);
    ws.addEventListener('error', rej);
  });
  return new CDP(ws);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const AUDIT_FN = `(() => {
  const vw = window.innerWidth;
  const docSW = document.documentElement.scrollWidth;
  const bodySW = document.body.scrollWidth;
  const SCROLLABLE = '.table-wrap, .code-block, .quiz-code, .svg-stage, .course-code-block, .code-compare-pre';
  const overflows = [];
  const clipped = [];
  const svgOverlaps = [];

  function desc(el) {
    const tag = el.tagName.toLowerCase();
    const id = el.id ? '#' + el.id : '';
    const cls = typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\\s+/).slice(0, 3).join('.')
      : '';
    return tag + id + cls;
  }

  function insideScrollable(el) {
    let p = el.parentElement;
    while (p && p !== document.body) {
      if (p.matches && p.matches(SCROLLABLE)) return true;
      const cs = getComputedStyle(p);
      if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') return true;
      p = p.parentElement;
    }
    return false;
  }

  const root = document.querySelector('dialog[open]') || document.querySelector('.view.is-active') || document.body;
  const all = [document.querySelector('.topbar'), document.querySelector('.main-canvas'), root, ...root.querySelectorAll('*')].filter(Boolean);
  const seen = new Set();

  for (const el of all) {
    if (seen.has(el)) continue;
    seen.add(el);
    if (el.closest('[hidden]')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;

    if (!insideScrollable(el)) {
      if (r.right > vw + 1.5 || r.left < -1.5) {
        overflows.push({
          el: desc(el),
          left: Math.round(r.left),
          right: Math.round(r.right),
          overflowPx: Math.round(Math.max(r.right - vw, -r.left)),
          text: (el.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 45)
        });
      }
    }

    if (
      el.scrollWidth > el.clientWidth + 2 &&
      cs.overflowX !== 'auto' &&
      cs.overflowX !== 'scroll' &&
      !el.matches('input, textarea, select, svg, svg *, .sr-only, .topbar-title, .tab-label, .course-ep-title, .rail-item-label')
    ) {
      if (!insideScrollable(el) && r.width <= vw + 2) {
        clipped.push({
          el: desc(el),
          clientW: el.clientWidth,
          scrollW: el.scrollWidth,
          diff: el.scrollWidth - el.clientWidth,
          text: (el.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 45)
        });
      }
    }
  }

  for (const svg of root.querySelectorAll('svg')) {
    const dashedCircles = [...svg.querySelectorAll('circle[stroke-dasharray]')];
    const metas = [...svg.querySelectorAll('text.svg-node-meta')];
    for (const c of dashedCircles) {
      const cr = c.getBoundingClientRect();
      for (const t of metas) {
        const tr = t.getBoundingClientRect();
        const interX = Math.min(cr.right, tr.right) - Math.max(cr.left, tr.left);
        const interY = Math.min(cr.bottom, tr.bottom) - Math.max(cr.top, tr.top);
        if (interX > 0 && interY > 0) {
          svgOverlaps.push({
            text: t.textContent,
            overlapY: Number(interY.toFixed(1))
          });
        }
      }
    }
  }

  let bottomCoveredPx = 0;
  const tabBar = document.querySelector('#mobile-tab-bar');
  if (tabBar && getComputedStyle(tabBar).display !== 'none' && !document.querySelector('dialog[open]')) {
    window.scrollTo(0, document.documentElement.scrollHeight);
    const tb = tabBar.getBoundingClientRect();
    const lastKids = [...root.querySelectorAll('.sheet, .lab-stage, .code-panel, .quiz-panel, .callout-trap, .trap-item, .exam-sidebar, .ios-list, .triage-strip')].filter((e) => {
      const rr = e.getBoundingClientRect();
      return rr.height > 0 && rr.width > 0;
    });
    const maxBottom = lastKids.reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0);
    if (maxBottom > tb.top - 4) bottomCoveredPx = Math.round(maxBottom - tb.top);
    window.scrollTo(0, 0);
  }

  return {
    vw,
    docSW,
    bodySW,
    overflows: overflows.slice(0, 8),
    clipped: clipped.slice(0, 8),
    svgOverlaps,
    bottomCoveredPx
  };
})()`;

const VIEWPORTS = [
  { name: 'iPhone SE (375x667)', width: 375, height: 667, dpr: 2, mobile: true },
  { name: 'iPhone 15 (390x844)', width: 390, height: 844, dpr: 3, mobile: true },
  { name: 'Desktop (1280x800)', width: 1280, height: 800, dpr: 1, mobile: false }
];

function navClick(view, mobile) {
  const container = mobile ? '#mobile-tab-bar' : '#app-rail';
  return `document.querySelector('${container} [data-view=${view}]').click()`;
}

function syncBtnClick(mobile) {
  return mobile
    ? "document.querySelector('#sync-top-btn')?.click()"
    : "document.querySelector('#sync-open-btn')?.click()";
}

test('Mobile & desktop layout audit: zero horizontal overflow, clipping, SVG overlap, or runtime errors across all screens', async (t) => {
  const binary = findChromiumBinary();
  if (!binary) {
    t.skip('No local Chrome/Edge binary found (set CHROME_PATH to run layout audit).');
    return;
  }

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ggi1-layout-test-'));
  const { server, port } = await startServer();
  let chromeProc = null;

  try {
    const { proc, wsUrl } = await launchChrome(binary, userDataDir);
    chromeProc = proc;
    const cdp = await connectTarget(wsUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: 'dark' }]
    });

    const failures = [];

    for (const vp of VIEWPORTS) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: vp.dpr,
        mobile: vp.mobile
      });
      await cdp.send('Page.navigate', { url: 'http://127.0.0.1:' + port + '/' });
      await sleep(350);
      await cdp.evalJs('localStorage.clear(); location.reload();');
      await sleep(450);

      async function checkScreen(label, actionJs) {
        if (actionJs) {
          await cdp.evalJs(actionJs);
          await sleep(160);
        }
        const r = await cdp.evalJs(AUDIT_FN);
        const issues = [];
        if (r.vw !== vp.width) {
          issues.push(`viewport zoomed out: innerWidth=${r.vw} (expected ${vp.width})`);
        }
        if (r.docSW > vp.width || r.bodySW > vp.width) {
          issues.push(`page overflow: docSW=${r.docSW}, bodySW=${r.bodySW} > ${vp.width}`);
        }
        if (r.overflows.length > 0) {
          issues.push(`overflowing elements: ${JSON.stringify(r.overflows)}`);
        }
        if (r.clipped.length > 0) {
          issues.push(`clipped elements: ${JSON.stringify(r.clipped)}`);
        }
        if (r.svgOverlaps.length > 0) {
          issues.push(`SVG label overlap: ${JSON.stringify(r.svgOverlaps)}`);
        }
        if (r.bottomCoveredPx > 0) {
          issues.push(`bottom content covered by tab bar by ${r.bottomCoveredPx}px`);
        }
        if (issues.length > 0) {
          failures.push(`[${vp.name}] ${label}: ${issues.join(' | ')}`);
        }
      }

      // 1. Overview
      await checkScreen('overview');

      // 2. Course
      await checkScreen('course:script', navClick('course', vp.mobile));
      await checkScreen('course:quiz', "document.querySelector('[data-action=course-subtab][data-tab=quiz]')?.click()");
      await checkScreen('course:notes', "document.querySelector('[data-action=course-subtab][data-tab=notes]')?.click()");

      // 3. Syllabus
      await checkScreen('syllabus:topics', navClick('syllabus', vp.mobile));
      await checkScreen('syllabus:topics+note', "document.querySelector('[data-action=topic-note-toggle]')?.click()");
      await checkScreen('syllabus:kgue', "document.querySelector('[data-action=syl-segment][data-seg=kgue]')?.click()");
      await checkScreen('syllabus:traps', "document.querySelector('[data-action=syl-segment][data-seg=reference]')?.click()");
      await checkScreen('syllabus:matrix', "document.querySelector('[data-action=ref-tab][data-tab=matrix]')?.click()");

      // 4. Algorithm Labs
      await checkScreen('lab:quicksort', navClick('lab', vp.mobile));
      await checkScreen('lab:quicksort+lomuto', "document.querySelector('[data-action=qs-toggle-lomuto]')?.click()");
      await checkScreen('lab:heapsort', "document.querySelector('[data-action=lab-tab][data-tab=heapsort]')?.click()");
      await checkScreen('lab:avl:months', "document.querySelector('[data-action=lab-tab][data-tab=avl]')?.click()");
      await checkScreen('lab:avl:bst_delete', "document.querySelector('[data-action=avl-mode][data-mode=bst]')?.click()");
      await checkScreen('lab:graph:dijkstra', "document.querySelector('[data-action=lab-tab][data-tab=graph]')?.click()");
      await checkScreen('lab:graph:dfs', "document.querySelector('[data-action=graph-algo][data-algo=dfs]')?.click()");
      await checkScreen('lab:graph:bfs', "document.querySelector('[data-action=graph-algo][data-algo=bfs]')?.click()");
      await checkScreen('lab:graph:kruskal', "document.querySelector('[data-action=graph-algo][data-algo=kruskal]')?.click()");
      await checkScreen('lab:bits_ring', "document.querySelector('[data-action=lab-tab][data-tab=bits_ring]')?.click()");

      // 5. Trainer
      await checkScreen('trainer:drill', navClick('trainer', vp.mobile));
      await checkScreen(
        'trainer:code_output',
        "(() => { const el = document.querySelector('[data-action=drill-cat][data-cat=code_output]'); if (el) el.click(); })()"
      );
      await checkScreen(
        'trainer:c_coding_gaps',
        "(() => { const el = document.querySelector('[data-action=drill-cat][data-cat=c_coding]'); if (el) el.click(); })()"
      );
      await checkScreen(
        'trainer:c_coding_free',
        "document.querySelector('[data-action=drill-coding-mode][data-mode=free]')?.click()"
      );
      await checkScreen('trainer:mistakes', "document.querySelector('[data-action=trainer-mode][data-mode=mistakes]')?.click()");
      await checkScreen('trainer:exam_intro', "document.querySelector('[data-action=trainer-mode][data-mode=exam]')?.click()");
      await checkScreen('trainer:exam_active', "document.querySelector('[data-action=exam-start]')?.click()");

      // 6. Sync Modal
      await checkScreen('modal:sync', syncBtnClick(vp.mobile));
      await cdp.evalJs("document.querySelector('#sync-close-btn')?.click()");
    }

    assert.equal(
      cdp.exceptions.length,
      0,
      'Uncaught runtime exceptions during audit:\n' + cdp.exceptions.join('\n')
    );
    assert.equal(
      failures.length,
      0,
      'Layout audit failures:\n' + failures.join('\n')
    );
  } finally {
    if (chromeProc) chromeProc.kill();
    server.close();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch (_err) {
      // ignore temp cleanup errors on Windows
    }
  }
});
