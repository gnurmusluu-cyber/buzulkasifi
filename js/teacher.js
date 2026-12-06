/**
 * Buzul Kâşifi — Öğretmen Kontrol Paneli (PIN: gg1234) & Canlı Projeksiyon Modu
 */
window.BuzulApp = window.BuzulApp || {};

window.BuzulApp.Teacher = (function () {
  let unlocked = false;
  let activeRoom = '9-A';
  let unsubscribe = null;
  let latestPlayers = {};
  let projectionMode = false;

  function formatTime(ms) {
    if (!ms || ms <= 0) return '00:00';
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function openPanel(defaultRoom) {
    if (defaultRoom) activeRoom = window.BuzulApp.DB.sanitizeRoomId(defaultRoom);
    const overlay = document.getElementById('teacher-overlay');
    if (!overlay) return;
    overlay.classList.remove('hidden');

    if (unlocked) {
      showDashboard();
    } else {
      document.getElementById('teacher-pin-gate').classList.remove('hidden');
      document.getElementById('teacher-dashboard').classList.add('hidden');
      const pinInput = document.getElementById('teacher-pin-input');
      if (pinInput) {
        pinInput.value = '';
        setTimeout(() => pinInput.focus(), 60);
      }
      document.getElementById('teacher-pin-error').textContent = '';
    }
  }

  function closePanel() {
    const overlay = document.getElementById('teacher-overlay');
    if (overlay) overlay.classList.add('hidden');
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
    projectionMode = false;
    document.body.classList.remove('projection-active');
  }

  function verifyPin() {
    const input = document.getElementById('teacher-pin-input');
    const errEl = document.getElementById('teacher-pin-error');
    if (!input) return;

    if (input.value.trim().toLowerCase() === window.BuzulApp.CONFIG.TEACHER_PIN.toLowerCase()) {
      unlocked = true;
      window.BuzulApp.Audio.playCorrect(2);
      showDashboard();
    } else {
      errEl.textContent = 'Hatalı PIN! Lütfen tekrar deneyin.';
      input.classList.add('shake-input');
      setTimeout(() => input.classList.remove('shake-input'), 450);
    }
  }

  function showDashboard() {
    document.getElementById('teacher-pin-gate').classList.add('hidden');
    document.getElementById('teacher-dashboard').classList.remove('hidden');
    renderRoomTabs();
    syncFirebaseInputs();
    switchRoom(activeRoom);
  }

  function renderRoomTabs() {
    const wrap = document.getElementById('teacher-room-tabs');
    if (!wrap) return;
    const rooms = window.BuzulApp.CONFIG.CLASS_ROOMS;
    wrap.innerHTML = rooms
      .map(
        (r) => `
          <button class="t-room-btn ${r === activeRoom ? 'active' : ''}" data-room="${r}">${r}</button>
        `
      )
      .join('');
    wrap.querySelectorAll('.t-room-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.BuzulApp.Audio.playClick();
        switchRoom(btn.dataset.room);
      });
    });

    const customInput = document.getElementById('teacher-custom-room');
    if (customInput && !rooms.includes(activeRoom)) {
      customInput.value = activeRoom;
    }
  }

  function switchRoom(roomId) {
    activeRoom = window.BuzulApp.DB.sanitizeRoomId(roomId);
    const label = document.getElementById('teacher-active-room-label');
    if (label) label.textContent = activeRoom;
    renderRoomTabs();

    if (unsubscribe) unsubscribe();
    unsubscribe = window.BuzulApp.DB.subscribeRoom(activeRoom, (playersMap) => {
      latestPlayers = playersMap || {};
      renderLiveMonitor();
    });
  }

  function renderLiveMonitor() {
    const players = window.BuzulApp.DB.enrichPlayersWithBadges(latestPlayers);
    const total = players.length;
    const finished = players.filter((p) => p.status === 'finished').length;
    const active = players.filter((p) => p.status === 'playing').length;
    const avgScore = total ? Math.round(players.reduce((s, p) => s + (p.score || 0), 0) / total) : 0;

    // Aggregate most missed data type across class
    const mistakeCounts = {};
    players.forEach((p) => {
      if (p.missedTypes) {
        Object.entries(p.missedTypes).forEach(([k, v]) => {
          mistakeCounts[k] = (mistakeCounts[k] || 0) + v;
        });
      }
    });
    let hardestType = 'Henüz yok';
    let maxMistakes = 0;
    Object.entries(mistakeCounts).forEach(([k, v]) => {
      if (v > maxMistakes && window.BuzulApp.DATA_TYPES[k]) {
        maxMistakes = v;
        hardestType = `${window.BuzulApp.DATA_TYPES[k].shortLabel} (${v} hata)`;
      }
    });

    // Update KPI cards
    setText('t-stat-total', total);
    setText('t-stat-active', active);
    setText('t-stat-finished', finished);
    setText('t-stat-avg', avgScore);
    setText('t-stat-hardest', hardestType);

    // Render Wide Live Lake Projection Map (3 Levels x 10 Questions = 30 Steps)
    const totalSteps = window.BuzulApp.CONFIG.TOTAL_STEPS || 30;
    const lakeMap = document.getElementById('teacher-lake-projection');
    if (lakeMap) {
      const milestones = [
        { step: 0, label: '🚩', cls: 'start', title: 'Başlangıç' },
        { step: 5, label: '5', cls: '', title: 'Seviye 1 • 5. Soru' },
        { step: 10, label: '🌬️', cls: 'lvl-gate', title: 'Seviye 2: Fırtına Boğazı (10/30)' },
        { step: 15, label: '15', cls: '', title: 'Seviye 2 • 15. Soru' },
        { step: 20, label: '🦈', cls: 'lvl-gate', title: 'Seviye 3: Köpek Balığı Çukuru (20/30)' },
        { step: 25, label: '25', cls: '', title: 'Seviye 3 • 25. Soru' },
        { step: 30, label: '🏰', cls: 'castle', title: 'Buzul Kalesi (30/30)' }
      ];

      const stepsHtml = milestones
        .map((m) => {
          const pct = 4 + (m.step / totalSteps) * 92;
          return `
            <div class="t-step-col" style="left:${pct}%;" title="${m.title}">
              <div class="t-step-dot ${m.cls}">${m.label}</div>
            </div>
          `;
        })
        .join('');

      const penguinsHtml = players
        .map((p, idx) => {
          const step = Math.max(0, Math.min(totalSteps, p.step || 0));
          const leftPct = 4 + (step / totalSteps) * 92;
          const rowLane = 18 + (idx % 5) * 16;
          const expr = p.status === 'finished' ? 'celebrate' : p.lives === 0 ? 'shocked' : 'happy';
          return `
            <div class="t-lake-penguin ${p.status}" style="left:${leftPct}%; top:${rowLane}%;" title="${escapeHtml(p.name)} — Seviye ${p.level || 1} • Soru ${step}/${totalSteps}">
              <div class="t-lake-avatar">${window.BuzulApp.renderPenguinSVG(p.avatar || {}, { expression: expr })}</div>
              <div class="t-lake-name">${escapeHtml(p.name.slice(0, 12))}</div>
            </div>
          `;
        })
        .join('');

      lakeMap.innerHTML = `
        <div class="t-zone-bands">
          <span class="t-zone z1">❄️ Seviye 1</span>
          <span class="t-zone z2">🌬️ Seviye 2 (15sn)</span>
          <span class="t-zone z3">🦈 Seviye 3 (10sn)</span>
        </div>
        <div class="t-lake-track-line"></div>
        ${stepsHtml}
        ${penguinsHtml || '<div class="t-empty-lake">Bu sınıfta henüz göle inen penguen yok. Öğrenciler katıldığında burada canlı görünecek!</div>'}
      `;
    }

    // Render Live Student Roster Table
    const listEl = document.getElementById('teacher-student-list');
    if (listEl) {
      if (!players.length) {
        listEl.innerHTML = `
          <div class="t-empty-state">
            <span>🐧</span>
            <p><strong>${escapeHtml(activeRoom)}</strong> odasında aktif öğrenci bekleniyor.</p>
            <small>İsterseniz yukarıdaki "Demo Sınıf Ekle" butonuyla canlı simülasyonu hemen izleyebilirsiniz.</small>
          </div>
        `;
      } else {
        listEl.innerHTML = players
          .map((p) => {
            const lives = p.lives !== undefined ? p.lives : 3;
            const heartsHtml = Array.from({ length: 3 }, (_, i) =>
              i < lives ? '<span class="t-life-on">🐟</span>' : '<span class="t-life-off">🦴</span>'
            ).join('');

            const curLvl = p.level || Math.min(3, Math.floor((p.step || 0) / 10) + 1);
            const statusBadge =
              p.status === 'finished'
                ? '<span class="t-status finished">🏆 3 Seviyeyi Bitirdi</span>'
                : p.status === 'eliminated'
                ? `<span class="t-status eliminated">🦈 Sv.${curLvl} Can Bitti</span>`
                : `<span class="t-status playing">Sv.${curLvl} • Soru ${Math.min((p.step || 0) + 1, totalSteps)}/${totalSteps}</span>`;

            const badgesHtml = (p.computedBadges || [])
              .map((bId) => {
                const b = window.BuzulApp.BADGES[bId];
                return b ? `<span class="mini-badge" title="${b.name}: ${b.desc}">${b.icon}</span>` : '';
              })
              .join('');

            const progressPct = Math.round(((p.step || 0) / totalSteps) * 100);

            return `
              <div class="t-student-row">
                <div class="t-rank">#${p.rank}</div>
                <div class="t-avatar-cell">${window.BuzulApp.renderPenguinSVG(p.avatar || {}, { expression: p.status === 'finished' ? 'celebrate' : 'happy' })}</div>
                <div class="t-info-cell">
                  <div class="t-name-line">
                    <strong>${escapeHtml(p.name)}</strong>
                    ${statusBadge}
                    <span class="t-badges-inline">${badgesHtml}</span>
                  </div>
                  <div class="t-progress-bar">
                    <div class="t-progress-fill" style="width:${progressPct}%"></div>
                  </div>
                </div>
                <div class="t-lives-cell" title="Kalan Can">${heartsHtml}</div>
                <div class="t-score-cell">
                  <strong>${p.score || 0}</strong>
                  <small>${formatTime(p.elapsedMs)}</small>
                </div>
              </div>
            `;
          })
          .join('');
      }
    }
  }

  function syncFirebaseInputs() {
    const status = window.BuzulApp.DB.getStatus();
    const urlInput = document.getElementById('fb-url-input');
    const badge = document.getElementById('t-cloud-status');
    if (urlInput && status.databaseURL) {
      urlInput.value = status.databaseURL;
    }
    if (badge) {
      if (status.isFirebase) {
        badge.className = 'cloud-pill online';
        badge.textContent = '🟢 Özel Firebase Bulutu Aktif (Tüm Ağlar)';
      } else if (status.isCloud) {
        badge.className = 'cloud-pill online';
        badge.textContent = `🟢 Canlı Bulut Ağı Aktif (${status.brokerLabel || 'WSS'} — Farklı Cihaz/Ağ Senkronize)`;
      } else if (status.isConnecting) {
        badge.className = 'cloud-pill local';
        badge.textContent = '🟡 Bulut Sunucusuna Bağlanılıyor...';
      } else {
        badge.className = 'cloud-pill local';
        badge.textContent = '❄️ Çevrimdışı Yerel Mod (İnternet Yok)';
      }
    }
  }

  function handleSaveFirebase() {
    const raw = (document.getElementById('fb-url-input')?.value || '').trim();
    const msgEl = document.getElementById('fb-config-msg');
    if (!raw) {
      window.BuzulApp.DB.disconnectFirebase();
      syncFirebaseInputs();
      if (msgEl) msgEl.textContent = 'Özel Firebase bağlantısı kaldırıldı.';
      return;
    }

    const parsed = window.BuzulApp.DB.parseFirebaseInput(raw);
    if (!parsed || !parsed.databaseURL) {
      if (msgEl) msgEl.textContent = '⚠️ Geçerli bir Firebase Realtime Database URL bulunamadı (örn: https://proje-default-rtdb.europe-west1.firebasedatabase.app).';
      return;
    }

    if (msgEl) msgEl.textContent = '⏳ Firebase bağlantısı ve yazma izinleri test ediliyor...';

    window.BuzulApp.DB.testFirebaseConnection(parsed).then((testRes) => {
      if (!testRes.ok) {
        if (msgEl) msgEl.textContent = '❌ ' + testRes.reason;
        return;
      }
      const res = window.BuzulApp.DB.connectFirebase(parsed);
      syncFirebaseInputs();
      if (res.ok) {
        if (msgEl) msgEl.textContent = '✅ Firebase Realtime Database doğrulandı ve bağlandı! Artık tüm cihaz ve ağlar anlık senkronize.';
        switchRoom(activeRoom);
      } else {
        if (msgEl) msgEl.textContent = '⚠️ ' + res.reason;
      }
    });
  }

  function copyShareLink() {
    const link = window.BuzulApp.DB.buildShareLink(activeRoom);
    const msgEl = document.getElementById('fb-config-msg');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(() => {
        if (msgEl) msgEl.textContent = `📋 ${activeRoom} sınıfı için öğrenci linki kopyalandı!`;
      });
    } else {
      prompt('Öğrenci Linkini Kopyalayın:', link);
    }
  }

  function toggleProjection() {
    projectionMode = !projectionMode;
    document.body.classList.toggle('projection-active', projectionMode);
    const btn = document.getElementById('btn-toggle-projection');
    if (btn) {
      btn.textContent = projectionMode ? '🖥️ Normal Görünüm' : '📽️ Projeksiyon Modu';
    }
    if (projectionMode && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (!projectionMode && document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function handleResetRoom() {
    const confirmed = window.confirm(
      `"${activeRoom}" sınıfındaki tüm öğrenci skorları ve ilerleme verileri sıfırlanacak. Emin misiniz?`
    );
    if (!confirmed) return;
    window.BuzulApp.DB.resetRoom(activeRoom).then(() => {
      window.BuzulApp.Audio.playClick();
    });
  }

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  }

  function bindEvents() {
    document.getElementById('btn-teacher-pin-submit')?.addEventListener('click', verifyPin);
    document.getElementById('teacher-pin-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') verifyPin();
    });
    document.getElementById('btn-close-teacher')?.addEventListener('click', closePanel);
    document.getElementById('btn-close-teacher-gate')?.addEventListener('click', closePanel);

    document.getElementById('btn-teacher-custom-go')?.addEventListener('click', () => {
      const val = document.getElementById('teacher-custom-room')?.value;
      if (val && val.trim()) switchRoom(val);
    });

    document.getElementById('btn-teacher-reset')?.addEventListener('click', handleResetRoom);
    document.getElementById('btn-toggle-projection')?.addEventListener('click', toggleProjection);
    document.getElementById('btn-teacher-demo')?.addEventListener('click', () => {
      window.BuzulApp.Audio.playClick();
      window.BuzulApp.DB.spawnDemoClass(activeRoom);
    });
    document.getElementById('btn-fb-connect')?.addEventListener('click', handleSaveFirebase);
    document.getElementById('btn-copy-share-link')?.addEventListener('click', copyShareLink);

    window.BuzulApp.DB.onStatusChange(() => syncFirebaseInputs());
  }

  return {
    bindEvents,
    openPanel,
    closePanel
  };
})();
