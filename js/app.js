/**
 * Buzul Kâşifi: Veri Türleri Macerası — 3 Seviyeli (3 x 10 = 30 Soru) Oyun Kontrolcüsü
 * Seviye 1: Durgun Kıyı (Isınma) -> Seviye 2: Fırtına Boğazı (15sn Eriyen Buz) ->
 * Seviye 3: Köpek Balığı Çukuru (10sn Süre + Yer Değiştiren 5 Buzul)
 */
window.BuzulApp = window.BuzulApp || {};

window.BuzulApp.App = (function () {
  const state = {
    screen: 'lobby', // 'lobby' | 'game' | 'finish'
    playerId: 'p_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36),
    playerName: '',
    room: '9-A',
    avatar: {
      color: 'classic',
      hat: 'beanie',
      glasses: 'none',
      accessory: 'scarf'
    },
    deck: [],
    step: 0, // 0..30 (global)
    level: 1, // 1..3
    score: 0,
    lives: 3,
    streak: 0,
    maxStreak: 0,
    fellCount: 0,
    missedTypes: {},
    radarUsed: false,
    shieldUsed: false,
    shieldActive: false,
    isAnimating: false,
    startedAt: 0,
    questionStartedAt: 0,
    elapsedMs: 0,
    timerInterval: null,
    countdownInterval: null,
    countdownRemainingMs: 0,
    countdownLastWholeSec: 99,
    shuffleInterval: null,
    roomPlayers: {},
    allPlayers: {},
    lbScope: 'room', // 'room' | 'all'
    unsubscribeRoom: null,
    unsubscribeAll: null
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTime(ms) {
    if (!ms || ms < 0) return '00:00';
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  function getLevelConfig(lvlNum) {
    const levels = window.BuzulApp.CONFIG.LEVELS;
    return levels.find((l) => l.level === lvlNum) || levels[0];
  }

  function showScreen(name) {
    state.screen = name;
    ['lobby', 'game', 'finish'].forEach((s) => {
      const el = document.getElementById(`screen-${s}`);
      if (el) el.classList.toggle('hidden', s !== name);
    });
    if (name !== 'finish') {
      window.BuzulApp.Scene.stopCelebration();
    }
    if (name !== 'game') {
      stopQuestionHazards();
    }
  }

  // ============== LOBBY & PENGUIN STUDIO ==============

  function renderStudio() {
    const opts = window.BuzulApp.PENGUIN_OPTIONS;

    const colorWrap = document.getElementById('studio-colors');
    if (colorWrap) {
      colorWrap.innerHTML = opts.colors
        .map(
          (c) => `
          <button type="button" class="swatch-btn ${state.avatar.color === c.id ? 'active' : ''}"
                  data-val="${c.id}" title="${c.name}">
            <span class="swatch-dot" style="background:${c.swatch}"></span>
            <span class="swatch-label">${c.name.split(' ')[0]}</span>
          </button>
        `
        )
        .join('');
      colorWrap.querySelectorAll('.swatch-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.BuzulApp.Audio.unlock();
          window.BuzulApp.Audio.playClick();
          state.avatar.color = btn.dataset.val;
          renderStudio();
        });
      });
    }

    renderOptionChips('studio-hats', opts.hats, 'hat');
    renderOptionChips('studio-glasses', opts.glasses, 'glasses');
    renderOptionChips('studio-accessories', opts.accessories, 'accessory');

    const preview = document.getElementById('studio-penguin-preview');
    if (preview) {
      preview.innerHTML = window.BuzulApp.renderPenguinSVG(state.avatar, {
        expression: 'happy',
        stateClass: 'pg-idle'
      });
    }
  }

  function renderOptionChips(containerId, list, key) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    wrap.innerHTML = list
      .map(
        (item) => `
        <button type="button" class="chip-btn ${state.avatar[key] === item.id ? 'active' : ''}" data-val="${item.id}">
          <span class="chip-icon">${item.icon}</span>
          <span>${item.name}</span>
        </button>
      `
      )
      .join('');
    wrap.querySelectorAll('.chip-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.BuzulApp.Audio.unlock();
        window.BuzulApp.Audio.playClick();
        state.avatar[key] = btn.dataset.val;
        renderStudio();
      });
    });
  }

  function randomizeAvatar() {
    window.BuzulApp.Audio.unlock();
    window.BuzulApp.Audio.playJump();
    const opts = window.BuzulApp.PENGUIN_OPTIONS;
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
    state.avatar = {
      color: pick(opts.colors),
      hat: pick(opts.hats),
      glasses: pick(opts.glasses),
      accessory: pick(opts.accessories)
    };
    renderStudio();
  }

  function renderRoomPicker() {
    const wrap = document.getElementById('lobby-room-pills');
    if (!wrap) return;
    const rooms = window.BuzulApp.CONFIG.CLASS_ROOMS;
    wrap.innerHTML = rooms
      .map(
        (r) => `
        <button type="button" class="room-pill ${state.room === r ? 'active' : ''}" data-room="${r}">${r}</button>
      `
      )
      .join('');
    wrap.querySelectorAll('.room-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.BuzulApp.Audio.unlock();
        window.BuzulApp.Audio.playClick();
        state.room = btn.dataset.room;
        const customInput = document.getElementById('custom-room-input');
        if (customInput) customInput.value = '';
        renderRoomPicker();
      });
    });
  }

  // ============== GAME START & LEVEL HAZARDS ==============

  function startGame() {
    window.BuzulApp.Audio.unlock();
    const nameInput = document.getElementById('nickname-input');
    const customRoomInput = document.getElementById('custom-room-input');
    const errEl = document.getElementById('lobby-error');

    const rawName = (nameInput ? nameInput.value : state.playerName).trim();
    if (rawName.length < 2) {
      if (errEl) errEl.textContent = 'Lütfen en az 2 harfli bir takma ad yaz!';
      nameInput?.focus();
      return;
    }
    if (errEl) errEl.textContent = '';

    const customRoom = (customRoomInput?.value || '').trim();
    if (customRoom) {
      state.room = window.BuzulApp.DB.sanitizeRoomId(customRoom);
    }

    state.playerName = rawName.slice(0, 18);
    state.deck = window.BuzulApp.buildThreeLevelDeck();
    state.step = 0;
    state.level = 1;
    state.score = 0;
    state.lives = window.BuzulApp.CONFIG.MAX_LIVES;
    state.streak = 0;
    state.maxStreak = 0;
    state.fellCount = 0;
    state.missedTypes = {};
    state.radarUsed = false;
    state.shieldUsed = false;
    state.shieldActive = false;
    state.isAnimating = false;
    state.startedAt = Date.now();
    state.elapsedMs = 0;

    window.BuzulApp.Audio.playJump();
    showScreen('game');
    window.BuzulApp.Scene.startUnderwaterEcosystem();
    window.BuzulApp.Scene.setLakeDifficulty(1);

    if (state.unsubscribeRoom) state.unsubscribeRoom();
    state.unsubscribeRoom = window.BuzulApp.DB.subscribeRoom(state.room, (playersMap) => {
      state.roomPlayers = playersMap || {};
      if (state.screen === 'game') {
        window.BuzulApp.Scene.renderLakeTrack(
          state.step,
          state.avatar,
          Object.values(state.roomPlayers),
          state.playerId,
          state.level
        );
      } else if (state.screen === 'finish') {
        renderLeaderboardAndPodium();
      }
    });

    if (state.unsubscribeAll) state.unsubscribeAll();
    state.unsubscribeAll = window.BuzulApp.DB.subscribeAllRooms((allMap) => {
      state.allPlayers = allMap || {};
      if (state.screen === 'finish' && state.lbScope === 'all') {
        renderLeaderboardAndPodium();
      }
    });

    syncPlayerState('playing');
    startTimer();
    renderGameHUD();
    renderCurrentQuestion();
  }

  function startTimer() {
    if (state.timerInterval) clearInterval(state.timerInterval);
    state.timerInterval = setInterval(() => {
      if (state.screen !== 'game') return;
      state.elapsedMs = Date.now() - state.startedAt;
      const el = document.getElementById('hud-timer');
      if (el) el.textContent = formatTime(state.elapsedMs);
    }, 500);
  }

  function stopTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function stopQuestionHazards() {
    if (state.countdownInterval) {
      clearInterval(state.countdownInterval);
      state.countdownInterval = null;
    }
    if (state.shuffleInterval) {
      clearInterval(state.shuffleInterval);
      state.shuffleInterval = null;
    }
  }

  /**
   * Seviye 2 (15 sn) ve Seviye 3 (10 sn) Eriyen Buz Geri Sayımı!
   */
  function startQuestionCountdown(lvlCfg) {
    if (state.countdownInterval) clearInterval(state.countdownInterval);
    const wrap = document.getElementById('melting-timer-wrap');
    const fill = document.getElementById('melting-timer-fill');
    const text = document.getElementById('melting-timer-text');
    const label = document.getElementById('melting-timer-label');

    if (!lvlCfg.timeLimitSec || lvlCfg.timeLimitSec <= 0) {
      if (wrap) wrap.classList.add('hidden');
      return;
    }

    const totalMs = lvlCfg.timeLimitSec * 1000;
    state.countdownRemainingMs = totalMs;
    state.countdownLastWholeSec = lvlCfg.timeLimitSec;

    if (wrap) {
      wrap.classList.remove('hidden', 'urgent', 'warning');
    }
    if (fill) fill.style.width = '100%';
    if (text) text.textContent = `${lvlCfg.timeLimitSec} sn`;
    if (label) {
      label.textContent =
        lvlCfg.level === 3
          ? '🔥 Buz Hızla Eriyor! (10 sn + Kayan Buzullar)'
          : '⏱️ Altındaki Buz Eriyor! (15 sn)';
    }

    const tickStep = 100;
    state.countdownInterval = setInterval(() => {
      if (state.screen !== 'game' || state.isAnimating) return;

      state.countdownRemainingMs = Math.max(0, state.countdownRemainingMs - tickStep);
      const pct = (state.countdownRemainingMs / totalMs) * 100;
      const wholeSec = Math.ceil(state.countdownRemainingMs / 1000);

      if (fill) fill.style.width = `${pct.toFixed(1)}%`;
      if (text) text.textContent = `${wholeSec} sn`;

      if (wrap) {
        wrap.classList.toggle('warning', pct <= 50 && pct > 30);
        wrap.classList.toggle('urgent', pct <= 30);
      }

      if (wholeSec !== state.countdownLastWholeSec && wholeSec > 0 && wholeSec <= 5) {
        state.countdownLastWholeSec = wholeSec;
        window.BuzulApp.Audio.playTick(wholeSec <= 3);
      }

      if (state.countdownRemainingMs <= 0) {
        stopQuestionHazards();
        handleQuestionTimeout();
      }
    }, tickStep);
  }

  /**
   * Seviye 3 Zorlayıcı Unsuru: Her 4.5 sn'de su akıntısıyla yüzen buzullar yer değiştirir!
   */
  function startIceShuffleTimer(lvlCfg) {
    if (state.shuffleInterval) clearInterval(state.shuffleInterval);
    if (!lvlCfg.shuffleIntervalMs || lvlCfg.shuffleIntervalMs <= 0) return;

    state.shuffleInterval = setInterval(() => {
      if (state.screen !== 'game' || state.isAnimating) return;
      const grid = document.getElementById('ice-floes-grid');
      if (!grid) return;

      const cards = Array.from(grid.children);
      if (cards.length < 2) return;

      window.BuzulApp.Audio.playIceShift();
      const shuffled = window.BuzulApp.shuffleArray(cards);
      grid.classList.add('grid-current-shift');
      shuffled.forEach((card) => {
        card.classList.add('floe-shifting');
        grid.appendChild(card);
      });

      window.BuzulApp.Scene.spawnFloatingText(
        document.getElementById('hero-penguin-wrap'),
        '🌊 AKINTI! BUZULLAR KAYDI!',
        'warning'
      );

      setTimeout(() => {
        grid.classList.remove('grid-current-shift');
        shuffled.forEach((card) => card.classList.remove('floe-shifting'));
      }, 480);
    }, lvlCfg.shuffleIntervalMs);
  }

  async function handleQuestionTimeout() {
    if (state.isAnimating) return;
    const q = state.deck[state.step];
    if (!q) return;

    const lvlCfg = getLevelConfig(state.level);

    // If Buzul Kalkanı is active, it refreezes the ice and buys a fresh countdown!
    if (state.shieldActive) {
      state.shieldActive = false;
      window.BuzulApp.Audio.playShieldBlock();
      window.BuzulApp.Scene.spawnFloatingText(
        document.getElementById('hero-penguin-wrap'),
        '🛡️ KALKAN BUZU YENİDEN DONDURDU!',
        'shield'
      );
      renderGameHUD();
      startQuestionCountdown(lvlCfg);
      startIceShuffleTimer(lvlCfg);
      return;
    }

    state.isAnimating = true;
    setPowerUpsDisabled(true);
    state.streak = 0;
    state.fellCount += 1;
    state.lives = Math.max(0, state.lives - 1);
    state.missedTypes[q.type] = (state.missedTypes[q.type] || 0) + 1;

    syncPlayerState(state.lives === 0 ? 'eliminated' : 'playing');
    triggerLifeLostFeedback();
    await window.BuzulApp.Scene.playTimeoutPlunge(state.avatar);
    renderGameHUD();
    showTipModal(q, '__timeout__', false);
  }

  function triggerLifeLostFeedback() {
    const flash = document.getElementById('damage-flash');
    if (flash) {
      flash.classList.remove('active');
      void flash.offsetWidth;
      flash.classList.add('active');
      setTimeout(() => flash.classList.remove('active'), 750);
    }
    const livesBox = document.getElementById('hud-lives-box');
    if (livesBox) {
      livesBox.classList.remove('life-lost-shake');
      void livesBox.offsetWidth;
      livesBox.classList.add('life-lost-shake');
      setTimeout(() => livesBox.classList.remove('life-lost-shake'), 600);
    }
    const heroWrap = document.getElementById('hero-penguin-wrap');
    if (heroWrap) {
      const msg =
        state.lives === 0
          ? '💔 SON CAN GİTTİ! (0/3)'
          : `💔 -1 CAN! (Kalan: ${state.lives}/3)`;
      window.BuzulApp.Scene.spawnFloatingText(heroWrap, msg, 'danger');
    }
  }

  function syncPlayerState(status = 'playing') {
    state.elapsedMs = Date.now() - state.startedAt;
    window.BuzulApp.DB.upsertPlayer(state.room, state.playerId, {
      name: state.playerName,
      avatar: state.avatar,
      level: state.level,
      step: state.step,
      score: state.score,
      lives: state.lives,
      streak: state.streak,
      maxStreak: state.maxStreak,
      fellCount: state.fellCount,
      missedTypes: state.missedTypes,
      elapsedMs: state.elapsedMs,
      status
    });
  }

  function renderGameHUD() {
    const perLvl = window.BuzulApp.CONFIG.QUESTIONS_PER_LEVEL;
    const lvlCfg = getLevelConfig(state.level);
    const localQuestionNum = Math.min((state.step % perLvl) + 1, perLvl);

    const roomEl = document.getElementById('hud-room-badge');
    if (roomEl) roomEl.textContent = state.room;
    const nameEl = document.getElementById('hud-player-name');
    if (nameEl) nameEl.textContent = state.playerName;

    // Level pill
    const lvlBadge = document.getElementById('hud-level-badge');
    if (lvlBadge) {
      lvlBadge.textContent = `${lvlCfg.icon} Seviye ${state.level}/3`;
      lvlBadge.className = `hud-level-pill lvl-${state.level}`;
    }

    // Overview strip labels
    const zStart = document.getElementById('lake-zone-start');
    const zMid = document.getElementById('level-challenge-pill');
    const zEnd = document.getElementById('lake-zone-end');
    if (zStart) zStart.textContent = `${lvlCfg.icon} Seviye ${state.level}: ${lvlCfg.name}`;
    if (zMid) zMid.textContent = lvlCfg.challengeBadge;
    if (zEnd) {
      zEnd.textContent =
        state.level === 1
          ? '🌬️ Seviye 2: Fırtına Boğazı'
          : state.level === 2
          ? '🦈 Seviye 3: Köpek Balığı Çukuru'
          : '🏰 Buzul Kalesi (Final)';
    }

    // Step counter within level
    const stepEl = document.getElementById('hud-step');
    if (stepEl) stepEl.textContent = `${localQuestionNum} / ${perLvl}`;

    // Score
    const scoreEl = document.getElementById('hud-score');
    if (scoreEl) scoreEl.textContent = state.score;

    // Combo Multiplier
    const mult = state.streak >= 5 ? 3 : state.streak >= 3 ? 2 : 1;
    const comboEl = document.getElementById('hud-combo');
    if (comboEl) {
      comboEl.textContent = mult > 1 ? `x${mult} (${state.streak} Seri)` : `${state.streak} Seri`;
      comboEl.className = `hud-combo-badge ${mult === 3 ? 'mega' : mult === 2 ? 'fire' : ''}`;
    }

    // Prominent 3-Lives Hearts Display (HUD + Stage Banner)
    const maxLives = window.BuzulApp.CONFIG.MAX_LIVES;
    const livesEl = document.getElementById('hud-lives');
    const livesCountEl = document.getElementById('hud-lives-count');
    const livesBox = document.getElementById('hud-lives-box');
    const stageBanner = document.getElementById('stage-lives-banner');

    if (livesCountEl) livesCountEl.textContent = `${state.lives}/${maxLives}`;
    if (livesBox) {
      livesBox.classList.toggle('low-lives', state.lives === 1);
      livesBox.classList.toggle('zero-lives', state.lives === 0);
    }
    if (livesEl) {
      livesEl.innerHTML = Array.from({ length: maxLives }, (_, i) => {
        const alive = i < state.lives;
        return `<span class="life-icon ${alive ? 'alive' : 'lost'}" title="${alive ? 'Can Hakkı' : 'Kaybedilen Can'}">${alive ? '❤️' : '🤍'}</span>`;
      }).join('');
    }
    if (stageBanner) {
      const hearts = Array.from({ length: maxLives }, (_, i) => (i < state.lives ? '❤️' : '🤍')).join('');
      const label =
        state.lives === 1
          ? '⚠️ SON CAN!'
          : state.lives === 0
          ? '💔 CAN BİTTİ!'
          : `${state.lives}/${maxLives} Can`;
      stageBanner.innerHTML = `${hearts} <span>${label}</span>`;
      stageBanner.classList.toggle('low-lives', state.lives <= 1);
    }

    // Power-up buttons
    const radarBtn = document.getElementById('btn-power-radar');
    if (radarBtn) {
      radarBtn.disabled = state.radarUsed || state.isAnimating;
      radarBtn.classList.toggle('used', state.radarUsed);
    }
    const shieldBtn = document.getElementById('btn-power-shield');
    if (shieldBtn) {
      shieldBtn.disabled = state.shieldUsed || state.isAnimating;
      shieldBtn.classList.toggle('used', state.shieldUsed);
      shieldBtn.classList.toggle('active-buff', state.shieldActive);
    }

    window.BuzulApp.Scene.setLakeDifficulty(state.level);
    window.BuzulApp.Scene.renderLakeTrack(
      state.step,
      state.avatar,
      Object.values(state.roomPlayers),
      state.playerId,
      state.level
    );
    window.BuzulApp.Scene.renderHeroPenguin(state.avatar, {
      expression: 'happy',
      stateClass: 'pg-idle',
      shield: state.shieldActive,
      comboLevel: state.streak
    });
  }

  function renderCurrentQuestion() {
    stopQuestionHazards();
    const q = state.deck[state.step];
    if (!q) {
      finishGame(true);
      return;
    }

    const perLvl = window.BuzulApp.CONFIG.QUESTIONS_PER_LEVEL;
    const totalSteps = window.BuzulApp.CONFIG.TOTAL_STEPS;
    const lvlCfg = getLevelConfig(state.level);
    const localNum = (state.step % perLvl) + 1;

    state.questionStartedAt = Date.now();

    const valueEl = document.getElementById('question-value');
    const contextEl = document.getElementById('question-context');
    const stepBadge = document.getElementById('question-step-pill');
    const globalBadge = document.getElementById('question-global-pill');
    if (valueEl) valueEl.textContent = q.prompt;
    if (contextEl) contextEl.textContent = q.context;
    if (stepBadge) stepBadge.textContent = `${lvlCfg.icon} SEVİYE ${state.level} • SORU ${localNum} / ${perLvl}`;
    if (globalBadge) globalBadge.textContent = `Toplam: ${state.step + 1} / ${totalSteps}`;

    // Render 4 (Level 1-2) or 5 (Level 3) Floating 2.5D Icebergs!
    const floesWrap = document.getElementById('ice-floes-grid');
    if (!floesWrap) return;

    floesWrap.classList.toggle('five-cols', q.choices.length >= 5);

    const yOffsets = [10, -8, 12, -4, 8];
    const baseDur = state.level === 3 ? 2.4 : state.level === 2 ? 3.0 : 3.9;
    const driftDurs = [baseDur, baseDur + 0.4, baseDur + 0.2, baseDur + 0.55, baseDur + 0.3];

    floesWrap.innerHTML = q.choices
      .map((typeId, index) => {
        const dt = window.BuzulApp.DATA_TYPES[typeId];
        return `
          <button type="button" class="ice-floe-card floe-drift-in" data-type="${typeId}"
                  style="--floe-accent:${dt.color}; --bob-delay:${(index * 0.35).toFixed(2)}s; --drift-dur:${driftDurs[index % 5].toFixed(2)}s; --y-offset:${yOffsets[index % 5]}px; --enter-delay:${index * 60}ms;">
            <div class="floe-crack-overlay" aria-hidden="true">
              <svg viewBox="0 0 220 120" preserveAspectRatio="none">
                <path d="M110,5 L98,38 L128,62 L85,95 L112,118 M98,38 L45,52 M128,62 L182,48 M85,95 L42,98"
                      fill="none" stroke="#ff2a5f" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <div class="floe-surface">
              <div class="floe-snow-gloss" aria-hidden="true"></div>
              <span class="floe-icon">${dt.icon}</span>
              <span class="floe-title">${dt.label}</span>
              <span class="floe-code">${dt.badge}</span>
            </div>
            <div class="floe-ice-depth"></div>
            <div class="floe-underwater-keel" aria-hidden="true"></div>
            <div class="floe-water-foam" aria-hidden="true"></div>
            <div class="floe-water-ripple" aria-hidden="true"></div>
          </button>
        `;
      })
      .join('');

    floesWrap.querySelectorAll('.ice-floe-card').forEach((card) => {
      card.addEventListener('click', () => handleChoiceClick(card));
    });

    window.BuzulApp.Scene.playPenguinWalkStep(state.avatar, state.shieldActive, state.streak);
    startQuestionCountdown(lvlCfg);
    startIceShuffleTimer(lvlCfg);
  }

  async function handleChoiceClick(floeEl) {
    if (state.isAnimating || floeEl.disabled || floeEl.classList.contains('floe-eliminated')) return;
    const q = state.deck[state.step];
    if (!q) return;

    stopQuestionHazards();
    state.isAnimating = true;
    setPowerUpsDisabled(true);

    const chosenType = floeEl.dataset.type;
    const isCorrect = chosenType === q.type;
    const perLvl = window.BuzulApp.CONFIG.QUESTIONS_PER_LEVEL;
    const totalSteps = window.BuzulApp.CONFIG.TOTAL_STEPS;
    const lvlCfg = getLevelConfig(state.level);

    if (isCorrect) {
      state.streak += 1;
      state.maxStreak = Math.max(state.maxStreak, state.streak);
      const comboMult = state.streak >= 5 ? 3 : state.streak >= 3 ? 2 : 1;
      const elapsedQ = (Date.now() - state.questionStartedAt) / 1000;
      const speedBonus = Math.max(0, Math.round(window.BuzulApp.CONFIG.SPEED_BONUS_MAX - elapsedQ * 4));
      const earned = Math.round((window.BuzulApp.CONFIG.BASE_POINTS * comboMult + speedBonus) * (lvlCfg.scoreMult || 1));
      state.score += earned;
      state.step += 1;

      const reachedEnd = state.step >= totalSteps;
      const completedLevel = !reachedEnd && state.step % perLvl === 0;

      syncPlayerState(reachedEnd ? 'finished' : 'playing');
      await window.BuzulApp.Scene.playCorrectJump(floeEl, state.avatar, earned, state.streak, state.shieldActive);

      state.isAnimating = false;
      if (reachedEnd) {
        finishGame(true);
      } else if (completedLevel) {
        triggerLevelUpTransition();
      } else {
        renderGameHUD();
        renderCurrentQuestion();
      }
    } else {
      state.missedTypes[q.type] = (state.missedTypes[q.type] || 0) + 1;

      if (state.shieldActive) {
        state.shieldActive = false;
        syncPlayerState('playing');
        await window.BuzulApp.Scene.playShieldDeflect(floeEl, state.avatar, state.streak);
        floeEl.classList.add('floe-eliminated');
        floeEl.disabled = true;
        showTipModal(q, chosenType, true);
      } else {
        state.streak = 0;
        state.fellCount += 1;
        state.lives = Math.max(0, state.lives - 1);
        syncPlayerState(state.lives === 0 ? 'eliminated' : 'playing');
        renderGameHUD();
        triggerLifeLostFeedback();

        await window.BuzulApp.Scene.playWrongSharkScene(floeEl, state.avatar);
        floeEl.classList.add('floe-eliminated');
        floeEl.disabled = true;
        renderGameHUD();
        showTipModal(q, chosenType, false);
      }
    }
  }

  // ============== LEVEL TRANSITION (1 -> 2, 2 -> 3) ==============

  function triggerLevelUpTransition() {
    const finishedLevel = state.level;
    const nextLevel = Math.min(window.BuzulApp.CONFIG.TOTAL_LEVELS, finishedLevel + 1);
    const nextCfg = getLevelConfig(nextLevel);

    // Level Clear Rewards
    state.score += window.BuzulApp.CONFIG.LEVEL_CLEAR_BONUS;
    const lifeRecovered = state.lives < window.BuzulApp.CONFIG.MAX_LIVES;
    if (lifeRecovered) state.lives += 1;
    // Refresh Power-Ups for the harder next level!
    state.radarUsed = false;
    state.shieldUsed = false;
    state.shieldActive = false;
    state.level = nextLevel;

    syncPlayerState('playing');
    window.BuzulApp.Audio.playLevelUp();

    document.getElementById('lvlup-badge').textContent = `🎉 SEVİYE ${finishedLevel} TAMAMLANDI!`;
    document.getElementById('lvlup-next-title').textContent = `${nextCfg.icon} Seviye ${nextLevel}: ${nextCfg.name}`;
    document.getElementById('lvlup-desc').textContent = nextCfg.challengeDesc;
    document.getElementById('lvlup-challenge').textContent = nextCfg.challengeBadge;

    const lifePill = document.getElementById('lvlup-life-reward');
    if (lifePill) {
      lifePill.textContent = lifeRecovered ? '🐟 +1 Can Yenilendi!' : '🐟 Canların Tam (3/3)';
    }

    document.getElementById('level-up-modal')?.classList.remove('hidden');
  }

  function handleLevelContinue() {
    window.BuzulApp.Audio.playJump();
    document.getElementById('level-up-modal')?.classList.add('hidden');
    renderGameHUD();
    renderCurrentQuestion();
  }

  // ============== TIP MODAL ==============

  function showTipModal(question, chosenType, shielded) {
    const modal = document.getElementById('tip-modal');
    if (!modal) return;

    const correctDt = window.BuzulApp.DATA_TYPES[question.type];
    const chosenDt = window.BuzulApp.DATA_TYPES[chosenType];
    const isTimeout = chosenType === '__timeout__';

    document.getElementById('tip-badge').textContent = shielded
      ? '🛡️ Buzul Kalkanı Seni Korudu!'
      : state.lives === 0
      ? '🦈 Son Canını Kaybettin!'
      : isTimeout
      ? '⏱️ Süre Doldu! Buz Eridi!'
      : '💡 Neden Yanlıştı?';

    document.getElementById('tip-badge').className = `tip-badge ${shielded ? 'shield' : 'danger'}`;
    document.getElementById('tip-prompt').textContent = `${question.prompt} — (${question.context})`;
    document.getElementById('tip-chosen').textContent = isTimeout
      ? 'Süre Doldu (Cevap Verilemedi)'
      : chosenDt
      ? chosenDt.label
      : chosenType;
    document.getElementById('tip-correct').textContent = `${correctDt.icon} ${correctDt.label}`;
    document.getElementById('tip-explanation').textContent = question.explanation;

    const tipLivesBar = document.getElementById('tip-lives-bar');
    if (tipLivesBar) {
      const maxLives = window.BuzulApp.CONFIG.MAX_LIVES;
      const hearts = Array.from({ length: maxLives }, (_, i) => (i < state.lives ? '❤️' : '🤍')).join(' ');
      const statusTxt = shielded
        ? `Kalkan korudu! Can Hakkın: ${state.lives}/${maxLives}`
        : state.lives === 0
        ? '3 Can Hakkın Tükendi — Oyun Sona Erdi!'
        : state.lives === 1
        ? '⚠️ Dikkat: Sadece 1 Can Hakkın Kaldı!'
        : `Kalan Can Hakkın: ${state.lives} / ${maxLives}`;
      tipLivesBar.innerHTML = `<span class="tip-hearts">${hearts}</span><strong>${statusTxt}</strong>`;
      tipLivesBar.className = `tip-lives-bar ${state.lives <= 1 && !shielded ? 'critical' : ''}`;
    }

    const btn = document.getElementById('btn-tip-continue');
    if (btn) {
      btn.textContent = state.lives === 0 ? 'Sonuçları ve Liderlik Tablosunu Gör →' : 'Anladım, Devam Et →';
    }

    modal.classList.remove('hidden');
  }

  function handleTipContinue() {
    window.BuzulApp.Audio.playClick();
    const modal = document.getElementById('tip-modal');
    if (modal) modal.classList.add('hidden');
    state.isAnimating = false;

    if (state.lives === 0) {
      finishGame(false);
    } else {
      renderGameHUD();
      const lvlCfg = getLevelConfig(state.level);
      startQuestionCountdown(lvlCfg);
      startIceShuffleTimer(lvlCfg);
    }
  }

  // ============== POWER-UPS ==============

  function setPowerUpsDisabled(disabled) {
    const r = document.getElementById('btn-power-radar');
    const s = document.getElementById('btn-power-shield');
    if (r) r.disabled = disabled || state.radarUsed;
    if (s) s.disabled = disabled || state.shieldUsed;
  }

  function activateIceRadar() {
    if (state.radarUsed || state.isAnimating) return;
    const q = state.deck[state.step];
    if (!q) return;

    const floes = Array.from(document.querySelectorAll('.ice-floe-card')).filter(
      (el) => el.dataset.type !== q.type && !el.classList.contains('floe-eliminated')
    );
    if (floes.length < 1) return;

    state.radarUsed = true;
    window.BuzulApp.Audio.playRadar();

    const toCrack = window.BuzulApp.shuffleArray(floes).slice(0, 2);
    toCrack.forEach((el) => {
      el.classList.add('floe-cracking', 'floe-radar-hit');
      el.disabled = true;
      window.BuzulApp.Scene.spawnIceParticles(el, 12, 'ice');
      setTimeout(() => {
        el.classList.add('floe-shattered', 'floe-eliminated');
      }, 420);
    });

    window.BuzulApp.Scene.spawnFloatingText(
      document.getElementById('hero-penguin-wrap'),
      '📡 BUZ RADARI: 2 YANLIŞ ELENDİ!',
      'shield'
    );
    renderGameHUD();
  }

  function activateGlacierShield() {
    if (state.shieldUsed || state.isAnimating) return;
    state.shieldUsed = true;
    state.shieldActive = true;
    window.BuzulApp.Audio.playShieldBlock();
    window.BuzulApp.Scene.spawnFloatingText(
      document.getElementById('hero-penguin-wrap'),
      '🛡️ BUZUL KALKANI AKTİF!',
      'shield'
    );
    renderGameHUD();
  }

  // ============== FINISH CELEBRATION & LEADERBOARD ==============

  function finishGame(completed) {
    stopTimer();
    stopQuestionHazards();
    syncPlayerState(completed ? 'finished' : 'eliminated');
    showScreen('finish');

    const totalSteps = window.BuzulApp.CONFIG.TOTAL_STEPS;
    const titleEl = document.getElementById('finish-title');
    const subEl = document.getElementById('finish-subtitle');
    if (completed) {
      if (titleEl) titleEl.textContent = '🎉 3 Seviyeyi de Geçip Buzul Kalesine Ulaştın!';
      if (subEl) subEl.textContent = `Muhteşemsin ${state.playerName}! 30 soruluk tüm Veri Türleri macerasını başarıyla tamamladın.`;
      window.BuzulApp.Audio.playVictory();
      window.BuzulApp.Scene.launchCelebration();
    } else {
      if (titleEl) titleEl.textContent = '🦈 Köpek Balıklarından Kıl Payı Kurtuldun!';
      if (subEl) subEl.textContent = `Seviye ${state.level}'de ${state.step}/${totalSteps} soru ilerledin ve ${state.score} puan topladın. Tekrar deneyip kaleye ulaşabilirsin!`;
    }

    document.getElementById('finish-stat-score').textContent = state.score;
    document.getElementById('finish-stat-time').textContent = formatTime(state.elapsedMs);
    document.getElementById('finish-stat-streak').textContent = state.maxStreak;
    document.getElementById('finish-stat-steps').textContent = `${state.step} / ${totalSteps}`;

    renderLeaderboardAndPodium();
  }

  function renderLeaderboardAndPodium() {
    const sourceMap = state.lbScope === 'all' ? state.allPlayers : state.roomPlayers;
    const players = window.BuzulApp.DB.enrichPlayersWithBadges(sourceMap);
    const totalSteps = window.BuzulApp.CONFIG.TOTAL_STEPS;

    const me = players.find((p) => p.id === state.playerId);
    const myBadgesWrap = document.getElementById('finish-my-badges');
    if (myBadgesWrap) {
      const badgeIds = me ? me.computedBadges : [];
      if (!badgeIds.length) {
        myBadgesWrap.innerHTML = `<span class="earned-badge-pill muted">🧭 Kâşif Adayı — Rozet kazanmak için 3 seviyeyi hatasız veya hızlı tamamla!</span>`;
      } else {
        myBadgesWrap.innerHTML = badgeIds
          .map((id) => {
            const b = window.BuzulApp.BADGES[id];
            return b
              ? `<span class="earned-badge-pill" title="${b.desc}">${b.icon} <strong>${b.name}</strong></span>`
              : '';
          })
          .join('');
      }
    }

    const lbRoom = document.getElementById('lb-room-name');
    if (lbRoom) lbRoom.textContent = state.lbScope === 'all' ? 'Tüm Şubeler' : state.room;
    const lbCount = document.getElementById('lb-player-count');
    if (lbCount) lbCount.textContent = `👥 ${players.length} Kâşif`;
    document.getElementById('btn-lb-scope-room')?.classList.toggle('active', state.lbScope === 'room');
    document.getElementById('btn-lb-scope-all')?.classList.toggle('active', state.lbScope === 'all');

    const podiumEl = document.getElementById('live-podium');
    if (podiumEl) {
      const top3 = [players[1], players[0], players[2]];
      const tiers = [
        { pos: 2, medal: '🥈', cls: 'second' },
        { pos: 1, medal: '🥇', cls: 'first' },
        { pos: 3, medal: '🥉', cls: 'third' }
      ];

      podiumEl.innerHTML = tiers
        .map((tier, i) => {
          const p = top3[i];
          if (!p) {
            return `
              <div class="podium-col ${tier.cls} empty">
                <div class="podium-block">
                  <span class="podium-medal">${tier.medal}</span>
                  <span class="podium-rank">${tier.pos}.</span>
                </div>
              </div>
            `;
          }
          return `
            <div class="podium-col ${tier.cls} ${p.id === state.playerId ? 'is-me' : ''}">
              <div class="podium-avatar">
                ${window.BuzulApp.renderPenguinSVG(p.avatar || {}, { expression: 'celebrate', stateClass: 'pg-idle' })}
              </div>
              <div class="podium-name">${escapeHtml(p.name)}</div>
              <div class="podium-score">${p.score || 0} Puan</div>
              <div class="podium-block">
                <span class="podium-medal">${tier.medal}</span>
                <span class="podium-time">${formatTime(p.elapsedMs)}</span>
              </div>
            </div>
          `;
        })
        .join('');
    }

    const tbody = document.getElementById('leaderboard-body');
    if (tbody) {
      if (!players.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="lb-empty">Henüz sıralama verisi yok.</td></tr>`;
      } else {
        tbody.innerHTML = players
          .map((p) => {
            const badgesHtml = (p.computedBadges || [])
              .map((id) => {
                const b = window.BuzulApp.BADGES[id];
                return b ? `<span class="lb-badge-chip" title="${b.desc}">${b.icon} ${b.name}</span>` : '';
              })
              .join('');

            const lvlText = p.level ? `Sv.${p.level} • ` : '';
            const roomTag = state.lbScope === 'all' && p.room ? `<span class="lb-room-chip">${escapeHtml(p.room)}</span>` : '';
            return `
              <tr class="${p.id === state.playerId ? 'lb-me-row' : ''}">
                <td class="lb-rank">#${p.rank}</td>
                <td class="lb-avatar-td">
                  <div class="lb-avatar-wrap">${window.BuzulApp.renderPenguinSVG(p.avatar || {}, { expression: p.status === 'finished' ? 'celebrate' : 'happy' })}</div>
                </td>
                <td class="lb-name-td">
                  <strong>${escapeHtml(p.name)}</strong>
                  ${roomTag}
                  ${p.id === state.playerId ? '<span class="me-tag">Sen</span>' : ''}
                  <small>${p.status === 'finished' ? '🏆 3 Seviyeyi Tamamladı' : `${lvlText}Soru ${p.step || 0}/${totalSteps}`}</small>
                </td>
                <td class="lb-score-td">${p.score || 0}</td>
                <td class="lb-time-td">${formatTime(p.elapsedMs)}</td>
                <td class="lb-badges-td">${badgesHtml || '<span class="muted-dash">—</span>'}</td>
              </tr>
            `;
          })
          .join('');
      }
    }
  }

  // ============== INITIALIZATION & EVENTS ==============

  function updateCloudPill(status) {
    const pill = document.getElementById('topbar-cloud-pill');
    if (!pill) return;
    if (status.isFirebase) {
      pill.className = 'topbar-pill online';
      pill.textContent = '🟢 Canlı Bulut (Firebase)';
      pill.title = 'Özel Firebase Realtime Database bağlı: Tüm cihazlar ve ağlar anlık senkronize!';
    } else if (status.isCloud) {
      pill.className = 'topbar-pill online';
      pill.textContent = '🟢 Canlı Bulut Ağı';
      pill.title = `${status.brokerLabel || 'Bulut Ağı'} aktif: Farklı cihaz ve ağlardaki tüm öğrenciler anlık senkronize!`;
    } else if (status.isConnecting) {
      pill.className = 'topbar-pill local';
      pill.textContent = '🟡 Buluta Bağlanıyor...';
      pill.title = 'Gerçek zamanlı çok oyunculu bulut sunucusuna bağlanılıyor...';
    } else {
      pill.className = 'topbar-pill local';
      pill.textContent = '❄️ Çevrimdışı (Yerel)';
      pill.title = 'İnternet bağlantısı bulunamadı; şu an yalnızca bu cihazda yerel mod aktif.';
    }
  }

  function renderGuideModal() {
    const body = document.getElementById('guide-modal-grid');
    if (!body) return;
    body.innerHTML = Object.values(window.BuzulApp.DATA_TYPES)
      .map(
        (dt) => `
        <div class="guide-card" style="--g-color:${dt.color}">
          <div class="guide-head"><span>${dt.icon}</span> <strong>${dt.label}</strong></div>
          <p>${dt.hint}</p>
        </div>
      `
      )
      .join('');
  }

  function init() {
    window.BuzulApp.DB.init();
    window.BuzulApp.DB.onStatusChange(updateCloudPill);
    window.BuzulApp.Scene.initSnow();
    window.BuzulApp.Scene.initParallax();
    window.BuzulApp.Teacher.bindEvents();

    const params = new URLSearchParams(window.location.search);
    const paramRoom = params.get('room');
    if (paramRoom) {
      const clean = window.BuzulApp.DB.sanitizeRoomId(paramRoom);
      state.room = clean;
      if (!window.BuzulApp.CONFIG.CLASS_ROOMS.includes(clean)) {
        const customInput = document.getElementById('custom-room-input');
        if (customInput) customInput.value = clean;
      }
    }

    renderStudio();
    renderRoomPicker();
    renderGuideModal();

    document.getElementById('btn-sound-toggle')?.addEventListener('click', () => {
      const muted = window.BuzulApp.Audio.toggleMute();
      const btn = document.getElementById('btn-sound-toggle');
      if (btn) {
        btn.textContent = muted ? '🔇 Ses Kapalı' : '🔊 Ses Açık';
        btn.classList.toggle('muted', muted);
      }
    });

    document.getElementById('btn-open-teacher')?.addEventListener('click', () => {
      window.BuzulApp.Audio.unlock();
      window.BuzulApp.Audio.playClick();
      window.BuzulApp.Teacher.openPanel(state.room);
    });

    // Lobby Events
    document.getElementById('btn-randomize-penguin')?.addEventListener('click', randomizeAvatar);
    document.getElementById('custom-room-input')?.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      if (val) {
        state.room = window.BuzulApp.DB.sanitizeRoomId(val);
        document.querySelectorAll('.room-pill').forEach((p) => p.classList.remove('active'));
      }
    });
    document.getElementById('btn-start-game')?.addEventListener('click', startGame);
    document.getElementById('nickname-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') startGame();
    });

    document.getElementById('btn-open-guide')?.addEventListener('click', () => {
      window.BuzulApp.Audio.unlock();
      window.BuzulApp.Audio.playClick();
      document.getElementById('guide-modal')?.classList.remove('hidden');
    });
    document.getElementById('btn-close-guide')?.addEventListener('click', () => {
      document.getElementById('guide-modal')?.classList.add('hidden');
    });

    // Game Events
    document.getElementById('btn-power-radar')?.addEventListener('click', activateIceRadar);
    document.getElementById('btn-power-shield')?.addEventListener('click', activateGlacierShield);
    document.getElementById('btn-tip-continue')?.addEventListener('click', handleTipContinue);
    document.getElementById('btn-level-continue')?.addEventListener('click', handleLevelContinue);
    document.getElementById('btn-exit-to-lobby')?.addEventListener('click', () => {
      if (window.confirm('Mevcut oyundan çıkıp penguen stüdyosuna dönmek istiyor musun?')) {
        stopTimer();
        stopQuestionHazards();
        showScreen('lobby');
      }
    });

    // Finish Events
    document.getElementById('btn-play-again')?.addEventListener('click', startGame);
    document.getElementById('btn-back-studio')?.addEventListener('click', () => {
      window.BuzulApp.Audio.playClick();
      showScreen('lobby');
    });
    document.getElementById('btn-lb-scope-room')?.addEventListener('click', () => {
      window.BuzulApp.Audio.playClick();
      state.lbScope = 'room';
      renderLeaderboardAndPodium();
    });
    document.getElementById('btn-lb-scope-all')?.addEventListener('click', () => {
      window.BuzulApp.Audio.playClick();
      state.lbScope = 'all';
      renderLeaderboardAndPodium();
    });

    if (params.get('teacher') === '1') {
      window.BuzulApp.Teacher.openPanel(state.room);
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    getState: () => state
  };
})();
