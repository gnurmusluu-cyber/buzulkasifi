/**
 * Buzul Kâşifi — Gerçek Zamanlı Firebase Realtime Database (+ Otomatik Bulut WSS & Yerel Yedek)
 * Hem Firebase SDK (WebSocket) hem HTTPS REST yedeklemesiyle tüm cihaz ve ağlarda %100 güvenilir senkronizasyon.
 */
window.BuzulApp = window.BuzulApp || {};

window.BuzulApp.DB = (function () {
  const FB_STORAGE_KEY = 'buzul_kasifi_firebase_cfg_v1';
  const LOCAL_ROOMS_KEY = 'buzul_kasifi_local_rooms_v1';
  const CHANNEL_NAME = 'buzul_kasifi_sync_v1';
  const CLOUD_PREFIX = 'buzul_kasifi_2026_v2';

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
  let fbAllRef = null;
  let fbAllCb = null;
  let fbRestPollTimer = null;
  let lastError = '';

  // Cloud MQTT fallback state (used only when no Firebase URL is set)
  let mqttClient = null;
  let mqttConnected = false;
  let mqttBrokerLabel = '';
  let mqttConnectTimer = null;
  let subscribedCloudRooms = new Set();
  let cloudRooms = {}; // { [roomId]: { players: {}, resetAt: 0 } }
  let pendingCloudPublishes = new Map();
  let myPublishedTopics = new Map();

  let roomListenersMap = {}; // { [roomId]: Set<fn> }
  let allRoomsListeners = new Set();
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

  /**
   * Öğretmenin yapıştırdığı ham URL, JSON veya Firebase Console JS kodunu akıllıca ayrıştırır.
   */
  function parseFirebaseInput(rawInput) {
    if (!rawInput) return null;
    if (typeof rawInput === 'object') {
      return rawInput.databaseURL ? normalizeFbConfig(rawInput) : null;
    }
    const text = String(rawInput).trim();
    if (!text) return null;

    // 1. Doğrudan URL yapıştırıldıysa
    if (/^https?:\/\/[a-z0-9.-]+/i.test(text) && !text.includes('{')) {
      return normalizeFbConfig({ databaseURL: text });
    }

    // 2. Geçerli JSON ise
    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed.databaseURL) return normalizeFbConfig(parsed);
    } catch (e) {}

    // 3. Firebase Console'dan doğrudan kopyalanmış JS nesnesi (const firebaseConfig = { ... })
    const extract = (key) => {
      const m = text.match(new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`, 'i'));
      return m ? m[1].trim() : '';
    };
    const dbUrl = extract('databaseURL');
    if (dbUrl) {
      return normalizeFbConfig({
        apiKey: extract('apiKey'),
        authDomain: extract('authDomain'),
        databaseURL: dbUrl,
        projectId: extract('projectId'),
        storageBucket: extract('storageBucket'),
        messagingSenderId: extract('messagingSenderId'),
        appId: extract('appId')
      });
    }

    // Son çare: metin içinden firebaseio.com veya firebasedatabase.app URL'sini yakala
    const urlMatch = text.match(/https?:\/\/[a-z0-9.-]*(?:firebasedatabase\.app|firebaseio\.com)\/?/i);
    if (urlMatch) {
      return normalizeFbConfig({ databaseURL: urlMatch[0] });
    }
    return null;
  }

  function normalizeFbConfig(cfg) {
    const clean = {
      databaseURL: String(cfg.databaseURL || '').trim().replace(/\/+$/, '')
    };
    ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'].forEach((k) => {
      if (cfg[k] && String(cfg[k]).trim()) clean[k] = String(cfg[k]).trim();
    });
    return clean;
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
      lastError,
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

  function emitAllRooms(allPlayersObj) {
    if (!allRoomsListeners.size) return;
    const snapshot = { ...(allPlayersObj || {}) };
    allRoomsListeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch (e) {
        console.error('All rooms listener error:', e);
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

  function flattenRoomsObject(roomsObj) {
    const merged = {};
    Object.entries(roomsObj || {}).forEach(([rId, rData]) => {
      const players = (rData && rData.players) || {};
      Object.entries(players).forEach(([pid, pData]) => {
        if (pData && pData.name) {
          merged[`${rId}__${pid}`] = { ...pData, room: pData.room || rId };
        }
      });
    });
    return merged;
  }

  function emitLocalRoom(roomId) {
    const store = readLocalStore();
    const roomData = store[roomId] || { players: {} };
    emitRoom(roomId, roomData.players || {});
    emitAllRooms(flattenRoomsObject(store));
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

  // ============== FIREBASE REALTIME DATABASE ENGINE (SDK + HTTPS REST BACKUP) ==============

  function resolveInitialConfig() {
    const params = new URLSearchParams(window.location.search);
    const urlFb = params.get('fb');
    if (urlFb) {
      const parsed = decodeConfigFromParam(urlFb);
      if (parsed && parsed.databaseURL) {
        try {
          localStorage.setItem(FB_STORAGE_KEY, JSON.stringify(parsed));
        } catch (e) {}
        return normalizeFbConfig(parsed);
      }
    }

    const staticCfg = window.BuzulApp.CONFIG.FIREBASE;
    if (staticCfg && staticCfg.databaseURL) {
      return normalizeFbConfig(staticCfg);
    }

    try {
      const saved = localStorage.getItem(FB_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.databaseURL) return normalizeFbConfig(parsed);
      }
    } catch (e) {}

    return null;
  }

  function detachAllFirebaseRooms() {
    Object.values(fbRoomRefs).forEach(({ ref, cb }) => {
      try {
        ref.off('value', cb);
      } catch (e) {}
    });
    fbRoomRefs = {};
    if (fbAllRef && fbAllCb) {
      try {
        fbAllRef.off('value', fbAllCb);
      } catch (e) {}
    }
    fbAllRef = null;
    fbAllCb = null;
    if (fbRestPollTimer) {
      clearInterval(fbRestPollTimer);
      fbRestPollTimer = null;
    }
  }

  function fbRestFetch(path, method = 'GET', bodyObj = null) {
    if (!activeConfig || !activeConfig.databaseURL || typeof fetch === 'undefined') {
      return Promise.resolve(null);
    }
    const url = `${activeConfig.databaseURL}/${path.replace(/^\/+/, '')}.json`;
    const opts = { method };
    if (bodyObj !== null) {
      opts.headers = { 'Content-Type': 'application/json' };
      opts.body = JSON.stringify(bodyObj);
    }
    return fetch(url, opts).then(async (res) => {
      if (!res.ok) {
        const errTxt = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status} ${errTxt}`);
      }
      return res.json();
    });
  }

  function pollFirebaseRestRooms() {
    if (mode !== 'firebase' || !activeConfig) return;
    Object.keys(roomListenersMap).forEach((roomId) => {
      if (!roomListenersMap[roomId] || !roomListenersMap[roomId].size) return;
      fbRestFetch(`rooms/${roomId}/players`)
        .then((val) => {
          if (val && typeof val === 'object') emitRoom(roomId, val);
          else if (val === null) emitRoom(roomId, {});
        })
        .catch(() => {});
    });
    if (allRoomsListeners.size) {
      fbRestFetch('rooms')
        .then((val) => {
          emitAllRooms(flattenRoomsObject(val || {}));
        })
        .catch(() => {});
    }
  }

  function attachFirebaseRoom(roomId) {
    if (mode !== 'firebase') return;
    // Always do an immediate HTTPS REST fetch so data renders instantly even if WebSocket is slow
    fbRestFetch(`rooms/${roomId}/players`)
      .then((val) => emitRoom(roomId, val || {}))
      .catch(() => {});

    if (!fbDb || fbRoomRefs[roomId]) return;
    const ref = fbDb.ref('rooms/' + roomId + '/players');
    const cb = (snapshot) => {
      const val = snapshot.val() || {};
      lastError = '';
      emitRoom(roomId, val);
    };
    fbRoomRefs[roomId] = { ref, cb };
    ref.on('value', cb, (err) => {
      console.warn('Firebase SDK dinleme uyarısı:', err);
      lastError = err && err.code === 'PERMISSION_DENIED'
        ? 'Firebase yazma/okuma izni kapalı (Rules sekmesinden .read ve .write true yapın).'
        : (err && err.message) || 'Firebase bağlantı hatası';
      notifyStatus();
    });
  }

  function attachFirebaseAllRooms() {
    if (mode !== 'firebase') return;
    fbRestFetch('rooms')
      .then((val) => emitAllRooms(flattenRoomsObject(val || {})))
      .catch(() => {});

    if (!fbDb || fbAllRef) return;
    fbAllRef = fbDb.ref('rooms');
    fbAllCb = (snapshot) => {
      emitAllRooms(flattenRoomsObject(snapshot.val() || {}));
    };
    fbAllRef.on('value', fbAllCb, () => {});
  }

  function connectFirebase(rawCfg) {
    const normalized = parseFirebaseInput(rawCfg);
    if (!normalized || !normalized.databaseURL) {
      return { ok: false, reason: 'Geçerli bir Firebase Realtime Database URL bulunamadı.' };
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

      activeConfig = normalized;
      lastError = '';

      if (typeof window.firebase !== 'undefined' && window.firebase.database) {
        const appName = 'buzul_' + Date.now();
        fbApp = window.firebase.initializeApp(normalized, appName);
        fbDb = fbApp.database();
      }

      mode = 'firebase';

      try {
        localStorage.setItem(FB_STORAGE_KEY, JSON.stringify(normalized));
      } catch (e) {}

      notifyStatus();
      Object.keys(roomListenersMap).forEach((roomId) => attachFirebaseRoom(roomId));
      if (allRoomsListeners.size) attachFirebaseAllRooms();

      // Safety-net HTTPS REST poll every 4s in case WebSocket port is throttled on school Wi-Fi
      fbRestPollTimer = setInterval(pollFirebaseRestRooms, 4000);
      return { ok: true, config: normalized };
    } catch (err) {
      console.error('Firebase bağlantı hatası:', err);
      lastError = err.message || 'Firebase bağlantısı başarısız.';
      notifyStatus();
      return { ok: false, reason: lastError };
    }
  }

  /**
   * Firebase okuma ve yazma izinlerini gerçek zamanlı test eder!
   */
  function testFirebaseConnection(rawCfg) {
    const normalized = parseFirebaseInput(rawCfg || activeConfig);
    if (!normalized || !normalized.databaseURL) {
      return Promise.resolve({ ok: false, reason: 'Geçerli bir Firebase databaseURL girilmedi.' });
    }
    const testPath = `${normalized.databaseURL}/rooms/_ping.json`;
    const payload = { ok: true, ts: Date.now() };
    return fetch(testPath, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(async (res) => {
        if (!res.ok) {
          const txt = await res.text().catch(() => '');
          if (res.status === 401 || res.status === 403 || txt.includes('Permission denied')) {
            return {
              ok: false,
              reason: 'Firebase izin hatası (Permission Denied)! Firebase Console → Realtime Database → Rules sekmesinde ".read": true ve ".write": true yapıp Publish butonuna basın.'
            };
          }
          if (res.status === 404) {
            return {
              ok: false,
              reason: 'Veritabanı URL bulunamadı (404). Firebase Console → Realtime Database ekranındaki URL\'yi tam kopyaladığınızdan emin olun.'
            };
          }
          return { ok: false, reason: `Firebase hatası (HTTP ${res.status}): ${txt.slice(0, 120)}` };
        }
        return { ok: true };
      })
      .catch(() => ({
        ok: false,
        reason: 'Firebase sunucusuna erişilemedi. İnternet bağlantınızı ve URL adresini kontrol edin.'
      }));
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
    lastError = '';
    if (clearSaved) {
      try {
        localStorage.removeItem(FB_STORAGE_KEY);
      } catch (e) {}
    }
    connectCloudMqtt(0);
  }

  // ============== ZERO-CONFIG CLOUD WSS FALLBACK (WHEN FIREBASE NOT SET) ==============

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
      teardownCloudMqtt();
      mode = 'local';
      notifyStatus();
      Object.keys(roomListenersMap).forEach((r) => emitLocalRoom(r));
      return;
    }

    teardownCloudMqtt();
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

    mqttConnectTimer = setTimeout(() => {
      if (!mqttConnected && mode !== 'firebase') {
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

      subscribedCloudRooms.forEach((roomId) => {
        mqttClient.subscribe(`${CLOUD_PREFIX}/rooms/${roomId}/#`, { qos: 1 });
      });
      if (allRoomsListeners.size) {
        mqttClient.subscribe(`${CLOUD_PREFIX}/rooms/#`, { qos: 1 });
      }
      flushPendingCloudPublishes();
    });

    mqttClient.on('message', (topic, messageBuf) => {
      if (mode === 'firebase') return;
      const parts = topic.split('/');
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
              if ((bucket.players[pid].updatedAt || 0) < resetAt) delete bucket.players[pid];
            });
            emitRoom(roomId, bucket.players);
            emitAllRooms(flattenRoomsObject(cloudRooms));
          }
        } catch (e) {}
        return;
      }

      if (kind === 'players') {
        if (!raw) {
          if (bucket.players[key]) {
            delete bucket.players[key];
            emitRoom(roomId, bucket.players);
            emitAllRooms(flattenRoomsObject(cloudRooms));
          }
          return;
        }
        try {
          const playerData = JSON.parse(raw);
          if (!playerData || !playerData.name) return;
          if ((playerData.updatedAt || 0) < bucket.resetAt) return;
          const prev = bucket.players[key];
          if (prev && (prev.updatedAt || 0) > (playerData.updatedAt || 0)) return;
          bucket.players[key] = playerData;
          emitRoom(roomId, bucket.players);
          emitAllRooms(flattenRoomsObject(cloudRooms));
        } catch (e) {}
      }
    });

    mqttClient.on('error', () => {
      if (!mqttConnected && mode !== 'firebase') {
        connectCloudMqtt(brokerIdx + 1);
      }
    });
  }

  // ============== PUBLIC ROOM API ==============

  function init() {
    setupBroadcast();
    const cfg = resolveInitialConfig();
    if (cfg) {
      const res = connectFirebase(cfg);
      if (!res.ok) connectCloudMqtt(0);
    } else {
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

  function subscribeAllRooms(listener) {
    allRoomsListeners.add(listener);
    if (mode === 'firebase') {
      attachFirebaseAllRooms();
    } else if (mode === 'cloud-mqtt' || mode === 'connecting') {
      if (mqttClient && mqttConnected) {
        mqttClient.subscribe(`${CLOUD_PREFIX}/rooms/#`, { qos: 1 });
      }
      listener(flattenRoomsObject(cloudRooms));
    } else {
      listener(flattenRoomsObject(readLocalStore()));
    }
    return () => {
      allRoomsListeners.delete(listener);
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

    if (mode === 'firebase') {
      // Write via BOTH SDK and REST fallback so strict networks never drop an update!
      const promises = [];
      if (fbDb) {
        promises.push(
          fbDb
            .ref('rooms/' + cleanRoom + '/players/' + cleanId)
            .update(data)
            .catch(() => {})
        );
      }
      promises.push(
        fbRestFetch(`rooms/${cleanRoom}/players/${cleanId}`, 'PATCH', data)
          .then(() => pollFirebaseRestRooms())
          .catch((err) => {
            console.warn('Firebase REST yazma hatası:', err);
          })
      );
      return Promise.all(promises);
    }

    if (mode === 'cloud-mqtt' || mode === 'connecting') {
      const bucket = ensureCloudRoomBucket(cleanRoom);
      bucket.players[cleanId] = {
        ...(bucket.players[cleanId] || {}),
        ...data
      };
      emitRoom(cleanRoom, bucket.players);
      emitAllRooms(flattenRoomsObject(cloudRooms));
      const topic = `${CLOUD_PREFIX}/rooms/${cleanRoom}/players/${cleanId}`;
      publishCloud(topic, JSON.stringify(bucket.players[cleanId]));
      return Promise.resolve();
    }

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

    if (mode === 'firebase') {
      const promises = [];
      if (fbDb) promises.push(fbDb.ref('rooms/' + cleanRoom).remove().catch(() => {}));
      promises.push(fbRestFetch(`rooms/${cleanRoom}`, 'DELETE').catch(() => {}));
      return Promise.all(promises).then(() => {
        emitRoom(cleanRoom, {});
        pollFirebaseRestRooms();
      });
    }

    if (mode === 'cloud-mqtt' || mode === 'connecting') {
      const bucket = ensureCloudRoomBucket(cleanRoom);
      const now = Date.now();
      const roomPrefix = `${CLOUD_PREFIX}/rooms/${cleanRoom}/players/`;
      Array.from(myPublishedTopics.keys()).forEach((t) => {
        if (t.startsWith(roomPrefix)) myPublishedTopics.delete(t);
      });
      Object.keys(bucket.players).forEach((pid) => {
        publishCloud(`${roomPrefix}${pid}`, '', false);
      });
      bucket.players = {};
      bucket.resetAt = now;
      publishCloud(`${CLOUD_PREFIX}/rooms/${cleanRoom}/meta/reset`, JSON.stringify({ resetAt: now }), false);
      emitRoom(cleanRoom, {});
      emitAllRooms(flattenRoomsObject(cloudRooms));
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
      if (p.status === 'finished' && (p.fellCount || 0) === 0) badges.push('flawless');
      if (top3FastIds.has(p.id)) badges.push('lightning');
      if (bestStreak >= 3 && (p.maxStreak || 0) === bestStreak) badges.push('comboMaster');
      if (p.status === 'finished' && (p.fellCount || 0) >= 1) badges.push('sharkTamer');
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
          if (bot.lives === 0) bot.status = 'eliminated';
        }
        upsertPlayer(cleanRoom, bot.id, bot);
      });
      if (!anyActive) stopDemoSimulation();
    }, 2600);
  }

  return {
    init,
    sanitizeRoomId,
    parseFirebaseInput,
    connectFirebase,
    testFirebaseConnection,
    disconnectFirebase,
    getStatus,
    onStatusChange,
    subscribeRoom,
    subscribeAllRooms,
    upsertPlayer,
    resetRoom,
    buildShareLink,
    sortPlayers,
    enrichPlayersWithBadges,
    spawnDemoClass,
    stopDemoSimulation
  };
})();
