/**
 * Buzul Kâşifi — 2.5D İzometrik/Perspektif Yaşayan Donmuş Göl Sahnesi,
 * Su Altı Balık & Köpek Balığı Ekosistemi, Penguen Yürüme/Zıplama/Takla ve Suya Düşüş Simülasyonu
 */
window.BuzulApp = window.BuzulApp || {};

window.BuzulApp.Scene = (function () {
  let snowAnimId = null;
  let celebrationAnimId = null;
  let lakeAnimId = null;
  let parallaxBound = false;

  // Underwater Living Lake Simulation State
  const lakeSim = {
    running: false,
    width: 960,
    height: 400,
    fish: [],
    sharks: [],
    bubbles: [],
    ripples: [],
    splashDrops: [],
    frenzy: null, // { x, y, until }
    difficulty: 1, // 1 | 2 | 3
    time: 0
  };

  // 10-step per-level winding coordinates (Start Dock -> 10 Ice Steps -> Level Goal / Castle)
  const PATH_POINTS = [
    { x: 6, y: 74 },  // Step 0: Level Start
    { x: 15, y: 64 }, // 1
    { x: 24, y: 71 }, // 2
    { x: 33, y: 58 }, // 3
    { x: 42, y: 66 }, // 4
    { x: 51, y: 53 }, // 5
    { x: 60, y: 60 }, // 6
    { x: 69, y: 47 }, // 7
    { x: 77, y: 52 }, // 8
    { x: 85, y: 40 }, // 9
    { x: 93, y: 34 }  // 10: Level Gate / Glacier Castle!
  ];

  function setLakeDifficulty(levelNum) {
    const lvl = Math.max(1, Math.min(3, levelNum || 1));
    lakeSim.difficulty = lvl;
    const stage = document.getElementById('interactive-lake-stage');
    if (stage) {
      stage.classList.remove('stage-level-1', 'stage-level-2', 'stage-level-3');
      stage.classList.add(`stage-level-${lvl}`);
    }
    // Add an extra menacing shark in Level 3 if not already present
    if (lvl === 3 && lakeSim.sharks.length === 3) {
      lakeSim.sharks.push({
        x: lakeSim.width * 0.12,
        y: lakeSim.height * 0.34,
        vx: 1.5,
        vy: 0.08,
        angle: 0,
        scale: 1.12,
        phase: 1.3,
        orbitAngle: Math.PI / 2
      });
    } else if (lvl < 3 && lakeSim.sharks.length > 3) {
      lakeSim.sharks.length = 3;
    }
  }

  // ============== SNOWFALL CANVAS ==============

  function initSnow() {
    const canvas = document.getElementById('snow-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const flakes = Array.from({ length: 75 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 3.1,
      vx: -0.4 + Math.random() * 0.8,
      vy: 0.55 + Math.random() * 1.4,
      alpha: 0.35 + Math.random() * 0.55,
      sway: Math.random() * Math.PI * 2
    }));

    function onResize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', onResize);

    if (snowAnimId) cancelAnimationFrame(snowAnimId);
    function tick() {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const windBoost = lakeSim.difficulty === 3 ? 2.6 : lakeSim.difficulty === 2 ? 1.4 : 0;
        const speedMult = lakeSim.difficulty === 3 ? 1.85 : lakeSim.difficulty === 2 ? 1.35 : 1;
        f.sway += 0.015 * speedMult;
        f.x += f.vx + windBoost + Math.sin(f.sway) * 0.35;
        f.y += f.vy * speedMult;
        if (f.y > height + 10) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        if (f.x > width + 10) f.x = -10;
        if (f.x < -10) f.x = width + 10;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(224, 242, 254, ${f.alpha})`;
        ctx.fill();
      }
      snowAnimId = requestAnimationFrame(tick);
    }
    tick();
  }

  // ============== LIVING UNDERWATER LAKE ECOSYSTEM (FISH, SHARKS, RIPPLES, SPLASH) ==============

  function seedUnderwaterLife(w, h) {
    const fishPalette = [
      { body: '#38bdf8', fin: '#7dd3fc', belly: '#e0f2fe', size: 13 }, // Arctic blue fish
      { body: '#fb923c', fin: '#fdba74', belly: '#ffedd5', size: 14 }, // Arctic salmon / orange
      { body: '#facc15', fin: '#fde047', belly: '#fef9c3', size: 11 }, // Golden fish
      { body: '#2dd4bf', fin: '#99f6e4', belly: '#ccfbf1', size: 12 }, // Turquoise char
      { body: '#f472b6', fin: '#fbcfe8', belly: '#fdf2f8', size: 10 }, // Coral mini fish
      { body: '#93c5fd', fin: '#dbeafe', belly: '#eff6ff', size: 9 }   // Silver minnow
    ];

    lakeSim.fish = Array.from({ length: 12 }, (_, i) => {
      const spec = fishPalette[i % fishPalette.length];
      const dir = i % 2 === 0 ? 1 : -1;
      return {
        x: Math.random() * w,
        y: h * (0.24 + Math.random() * 0.68),
        vx: dir * (0.55 + Math.random() * 0.95),
        vy: 0,
        baseSpeed: 0.55 + Math.random() * 0.9,
        size: spec.size + (Math.random() * 4 - 2),
        body: spec.body,
        fin: spec.fin,
        belly: spec.belly,
        phase: Math.random() * Math.PI * 2,
        scaredTimer: 0
      };
    });

    // 2 prowling underwater sharks ALWAYS visible gliding under the floating icebergs!
    lakeSim.sharks = [
      {
        x: w * 0.25,
        y: h * 0.58,
        vx: 1.15,
        vy: 0.08,
        angle: 0,
        scale: 1.05,
        phase: 0,
        orbitAngle: 0
      },
      {
        x: w * 0.78,
        y: h * 0.78,
        vx: -0.95,
        vy: -0.06,
        angle: Math.PI,
        scale: 0.88,
        phase: 2.1,
        orbitAngle: (Math.PI * 2) / 3
      },
      {
        x: w * 0.52,
        y: h * 0.42,
        vx: 0.82,
        vy: 0.05,
        angle: 0,
        scale: 0.76,
        phase: 4.2,
        orbitAngle: (Math.PI * 4) / 3
      }
    ];

    lakeSim.bubbles = Array.from({ length: 22 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.5 + Math.random() * 3.5,
      vy: 0.35 + Math.random() * 0.75,
      wobble: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.45
    }));
  }

  function drawUnderwaterFish(ctx, f, t) {
    const heading = Math.atan2(f.vy, f.vx);
    const tailWag = Math.sin(t * (f.scaredTimer > 0 ? 18 : 7.5) + f.phase) * 0.35;

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(heading);
    if (Math.cos(heading) < 0) {
      ctx.scale(1, -1);
    }

    const s = f.size;

    // Soft underwater depth shadow
    ctx.globalAlpha = 0.82;

    // Wagging Tail Fin
    ctx.save();
    ctx.translate(-s * 0.9, 0);
    ctx.rotate(tailWag);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-s * 0.85, -s * 0.58);
    ctx.quadraticCurveTo(-s * 0.45, 0, -s * 0.85, s * 0.58);
    ctx.closePath();
    ctx.fillStyle = f.fin;
    ctx.fill();
    ctx.restore();

    // Dorsal & Ventral Fins
    ctx.beginPath();
    ctx.moveTo(-s * 0.25, -s * 0.42);
    ctx.quadraticCurveTo(s * 0.1, -s * 0.95, s * 0.42, -s * 0.36);
    ctx.fillStyle = f.fin;
    ctx.fill();

    // Fish Body
    ctx.beginPath();
    ctx.ellipse(0, 0, s, s * 0.52, 0, 0, Math.PI * 2);
    ctx.fillStyle = f.body;
    ctx.fill();

    // Pale shimmering belly
    ctx.beginPath();
    ctx.ellipse(s * 0.08, s * 0.16, s * 0.72, s * 0.24, 0, 0, Math.PI);
    ctx.fillStyle = f.belly;
    ctx.globalAlpha = 0.65;
    ctx.fill();

    // Cute Eye
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.arc(s * 0.55, -s * 0.1, s * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s * 0.59, -s * 0.1, s * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();

    ctx.restore();
  }

  function drawUnderwaterShark(ctx, sh, t, isFrenzy) {
    const swimWag = Math.sin(t * (isFrenzy ? 13 : 4.2) + sh.phase);

    ctx.save();
    ctx.translate(sh.x, sh.y);
    ctx.rotate(sh.angle);
    if (Math.cos(sh.angle) < 0) {
      ctx.scale(1, -1);
    }
    ctx.scale(sh.scale, sh.scale);

    // Subtle dark silhouette glow under water
    ctx.shadowColor = 'rgba(2, 6, 23, 0.55)';
    ctx.shadowBlur = 10;

    // Sweeping Crescent Shark Tail
    ctx.save();
    ctx.translate(-34, 0);
    ctx.rotate(swimWag * 0.28);
    ctx.beginPath();
    ctx.moveTo(4, -4);
    ctx.quadraticCurveTo(-18, -14, -26, -24);
    ctx.quadraticCurveTo(-16, -2, -16, 0);
    ctx.quadraticCurveTo(-16, 6, -22, 18);
    ctx.quadraticCurveTo(-12, 10, 4, 4);
    ctx.closePath();
    ctx.fillStyle = isFrenzy ? 'rgba(15, 23, 42, 0.88)' : 'rgba(15, 32, 58, 0.72)';
    ctx.fill();
    ctx.restore();

    // Pectoral Fins (Side wings seen from 2.5D top-down perspective!)
    ctx.beginPath();
    ctx.moveTo(6, 7);
    ctx.quadraticCurveTo(-4, 28, -14, 24);
    ctx.quadraticCurveTo(-6, 12, -4, 7);
    ctx.closePath();
    ctx.fillStyle = isFrenzy ? 'rgba(15, 23, 42, 0.85)' : 'rgba(15, 32, 58, 0.68)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(6, -7);
    ctx.quadraticCurveTo(-4, -26, -14, -22);
    ctx.quadraticCurveTo(-6, -12, -4, -7);
    ctx.closePath();
    ctx.fill();

    // Sleek Torpedo Body
    ctx.beginPath();
    ctx.moveTo(42, 0); // Pointed snout
    ctx.quadraticCurveTo(22, -14, -6, -11);
    ctx.quadraticCurveTo(-24, -8, -36, -3);
    ctx.lineTo(-36, 3);
    ctx.quadraticCurveTo(-24, 8, -6, 11);
    ctx.quadraticCurveTo(22, 14, 42, 0);
    ctx.closePath();
    ctx.fillStyle = isFrenzy ? 'rgba(15, 23, 42, 0.92)' : 'rgba(20, 42, 74, 0.76)';
    ctx.fill();

    // Prominent Dorsal Fin highlight on back
    ctx.beginPath();
    ctx.moveTo(10, -2);
    ctx.quadraticCurveTo(0, -18, -10, -14);
    ctx.quadraticCurveTo(-4, -5, -6, -1);
    ctx.closePath();
    ctx.fillStyle = isFrenzy ? 'rgba(51, 65, 85, 0.95)' : 'rgba(30, 58, 95, 0.85)';
    ctx.fill();

    // Pale gill slits
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.4;
    for (let g = 0; g < 3; g++) {
      ctx.beginPath();
      ctx.moveTo(16 - g * 4, -5);
      ctx.lineTo(15 - g * 4, 5);
      ctx.stroke();
    }

    // Glinting shark eye
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(28, -4, isFrenzy ? 2.6 : 1.9, 0, Math.PI * 2);
    ctx.fillStyle = isFrenzy ? '#fde047' : '#bae6fd';
    ctx.fill();

    ctx.restore();
  }

  function startUnderwaterEcosystem() {
    const canvas = document.getElementById('underwater-lake-canvas');
    const stage = document.getElementById('interactive-lake-stage');
    if (!canvas || !stage) return;

    const ctx = canvas.getContext('2d');

    function syncSize() {
      const rect = stage.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      lakeSim.width = canvas.width = Math.round(rect.width);
      lakeSim.height = canvas.height = Math.round(rect.height);
    }

    syncSize();
    if (!lakeSim.fish.length) {
      seedUnderwaterLife(lakeSim.width, lakeSim.height);
    }

    if (lakeSim.running) return;
    lakeSim.running = true;
    window.addEventListener('resize', syncSize);

    function renderLoop() {
      if (!lakeSim.running) return;
      const w = lakeSim.width;
      const h = lakeSim.height;
      lakeSim.time += 0.016;
      const t = lakeSim.time;

      ctx.clearRect(0, 0, w, h);

      // 1. Translucent Underwater Light Shafts (Sunbeams / Aurora rays piercing the lake)
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const bx = w * (0.1 + i * 0.21) + Math.sin(t * 0.5 + i) * 28;
        const grad = ctx.createLinearGradient(bx, 0, bx + 55, h);
        grad.addColorStop(0, 'rgba(126, 249, 255, 0.11)');
        grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.05)');
        grad.addColorStop(1, 'rgba(7, 30, 62, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(bx - 24, 0);
        ctx.lineTo(bx + 36, 0);
        ctx.lineTo(bx + 105, h);
        ctx.lineTo(bx + 15, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 2. Soft Underwater Caustic Wave Lines
      ctx.save();
      ctx.strokeStyle = 'rgba(126, 249, 255, 0.08)';
      ctx.lineWidth = 2;
      for (let row = 0; row < 4; row++) {
        const baseY = h * (0.2 + row * 0.22);
        ctx.beginPath();
        for (let x = 0; x <= w; x += 28) {
          const y = baseY + Math.sin(x * 0.018 + t * (1.1 + row * 0.2) + row) * 6;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Check frenzy state
      const now = performance.now();
      const isFrenzy = lakeSim.frenzy && now < lakeSim.frenzy.until;
      if (lakeSim.frenzy && now >= lakeSim.frenzy.until) {
        lakeSim.frenzy = null;
      }

      // 3. Update & Draw Deep Prowling Sharks
      for (let i = 0; i < lakeSim.sharks.length; i++) {
        const sh = lakeSim.sharks[i];
        if (isFrenzy) {
          sh.orbitAngle += 0.075;
          const rx = 86 + (i % 2) * 18;
          const ry = 52 + (i % 2) * 12;
          const targetX = lakeSim.frenzy.x + Math.cos(sh.orbitAngle) * rx;
          const targetY = lakeSim.frenzy.y + Math.sin(sh.orbitAngle) * ry;
          const dx = targetX - sh.x;
          const dy = targetY - sh.y;
          sh.vx = dx * 0.14;
          sh.vy = dy * 0.14;
          sh.x += sh.vx;
          sh.y += sh.vy;
          sh.angle = Math.atan2(sh.vy, sh.vx);
        } else {
          const sharkSpeed = lakeSim.difficulty === 3 ? 2.15 : lakeSim.difficulty === 2 ? 1.5 : 1;
          sh.x += sh.vx * sharkSpeed;
          sh.y += Math.sin(t * (0.8 * sharkSpeed) + sh.phase) * (0.25 * sharkSpeed);
          if (sh.x > w + 90) {
            sh.vx = -(0.8 + Math.random() * 0.5);
            sh.y = h * (0.32 + Math.random() * 0.55);
          } else if (sh.x < -90) {
            sh.vx = 0.8 + Math.random() * 0.5;
            sh.y = h * (0.32 + Math.random() * 0.55);
          }
          sh.angle = Math.atan2(Math.sin(t * 0.8 + sh.phase) * 0.14, sh.vx);
        }
        drawUnderwaterShark(ctx, sh, t, isFrenzy);
      }

      // 4. Update & Draw Vivid Swimming Arctic Fish
      for (let i = 0; i < lakeSim.fish.length; i++) {
        const f = lakeSim.fish[i];
        if (f.scaredTimer > 0) {
          f.scaredTimer -= 1;
          f.vx *= 0.96;
          f.vy *= 0.94;
        } else {
          // Gently return to normal cruising speed
          const sign = f.vx >= 0 ? 1 : -1;
          f.vx += (sign * f.baseSpeed - f.vx) * 0.03;
          f.vy = Math.sin(t * 1.6 + f.phase) * 0.22;
        }
        f.x += f.vx;
        f.y += f.vy;

        if (f.x > w + 40) f.x = -35;
        if (f.x < -40) f.x = w + 35;
        if (f.y < h * 0.16) f.y = h * 0.16;
        if (f.y > h * 0.92) f.y = h * 0.92;

        drawUnderwaterFish(ctx, f, t);
      }

      // 5. Rising Underwater Bubbles
      for (let i = lakeSim.bubbles.length - 1; i >= 0; i--) {
        const b = lakeSim.bubbles[i];
        b.y -= b.vy;
        b.x += Math.sin(t * 2 + b.wobble) * 0.35;
        if (b.temp) {
          b.alpha -= 0.012;
          if (b.alpha <= 0) {
            lakeSim.bubbles.splice(i, 1);
            continue;
          }
        } else if (b.y < -8) {
          b.y = h + 8;
          b.x = Math.random() * w;
        }

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(224, 242, 254, ${b.alpha})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha * 0.35})`;
        ctx.fill();
      }

      // 6. Expanding Concentric Water Ripples (from iceberg landing or penguin plunge!)
      for (let i = lakeSim.ripples.length - 1; i >= 0; i--) {
        const rp = lakeSim.ripples[i];
        rp.rx += rp.speed;
        rp.ry += rp.speed * 0.56;
        rp.alpha -= rp.fade;
        if (rp.alpha <= 0) {
          lakeSim.ripples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.rx, rp.ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha})`;
        ctx.lineWidth = rp.lineWidth;
        ctx.stroke();
      }

      // 7. Physical Gravity Water Splash Arcs (Droplets arcing & splashing back!)
      for (let i = lakeSim.splashDrops.length - 1; i >= 0; i--) {
        const d = lakeSim.splashDrops[i];
        d.x += d.vx;
        d.y += d.vy;
        d.vy += 0.36; // gravity!
        d.life -= 0.024;
        if (d.life <= 0) {
          lakeSim.splashDrops.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * d.life, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${d.color}, ${d.life})`;
        ctx.fill();
      }

      lakeAnimId = requestAnimationFrame(renderLoop);
    }

    lakeAnimId = requestAnimationFrame(renderLoop);
  }

  /**
   * Triggers realistic water ripples, flying gravity splash droplets,
   * rising underwater bubbles, panicked fish scatter, and optional shark frenzy!
   */
  function triggerLakeSplash(x, y, dramatic = false) {
    // Concentric ripple shockwaves
    const rings = dramatic ? 4 : 2;
    for (let i = 0; i < rings; i++) {
      setTimeout(() => {
        lakeSim.ripples.push({
          x,
          y,
          rx: 14 + i * 8,
          ry: 8 + i * 4,
          speed: dramatic ? 2.6 : 1.7,
          alpha: dramatic ? 0.9 : 0.65,
          fade: dramatic ? 0.016 : 0.018,
          lineWidth: dramatic ? 3.5 : 2.2,
          color: dramatic ? '224, 242, 254' : '126, 249, 255'
        });
      }, i * 110);
    }

    // Physical splash crown droplets with gravity
    const dropCount = dramatic ? 42 : 16;
    for (let i = 0; i < dropCount; i++) {
      const spread = (Math.random() - 0.5) * (dramatic ? 11 : 6);
      const lift = -(dramatic ? 5.5 + Math.random() * 8.5 : 2.5 + Math.random() * 4.5);
      lakeSim.splashDrops.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 8,
        vx: spread,
        vy: lift,
        r: dramatic ? 3 + Math.random() * 4.5 : 2 + Math.random() * 2.5,
        life: 1,
        color: i % 3 === 0 ? '255, 255, 255' : '126, 249, 255'
      });
    }

    // Burst of rising underwater bubbles
    for (let i = 0; i < (dramatic ? 24 : 8); i++) {
      lakeSim.bubbles.push({
        x: x + (Math.random() - 0.5) * 56,
        y: y + 10 + Math.random() * 35,
        r: 2 + Math.random() * 5,
        vy: 0.9 + Math.random() * 1.4,
        wobble: Math.random() * Math.PI * 2,
        alpha: 0.85,
        temp: true
      });
    }

    // Scatter nearby fish in panic!
    if (dramatic) {
      lakeSim.fish.forEach((f) => {
        const dx = f.x - x;
        const dy = f.y - y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 260) {
          const boost = 5.5 + Math.random() * 3.5;
          f.vx = (dx / dist) * boost;
          f.vy = (dy / dist) * boost;
          f.scaredTimer = 75;
        }
      });

      // Summon underwater sharks into a tight circling frenzy around the fallen penguin!
      lakeSim.frenzy = {
        x,
        y: y + 12,
        until: performance.now() + 2350
      };
    }
  }

  // ============== PARALLAX MOUSE MOTION ==============

  function initParallax() {
    if (parallaxBound) return;
    parallaxBound = true;
    window.addEventListener('mousemove', (e) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      document.documentElement.style.setProperty('--px', nx.toFixed(3));
      document.documentElement.style.setProperty('--py', ny.toFixed(3));
    });
  }

  // ============== 10-STEP PER-LEVEL LAKE PATH & CLASSMATES ==============

  function renderLakeTrack(globalStep, playerAvatar, classmates = [], currentPlayerId = '', levelNum = 1) {
    const container = document.getElementById('lake-path-track');
    if (!container) return;

    const perLvl = window.BuzulApp.CONFIG.QUESTIONS_PER_LEVEL || 10;
    const lvlBase = (levelNum - 1) * perLvl;
    const localStep = Math.max(0, Math.min(perLvl, globalStep - lvlBase));

    const polyPoints = PATH_POINTS.map((pt) => `${pt.x * 10},${pt.y * 2.2}`).join(' ');

    const goalIcon = levelNum === 3 ? '🏰' : levelNum === 2 ? '🦈' : '🌬️';
    const goalTitle = levelNum === 3 ? 'Buzul Kalesi / Final' : levelNum === 2 ? 'Seviye 3 Kapısı' : 'Seviye 2 Kapısı';

    const nodesHtml = PATH_POINTS.map((pt, idx) => {
      const isDone = idx < localStep;
      const isCurrent = idx === localStep;
      const isGoal = idx === perLvl;
      const isStart = idx === 0;
      const cls = [
        'path-stone',
        isDone ? 'done' : '',
        isCurrent ? 'current' : '',
        isGoal ? 'castle-node' : '',
        isStart ? 'start-node' : ''
      ]
        .filter(Boolean)
        .join(' ');

      const label = isStart ? '🚩' : isGoal ? goalIcon : idx;
      return `
        <div class="${cls}" style="left:${pt.x}%; top:${pt.y}%;" title="${isStart ? 'Seviye ' + levelNum + ' Başlangıcı' : isGoal ? goalTitle : 'Seviye ' + levelNum + ' • ' + idx + '. Adım'}">
          <span>${label}</span>
        </div>
      `;
    }).join('');

    const others = (classmates || [])
      .filter((p) => p.id !== currentPlayerId && p.name)
      .slice(0, 10);

    const classmatesHtml = others
      .map((p, idx) => {
        const pGlobal = Math.max(0, Math.min(30, p.step || 0));
        const pLocal = Math.max(0, Math.min(perLvl, pGlobal - lvlBase));
        const pt = PATH_POINTS[pLocal];
        const jitterX = ((idx % 3) - 1) * 1.4;
        const jitterY = (Math.floor(idx / 3) % 2 === 0 ? -1 : 1) * 3.5;
        return `
          <div class="lake-ghost-penguin" style="left:calc(${pt.x + jitterX}%); top:calc(${pt.y + jitterY}%);" title="${p.name} (Adım ${pGlobal}/30)">
            <div class="ghost-avatar">${window.BuzulApp.renderPenguinSVG(p.avatar || {}, { stateClass: 'pg-idle' })}</div>
            <span class="ghost-tag">${escapeHtml(p.name.slice(0, 10))}</span>
          </div>
        `;
      })
      .join('');

    const myPt = PATH_POINTS[localStep];
    const myMarker = `
      <div class="lake-my-marker" style="left:${myPt.x}%; top:${myPt.y}%;">
        <div class="my-mini-avatar">${window.BuzulApp.renderPenguinSVG(playerAvatar || {}, { stateClass: 'pg-idle' })}</div>
        <span class="my-mini-tag">SEN</span>
      </div>
    `;

    container.innerHTML = `
      <svg class="lake-path-svg" viewBox="0 0 1000 220" preserveAspectRatio="none">
        <polyline points="${polyPoints}" fill="none" stroke="rgba(126, 249, 255, 0.35)" stroke-width="5" stroke-dasharray="10 10" stroke-linecap="round"/>
      </svg>
      ${nodesHtml}
      ${classmatesHtml}
      ${myMarker}
    `;
  }

  // ============== ACTIVE HERO PENGUIN & WADDLING WALK ==============

  function renderHeroPenguin(avatar, opts = {}) {
    const slot = document.getElementById('hero-penguin-slot');
    if (!slot) return;
    slot.innerHTML = window.BuzulApp.renderPenguinSVG(avatar, {
      expression: opts.expression || 'happy',
      stateClass: opts.stateClass || 'pg-idle',
      shield: Boolean(opts.shield),
      comboLevel: opts.comboLevel || 0
    });
  }

  /**
   * Penguenin buz gölü üzerinde paytak adımlarla yürüyerek yeni soruya ilerlemesi!
   */
  function playPenguinWalkStep(avatar, shieldActive, comboLevel) {
    const heroWrap = document.getElementById('hero-penguin-wrap');
    const safeIce = document.getElementById('hero-safe-ice');
    if (!heroWrap) return;

    renderHeroPenguin(avatar, {
      expression: 'happy',
      stateClass: 'pg-waddle',
      shield: shieldActive,
      comboLevel
    });

    heroWrap.classList.remove('is-walking-step');
    void heroWrap.offsetWidth; // restart animation cleanly
    heroWrap.classList.add('is-walking-step');

    if (safeIce) {
      safeIce.classList.remove('raft-glide-in');
      void safeIce.offsetWidth;
      safeIce.classList.add('raft-glide-in');
      spawnIceParticles(safeIce, 8, 'ice');
    }

    setTimeout(() => {
      heroWrap.classList.remove('is-walking-step');
      // Only return to idle if not currently jumping or falling
      if (!heroWrap.classList.contains('is-jumping-correct') && !heroWrap.classList.contains('is-jumping-wrong')) {
        renderHeroPenguin(avatar, {
          expression: 'happy',
          stateClass: 'pg-idle',
          shield: shieldActive,
          comboLevel
        });
      }
    }, 680);
  }

  function spawnIceParticles(targetEl, count = 18, colorMode = 'ice') {
    const layer = document.getElementById('fx-layer');
    const stage = document.getElementById('interactive-lake-stage');
    if (!layer || !stage || !targetEl) return;

    const stageRect = stage.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const cx = targetRect.left - stageRect.left + targetRect.width / 2;
    const cy = targetRect.top - stageRect.top + targetRect.height / 2;

    const colors =
      colorMode === 'splash'
        ? ['#7ef9ff', '#38bdf8', '#e0f2fe', '#ffffff']
        : colorMode === 'shield'
        ? ['#7ef9ff', '#22d3ee', '#ffffff', '#a5f3fc']
        : ['#7ef9ff', '#38bdf8', '#fef08a', '#ffffff', '#67e8f9'];

    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = colorMode === 'splash' ? 'fx-drop' : 'fx-crystal';
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 45 + Math.random() * 90;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - (colorMode === 'splash' ? 48 : 28);
      p.style.left = `${cx}px`;
      p.style.top = `${cy}px`;
      p.style.setProperty('--dx', `${dx.toFixed(1)}px`);
      p.style.setProperty('--dy', `${dy.toFixed(1)}px`);
      p.style.setProperty('--rot', `${Math.floor(Math.random() * 360)}deg`);
      p.style.background = colors[i % colors.length];
      layer.appendChild(p);
      setTimeout(() => p.remove(), 920);
    }
  }

  function spawnFloatingText(targetEl, text, variant = 'points') {
    const layer = document.getElementById('fx-layer');
    const stage = document.getElementById('interactive-lake-stage');
    if (!layer || !stage || !targetEl) return;

    const stageRect = stage.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const cx = targetRect.left - stageRect.left + targetRect.width / 2;
    const cy = targetRect.top - stageRect.top + 8;

    const el = document.createElement('div');
    el.className = `fx-float-text fx-${variant}`;
    el.textContent = text;
    el.style.left = `${cx}px`;
    el.style.top = `${cy}px`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  /**
   * Doğru Adım Sinematik Animasyonu:
   * Penguen yürüyüp hazırlanır -> yüksek parabolle takla atarak yüzen buzula iner ->
   * buzul ağırlıkla suya batıp çıkar, su dalgası yayılır, buz kristalleri ve +puan saçılır!
   */
  function playCorrectJump(floeEl, avatar, pointsEarned, combo, shieldActive) {
    return new Promise((resolve) => {
      const stage = document.getElementById('interactive-lake-stage');
      const heroWrap = document.getElementById('hero-penguin-wrap');
      if (!stage || !heroWrap || !floeEl) {
        resolve();
        return;
      }

      const stageRect = stage.getBoundingClientRect();
      const heroRect = heroWrap.getBoundingClientRect();
      const floeRect = floeEl.getBoundingClientRect();

      const dx = floeRect.left + floeRect.width / 2 - (heroRect.left + heroRect.width / 2);
      const dy = floeRect.top + floeRect.height * 0.22 - (heroRect.top + heroRect.height * 0.7);
      const targetCenterX = floeRect.left - stageRect.left + floeRect.width / 2;
      const targetCenterY = floeRect.top - stageRect.top + floeRect.height * 0.65;

      floeEl.classList.add('floe-correct');
      renderHeroPenguin(avatar, { expression: 'celebrate', stateClass: 'pg-jump-flip', shield: shieldActive, comboLevel: combo });

      heroWrap.style.setProperty('--jump-x', `${dx.toFixed(1)}px`);
      heroWrap.style.setProperty('--jump-y', `${dy.toFixed(1)}px`);
      heroWrap.classList.add('is-jumping-correct');

      window.BuzulApp.Audio.playJump();

      // Mid-air sparkle trail
      setTimeout(() => {
        spawnIceParticles(heroWrap, 10, 'ice');
      }, 220);

      // Landing Impact on Floating Iceberg!
      setTimeout(() => {
        window.BuzulApp.Audio.playCorrect(combo);
        floeEl.classList.add('floe-land-dip');
        triggerLakeSplash(targetCenterX, targetCenterY, false);
        spawnIceParticles(floeEl, 24, 'ice');
        const comboTag = combo >= 5 ? ' ⚡x3 KOMBO!' : combo >= 3 ? ' 🔥x2 KOMBO!' : '';
        spawnFloatingText(floeEl, `+${pointsEarned}${comboTag}`, combo >= 3 ? 'combo' : 'points');
      }, 450);

      // Smooth advance transition across the lake
      setTimeout(() => {
        heroWrap.classList.remove('is-jumping-correct');
        heroWrap.style.removeProperty('--jump-x');
        heroWrap.style.removeProperty('--jump-y');
        floeEl.classList.remove('floe-land-dip');
        renderHeroPenguin(avatar, { expression: 'happy', stateClass: 'pg-idle', shield: shieldActive, comboLevel: combo });
        resolve();
      }, 1150);
    });
  }

  /**
   * Buzul Kalkanı Koruması Animasyonu
   */
  function playShieldDeflect(floeEl, avatar, combo) {
    return new Promise((resolve) => {
      const stage = document.getElementById('interactive-lake-stage');
      const heroWrap = document.getElementById('hero-penguin-wrap');
      if (!stage || !heroWrap || !floeEl) {
        resolve();
        return;
      }

      const stageRect = stage.getBoundingClientRect();
      const heroRect = heroWrap.getBoundingClientRect();
      const floeRect = floeEl.getBoundingClientRect();
      const dx = (floeRect.left + floeRect.width / 2 - (heroRect.left + heroRect.width / 2)) * 0.65;
      const dy = (floeRect.top + floeRect.height * 0.25 - (heroRect.top + heroRect.height * 0.7)) * 0.65;
      const targetCenterX = floeRect.left - stageRect.left + floeRect.width / 2;
      const targetCenterY = floeRect.top - stageRect.top + floeRect.height * 0.65;

      floeEl.classList.add('floe-cracking');
      heroWrap.style.setProperty('--jump-x', `${dx.toFixed(1)}px`);
      heroWrap.style.setProperty('--jump-y', `${dy.toFixed(1)}px`);
      heroWrap.classList.add('is-shield-bounce');

      window.BuzulApp.Audio.playIceCrack();
      setTimeout(() => {
        window.BuzulApp.Audio.playShieldBlock();
        triggerLakeSplash(targetCenterX, targetCenterY, false);
        spawnIceParticles(floeEl, 22, 'shield');
        spawnFloatingText(floeEl, '🛡️ BUZUL KALKANI KORUDU!', 'shield');
      }, 270);

      setTimeout(() => {
        heroWrap.classList.remove('is-shield-bounce');
        renderHeroPenguin(avatar, { expression: 'happy', stateClass: 'pg-idle', shield: false, comboLevel: combo });
        resolve();
      }, 1150);
    });
  }

  /**
   * Yanlış Adım, Gerçekçi Suya Düşüş & Köpek Balığı Simülasyonu:
   * 1. Yüzen buzul kırmızı çatlaklarla yarılır ve sallanır
   * 2. Buzul parçalanarak suya gömülür
   * 3. Penguen şaşkın ifadeyle (!) suya dalar — dev su tacı, sıçrayan damlalar, su dalgası yakası ve kaçışan balıklar!
   * 4. Su altındaki gerçek köpek balıkları ve su üstündeki 3 yüzgeç penguenin etrafında hızla daire çizer!
   * 5. Penguen panikle çırpınıp sudan fırlayarak güvenli buz kütlesine tırmanır!
   */
  function playWrongSharkScene(floeEl, avatar) {
    return new Promise((resolve) => {
      const stage = document.getElementById('interactive-lake-stage');
      const heroWrap = document.getElementById('hero-penguin-wrap');
      const sharkArena = document.getElementById('shark-arena');
      const safeIce = document.getElementById('hero-safe-ice');
      if (!stage || !heroWrap || !floeEl || !sharkArena) {
        resolve();
        return;
      }

      const stageRect = stage.getBoundingClientRect();
      const heroRect = heroWrap.getBoundingClientRect();
      const floeRect = floeEl.getBoundingClientRect();

      const dx = floeRect.left + floeRect.width / 2 - (heroRect.left + heroRect.width / 2);
      const dy = floeRect.top + floeRect.height * 0.32 - (heroRect.top + heroRect.height * 0.72);
      const targetCenterX = floeRect.left - stageRect.left + floeRect.width / 2;
      const targetCenterY = floeRect.top - stageRect.top + floeRect.height * 0.62;

      // Step 1: Leap onto the floating iceberg
      heroWrap.style.setProperty('--jump-x', `${dx.toFixed(1)}px`);
      heroWrap.style.setProperty('--jump-y', `${dy.toFixed(1)}px`);
      heroWrap.classList.add('is-jumping-wrong');
      window.BuzulApp.Audio.playJump();

      // Step 2: Red cracks fracture the floating iceberg
      setTimeout(() => {
        floeEl.classList.add('floe-cracking');
        renderHeroPenguin(avatar, { expression: 'shocked', stateClass: 'pg-panic', shield: false, comboLevel: 0 });
        window.BuzulApp.Audio.playIceCrack();
        triggerLakeSplash(targetCenterX, targetCenterY, false);
      }, 340);

      // Step 3: Ice shatters & sinks -> Penguin PLUNGES into the water!
      setTimeout(() => {
        floeEl.classList.add('floe-shattered');
        heroWrap.classList.add('is-plunging');
        window.BuzulApp.Audio.playSplash();
        triggerLakeSplash(targetCenterX, targetCenterY, true);
        spawnIceParticles(floeEl, 30, 'splash');
        spawnFloatingText(floeEl, '💦 ŞAPPP! BUZ KIRILDI!', 'danger');
      }, 740);

      // Step 4: Penguin bobs half-submerged in the icy water while 3 sharks circle!
      setTimeout(() => {
        heroWrap.classList.remove('is-plunging');
        heroWrap.classList.add('is-in-water');
        sharkArena.style.left = `${targetCenterX}px`;
        sharkArena.style.top = `${targetCenterY}px`;
        sharkArena.classList.add('active');
        window.BuzulApp.Audio.playSharkTension();
      }, 940);

      // Mid-panic splash ripples & bubbles while treading water
      setTimeout(() => {
        triggerLakeSplash(targetCenterX, targetCenterY + 6, false);
      }, 1700);

      // Step 5: Penguin launches out of water & scrambles back onto safe ice raft!
      setTimeout(() => {
        heroWrap.classList.remove('is-in-water');
        heroWrap.classList.add('is-scrambling-back');
        triggerLakeSplash(targetCenterX, targetCenterY, false);
        spawnFloatingText(heroWrap, '🐧 ÇABUK BUZA TIRMAN!', 'warning');
      }, 2650);

      setTimeout(() => {
        if (safeIce) {
          safeIce.classList.add('floe-land-dip');
          setTimeout(() => safeIce.classList.remove('floe-land-dip'), 420);
        }
        sharkArena.classList.remove('active');
        heroWrap.classList.remove('is-jumping-wrong', 'is-scrambling-back');
        heroWrap.style.removeProperty('--jump-x');
        heroWrap.style.removeProperty('--jump-y');
        renderHeroPenguin(avatar, { expression: 'happy', stateClass: 'pg-idle', shield: false, comboLevel: 0 });
        resolve();
      }, 3250);
    });
  }

  /**
   * Süre Dolunca Eriyen Buz Simülasyonu (Seviye 2 & 3):
   * Penguenin altındaki buz kütlesi eriyip çatlar, penguen olduğu yerde suya gömülür ve köpek balıkları gelir!
   */
  function playTimeoutPlunge(avatar) {
    return new Promise((resolve) => {
      const stage = document.getElementById('interactive-lake-stage');
      const heroWrap = document.getElementById('hero-penguin-wrap');
      const sharkArena = document.getElementById('shark-arena');
      const safeIce = document.getElementById('hero-safe-ice');
      if (!stage || !heroWrap || !sharkArena) {
        resolve();
        return;
      }

      const stageRect = stage.getBoundingClientRect();
      const heroRect = heroWrap.getBoundingClientRect();
      const cx = heroRect.left - stageRect.left + heroRect.width / 2;
      const cy = heroRect.top - stageRect.top + heroRect.height * 0.65;

      heroWrap.style.setProperty('--jump-x', '0px');
      heroWrap.style.setProperty('--jump-y', '0px');
      heroWrap.classList.add('is-jumping-wrong');
      if (safeIce) safeIce.classList.add('raft-melting-break');

      renderHeroPenguin(avatar, { expression: 'shocked', stateClass: 'pg-panic', shield: false, comboLevel: 0 });
      window.BuzulApp.Audio.playIceCrack();
      spawnFloatingText(heroWrap, '⏱️ SÜRE DOLDU! BUZ ERİDİ!', 'danger');

      setTimeout(() => {
        heroWrap.classList.add('is-plunging');
        window.BuzulApp.Audio.playSplash();
        triggerLakeSplash(cx, cy, true);
        spawnIceParticles(heroWrap, 28, 'splash');
      }, 340);

      setTimeout(() => {
        heroWrap.classList.remove('is-plunging');
        heroWrap.classList.add('is-in-water');
        sharkArena.style.left = `${cx}px`;
        sharkArena.style.top = `${cy}px`;
        sharkArena.classList.add('active');
        window.BuzulApp.Audio.playSharkTension();
      }, 560);

      setTimeout(() => {
        heroWrap.classList.remove('is-in-water');
        heroWrap.classList.add('is-scrambling-back');
        if (safeIce) safeIce.classList.remove('raft-melting-break');
        triggerLakeSplash(cx, cy, false);
      }, 2250);

      setTimeout(() => {
        sharkArena.classList.remove('active');
        heroWrap.classList.remove('is-jumping-wrong', 'is-scrambling-back');
        heroWrap.style.removeProperty('--jump-x');
        heroWrap.style.removeProperty('--jump-y');
        renderHeroPenguin(avatar, { expression: 'happy', stateClass: 'pg-idle', shield: false, comboLevel: 0 });
        resolve();
      }, 2800);
    });
  }

  // ============== CONFETTI & FIREWORKS CELEBRATION ==============

  function launchCelebration() {
    const canvas = document.getElementById('celebration-canvas');
    if (!canvas) return;
    canvas.classList.add('active');
    const ctx = canvas.getContext('2d');
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const palette = ['#38bdf8', '#facc15', '#f43f5e', '#34d399', '#a78bfa', '#fb923c', '#ffffff'];
    const confetti = Array.from({ length: 140 }, () => ({
      x: Math.random() * width,
      y: -20 - Math.random() * height * 0.6,
      w: 7 + Math.random() * 7,
      h: 4 + Math.random() * 6,
      vx: -1.8 + Math.random() * 3.6,
      vy: 2.2 + Math.random() * 3.5,
      rot: Math.random() * Math.PI * 2,
      vrot: -0.12 + Math.random() * 0.24,
      color: palette[Math.floor(Math.random() * palette.length)]
    }));

    const sparks = [];
    function spawnFirework(x, y) {
      const color = palette[Math.floor(Math.random() * palette.length)];
      for (let i = 0; i < 38; i++) {
        const angle = (Math.PI * 2 * i) / 38 + Math.random() * 0.15;
        const speed = 2.2 + Math.random() * 5.2;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.015 + Math.random() * 0.014,
          color
        });
      }
    }

    [0, 450, 950, 1500, 2100].forEach((delay) => {
      setTimeout(() => {
        spawnFirework(width * (0.18 + Math.random() * 0.64), height * (0.16 + Math.random() * 0.34));
      }, delay);
    });

    if (celebrationAnimId) cancelAnimationFrame(celebrationAnimId);
    const startTime = performance.now();

    function tick(now) {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < confetti.length; i++) {
        const c = confetti[i];
        c.x += c.vx;
        c.y += c.vy;
        c.rot += c.vrot;
        if (c.y > height + 30) {
          c.y = -20;
          c.x = Math.random() * width;
        }
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.06;
        s.life -= s.decay;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.globalAlpha = s.life;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (now - startTime < 7500) {
        celebrationAnimId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
        canvas.classList.remove('active');
      }
    }
    celebrationAnimId = requestAnimationFrame(tick);
  }

  function stopCelebration() {
    if (celebrationAnimId) cancelAnimationFrame(celebrationAnimId);
    const canvas = document.getElementById('celebration-canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.classList.remove('active');
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  return {
    initSnow,
    initParallax,
    startUnderwaterEcosystem,
    setLakeDifficulty,
    triggerLakeSplash,
    renderLakeTrack,
    renderHeroPenguin,
    playPenguinWalkStep,
    playCorrectJump,
    playShieldDeflect,
    playWrongSharkScene,
    playTimeoutPlunge,
    spawnIceParticles,
    spawnFloatingText,
    launchCelebration,
    stopCelebration
  };
})();
