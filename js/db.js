/**
 * Buzul Kâşifi — 3 Katmanlı Gerçek Zamanlı Çok Oyunculu Bulut Veritabanı
 * 1) Özel Firebase Realtime Database (Öğretmen Panelinden veya config.js ile bağlanırsa)
 * 2) Sıfır Kurulumlu Otomatik Bulut Ağı (WSS MQTT Retained Sync — farklı cihaz ve ağlarda anında çalışır!)
 * 3) Çevrimdışı Yerel Yedek (BroadcastChannel + localStorage)
 */
window.BuzulApp = window.BuzulApp || {};

window.BuzulApp.DB = (function () {
  const FB_STORAGE_KEY = 'buzul_kasifi_firebase_cfg_v1';
  const LOCAL_ROOMS_KEY = 'buzul_kasifi_local_rooms_v1';
  const CHANNEL_NAME = 'buzul_kasifi_sync_v1';
  const CLOUD_PREFIX = 'buzul_kasifi_2026_v2';

  // Çoklu güvenli WebSocket (WSS) bulut sunucuları (okul/kurum güvenlik duvarları için 443 dahil yedekli)
  const CLOUD_BROKERS = [
    { url: 'wss://broker.emqx.io:8084/mqtt', label: 'EMQX Bulut' },
    { url: 'wss://broker.hivemq.com:8884/mqtt', label: 'HiveMQ Bulut' },
    { url: 'wss://mqtt.eclipseprojects.io:443/mqtt', label: 'Eclipse 443 Bulut' }
  ];

  let mode = 'connecting'; // 'firebase' | 'cloud-mqtt' | 'connecting' | 'local'
  let fbApp = null;
  let fbDb = null;
  let activeConfig = null;
  let fbRoomRefs = {}; // { [roomId]: { ref, cb } }

  // Cloud MQTT state
  let mqttClient = null;
  let mqttConnected = false;
  let mqttBrokerIndex = 0;
  let mqttBrokerLabel = '';
  let mqttConnectTimer = null;
  let subscribedCloudRooms = new Set();
  let cloudRooms = {}; // { [roomId]: { players: {}, resetAt: 0 } }
  let pendingCloudPublishes = new Map(); // topic -> payloadString
  let myPublishedTopics = new Map(); // topic -> payloadString (re-flushed on broker failover/reconnect)

  // Shared listeners by roomId
  let roomListenersMap = {}; // { [roomId]: Set<fn> }
  let statusListeners = new Set();
  let bc = null;
  let demoInterval = null;

  function sanitizeRoomId(room) {
    const trMap = { İ: 'I', ı: 'I', Ş: 'S', ş: 'S', Ğ: 'G', ğ: 'G', Ü: 'U', ü: 'U', Ö: 'O', ö: 'O', Ç: 'C', ç: 'C' };
    const normalized = String(room || '9-A')
      .trim()
      .replace(/[İıŞşĞğÜüÖöÇç]/g, (ch) => trMap[ch] || ch)
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 24);
    return normalized || '9-A';
  }

  function sanitizePlayerId(id) {
    return String(id || 'p_' + Date.now()).replace(/[^A-Za-z0-9_-]/g, '_');
  }

  function encodeConfigToParam(cfg) {
    try {
      return btoa(unescape(encodeURIComponent(JSON.stringify(cfg))));
    } catch (e) {
      return '';
    }
  }

  function decodeConfigFromParam(str) {
    try {
      return JSON.parse(decodeURIComponent(escape(atob(str))));
    } catch (e) {
      return null;
    }
  }

  function getStatus() {
    return {
      mode,
      isCloud: mode === 'firebase' || mode === 'cloud-mqtt',
      isFirebase: mode === 'firebase',
      isConnecting: mode === 'connecting',
      brokerLabel: mode === 'firebase' ? 'Firebase Realtime DB' : mqttBrokerLabel,
      databaseURL: activeConfig ? activeConfig.databaseURL || '' : '',
      config: activeConfig
    };
  }

  function notifyStatus() {
    const info = getStatus();
    statusListeners.forEach((fn) => fn(info));
  }

  function onStatusChange(fn) {
    statusListeners.add(fn);
    fn(getStatus());
    return () => statusListeners.delete(fn);
  }

  function emitRoom(roomId, playersObj) {
    const listeners = roomListenersMap[roomId];
    if (!listeners || !listeners.size) return;
    const snapshot = { ...(playersObj || {}) };
    listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch (e) {
        console.error('Room listener error:', e);
      }
    });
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

  function writeLocalStore(data, roomId) {
    try {
      localStorage.setItem(LOCAL_ROOMS_KEY, JSON.stringify(data));
    } catch (e) {}
    if (bc) {
      bc.postMessage({ type: 'sync', room: roomId || '' });
    }
  }

  function emitLocalRoom(roomId) {
    const store = readLocalStore();
    const roomData = store[roomId] || { players: {} };
    emitRoom(roomId, roomData.players || {});
  }

  function setupBroadcast() {
    if (typeof BroadcastChannel !== 'undefined' && !bc) {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = (ev) => {
        if (mode === 'local') {
          const target = ev.data && ev.data.room;
          if (target && roomListenersMap[target]) emitLocalRoom(target);
          else Object.keys(roomListenersMap).forEach((r) => emitLocalRoom(r));
        }
      };
    }
    window.addEventListener('storage', (ev) => {
      if (mode === 'local' && ev.key === LOCAL_ROOMS_KEY) {
        Object.keys(roomListenersMap).forEach((r) => emitLocalRoom(r));
      }
    });
  }

  // ============== ZERO-CONFIG CLOUD WSS SYNC ENGINE (MQTT RETAINED) ==============

  function ensureCloudRoomBucket(roomId) {
    if (!cloudRooms[roomId]) {
      cloudRooms[roomId] = { players: {}, resetAt: 0 };
    }
    return cloudRooms[roomId];
  }

  function subscribeCloudTopic(roomId) {
    subscribedCloudRooms.add(roomId);
    ensureCloudRoomBucket(roomId);
    if (mqttClient && mqttConnected) {
      mqttClient.subscribe(`${CLOUD_PREFIX}/rooms/${roomId}/#`, { qos: 1 });
    }
  }

  function publishCloud(topic, payloadStr, keepOnReconnect = true) {
    if (keepOnReconnect) {
      if (payloadStr) myPublishedTopics.set(topic, payloadStr);
      else myPublishedTopics.delete(topic);
    }
    if (mqttClient && mqttConnected) {
      mqttClient.publish(topic, payloadStr, { qos: 1, retain: true });
    } else {
      pendingCloudPublishes.set(topic, payloadStr);
    }
  }

  function flushPendingCloudPublishes() {
    if (!mqttClient || !mqttConnected) return;
    // Re-publish any active local player state on reconnect/failover
    myPublishedTopics.forEach((payloadStr, topic) => {
      if (!pendingCloudPublishes.has(topic)) {
        mqttClient.publish(topic, payloadStr, { qos: 1, retain: true });
      }
    });
    pendingCloudPublishes.forEach((payloadStr, topic) => {
      mqttClient.publish(topic, payloadStr, { qos: 1, retain: true });
    });
    pendingCloudPublishes.clear();
  }

  function teardownCloudMqtt() {
    if (mqttConnectTimer) {
      clearTimeout(mqttConnectTimer);
      mqttConnectTimer = null;
    }
    if (mqttClient) {
      try {
        mqttClient.end(true);
      } catch (e) {}
      mqttClient = null;
    }
    mqttConnected = false;
  }

  function connectCloudMqtt(brokerIdx = 0) {
    if (mode === 'firebase') return;
    if (typeof window.mqtt === 'undefined' || !window.mqtt.connect) {
      mode = 'local';
      notifyStatus();
      Object.keys(roomListenersMap).forEach((r) => emitLocalRoom(r));
      return;
    }

    if (brokerIdx >= CLOUD_BROKERS.length) {
      // All cloud brokers unreachable (likely offline) -> fallback to local mode cleanly
      teardownCloudMqtt();
      mode = 'local';
      notifyStatus();
      Object.keys(roomListenersMap).forEach((r) => emitLocalRoom(r));
      return;
    }

    teardownCloudMqtt();
    mqttBrokerIndex = brokerIdx;
    const broker = CLOUD_BROKERS[brokerIdx];
    mode = 'connecting';
    notifyStatus();

    const clientId = 'buzul_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
    try {
      mqttClient = window.mqtt.connect(broker.url, {
        clientId,
        clean: true,
        connectTimeout: 4500,
        reconnectPeriod: 3500,
        keepalive: 30
      });
    } catch (e) {
      connectCloudMqtt(brokerIdx + 1);
      return;
    }

    // Failover timer if this broker port is blocked by firewall
    mqttConnectTimer = setTimeout(() => {
      if (!mqttConnected && mode !== 'firebase') {
        console.warn(`${broker.label} yanıt vermedi, yedek bulut sunucusuna geçiliyor...`);
        connectCloudMqtt(brokerIdx + 1);
      }
    }, 4800);

    mqttClient.on('connect', () => {
      if (mode === 'firebase') {
        teardownCloudMqtt();
        return;
      }
      if (mqttConnectTimer) {
        clearTimeout(mqttConnectTimer);
        mqttConnectTimer = null;
      }
      mqttConnected = true;
      mqttBrokerLabel = broker.label;
      mode = 'cloud-mqtt';
      notifyStatus();

      // Subscribe to all active rooms
      subscribedCloudRooms.forEach((roomId) => {
        mqttClient.subscribe(`${CLOUD_PREFIX}/rooms/${roomId}/#`, { qos: 1 });
      });

      // Flush any player updates queued while connecting
      flushPendingCloudPublishes();
    });

    mqttClient.on('message', (topic, messageBuf) => {
      if (mode === 'firebase') return;
      const parts = topic.split('/');
      // Format: buzul_kasifi_2026_v2 / rooms / <roomId> / players|meta / <id>
      if (parts.length < 5 || parts[0] !== CLOUD_PREFIX || parts[1] !== 'rooms') return;
      const roomId = parts[2];
      const kind = parts[3];
      const key = parts[4];
      const raw = messageBuf ? messageBuf.toString('utf8').trim() : '';
      const bucket = ensureCloudRoomBucket(roomId);

      if (kind === 'meta' && key === 'reset') {
        if (!raw) return;
        try {
          const meta = JSON.parse(raw);
          const resetAt = Number(meta.resetAt) || 0;
          if (resetAt > bucket.resetAt) {
            bucket.resetAt = resetAt;
            Object.keys(bucket.players).forEach((pid) => {
              if ((bucket.players[pid].updatedAt || 0) < resetAt) {
                delete bucket.players[pid];
              }
            });
            emitRoom(roomId, bucket.players);
          }
        } catch (e) {}
        return;
      }

      if (kind === 'players') {
        if (!raw) {
          if (bucket.players[key]) {
            delete bucket.players[key];
            emitRoom(roomId, bucket.players);
          }
          return;
        }
        try {
          const playerData = JSON.parse(raw);
          if (!playerData || !playerData.name) return;
          if ((playerData.updatedAt || 0) < bucket.resetAt) return;
          // Keep newer update if timestamps exist
          const prev = bucket.players[key];
          if (prev && (prev.updatedAt || 0) > (playerData.updatedAt || 0)) return;
          bucket.players[key] = playerData;
          emitRoom(roomId, bucket.players);
        } catch (e) {}
      }
    });

    mqttClient.on('error', () => {
      if (!mqttConnected && mode !== 'firebase') {
        connectCloudMqtt(brokerIdx + 1);
      }
    });
  }

  // ============== FIREBASE REALTIME DATABASE ENGINE ==============

  function resolveInitialConfig() {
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

    try {
      const saved = localStorage.getItem(FB_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.databaseURL) return parsed;
      }
    } catch (e) {}

    const staticCfg = window.BuzulApp.CONFIG.FIREBASE;
    if (staticCfg && staticCfg.databaseURL) {
      return staticCfg;
    }
    return null;
  }

  function detachAllFirebaseRooms() {
    Object.values(fbRoomRefs).forEach(({ ref, cb }) => {
      try {
        ref.off('value', cb);
      } catch (e) {}
    });
    fbRoomRefs = {};
  }

  function attachFirebaseRoom(roomId) {
    if (!fbDb || fbRoomRefs[roomId]) return;
    const ref = fbDb.ref('rooms/' + roomId + '/players');
    const cb = (snapshot) => {
      const val = snapshot.val() || {};
      emitRoom(roomId, val);
    };
    fbRoomRefs[roomId] = { ref, cb };
    ref.on('value', cb, (err) => {
      console.warn('Firebase dinleme hatası, otomatik bulut ağına geçiliyor:', err);
      disconnectFirebase(false);
    });
  }

  function connectFirebase(cfg) {
    if (!cfg || !cfg.databaseURL) {
      return { ok: false, reason: 'Geçerli bir Firebase databaseURL girilmedi.' };
    }
    if (typeof window.firebase === 'undefined' || !window.firebase.database) {
      return { ok: false, reason: 'Firebase SDK yüklenemedi (internet bağlantısı yok).' };
    }

    try {
      teardownCloudMqtt();
      detachAllFirebaseRooms();
      if (fbApp) {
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
      Object.keys(roomListenersMap).forEach((roomId) => attachFirebaseRoom(roomId));
      return { ok: true };
    } catch (err) {
      console.error('Firebase bağlantı hatası:', err);
      connectCloudMqtt(0);
      return { ok: false, reason: err.message || 'Firebase bağlantısı başarısız.' };
    }
  }

  function disconnectFirebase(clearSaved = true) {
    detachAllFirebaseRooms();
    if (fbApp) {
      try {
        fbApp.delete();
      } catch (e) {}
      fbApp = null;
      fbDb = null;
    }
    activeConfig = null;
    if (clearSaved) {
      try {
        localStorage.removeItem(FB_STORAGE_KEY);
      } catch (e) {}
    }
    connectCloudMqtt(0);
  }

  // ============== PUBLIC ROOM API ==============

  function init() {
    setupBroadcast();
    const cfg = resolveInitialConfig();
    if (cfg) {
      const res = connectFirebase(cfg);
      if (!res.ok) connectCloudMqtt(0);
    } else {
      // Zero-config automatic cross-network cloud sync!
      connectCloudMqtt(0);
    }
  }

  function subscribeRoom(roomId, listener) {
    const cleanRoom = sanitizeRoomId(roomId);
    if (!roomListenersMap[cleanRoom]) {
      roomListenersMap[cleanRoom] = new Set();
    }
    roomListenersMap[cleanRoom].add(listener);

    if (mode === 'firebase') {
      attachFirebaseRoom(cleanRoom);
      if (fbRoomRefs[cleanRoom]) {
        fbRoomRefs[cleanRoom].ref
          .once('value')
          .then((snap) => listener(snap.val() || {}))
          .catch(() => {});
      }
    } else if (mode === 'cloud-mqtt' || mode === 'connecting') {
      subscribeCloudTopic(cleanRoom);
      const bucket = ensureCloudRoomBucket(cleanRoom);
      listener({ ...bucket.players });
    } else {
      emitLocalRoom(cleanRoom);
    }

    return () => {
      if (roomListenersMap[cleanRoom]) {
        roomListenersMap[cleanRoom].delete(listener);
      }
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
    }

    if (mode === 'cloud-mqtt' || mode === 'connecting') {
      const bucket = ensureCloudRoomBucket(cleanRoom);
      bucket.players[cleanId] = {
        ...(bucket.players[cleanId] || {}),
        ...data
      };
      emitRoom(cleanRoom, bucket.players);
      const topic = `${CLOUD_PREFIX}/rooms/${cleanRoom}/players/${cleanId}`;
      publishCloud(topic, JSON.stringify(bucket.players[cleanId]));
      return Promise.resolve();
    }

    // Local fallback
    const store = readLocalStore();
    if (!store[cleanRoom]) store[cleanRoom] = { players: {} };
    store[cleanRoom].players[cleanId] = {
      ...(store[cleanRoom].players[cleanId] || {}),
      ...data
    };
    writeLocalStore(store, cleanRoom);
    emitLocalRoom(cleanRoom);
    return Promise.resolve();
  }

  function resetRoom(roomId) {
    const cleanRoom = sanitizeRoomId(roomId);
    stopDemoSimulation();

    if (mode === 'firebase' && fbDb) {
      return fbDb.ref('rooms/' + cleanRoom).remove();
    }

    if (mode === 'cloud-mqtt' || mode === 'connecting') {
      const bucket = ensureCloudRoomBucket(cleanRoom);
      const now = Date.now();
      const roomPrefix = `${CLOUD_PREFIX}/rooms/${cleanRoom}/players/`;
      Array.from(myPublishedTopics.keys()).forEach((t) => {
        if (t.startsWith(roomPrefix)) myPublishedTopics.delete(t);
      });
      // Clear retained message for every known player in this room
      Object.keys(bucket.players).forEach((pid) => {
        publishCloud(`${roomPrefix}${pid}`, '', false);
      });
      bucket.players = {};
      bucket.resetAt = now;
      publishCloud(`${CLOUD_PREFIX}/rooms/${cleanRoom}/meta/reset`, JSON.stringify({ resetAt: now }), false);
      emitRoom(cleanRoom, {});
      return Promise.resolve();
    }

    const store = readLocalStore();
    delete store[cleanRoom];
    writeLocalStore(store, cleanRoom);
    emitLocalRoom(cleanRoom);
    return Promise.resolve();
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
      if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
      if ((b.step || 0) !== (a.step || 0)) return (b.step || 0) - (a.step || 0);
      return (a.elapsedMs || 999999) - (b.elapsedMs || 999999);
    });
    return list;
  }

  function enrichPlayersWithBadges(playersMap) {
    const list = sortPlayers(playersMap);

    const finishers = list
      .filter((p) => p.status === 'finished' && p.elapsedMs > 0)
      .sort((a, b) => a.elapsedMs - b.elapsedMs);
    const top3FastIds = new Set(finishers.slice(0, 3).map((p) => p.id));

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
