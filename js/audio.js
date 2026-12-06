/**
 * Buzul Kâşifi — Web Audio API Dinamik Müzik ve Ses Efektleri Motoru
 * Harici ses dosyasına ihtiyaç duymadan tüm efektleri ve kutup müziğini gerçek zamanlı sentezler.
 */
window.BuzulApp = window.BuzulApp || {};

window.BuzulApp.Audio = (function () {
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  // Dreamy Arctic pentatonic melody (Hz)
  const MELODY_NOTES = [
    523.25, 659.25, 783.99, 1046.5, 783.99, 659.25,
    587.33, 698.46, 880.0, 1174.66, 880.0, 698.46,
    493.88, 659.25, 783.99, 987.77, 783.99, 659.25,
    440.0, 523.25, 659.25, 880.0, 659.25, 523.25
  ];

  const BASS_NOTES = [130.81, 146.83, 123.47, 110.0];

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.75;
      masterGain.connect(ctx.destination);

      musicGain = ctx.createGain();
      musicGain.gain.value = 0.22;
      musicGain.connect(masterGain);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.85;
      sfxGain.connect(masterGain);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function createNoiseBuffer(durationSec) {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function playTone(freq, startOffset, duration, type = 'sine', volume = 0.25, destination = null) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + startOffset;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(destination || sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function startMusic() {
    const c = ensureContext();
    if (!c || musicTimer) return;

    musicTimer = setInterval(() => {
      if (muted || !ctx || ctx.state !== 'running') return;
      const note = MELODY_NOTES[musicStep % MELODY_NOTES.length];
      // Soft crystal celesta chime
      playTone(note, 0, 0.55, 'sine', 0.18, musicGain);
      playTone(note * 2, 0.01, 0.28, 'triangle', 0.04, musicGain);

      // Gentle warm aurora pad every 6 steps
      if (musicStep % 6 === 0) {
        const bass = BASS_NOTES[Math.floor(musicStep / 6) % BASS_NOTES.length];
        playTone(bass, 0, 2.2, 'triangle', 0.14, musicGain);
        playTone(bass * 1.5, 0, 2.0, 'sine', 0.08, musicGain);
      }
      musicStep += 1;
    }, 390);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function unlock() {
    ensureContext();
    if (!muted) startMusic();
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.75, ctx.currentTime, 0.04);
    }
    if (!muted) {
      ensureContext();
      startMusic();
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  // ============== SOUND EFFECTS ==============

  function playClick() {
    const c = ensureContext();
    if (!c || muted) return;
    playTone(880, 0, 0.06, 'sine', 0.14);
    playTone(1320, 0.02, 0.05, 'triangle', 0.08);
  }

  function playJump() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.28);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  function playCorrect(combo = 1) {
    const c = ensureContext();
    if (!c || muted) return;
    const boost = Math.min(combo - 1, 6) * 0.06;
    const mult = 1 + boost;
    playTone(523.25 * mult, 0.0, 0.18, 'triangle', 0.25);
    playTone(659.25 * mult, 0.08, 0.22, 'triangle', 0.26);
    playTone(783.99 * mult, 0.16, 0.32, 'sine', 0.3);
    if (combo >= 3) {
      playTone(1046.5 * mult, 0.24, 0.42, 'sine', 0.28);
    }
  }

  function playIceCrack() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    // Crisp filtered noise burst (ice fracture)
    for (let i = 0; i < 3; i++) {
      const src = c.createBufferSource();
      src.buffer = createNoiseBuffer(0.09);
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2400 + i * 750;
      filter.Q.value = 3.2;

      const gain = c.createGain();
      const t = now + i * 0.085;
      gain.gain.setValueAtTime(0.45, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(sfxGain);
      src.start(t);
    }
    // Deep cracking snap
    playTone(145, 0.04, 0.18, 'sawtooth', 0.18);
  }

  function playSplash() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;

    // Water splash noise sweep
    const src = c.createBufferSource();
    src.buffer = createNoiseBuffer(0.65);
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.6);
    filter.Q.value = 1.4;

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.55, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);
    src.start(now);

    // Bubble plop downward glide
    const osc = c.createOscillator();
    const og = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.25);
    og.gain.setValueAtTime(0.28, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(og);
    og.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  function playSharkTension() {
    const c = ensureContext();
    if (!c || muted) return;
    // Dramatic low two-note shark suspense motif (E2 -> F2 accelerating)
    const hits = [
      { f: 82.41, t: 0.0, d: 0.24 },
      { f: 87.31, t: 0.28, d: 0.24 },
      { f: 82.41, t: 0.62, d: 0.2 },
      { f: 87.31, t: 0.85, d: 0.2 },
      { f: 82.41, t: 1.1, d: 0.15 },
      { f: 87.31, t: 1.27, d: 0.15 },
      { f: 82.41, t: 1.44, d: 0.14 },
      { f: 92.5, t: 1.6, d: 0.32 }
    ];
    hits.forEach((h) => {
      playTone(h.f, h.t, h.d, 'sawtooth', 0.26);
      playTone(h.f * 0.5, h.t, h.d, 'triangle', 0.22);
    });
  }

  function playShieldBlock() {
    const c = ensureContext();
    if (!c || muted) return;
    playTone(587.33, 0, 0.18, 'sine', 0.28);
    playTone(880, 0.06, 0.26, 'triangle', 0.26);
    playTone(1318.5, 0.12, 0.4, 'sine', 0.22);
  }

  function playRadar() {
    const c = ensureContext();
    if (!c || muted) return;
    playTone(1100, 0, 0.25, 'sine', 0.22);
    playTone(1540, 0.16, 0.32, 'sine', 0.18);
    setTimeout(() => playIceCrack(), 220);
  }

  function playVictory() {
    const c = ensureContext();
    if (!c || muted) return;
    const fanfare = [
      { f: 523.25, t: 0.0, d: 0.16 },
      { f: 659.25, t: 0.15, d: 0.16 },
      { f: 783.99, t: 0.3, d: 0.18 },
      { f: 1046.5, t: 0.48, d: 0.55 },
      { f: 783.99, t: 0.72, d: 0.18 },
      { f: 1046.5, t: 0.92, d: 0.8 }
    ];
    fanfare.forEach((n) => {
      playTone(n.f, n.t, n.d, 'triangle', 0.3);
      playTone(n.f * 0.5, n.t, n.d, 'sine', 0.18);
    });
  }

  function playLevelUp() {
    const c = ensureContext();
    if (!c || muted) return;
    playTone(440, 0.0, 0.14, 'triangle', 0.24);
    playTone(554.37, 0.11, 0.14, 'triangle', 0.26);
    playTone(659.25, 0.22, 0.16, 'triangle', 0.28);
    playTone(880, 0.34, 0.45, 'sine', 0.32);
  }

  function playTick(urgent = false) {
    const c = ensureContext();
    if (!c || muted) return;
    playTone(urgent ? 980 : 720, 0, 0.055, 'square', urgent ? 0.11 : 0.06);
  }

  function playIceShift() {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = createNoiseBuffer(0.32);
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.16);
    filter.frequency.exponentialRampToValueAtTime(480, now + 0.32);
    filter.Q.value = 2.2;

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);
    src.start(now);
  }

  return {
    unlock,
    toggleMute,
    isMuted,
    startMusic,
    stopMusic,
    playClick,
    playJump,
    playCorrect,
    playIceCrack,
    playSplash,
    playSharkTension,
    playShieldBlock,
    playRadar,
    playVictory,
    playLevelUp,
    playTick,
    playIceShift
  };
})();
