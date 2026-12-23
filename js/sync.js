(function (global) {
  'use strict';

  const CONFIG_KEY = 'ggi1_gist_cfg';
  const GIST_FILENAME = 'ggi1_sync.json';
  const API_BASE = 'https://api.github.com/gists';
  const AUTO_PUSH_DELAY_MS = 2000;

  let autoPushTimer = null;
  const listeners = new Set();

  function defaultConfig() {
    return {
      token: '',
      gistId: '',
      autoSync: false,
      lastSyncAt: null,
      lastStatus: 'idle',
      lastError: ''
    };
  }

  function hasStorage() {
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
    const payload = {
      configured: Boolean(cfg.token),
      canPull: Boolean(cfg.gistId),
      gistId: cfg.gistId,
      autoSync: cfg.autoSync,
      lastSyncAt: cfg.lastSyncAt,
      status: statusOverride || (cfg.token || cfg.gistId ? cfg.lastStatus : 'idle'),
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

  function updateSyncMeta(patch) {
    const cfg = loadConfig();
    const next = Object.assign({}, cfg, patch);
    writeConfig(next);
    notify(next.lastStatus);
    return next;
  }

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
        lastSyncAt: current.lastSyncAt,
        lastStatus: current.lastStatus,
        lastError: ''
      };
      writeConfig(next);
      notify();
      return next;
    },

    clearConfig() {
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

    isConfigured() {
      const cfg = loadConfig();
      return Boolean(cfg.token);
    },

    async pushNow() {
      const cfg = loadConfig();
      if (!cfg.token) {
        const msg = 'Kein GitHub-Token hinterlegt. Bitte Token mit Scope „gist“ speichern.';
        updateSyncMeta({ lastStatus: 'error', lastError: msg });
        throw new Error(msg);
      }
      if (!global.GGI1 || !global.GGI1.STORE) {
        throw new Error('Lokaler Speicher (STORE) ist nicht verfügbar.');
      }

      const content = global.GGI1.STORE.exportJson();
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

      notify('syncing');

      let response;
      try {
        response = await fetch(url, {
          method,
          headers: Object.assign({ 'Content-Type': 'application/json' }, buildHeaders(cfg.token)),
          body: JSON.stringify(payload)
        });
      } catch (_netErr) {
        const msg = 'Netzwerkfehler beim Hochladen. Offline-Modus aktiv, Daten bleiben lokal gespeichert.';
        updateSyncMeta({ lastStatus: 'error', lastError: msg });
        throw new Error(msg);
      }

      if (!response.ok) {
        const msg = mapHttpError(response.status, 'Upload');
        updateSyncMeta({ lastStatus: 'error', lastError: msg });
        throw new Error(msg);
      }

      const data = await response.json();
      const now = new Date().toISOString();
      const gistId = data && data.id ? String(data.id) : cfg.gistId;

      updateSyncMeta({
        gistId,
        lastSyncAt: now,
        lastStatus: 'ok',
        lastError: ''
      });

      return {
        ok: true,
        gistId,
        created: isCreate,
        updatedAt: now
      };
    },

    async pullNow() {
      const cfg = loadConfig();
      if (!cfg.gistId) {
        const msg = 'Keine Gist-ID vorhanden. Bitte bestehende Gist-ID eintragen oder zuerst hochladen.';
        updateSyncMeta({ lastStatus: 'error', lastError: msg });
        throw new Error(msg);
      }
      if (!global.GGI1 || !global.GGI1.STORE) {
        throw new Error('Lokaler Speicher (STORE) ist nicht verfügbar.');
      }

      notify('syncing');

      let response;
      try {
        response = await fetch(API_BASE + '/' + encodeURIComponent(cfg.gistId), {
          method: 'GET',
          headers: buildHeaders(cfg.token)
        });
      } catch (_netErr) {
        const msg = 'Netzwerkfehler beim Abrufen. Bitte Internetverbindung prüfen.';
        updateSyncMeta({ lastStatus: 'error', lastError: msg });
        throw new Error(msg);
      }

      if (!response.ok) {
        const msg = mapHttpError(response.status, 'Abruf');
        updateSyncMeta({ lastStatus: 'error', lastError: msg });
        throw new Error(msg);
      }

      const data = await response.json();
      const file = data && data.files ? data.files[GIST_FILENAME] : null;
      if (!file) {
        const msg = 'Datei „' + GIST_FILENAME + '“ wurde in diesem Gist nicht gefunden.';
        updateSyncMeta({ lastStatus: 'error', lastError: msg });
        throw new Error(msg);
      }

      let rawContent = file.content || '';
      if (file.truncated && file.raw_url) {
        const rawRes = await fetch(file.raw_url);
        if (!rawRes.ok) {
          const msg = 'Vollständige Gist-Datei konnte nicht geladen werden (HTTP ' + rawRes.status + ').';
          updateSyncMeta({ lastStatus: 'error', lastError: msg });
          throw new Error(msg);
        }
        rawContent = await rawRes.text();
      }

      let parsed;
      try {
        parsed = JSON.parse(rawContent);
      } catch (_parseErr) {
        const msg = 'Synchronisierte Gist-Datei enthält ungültiges JSON.';
        updateSyncMeta({ lastStatus: 'error', lastError: msg });
        throw new Error(msg);
      }

      global.GGI1.STORE.replaceState(parsed, { fromSync: true });
      const now = new Date().toISOString();
      updateSyncMeta({
        lastSyncAt: now,
        lastStatus: 'ok',
        lastError: ''
      });

      return {
        ok: true,
        gistId: cfg.gistId,
        updatedAt: parsed.updatedAt || now
      };
    },

    scheduleAutoPush() {
      const cfg = loadConfig();
      if (!cfg.autoSync || !cfg.token) return;
      if (autoPushTimer) {
        clearTimeout(autoPushTimer);
      }
      autoPushTimer = setTimeout(() => {
        autoPushTimer = null;
        SYNC.pushNow().catch(() => {
          // Status & error are recorded via updateSyncMeta; avoid unhandled rejection.
        });
      }, AUTO_PUSH_DELAY_MS);
    }
  };

  global.GGI1 = global.GGI1 || {};
  global.GGI1.SYNC = SYNC;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SYNC;
  }
})(typeof window !== 'undefined' ? window : globalThis);
