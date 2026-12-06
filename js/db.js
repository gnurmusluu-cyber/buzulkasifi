/**
 * Buzul Kâşifi — Gerçek Zamanlı Bulut Veritabanı (Firebase Realtime Database)
 * ve Çoklu Sekme Yerel Senkronizasyon Katmanı
 */
window.BuzulApp = window.BuzulApp || {};

window.BuzulApp.DB = (function () {
  const FB_STORAGE_KEY = 'buzul_kasifi_firebase_cfg_v1';
  const LOCAL_ROOMS_KEY = 'buzul_kasifi_local_rooms_v1';
  const CHANNEL_NAME = 'buzul_kasifi_sync_v1';

  let mode = 'local'; // 'firebase' | 'local'
  let fbApp = null;
  let fbDb = null;
  let activeConfig = null;
  let currentRoom = null;
  let roomListeners = new Set();
  let fbRoomRef = null;
  let fbCallback = null;
  let bc = null;
  let statusListeners = new Set();
  let demoInterval = null;

  function sanitizeRoomId(room) {
    return String(room || '9-A')
      .trim()
      .toUpperCase()
      .replace(/[.#$\[\]\/]/g, '-')
      .slice(0, 24) || '9-A';
  }

  function sanitizePlayerId(id) {
    return String(id || 'p_' + Date.now()).replace(/[.#$\[\]\/]/g, '_');
  }

  function encodeConfigToParam(cfg) {
    try {
      const json = JSON.stringify(cfg);
      return btoa(unescape(encodeURIComponent(json)));
    } catch (e) {
      return '';
    }
  }

  function decodeConfigFromParam(str) {
    try {
      const json = decodeURIComponent(escape(atob(str)));
      return JSON.parse(json);
    } catch (e) {
      return null;
    }
  }

  function notifyStatus() {
    const info = getStatus();
    statusListeners.forEach((fn) => fn(info));
  }

  function getStatus() {
    return {
      mode,
      isCloud: mode === 'firebase',
      databaseURL: activeConfig ? activeConfig.databaseURL || '' : '',
      config: activeConfig
    };
  }

  function onStatusChange(fn) {
    statusListeners.add(fn);
    fn(getStatus());
    return () => statusListeners.delete(fn);
  }

  // ============== LOCAL FALLBACK ENGINE ==============

  function readLocalStore() {
    try {
      const raw = localStorage.getItem(LOCAL_ROOMS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function writeLocalStore(data) {
    try {
      localStorage.setItem(LOCAL_ROOMS_KEY, JSON.stringify(data));
    } catch (e) {
      // Ignore storage quota errors
    }
    if (bc) {
      bc.postMessage({ type: 'sync', room: currentRoom });
    }
  }

  function emitLocalRoom(roomId) {
    const store = readLocalStore();
    const roomData = store[roomId] || { players: {} };
    const playersObj = roomData.players || {};
    roomListeners.forEach((fn) => fn(playersObj));
  }

  function setupBroadcast() {
    if (typeof BroadcastChannel !== 'undefined' && !bc) {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = (ev) => {
        if (mode === 'local' && currentRoom && (!ev.data.room || ev.data.room === currentRoom)) {
          emitLocalRoom(currentRoom);
        }
      };
    }
    window.addEventListener('storage', (ev) => {
      if (mode === 'local' && ev.key === LOCAL_ROOMS_KEY && currentRoom) {
        emitLocalRoom(currentRoom);
      }
    });
  }

  // ============== FIREBASE ENGINE ==============

  function resolveInitialConfig() {
    // 1. Check URL ?fb=... (shared by teacher!)
    const params = new URLSearchParams(window.location.search);
    const urlFb = params.get('fb');
    if (urlFb) {
      const parsed = decodeConfigFromParam(urlFb);
      if (parsed && parsed.databaseURL) {
        try {
          localStorage.setItem(FB_STORAGE_KEY, JSON.stringify(parsed));
        } catch (e) {}
        return parsed;
      }
    }

    // 2. Check saved localStorage config
    try {
      const saved = localStorage.getItem(FB_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.databaseURL) return parsed;
      }
    } catch (e) {}

    // 3. Check static config.js
    const staticCfg = window.BuzulApp.CONFIG.FIREBASE;
    if (staticCfg && staticCfg.databaseURL) {
      return staticCfg;
    }

    return null;
  }

  function connectFirebase(cfg) {
    if (!cfg || !cfg.databaseURL) {
      mode = 'local';
      activeConfig = null;
      notifyStatus();
      return { ok: false, reason: 'Geçerli bir Firebase databaseURL girilmedi.' };
    }
    if (typeof window.firebase === 'undefined' || !window.firebase.database) {
      mode = 'local';
      activeConfig = cfg;
      notifyStatus();
      return { ok: false, reason: 'Firebase SDK yüklenemedi (internet bağlantısı yok). Yerel mod aktif.' };
    }

    try {
      // Clean previous app if switching URL
      if (fbApp) {
        detachFirebaseRoom();
        try {
          fbApp.delete();
        } catch (e) {}
        fbApp = null;
        fbDb = null;
      }

      const appName = 'buzul_' + Date.now();
      const normalized = {
        databaseURL: cfg.databaseURL.trim().replace(/\/+$/, ''),
        apiKey: cfg.apiKey || 'demo-key',
        projectId: cfg.projectId || 'buzul-kasifi',
        authDomain: cfg.authDomain || ''
      };

      fbApp = window.firebase.initializeApp(normalized, appName);
      fbDb = fbApp.database();
      activeConfig = normalized;
      mode = 'firebase';

      try {
        localStorage.setItem(FB_STORAGE_KEY, JSON.stringify(normalized));
      } catch (e) {}

      notifyStatus();
      if (currentRoom) {
        attachFirebaseRoom(currentRoom);
      }
      return { ok: true };
    } catch (err) {
      console.error('Firebase bağlantı hatası:', err);
      mode = 'local';
      notifyStatus();
      return { ok: false, reason: err.message || 'Firebase bağlantısı başarısız.' };
    }
  }

  function disconnectFirebase() {
    detachFirebaseRoom();
    if (fbApp) {
      try {
        fbApp.delete();
      } catch (e) {}
      fbApp = null;
      fbDb = null;
    }
    activeConfig = null;
    mode = 'local';
    try {
      localStorage.removeItem(FB_STORAGE_KEY);
    } catch (e) {}
    notifyStatus();
    if (currentRoom) {
      emitLocalRoom(currentRoom);
    }
  }

  function detachFirebaseRoom() {
    if (fbRoomRef && fbCallback) {
      fbRoomRef.off('value', fbCallback);
    }
    fbRoomRef = null;
    fbCallback = null;
  }

  function attachFirebaseRoom(roomId) {
    detachFirebaseRoom();
    if (!fbDb) return;
    fbRoomRef = fbDb.ref('rooms/' + roomId + '/players');
    fbCallback = (snapshot) => {
      const val = snapshot.val() || {};
      roomListeners.forEach((fn) => fn(val));
    };
    fbRoomRef.on('value', fbCallback, (err) => {
      console.warn('Firebase dinleme hatası, yerel moda geçiliyor:', err);
      mode = 'local';
      notifyStatus();
      emitLocalRoom(roomId);
    });
  }

  // ============== PUBLIC ROOM API ==============

  function init() {
    setupBroadcast();
    const cfg = resolveInitialConfig();
    if (cfg) {
      connectFirebase(cfg);
    } else {
      notifyStatus();
    }
  }

  function subscribeRoom(roomId, listener) {
    const cleanRoom = sanitizeRoomId(roomId);
    if (currentRoom !== cleanRoom) {
      currentRoom = cleanRoom;
      if (mode === 'firebase') {
        attachFirebaseRoom(cleanRoom);
      }
    }
    roomListeners.add(listener);

    if (mode === 'firebase') {
      if (!fbRoomRef) attachFirebaseRoom(cleanRoom);
      else {
        fbRoomRef.once('value').then((snap) => listener(snap.val() || {})).catch(() => {});
      }
    } else {
      emitLocalRoom(cleanRoom);
    }

    return () => {
      roomListeners.delete(listener);
    };
  }

  function upsertPlayer(roomId, playerId, payload) {
    const cleanRoom = sanitizeRoomId(roomId);
    const cleanId = sanitizePlayerId(playerId);
    const data = {
      ...payload,
      id: cleanId,
      room: cleanRoom,
      updatedAt: Date.now()
    };

    if (mode === 'firebase' && fbDb) {
      return fbDb
        .ref('rooms/' + cleanRoom + '/players/' + cleanId)
        .update(data)
        .catch((err) => {
          console.warn('Firebase yazma hatası:', err);
        });
    } else {
      const store = readLocalStore();
      if (!store[cleanRoom]) store[cleanRoom] = { players: {} };
      store[cleanRoom].players[cleanId] = {
        ...(store[cleanRoom].players[cleanId] || {}),
        ...data
      };
      writeLocalStore(store);
      if (currentRoom === cleanRoom) emitLocalRoom(cleanRoom);
      return Promise.resolve();
    }
  }

  function resetRoom(roomId) {
    const cleanRoom = sanitizeRoomId(roomId);
    stopDemoSimulation();
    if (mode === 'firebase' && fbDb) {
      return fbDb.ref('rooms/' + cleanRoom).remove();
    } else {
      const store = readLocalStore();
      delete store[cleanRoom];
      writeLocalStore(store);
      if (currentRoom === cleanRoom) emitLocalRoom(cleanRoom);
      return Promise.resolve();
    }
  }

  function buildShareLink(roomId) {
    const url = new URL(window.location.href);
    url.searchParams.delete('teacher');
    url.searchParams.set('room', sanitizeRoomId(roomId));
    if (activeConfig && activeConfig.databaseURL) {
      url.searchParams.set('fb', encodeConfigToParam(activeConfig));
    }
    return url.toString();
  }

  // ============== BADGES & RANKING ENGINE ==============

  function sortPlayers(playersMap) {
    const list = Object.values(playersMap || {}).filter((p) => p && p.name);
    list.sort((a, b) => {
      // Completed first or highest score first
      if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
      if ((b.step || 0) !== (a.step || 0)) return (b.step || 0) - (a.step || 0);
      return (a.elapsedMs || 999999) - (b.elapsedMs || 999999);
    });
    return list;
  }

  function enrichPlayersWithBadges(playersMap) {
    const list = sortPlayers(playersMap);

    // Fastest 3 finishers for "Şimşek Penguen"
    const finishers = list
      .filter((p) => p.status === 'finished' && p.elapsedMs > 0)
      .sort((a, b) => a.elapsedMs - b.elapsedMs);
    const top3FastIds = new Set(finishers.slice(0, 3).map((p) => p.id));

    // Longest streak holder(s) for "Kombo Ustası" (min streak >= 3)
    let bestStreak = 0;
    list.forEach((p) => {
      if ((p.maxStreak || 0) > bestStreak) bestStreak = p.maxStreak || 0;
    });

    return list.map((p, idx) => {
      const badges = [];
      if (p.status === 'finished' && (p.fellCount || 0) === 0) {
        badges.push('flawless');
      }
      if (top3FastIds.has(p.id)) {
        badges.push('lightning');
      }
      if (bestStreak >= 3 && (p.maxStreak || 0) === bestStreak) {
        badges.push('comboMaster');
      }
      if (p.status === 'finished' && (p.fellCount || 0) >= 1) {
        badges.push('sharkTamer');
      }
      return {
        ...p,
        rank: idx + 1,
        computedBadges: badges
      };
    });
  }

  // ============== DEMO CLASSROOM SIMULATOR ==============

  function stopDemoSimulation() {
    if (demoInterval) {
      clearInterval(demoInterval);
      demoInterval = null;
    }
  }

  function spawnDemoClass(roomId) {
    const cleanRoom = sanitizeRoomId(roomId);
    stopDemoSimulation();

    const bots = [
      { id: 'bot_1', name: 'Zeynep K.', avatar: { color: 'coral', hat: 'crown', glasses: 'heart', accessory: 'scarf' } },
      { id: 'bot_2', name: 'Kerem B.', avatar: { color: 'ice', hat: 'headphones', glasses: 'pixel', accessory: 'cape' } },
      { id: 'bot_3', name: 'Elif N.', avatar: { color: 'lavender', hat: 'beanie', glasses: 'none', accessory: 'medal' } },
      { id: 'bot_4', name: 'Arda T.', avatar: { color: 'classic', hat: 'viking', glasses: 'pilot', accessory: 'bowtie' } },
      { id: 'bot_5', name: 'Defne S.', avatar: { color: 'gold', hat: 'explorer', glasses: 'monocle', accessory: 'scarf' } }
    ];

    const state = bots.map((b, i) => ({
      ...b,
      level: 1,
      step: 2 + i * 2,
      score: (2 + i * 2) * 120,
      lives: 3,
      streak: 1 + (i % 2),
      maxStreak: 2,
      fellCount: 0,
      status: 'playing',
      startedAt: Date.now() - (i + 1) * 9000,
      elapsedMs: (i + 1) * 9000,
      missedTypes: {}
    }));

    state.forEach((bot) => upsertPlayer(cleanRoom, bot.id, bot));

    demoInterval = setInterval(() => {
      let anyActive = false;
      const perLvl = window.BuzulApp.CONFIG.QUESTIONS_PER_LEVEL || 10;
      state.forEach((bot) => {
        if (bot.status !== 'playing') return;
        anyActive = true;
        if (Math.random() < 0.78) {
          bot.step += 1;
          bot.level = Math.min(3, Math.floor(bot.step / perLvl) + 1);
          bot.streak += 1;
          bot.maxStreak = Math.max(bot.maxStreak, bot.streak);
          const mult = bot.streak >= 5 ? 3 : bot.streak >= 3 ? 2 : 1;
          bot.score += 100 * mult + Math.floor(Math.random() * 35);
          if (bot.step % perLvl === 0 && bot.step < window.BuzulApp.CONFIG.TOTAL_STEPS) {
            bot.score += 250;
            bot.lives = Math.min(3, bot.lives + 1);
          }
          bot.elapsedMs = Date.now() - bot.startedAt;
          if (bot.step >= window.BuzulApp.CONFIG.TOTAL_STEPS) {
            bot.step = window.BuzulApp.CONFIG.TOTAL_STEPS;
            bot.level = 3;
            bot.status = 'finished';
          }
        } else {
          bot.streak = 0;
          bot.fellCount += 1;
          bot.lives = Math.max(0, bot.lives - 1);
          const types = ['string', 'char', 'custom', 'float'];
          const t = types[Math.floor(Math.random() * types.length)];
          bot.missedTypes[t] = (bot.missedTypes[t] || 0) + 1;
          bot.lastEvent = 'splash';
          bot.elapsedMs = Date.now() - bot.startedAt;
          if (bot.lives === 0) {
            bot.status = 'eliminated';
          }
        }
        upsertPlayer(cleanRoom, bot.id, bot);
      });
      if (!anyActive) stopDemoSimulation();
    }, 2600);
  }

  return {
    init,
    sanitizeRoomId,
    connectFirebase,
    disconnectFirebase,
    getStatus,
    onStatusChange,
    subscribeRoom,
    upsertPlayer,
    resetRoom,
    buildShareLink,
    sortPlayers,
    enrichPlayersWithBadges,
    spawnDemoClass,
    stopDemoSimulation
  };
})();
