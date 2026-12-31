(function (global) {
  'use strict';

  const CONFIG_KEY = 'ggi1_gist_cfg';
  const GIST_FILENAME = 'ggi1_sync.json';
  const API_BASE = 'https://api.github.com/gists';
  const AUTO_PUSH_DELAY_MS = 2000;
  const VISIBILITY_COOLDOWN_MS = 30000;

  let autoPushTimer = null;
  let syncInFlight = null;
  let dirtySeq = 0;
  let configEpoch = 0;
  let autoSyncInitialized = false;
  let lastAutoSyncAt = 0;
  const listeners = new Set();

  function defaultConfig() {
    return {
      token: '',
      gistId: '',
      autoSync: false,
      pendingPush: false,
      lastSyncAt: null,
      lastStatus: 'idle',
      lastError: ''
    };
  }

  function hasStorage() {
    if (global.GGI1 && global.GGI1.UI && typeof global.GGI1.UI.hasStorage === 'function') {
      return global.GGI1.UI.hasStorage();
    }
    try {
      return typeof global.localStorage !== 'undefined' && global.localStorage !== null;
    } catch (_e) {
      return false;
    }
  }

  function extractGistId(input) {
    const clean = String(input || '').trim();
    if (!clean) return '';
    const match = clean.match(/([a-f0-9]{16,64})(?:[/?#]|$)/i);
    if (clean.includes('github.com') && match) {
      return match[1];
    }
    return clean.replace(/^\/+|\/+$/g, '');
  }

  function loadConfig() {
    const base = defaultConfig();
    if (!hasStorage()) return base;
    try {
      const raw = global.localStorage.getItem(CONFIG_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      return {
        token: typeof parsed.token === 'string' ? parsed.token.trim() : '',
        gistId: extractGistId(parsed.gistId),
        autoSync: Boolean(parsed.autoSync),
        pendingPush: Boolean(parsed.pendingPush),
        lastSyncAt: typeof parsed.lastSyncAt === 'string' ? parsed.lastSyncAt : null,
        lastStatus: typeof parsed.lastStatus === 'string' ? parsed.lastStatus : 'idle',
        lastError: typeof parsed.lastError === 'string' ? parsed.lastError : ''
      };
    } catch (_e) {
      return base;
    }
  }

  function writeConfig(cfg) {
    if (!hasStorage()) return;
    try {
      global.localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
    } catch (_e) {
      // Ignore storage failures in restricted contexts.
    }
  }

  function notify(statusOverride) {
    const cfg = loadConfig();
    let effectiveStatus = statusOverride;
    if (!effectiveStatus) {
      if (cfg.pendingPush && cfg.lastStatus !== 'error') {
        effectiveStatus = 'pending';
      } else if (cfg.token || cfg.gistId) {
        effectiveStatus = cfg.lastStatus;
      } else {
        effectiveStatus = 'idle';
      }
    }
    const payload = {
      configured: Boolean(cfg.token),
      canPull: Boolean(cfg.gistId),
      gistId: cfg.gistId,
      autoSync: cfg.autoSync,
      pendingPush: Boolean(cfg.pendingPush),
      lastSyncAt: cfg.lastSyncAt,
      status: effectiveStatus,
      error: cfg.lastError
    };
    listeners.forEach((fn) => {
      try {
        fn(payload);
      } catch (_err) {
        // Keep listener notifications isolated.
      }
    });
  }

  function buildHeaders(token) {
    const headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
    if (token) {
      headers.Authorization = 'Bearer ' + token;
    }
    return headers;
  }

  function mapHttpError(status, actionLabel) {
    if (status === 401) {
      return 'GitHub-Authentifizierung fehlgeschlagen (401). Token prüfen oder erneuern.';
    }
    if (status === 403) {
      return 'Zugriff verweigert (403). Token benötigt den Scope „gist“ (oder Rate-Limit erreicht).';
    }
    if (status === 404) {
      return 'Gist nicht gefunden (404). Bitte Gist-ID prüfen oder leer lassen, um ein neues Gist zu erstellen.';
    }
    if (status === 422) {
      return 'GitHub hat die Anfrage abgewiesen (422). Bitte Gist-ID und Token prüfen.';
    }
    return actionLabel + ' fehlgeschlagen (HTTP ' + status + ').';
  }

  function updateSyncMeta(patch, statusOverride, expectedEpoch) {
    if (expectedEpoch !== undefined && expectedEpoch !== configEpoch) {
      return loadConfig();
    }
    const cfg = loadConfig();
    const next = Object.assign({}, cfg, patch);
    writeConfig(next);
    notify(statusOverride || next.lastStatus);
    return next;
  }

  /* =========================================================================
   * Canonical State Comparison (ignoring device-local settings.theme)
   * ========================================================================= */

  function canonicalize(val) {
    if (val === null || typeof val !== 'object') return val;
    if (Array.isArray(val)) return val.map(canonicalize);
    const out = {};
    Object.keys(val).sort().forEach((k) => {
      out[k] = canonicalize(val[k]);
    });
    return out;
  }

  function syncSignature(stateObj) {
    if (!stateObj || typeof stateObj !== 'object') return '';
    const copy = JSON.parse(JSON.stringify(stateObj));
    if (copy.settings && typeof copy.settings === 'object') {
      delete copy.settings.theme;
    }
    return JSON.stringify(canonicalize(copy));
  }

  /* =========================================================================
   * Low-Level GitHub Gist Transport Helpers
   * ========================================================================= */

  async function fetchRemoteGistJson(cfg) {
    let response;
    try {
      response = await fetch(API_BASE + '/' + encodeURIComponent(cfg.gistId), {
        method: 'GET',
        headers: buildHeaders(cfg.token)
      });
    } catch (_netErr) {
      const err = new Error('Netzwerkfehler beim Abrufen. Bitte Internetverbindung prüfen.');
      err.isNetwork = true;
      throw err;
    }

    if (!response.ok) {
      throw new Error(mapHttpError(response.status, 'Abruf'));
    }

    const data = await response.json();
    const file = data && data.files ? data.files[GIST_FILENAME] : null;
    if (!file) {
      const err = new Error('Datei „' + GIST_FILENAME + '“ wurde in diesem Gist nicht gefunden.');
      err.missingFile = true;
      throw err;
    }

    let rawContent = file.content || '';
    if (file.truncated && file.raw_url) {
      let rawRes;
      try {
        rawRes = await fetch(file.raw_url);
      } catch (_netErr) {
        const err = new Error('Netzwerkfehler beim Laden der vollständigen Gist-Datei.');
        err.isNetwork = true;
        throw err;
      }
      if (!rawRes.ok) {
        throw new Error('Vollständige Gist-Datei konnte nicht geladen werden (HTTP ' + rawRes.status + ').');
      }
      rawContent = await rawRes.text();
    }

    try {
      return JSON.parse(rawContent);
    } catch (_parseErr) {
      throw new Error('Synchronisierte Gist-Datei enthält ungültiges JSON.');
    }
  }

  async function uploadToGist(cfg, content) {
    const isCreate = !cfg.gistId;
    const url = isCreate ? API_BASE : API_BASE + '/' + encodeURIComponent(cfg.gistId);
    const method = isCreate ? 'POST' : 'PATCH';
    const payload = isCreate
      ? {
          description: 'GGI 1 Lern- und Klausurtrainer Sync',
          public: false,
          files: { [GIST_FILENAME]: { content } }
        }
      : {
          files: { [GIST_FILENAME]: { content } }
        };

    let response;
    try {
      response = await fetch(url, {
        method,
        headers: Object.assign({ 'Content-Type': 'application/json' }, buildHeaders(cfg.token)),
        body: JSON.stringify(payload)
      });
    } catch (_netErr) {
      const err = new Error('Netzwerkfehler beim Hochladen. Offline-Modus aktiv, Änderungen warten auf Verbindung.');
      err.isNetwork = true;
      throw err;
    }

    if (!response.ok) {
      throw new Error(mapHttpError(response.status, 'Upload'));
    }

    const data = await response.json();
    const gistId = data && data.id ? String(data.id) : cfg.gistId;
    return { gistId, created: isCreate };
  }

  /* =========================================================================
   * URL-Safe Base64 & 1-Click Device Pairing
   * ========================================================================= */

  function utf8ToBytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    if (typeof Buffer !== 'undefined') {
      return Uint8Array.from(Buffer.from(str, 'utf8'));
    }
    const enc = unescape(encodeURIComponent(str));
    const out = new Uint8Array(enc.length);
    for (let i = 0; i < enc.length; i++) out[i] = enc.charCodeAt(i);
    return out;
  }

  function bytesToUtf8(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder().decode(bytes);
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(bytes).toString('utf8');
    }
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(bin));
  }

  function toBase64Url(str) {
    const bytes = utf8ToBytes(str);
    let b64;
    if (typeof Buffer !== 'undefined' && typeof global.btoa !== 'function') {
      b64 = Buffer.from(bytes).toString('base64');
    } else {
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      b64 = global.btoa(bin);
    }
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(b64url) {
    const norm = String(b64url || '').replace(/-/g, '+').replace(/_/g, '/');
    const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
    const b64 = norm + pad;
    let bytes;
    if (typeof Buffer !== 'undefined' && typeof global.atob !== 'function') {
      bytes = Uint8Array.from(Buffer.from(b64, 'base64'));
    } else {
      const bin = global.atob(b64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    }
    return bytesToUtf8(bytes);
  }

  /* =========================================================================
   * 100% Local ISO/IEC 18004 Byte-Mode QR Code Generator (ECC-L, Versions 1..10)
   * ========================================================================= */

  // [version, ecPerBlock, [[blockCount, dataCodewords], ...], alignmentCenters]
  const QR_SPEC_L = [
    null,
    { ec: 7,  groups: [[1, 19]],          align: [] },
    { ec: 10, groups: [[1, 34]],          align: [6, 18] },
    { ec: 15, groups: [[1, 55]],          align: [6, 22] },
    { ec: 20, groups: [[1, 80]],          align: [6, 26] },
    { ec: 26, groups: [[1, 108]],         align: [6, 30] },
    { ec: 18, groups: [[2, 68]],          align: [6, 34] },
    { ec: 20, groups: [[2, 78]],          align: [6, 22, 38] },
    { ec: 24, groups: [[2, 97]],          align: [6, 24, 42] },
    { ec: 30, groups: [[2, 116]],         align: [6, 26, 46] },
    { ec: 18, groups: [[2, 68], [2, 69]], align: [6, 28, 50] }
  ];

  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGalois() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(ecCount) {
    let poly = [1];
    for (let i = 0; i < ecCount; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(dataBytes, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const rem = new Uint8Array(ecCount);
    for (let i = 0; i < dataBytes.length; i++) {
      const factor = dataBytes[i] ^ rem[0];
      for (let j = 0; j < ecCount - 1; j++) {
        rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
      }
      rem[ecCount - 1] = gfMul(gen[ecCount], factor);
    }
    return rem;
  }

  function chooseQrVersion(byteLen) {
    for (let v = 1; v < QR_SPEC_L.length; v++) {
      const spec = QR_SPEC_L[v];
      let totalData = 0;
      for (let g = 0; g < spec.groups.length; g++) {
        totalData += spec.groups[g][0] * spec.groups[g][1];
      }
      const countBits = v <= 9 ? 8 : 16;
      const neededBits = 4 + countBits + byteLen * 8;
      if (neededBits <= totalData * 8) {
        return { version: v, totalData, spec };
      }
    }
    throw new Error('QR-Inhalt ist zu lang (maximal ~271 Bytes für Version 10 ECC-L).');
  }

  function buildQrCodewords(bytes, version, totalData, spec) {
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    };

    // Byte mode (0100) + char count + payload bytes
    pushBits(0b0100, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (let i = 0; i < bytes.length; i++) {
      pushBits(bytes[i], 8);
    }

    const totalBits = totalData * 8;
    const termLen = Math.min(4, totalBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataBytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataBytes.push(b);
    }

    const pads = [0xec, 0x11];
    let padIdx = 0;
    while (dataBytes.length < totalData) {
      dataBytes.push(pads[padIdx & 1]);
      padIdx++;
    }

    // Split into RS blocks & interleave
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    let maxDataLen = 0;

    for (let g = 0; g < spec.groups.length; g++) {
      const count = spec.groups[g][0];
      const len = spec.groups[g][1];
      if (len > maxDataLen) maxDataLen = len;
      for (let b = 0; b < count; b++) {
        const slice = dataBytes.slice(offset, offset + len);
        offset += len;
        dataBlocks.push(slice);
        ecBlocks.push(rsRemainder(slice, spec.ec));
      }
    }

    const finalCodewords = [];
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) {
          finalCodewords.push(dataBlocks[b][i]);
        }
      }
    }
    for (let i = 0; i < spec.ec; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        finalCodewords.push(ecBlocks[b][i]);
      }
    }
    return finalCodewords;
  }

  function qrMaskBit(mask, r, c) {
    switch (mask) {
      case 0: return ((r + c) & 1) === 0;
      case 1: return (r & 1) === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (((r >> 1) + Math.floor(c / 3)) & 1) === 0;
      case 5: return ((r * c) & 1) + ((r * c) % 3) === 0;
      case 6: return ((((r * c) & 1) + ((r * c) % 3)) & 1) === 0;
      case 7: return ((((r + c) & 1) + ((r * c) % 3)) & 1) === 0;
      default: return false;
    }
  }

  function writeFormatBits(grid, size, mask) {
    // ECC-L = 01 (1)
    const data = (1 << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) {
      rem = (rem << 1) ^ (((rem >>> 9) & 1) * 0x537);
    }
    const bits = ((data << 10) | rem) ^ 0x5412;

    const getBit = (i) => ((bits >>> i) & 1);
    for (let i = 0; i <= 5; i++) grid[8][i] = getBit(14 - i);
    grid[8][7] = getBit(8);
    grid[8][8] = getBit(7);
    grid[7][8] = getBit(6);
    for (let i = 9; i < 15; i++) grid[14 - i][8] = getBit(14 - i);

    for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = getBit(i);
    for (let i = 8; i < 15; i++) grid[size - 15 + i][8] = getBit(i);
    grid[size - 8][8] = 1; // Dark module
  }

  function writeVersionBits(grid, size, version) {
    if (version < 7) return;
    let rem = version;
    for (let i = 0; i < 12; i++) {
      rem = (rem << 1) ^ (((rem >>> 11) & 1) * 0x1f25);
    }
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = (bits >>> i) & 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      grid[b][a] = bit;
      grid[a][b] = bit;
    }
  }

  function qrPenaltyScore(grid, size) {
    let penalty = 0;
    // Rule 1: 5+ same-color runs in rows & cols
    for (let r = 0; r < size; r++) {
      let runLen = 1;
      for (let c = 1; c < size; c++) {
        if (grid[r][c] === grid[r][c - 1]) {
          runLen++;
        } else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    for (let c = 0; c < size; c++) {
      let runLen = 1;
      for (let r = 1; r < size; r++) {
        if (grid[r][c] === grid[r - 1][c]) {
          runLen++;
        } else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    // Rule 2: 2x2 blocks of same color
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = grid[r][c];
        if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }
    // Rule 4: dark module balance
    let dark = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c]) dark++;
      }
    }
    const pct = (dark * 100) / (size * size);
    const k = Math.floor(Math.abs(pct - 50) / 5);
    penalty += k * 10;
    return penalty;
  }

  function encodeQrMatrix(text) {
    const bytes = utf8ToBytes(String(text || ''));
    const { version, totalData, spec } = chooseQrVersion(bytes.length);
    const size = 17 + 4 * version;
    const codewords = buildQrCodewords(bytes, version, totalData, spec);

    const baseGrid = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, val) => {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        baseGrid[r][c] = val ? 1 : 0;
        isFunc[r][c] = 1;
      }
    };

    const drawFinder = (top, left) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
          const dark = dist !== 2 && dist !== 4;
          setFunc(r, c, dark ? 1 : 0);
        }
      }
    };

    // Finder patterns + separators
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const dark = (i & 1) === 0 ? 1 : 0;
      setFunc(6, i, dark);
      setFunc(i, 6, dark);
    }

    // Alignment patterns
    const centers = spec.align;
    for (let i = 0; i < centers.length; i++) {
      for (let j = 0; j < centers.length; j++) {
        const cr = centers[i];
        const cc = centers[j];
        if (isFunc[cr][cc]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFunc(cr + dr, cc + dc, dist !== 1 ? 1 : 0);
          }
        }
      }
    }

    // Reserve format areas + dark module
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        setFunc(8, i, 0);
        setFunc(i, 8, 0);
      }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, 0);
      setFunc(size - 1 - i, 8, 0);
    }
    setFunc(size - 8, 8, 1);

    // Reserve version info areas for V7..V10
    if (version >= 7) {
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 3; j++) {
          setFunc(i, size - 11 + j, 0);
          setFunc(size - 11 + j, i, 0);
        }
      }
    }

    // Place data bits in zig-zag order
    let bitIdx = 0;
    const totalDataBits = codewords.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const upward = (((right + 1) & 2) === 0);
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (isFunc[r][c]) continue;
          let bit = 0;
          if (bitIdx < totalDataBits) {
            bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          baseGrid[r][c] = bit;
        }
      }
    }

    // Evaluate masks 0..7 and choose lowest penalty
    let bestGrid = null;
    let bestScore = Infinity;

    for (let mask = 0; mask < 8; mask++) {
      const candidate = baseGrid.map((row) => row.slice());
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && qrMaskBit(mask, r, c)) {
            candidate[r][c] ^= 1;
          }
        }
      }
      writeFormatBits(candidate, size, mask);
      writeVersionBits(candidate, size, version);
      const score = qrPenaltyScore(candidate, size);
      if (score < bestScore) {
        bestScore = score;
        bestGrid = candidate;
      }
    }

    return { size, grid: bestGrid, version };
  }

  function renderQrSvg(text) {
    const { size, grid } = encodeQrMatrix(text);
    const quiet = 4;
    const total = size + quiet * 2;
    const parts = [];

    for (let r = 0; r < size; r++) {
      let c = 0;
      while (c < size) {
        if (grid[r][c]) {
          const start = c;
          while (c < size && grid[r][c]) c++;
          const run = c - start;
          parts.push('M' + (start + quiet) + ',' + (r + quiet) + 'h' + run + 'v1h-' + run + 'z');
        } else {
          c++;
        }
      }
    }

    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      total +
      ' ' +
      total +
      '" shape-rendering="crispEdges" role="img" aria-label="QR-Code zur Geräte-Kopplung">' +
      '<rect width="' +
      total +
      '" height="' +
      total +
      '" fill="#FFFFFF"/>' +
      '<path d="' +
      parts.join('') +
      '" fill="#000000"/>' +
      '</svg>'
    );
  }

  /* =========================================================================
   * Public SYNC API
   * ========================================================================= */

  const SYNC = {
    CONFIG_KEY,
    GIST_FILENAME,

    getConfig() {
      return loadConfig();
    },

    subscribe(fn) {
      if (typeof fn !== 'function') return function () {};
      listeners.add(fn);
      return function unsubscribe() {
        listeners.delete(fn);
      };
    },

    saveConfig(cfg) {
      const current = loadConfig();
      const input = cfg || {};
      const next = {
        token: typeof input.token === 'string' ? input.token.trim() : current.token,
        gistId: input.gistId !== undefined ? extractGistId(input.gistId) : current.gistId,
        autoSync: input.autoSync !== undefined ? Boolean(input.autoSync) : current.autoSync,
        pendingPush: input.pendingPush !== undefined ? Boolean(input.pendingPush) : current.pendingPush,
        lastSyncAt: current.lastSyncAt,
        lastStatus: current.lastStatus,
        lastError: ''
      };
      writeConfig(next);
      notify();
      return next;
    },

    clearConfig() {
      configEpoch += 1;
      if (autoPushTimer) {
        clearTimeout(autoPushTimer);
        autoPushTimer = null;
      }
      if (hasStorage()) {
        try {
          global.localStorage.removeItem(CONFIG_KEY);
        } catch (_e) {
          // Ignore.
        }
      }
      notify('idle');
    },

    async pushNow() {
      if (autoPushTimer) {
        clearTimeout(autoPushTimer);
        autoPushTimer = null;
      }
      const epoch = configEpoch;
      const cfg = loadConfig();
      if (!cfg.token) {
        const msg = 'Kein GitHub-Token hinterlegt. Bitte Token mit Scope „gist“ speichern.';
        updateSyncMeta({ lastStatus: 'error', lastError: msg }, undefined, epoch);
        throw new Error(msg);
      }
      if (!global.GGI1 || !global.GGI1.STORE) {
        throw new Error('Lokaler Speicher (STORE) ist nicht verfügbar.');
      }

      const snapSeq = dirtySeq;
      const content = global.GGI1.STORE.exportJson();
      notify('syncing');

      let res;
      try {
        res = await uploadToGist(cfg, content);
      } catch (err) {
        const patch = {
          lastStatus: 'error',
          lastError: err.message || 'Upload fehlgeschlagen.'
        };
        if (err && err.isNetwork) {
          patch.pendingPush = true;
        }
        updateSyncMeta(patch, undefined, epoch);
        throw err;
      }

      if (epoch !== configEpoch) {
        return { ok: false, cancelled: true };
      }

      const now = new Date().toISOString();
      updateSyncMeta({
        gistId: res.gistId,
        pendingPush: dirtySeq !== snapSeq,
        lastSyncAt: now,
        lastStatus: 'ok',
        lastError: ''
      }, undefined, epoch);

      return {
        ok: true,
        gistId: res.gistId,
        created: res.created,
        updatedAt: now
      };
    },

    async pullNow() {
      const epoch = configEpoch;
      const cfg = loadConfig();
      if (!cfg.gistId) {
        const msg = 'Keine Gist-ID vorhanden. Bitte bestehende Gist-ID eintragen oder zuerst hochladen.';
        updateSyncMeta({ lastStatus: 'error', lastError: msg }, undefined, epoch);
        throw new Error(msg);
      }
      if (!global.GGI1 || !global.GGI1.STORE) {
        throw new Error('Lokaler Speicher (STORE) ist nicht verfügbar.');
      }

      notify('syncing');

      let parsed;
      try {
        parsed = await fetchRemoteGistJson(cfg);
      } catch (err) {
        updateSyncMeta({ lastStatus: 'error', lastError: err.message || 'Abruf fehlgeschlagen.' }, undefined, epoch);
        throw err;
      }

      if (epoch !== configEpoch) {
        return { ok: false, cancelled: true };
      }

      const mergeRes = global.GGI1.STORE.mergeState(parsed, { fromSync: true });
      const now = new Date().toISOString();
      updateSyncMeta({
        lastSyncAt: now,
        lastStatus: 'ok',
        lastError: ''
      }, undefined, epoch);

      return {
        ok: true,
        gistId: cfg.gistId,
        changed: mergeRes.changed,
        updatedAt: parsed.updatedAt || now
      };
    },

    async syncNow() {
      if (syncInFlight) {
        return syncInFlight;
      }

      if (autoPushTimer) {
        clearTimeout(autoPushTimer);
        autoPushTimer = null;
      }

      const epoch = configEpoch;
      const run = (async () => {
        const cfg = loadConfig();
        if (!cfg.token && !cfg.gistId) {
          const msg = 'Kein GitHub-Token und keine Gist-ID hinterlegt.';
          updateSyncMeta({ lastStatus: 'error', lastError: msg }, undefined, epoch);
          throw new Error(msg);
        }
        if (!global.GGI1 || !global.GGI1.STORE) {
          throw new Error('Lokaler Speicher (STORE) ist nicht verfügbar.');
        }

        // Case A: First upload (no gistId yet, token present) -> create private Gist
        if (!cfg.gistId) {
          const created = await SYNC.pushNow();
          if (created && created.cancelled) return created;
          return {
            ok: true,
            gistId: created.gistId,
            created: true,
            pulled: false,
            pushed: true,
            merged: false,
            updatedAt: created.updatedAt
          };
        }

        // Case B: Gist exists -> pull remote first, conflict-free merge, then PATCH only if needed
        notify('syncing');

        let remoteObj = null;
        let remoteMissingFile = false;
        try {
          remoteObj = await fetchRemoteGistJson(cfg);
        } catch (err) {
          if (err && err.missingFile && cfg.token) {
            remoteMissingFile = true;
          } else {
            const patch = {
              lastStatus: 'error',
              lastError: err.message || 'Sync fehlgeschlagen.'
            };
            if (err && err.isNetwork && cfg.token) {
              patch.pendingPush = true;
            }
            updateSyncMeta(patch, undefined, epoch);
            throw err;
          }
        }

        if (epoch !== configEpoch) {
          return { ok: false, cancelled: true };
        }

        let mergeRes = { changed: false, state: global.GGI1.STORE.getState() };
        if (remoteObj) {
          mergeRes = global.GGI1.STORE.mergeState(remoteObj, { fromSync: true });
        }

        const latestCfg = loadConfig();
        const remoteDiffers = remoteMissingFile || syncSignature(mergeRes.state) !== syncSignature(remoteObj);
        const shouldPush = Boolean(latestCfg.token) && (latestCfg.pendingPush || remoteDiffers);

        if (shouldPush) {
          const snapSeq = dirtySeq;
          const content = global.GGI1.STORE.exportJson();
          let upRes;
          try {
            upRes = await uploadToGist(latestCfg, content);
          } catch (err) {
            const patch = {
              lastStatus: 'error',
              lastError: err.message || 'Upload fehlgeschlagen.'
            };
            if (err && err.isNetwork) {
              patch.pendingPush = true;
            }
            updateSyncMeta(patch, undefined, epoch);
            throw err;
          }

          if (epoch !== configEpoch) {
            return { ok: false, cancelled: true };
          }

          const now = new Date().toISOString();
          updateSyncMeta({
            gistId: upRes.gistId,
            pendingPush: dirtySeq !== snapSeq,
            lastSyncAt: now,
            lastStatus: 'ok',
            lastError: ''
          }, undefined, epoch);
          lastAutoSyncAt = Date.now();
          return {
            ok: true,
            gistId: upRes.gistId,
            created: upRes.created,
            pulled: !remoteMissingFile,
            pushed: true,
            merged: mergeRes.changed,
            updatedAt: now
          };
        }

        const now = new Date().toISOString();
        updateSyncMeta({
          pendingPush: false,
          lastSyncAt: now,
          lastStatus: 'ok',
          lastError: ''
        }, undefined, epoch);
        lastAutoSyncAt = Date.now();
        return {
          ok: true,
          gistId: latestCfg.gistId,
          created: false,
          pulled: true,
          pushed: false,
          merged: mergeRes.changed,
          updatedAt: now
        };
      })();

      syncInFlight = run;
      try {
        return await run;
      } finally {
        if (syncInFlight === run) {
          syncInFlight = null;
          if (epoch === configEpoch && !autoPushTimer) {
            const afterCfg = loadConfig();
            if (afterCfg.pendingPush && afterCfg.autoSync && afterCfg.token && afterCfg.lastStatus !== 'error') {
              SYNC.scheduleAutoPush();
            }
          }
        }
      }
    },

    scheduleAutoPush() {
      const cfg = loadConfig();
      if (!cfg.autoSync || !cfg.token) return;
      dirtySeq += 1;
      if (!cfg.pendingPush) {
        writeConfig(Object.assign({}, cfg, { pendingPush: true }));
        notify(syncInFlight ? 'syncing' : 'pending');
      }
      if (autoPushTimer) {
        clearTimeout(autoPushTimer);
      }
      autoPushTimer = setTimeout(() => {
        autoPushTimer = null;
        SYNC.syncNow().catch(() => {
          // Status & error are recorded via updateSyncMeta; avoid unhandled rejection.
        });
      }, AUTO_PUSH_DELAY_MS);
    },

    initAutoSync() {
      const triggerIfEligible = (forcePendingOnly) => {
        const cfg = loadConfig();
        if (cfg.token && (cfg.pendingPush || (!forcePendingOnly && cfg.autoSync))) {
          lastAutoSyncAt = Date.now();
          SYNC.syncNow().catch(() => {});
        } else if (!forcePendingOnly && cfg.autoSync && cfg.gistId) {
          lastAutoSyncAt = Date.now();
          SYNC.pullNow().catch(() => {});
        }
      };

      // Startup sync check
      const startCfg = loadConfig();
      if (startCfg.autoSync && (startCfg.token || startCfg.gistId)) {
        triggerIfEligible(false);
      } else if (startCfg.pendingPush && startCfg.token) {
        triggerIfEligible(true);
      }

      if (autoSyncInitialized) return;
      autoSyncInitialized = true;

      if (typeof global.document !== 'undefined' && typeof global.document.addEventListener === 'function') {
        global.document.addEventListener('visibilitychange', () => {
          if (global.document.visibilityState !== 'visible') return;
          if (Date.now() - lastAutoSyncAt < VISIBILITY_COOLDOWN_MS) return;
          triggerIfEligible(false);
        });
      }

      if (typeof global.addEventListener === 'function') {
        global.addEventListener('online', () => {
          const cfg = loadConfig();
          if ((cfg.pendingPush && cfg.token) || (cfg.autoSync && (cfg.token || cfg.gistId))) {
            triggerIfEligible(false);
          }
        });
      }
    },

    buildPairingLink() {
      const cfg = loadConfig();
      if (!cfg.token || !cfg.gistId) {
        throw new Error('Für die Geräte-Kopplung müssen Token und Gist-ID vorhanden sein.');
      }
      const b64 = toBase64Url(JSON.stringify({ t: cfg.token, g: cfg.gistId }));
      const loc = global.location;
      if (!loc) {
        return '#pair=' + b64;
      }
      const base =
        loc.origin && loc.origin !== 'null'
          ? loc.origin + (loc.pathname || '/')
          : String(loc.href || '').split('#')[0].split('?')[0];
      return base + '#pair=' + b64;
    },

    consumePairingHash() {
      const loc = global.location;
      if (!loc || typeof loc.hash !== 'string') {
        return { paired: false };
      }
      const match = loc.hash.match(/^#pair=([A-Za-z0-9_-]+)$/);
      if (!match) {
        return { paired: false };
      }

      // Immediately strip token from URL hash before parsing or returning
      try {
        if (global.history && typeof global.history.replaceState === 'function') {
          global.history.replaceState(null, '', (loc.pathname || '') + (loc.search || ''));
        } else {
          loc.hash = '';
        }
      } catch (_e) {
        try {
          loc.hash = '';
        } catch (_e2) {
          // Ignore in restricted environments.
        }
      }

      let parsed;
      try {
        parsed = JSON.parse(fromBase64Url(match[1]));
      } catch (_err) {
        return { paired: false, error: 'Kopplungs-Link konnte nicht dekodiert werden.' };
      }

      const token = parsed && typeof parsed.t === 'string' ? parsed.t.trim() : '';
      const gistId = parsed && typeof parsed.g === 'string' ? extractGistId(parsed.g) : '';
      if (!token || !gistId || gistId.length < 8) {
        return { paired: false, error: 'Kopplungs-Link enthält ungültige Zugangsdaten.' };
      }

      SYNC.saveConfig({
        token,
        gistId,
        autoSync: true,
        pendingPush: false
      });

      return { paired: true, gistId };
    },

    renderQrSvg
  };

  global.GGI1 = global.GGI1 || {};
  global.GGI1.SYNC = SYNC;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SYNC;
  }
})(typeof window !== 'undefined' ? window : globalThis);
