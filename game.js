(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // Polyfill ctx.roundRect for older browsers
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const radius = Array.isArray(r) ? r[0] : (r || 0);
      this.rect(x, y, w, h);
      return this;
    };
  }

  // Logical dimensions
  const W = 900;
  const H = 360;
  const GROUND_Y = 296;

  // UI Elements
  const scoreEl = document.getElementById('score');
  const highScoreEl = document.getElementById('high-score');
  const speedEl = document.getElementById('speed-display');
  const gemBankEl = document.getElementById('gem-bank');
  const modalGemBankEl = document.getElementById('modal-gem-bank');
  const activeThemeIcon = document.getElementById('active-theme-icon');
  const activeThemeName = document.getElementById('active-theme-name');

  const powerupPill = document.getElementById('powerup-pill');
  const powerupIcon = document.getElementById('powerup-icon');
  const powerupLabel = document.getElementById('powerup-label');
  const powerupFill = document.getElementById('powerup-fill');

  const overlay = document.getElementById('overlay');
  const overlayEmoji = document.getElementById('overlay-emoji');
  const overlayTitle = document.getElementById('overlay-title');
  const overlaySubtitle = document.getElementById('overlay-subtitle');
  const finalStats = document.getElementById('final-stats');
  const statScore = document.getElementById('stat-score');
  const statGems = document.getElementById('stat-gems');
  const statBest = document.getElementById('stat-best');
  const btnStart = document.getElementById('btn-start');
  const btnSound = document.getElementById('btn-sound');
  const btnPause = document.getElementById('btn-pause');
  const btnThemes = document.getElementById('btn-themes');
  const btnOpenThemesCard = document.getElementById('btn-open-themes-card');
  const themesModal = document.getElementById('themes-modal');
  const btnCloseThemes = document.getElementById('btn-close-themes');
  const themesGrid = document.getElementById('themes-grid');
  const touchJump = document.getElementById('touch-jump');
  const touchDuck = document.getElementById('touch-duck');

  // HiDPI setup
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Retro Web Audio synthesizer
  const Sound = (() => {
    let audioCtx = null;
    let muted = false;

    function ensureCtx() {
      if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) audioCtx = new AudioContext();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
    }

    function tone(freq, duration, type = 'square', gainVal = 0.08, slideTo = null) {
      if (muted) return;
      ensureCtx();
      if (!audioCtx) return;

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }

      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    return {
      get muted() {
        return muted;
      },
      toggle() {
        muted = !muted;
        btnSound.textContent = muted ? '🔇' : '🔊';
      },
      jump(isDouble = false) {
        tone(isDouble ? 420 : 300, 0.12, 'square', 0.06, isDouble ? 760 : 580);
      },
      gem() {
        tone(660, 0.08, 'triangle', 0.09, 990);
        setTimeout(() => tone(990, 0.1, 'triangle', 0.08, 1320), 55);
      },
      powerup() {
        tone(440, 0.09, 'sine', 0.1, 660);
        setTimeout(() => tone(660, 0.12, 'sine', 0.1, 880), 80);
      },
      unlock() {
        tone(523.25, 0.08, 'triangle', 0.09);
        setTimeout(() => tone(659.25, 0.08, 'triangle', 0.09), 75);
        setTimeout(() => tone(783.99, 0.09, 'triangle', 0.09), 150);
        setTimeout(() => tone(1046.5, 0.18, 'triangle', 0.1), 225);
      },
      shieldBreak() {
        tone(360, 0.18, 'sawtooth', 0.09, 120);
      },
      milestone() {
        tone(523.25, 0.09, 'square', 0.06);
        setTimeout(() => tone(659.25, 0.09, 'square', 0.06), 90);
        setTimeout(() => tone(783.99, 0.16, 'square', 0.06), 180);
      },
      hit() {
        tone(180, 0.28, 'sawtooth', 0.11, 55);
      },
    };
  })();

  // Themes Catalog (0, 50, 100, 150, 200 gems)
  const THEME_CATALOG = [
    {
      id: 'classic',
      name: 'Clásico Desierto',
      icon: '🏜️',
      previewEmojis: '🦖🌵☀️',
      cost: 0,
      desc: 'Dino verde original, ciclo día/noche, cactus y pterodáctilos.',
      previewBg: 'linear-gradient(135deg, #38bdf8, #fde68a)',
      dinoBody: '#22c55e',
      dinoBelly: '#86efac',
      dinoDark: '#15803d',
    },
    {
      id: 'christmas',
      name: 'Navidad Polar',
      icon: '🎄',
      previewEmojis: '🎅🦖⛄',
      cost: 50,
      desc: 'Dino con gorrito de Santa y bufanda, pinos decorados y nieve cayendo.',
      previewBg: 'linear-gradient(135deg, #1e3a8a, #bae6fd)',
      dinoBody: '#16a34a',
      dinoBelly: '#bbf7d0',
      dinoDark: '#166534',
    },
    {
      id: 'halloween',
      name: 'Noche Halloween',
      icon: '🎃',
      previewEmojis: '🧛🦖🦇',
      cost: 100,
      desc: 'Dino vampiro con capa, lápidas, calabazas iluminadas y murciélagos.',
      previewBg: 'linear-gradient(135deg, #3b0764, #f97316)',
      dinoBody: '#7c3aed',
      dinoBelly: '#ddd6fe',
      dinoDark: '#4c1d95',
    },
    {
      id: 'easter',
      name: 'Pascua Florida',
      icon: '🐰',
      previewEmojis: '🐇🦖🥚',
      cost: 150,
      desc: 'Dino con orejas de conejo, huevos de Pascua pintados y mariposas.',
      previewBg: 'linear-gradient(135deg, #f472b6, #a7f3d0)',
      dinoBody: '#ec4899',
      dinoBelly: '#fbcfe8',
      dinoDark: '#be185d',
    },
    {
      id: 'cyber',
      name: 'Cyber Neón',
      icon: '⚡',
      previewEmojis: '🤖🦖🌆',
      cost: 200,
      desc: 'Dino futurista con visor láser, torres de neón y drones en grilla retro.',
      previewBg: 'linear-gradient(135deg, #0f172a, #d946ef)',
      dinoBody: '#06b6d4',
      dinoBelly: '#a5f3fc',
      dinoDark: '#0e7490',
    },
  ];

  // Persistent Storage
  const STORAGE_KEYS = {
    highScore: 'dino_dash_highscore_v1',
    gemBank: 'dino_dash_gembank_v1',
    unlocked: 'dino_dash_unlocked_themes_v1',
    activeTheme: 'dino_dash_active_theme_v1',
  };

  let highScore = Number(localStorage.getItem(STORAGE_KEYS.highScore) || 0);
  let gemBank = Number(localStorage.getItem(STORAGE_KEYS.gemBank) || 0);
  let unlockedThemes = (() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.unlocked) || '["classic"]');
      return Array.isArray(parsed) && parsed.includes('classic') ? parsed : ['classic'];
    } catch {
      return ['classic'];
    }
  })();
  let activeThemeId = localStorage.getItem(STORAGE_KEYS.activeTheme) || 'classic';
  if (!unlockedThemes.includes(activeThemeId)) activeThemeId = 'classic';

  function getActiveTheme() {
    return THEME_CATALOG.find((t) => t.id === activeThemeId) || THEME_CATALOG[0];
  }

  function syncPersistentUI() {
    highScoreEl.textContent = String(Math.floor(highScore)).padStart(5, '0');
    gemBankEl.textContent = String(gemBank);
    modalGemBankEl.textContent = String(gemBank);
    const t = getActiveTheme();
    activeThemeIcon.textContent = t.icon;
    activeThemeName.textContent = t.name;
  }

  // Color helpers for Classic Day -> Sunset -> Night cycle
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpColor(c1, c2, t) {
    const r = Math.round(lerp(c1[0], c2[0], t));
    const g = Math.round(lerp(c1[1], c2[1], t));
    const b = Math.round(lerp(c1[2], c2[2], t));
    return `rgb(${r}, ${g}, ${b})`;
  }

  const CLASSIC_CYCLE = [
    {
      skyTop: [135, 206, 250],
      skyBottom: [224, 242, 254],
      hillFar: [148, 197, 224],
      hillNear: [120, 173, 198],
      ground: [231, 207, 165],
      groundLine: [194, 163, 115],
      cloudAlpha: 0.9,
      starAlpha: 0,
    },
    {
      skyTop: [124, 58, 138],
      skyBottom: [251, 146, 60],
      hillFar: [128, 66, 118],
      hillNear: [88, 44, 88],
      ground: [181, 126, 98],
      groundLine: [135, 86, 66],
      cloudAlpha: 0.55,
      starAlpha: 0.35,
    },
    {
      skyTop: [11, 17, 36],
      skyBottom: [30, 41, 72],
      hillFar: [25, 37, 68],
      hillNear: [17, 25, 48],
      ground: [51, 65, 85],
      groundLine: [71, 85, 105],
      cloudAlpha: 0.2,
      starAlpha: 1,
    },
  ];

  function getEnvironmentColors(score) {
    if (activeThemeId === 'christmas') {
      return {
        skyTop: '#0f294a',
        skyBottom: '#7dd3fc',
        hillFar: '#bae6fd',
        hillNear: '#e0f2fe',
        ground: '#f8fafc',
        groundLine: '#93c5fd',
        cloudAlpha: 0.75,
        starAlpha: 0.65,
      };
    }
    if (activeThemeId === 'halloween') {
      return {
        skyTop: '#1a0b2e',
        skyBottom: '#581c87',
        hillFar: '#3b0764',
        hillNear: '#240442',
        ground: '#272030',
        groundLine: '#6b21a8',
        cloudAlpha: 0.22,
        starAlpha: 0.95,
      };
    }
    if (activeThemeId === 'easter') {
      return {
        skyTop: '#7dd3fc',
        skyBottom: '#fef9c3',
        hillFar: '#86efac',
        hillNear: '#4ade80',
        ground: '#86efac',
        groundLine: '#22c55e',
        cloudAlpha: 0.92,
        starAlpha: 0,
      };
    }
    if (activeThemeId === 'cyber') {
      return {
        skyTop: '#090919',
        skyBottom: '#3b0764',
        hillFar: '#1e1b4b',
        hillNear: '#311042',
        ground: '#0f172a',
        groundLine: '#e879f9',
        cloudAlpha: 0.12,
        starAlpha: 0.9,
      };
    }

    // Classic cycle
    const cycle = score % 700;
    let a = CLASSIC_CYCLE[0];
    let b = CLASSIC_CYCLE[0];
    let t = 0;

    if (cycle < 220) {
      a = CLASSIC_CYCLE[0];
      b = CLASSIC_CYCLE[0];
    } else if (cycle < 300) {
      a = CLASSIC_CYCLE[0];
      b = CLASSIC_CYCLE[1];
      t = (cycle - 220) / 80;
    } else if (cycle < 380) {
      a = CLASSIC_CYCLE[1];
      b = CLASSIC_CYCLE[2];
      t = (cycle - 300) / 80;
    } else if (cycle < 600) {
      a = CLASSIC_CYCLE[2];
      b = CLASSIC_CYCLE[2];
    } else {
      a = CLASSIC_CYCLE[2];
      b = CLASSIC_CYCLE[0];
      t = (cycle - 600) / 100;
    }

    return {
      skyTop: lerpColor(a.skyTop, b.skyTop, t),
      skyBottom: lerpColor(a.skyBottom, b.skyBottom, t),
      hillFar: lerpColor(a.hillFar, b.hillFar, t),
      hillNear: lerpColor(a.hillNear, b.hillNear, t),
      ground: lerpColor(a.ground, b.ground, t),
      groundLine: lerpColor(a.groundLine, b.groundLine, t),
      cloudAlpha: lerp(a.cloudAlpha, b.cloudAlpha, t),
      starAlpha: lerp(a.starAlpha, b.starAlpha, t),
    };
  }

  // Game State
  let state = 'idle'; // 'idle' | 'playing' | 'paused' | 'gameover'
  let score = 0;
  let gemsCollected = 0;
  let nextMilestone = 100;
  let baseSpeed = 390;
  let speed = baseSpeed;
  let worldTime = 0;
  let shakeTime = 0;
  let bannerText = '';
  let bannerTimer = 0;

  let activePowerup = null;
  let invulnTimer = 0;

  const keys = { jumpHeld: false, duckHeld: false };

  const dino = {
    x: 88,
    y: GROUND_Y,
    vy: 0,
    w: 44,
    h: 52,
    duckW: 58,
    duckH: 30,
    onGround: true,
    jumpsUsed: 0,
    maxJumps: 2,
    ducking: false,
    runCycle: 0,
    blinkTimer: 2.5,
  };

  let obstacles = [];
  let collectibles = [];
  let particles = [];
  let floatingTexts = [];
  let spawnTimer = 0.8;
  let collectibleTimer = 1.4;

  // Ambient scenery
  const stars = Array.from({ length: 42 }, () => ({
    x: Math.random() * W,
    y: 18 + Math.random() * 170,
    r: 0.8 + Math.random() * 1.6,
    phase: Math.random() * Math.PI * 2,
  }));

  const weatherFlakes = Array.from({ length: 34 }, () => ({
    x: Math.random() * W,
    y: Math.random() * GROUND_Y,
    r: 2 + Math.random() * 3,
    vy: 26 + Math.random() * 35,
    vx: -18 - Math.random() * 20,
    phase: Math.random() * Math.PI * 2,
  }));

  const clouds = Array.from({ length: 6 }, (_, i) => ({
    x: i * 170 + Math.random() * 60,
    y: 35 + Math.random() * 105,
    scale: 0.7 + Math.random() * 0.65,
    speed: 18 + Math.random() * 20,
  }));

  const pebbles = Array.from({ length: 28 }, () => ({
    x: Math.random() * W,
    y: GROUND_Y + 8 + Math.random() * 44,
    w: 3 + Math.random() * 7,
    h: 2 + Math.random() * 2,
  }));

  // Themes Shop UI
  function renderThemesShop() {
    themesGrid.innerHTML = '';
    for (const theme of THEME_CATALOG) {
      const isUnlocked = unlockedThemes.includes(theme.id);
      const isEquipped = activeThemeId === theme.id;
      const canAfford = gemBank >= theme.cost;

      const card = document.createElement('div');
      card.className = `theme-card${isEquipped ? ' equipped' : ''}`;

      const preview = document.createElement('div');
      preview.className = 'theme-preview';
      preview.style.background = theme.previewBg;
      preview.textContent = theme.previewEmojis;

      const info = document.createElement('div');
      info.className = 'theme-info';
      const title = document.createElement('h3');
      title.textContent = `${theme.icon} ${theme.name}`;
      const desc = document.createElement('p');
      desc.textContent = theme.desc;
      info.append(title, desc);

      const btn = document.createElement('button');
      if (isEquipped) {
        btn.className = 'theme-btn equipped';
        btn.textContent = '✓ Equipado';
        btn.disabled = true;
      } else if (isUnlocked) {
        btn.className = 'theme-btn equip';
        btn.textContent = 'Equipar tema';
        btn.addEventListener('click', () => {
          activeThemeId = theme.id;
          localStorage.setItem(STORAGE_KEYS.activeTheme, activeThemeId);
          Sound.powerup();
          syncPersistentUI();
          renderThemesShop();
        });
      } else if (canAfford) {
        btn.className = 'theme-btn unlock';
        btn.textContent = `Desbloquear (${theme.cost} 💎)`;
        btn.addEventListener('click', () => {
          gemBank -= theme.cost;
          unlockedThemes.push(theme.id);
          activeThemeId = theme.id;
          localStorage.setItem(STORAGE_KEYS.gemBank, String(gemBank));
          localStorage.setItem(STORAGE_KEYS.unlocked, JSON.stringify(unlockedThemes));
          localStorage.setItem(STORAGE_KEYS.activeTheme, activeThemeId);
          Sound.unlock();
          syncPersistentUI();
          renderThemesShop();
        });
      } else {
        btn.className = 'theme-btn locked';
        btn.textContent = `🔒 ${theme.cost} 💎 (te faltan ${theme.cost - gemBank})`;
        btn.disabled = true;
      }

      card.append(preview, info, btn);
      themesGrid.appendChild(card);
    }
  }

  function openThemesModal() {
    if (state === 'playing') togglePause();
    syncPersistentUI();
    renderThemesShop();
    themesModal.hidden = false;
  }

  function closeThemesModal() {
    themesModal.hidden = true;
  }

  syncPersistentUI();

  // Particles & Floating Text
  function spawnParticles(x, y, color, count = 8, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (40 + Math.random() * 130) * speedScale;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 40,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
        r: 2 + Math.random() * 3,
        color,
      });
    }
  }

  function addFloatingText(x, y, text, color = '#fbbf24') {
    floatingTexts.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  function showBanner(text) {
    bannerText = text;
    bannerTimer = 1.6;
  }

  // Controls
  function triggerJump() {
    if (!themesModal.hidden) return;
    if (state === 'idle' || state === 'gameover') {
      startGame();
      return;
    }
    if (state !== 'playing') return;

    if (dino.onGround || dino.jumpsUsed < dino.maxJumps) {
      const isDouble = !dino.onGround;
      dino.vy = isDouble ? -590 : -650;
      dino.onGround = false;
      dino.jumpsUsed += 1;
      dino.ducking = false;
      Sound.jump(isDouble);
      spawnParticles(
        dino.x + 18,
        isDouble ? dino.y - 6 : GROUND_Y,
        isDouble ? '#38bdf8' : '#e2e8f0',
        isDouble ? 10 : 7,
        0.75
      );
    }
  }

  function releaseJump() {
    if (dino.vy < -240) {
      dino.vy *= 0.62;
    }
  }

  function startGame() {
    state = 'playing';
    score = 0;
    gemsCollected = 0;
    nextMilestone = 100;
    baseSpeed = 390;
    speed = baseSpeed;
    obstacles = [];
    collectibles = [];
    particles = [];
    floatingTexts = [];
    activePowerup = null;
    invulnTimer = 0;
    spawnTimer = 0.7;
    collectibleTimer = 1.2;
    bannerTimer = 0;

    dino.y = GROUND_Y;
    dino.vy = 0;
    dino.onGround = true;
    dino.jumpsUsed = 0;
    dino.ducking = false;

    overlay.hidden = true;
    finalStats.hidden = true;
    updatePowerupHUD();
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      overlayEmoji.textContent = '⏸️';
      overlayTitle.textContent = 'Juego en pausa';
      overlaySubtitle.textContent = 'Tómate un respiro. Presiona P o el botón para continuar.';
      btnStart.textContent = 'Continuar';
      finalStats.hidden = true;
      overlay.hidden = false;
    } else if (state === 'paused') {
      state = 'playing';
      overlay.hidden = true;
    }
  }

  function gameOver() {
    state = 'gameover';
    Sound.hit();
    shakeTime = 0.35;
    spawnParticles(dino.x + 22, dino.y - 24, '#f43f5e', 18, 1.3);

    const finalScore = Math.floor(score);
    const isNewBest = finalScore > Math.floor(highScore);
    if (isNewBest) {
      highScore = finalScore;
      localStorage.setItem(STORAGE_KEYS.highScore, String(highScore));
    }
    syncPersistentUI();

    overlayEmoji.textContent = isNewBest ? '🏆' : getActiveTheme().icon;
    overlayTitle.textContent = isNewBest ? '¡Nuevo Récord!' : '¡Chocaste!';
    overlaySubtitle.textContent = isNewBest
      ? '¡Brutal! Superaste tu mejor marca.'
      : 'Buen intento. ¡Junta gemas para desbloquear nuevos temas!';

    statScore.textContent = String(finalScore);
    statGems.textContent = String(gemsCollected);
    statBest.textContent = String(Math.floor(highScore));
    finalStats.hidden = false;
    btnStart.textContent = 'Jugar de nuevo';
    overlay.hidden = false;
  }

  // Spawners
  function spawnObstacle() {
    const canSpawnFlyer = score > 110;
    const roll = Math.random();

    if (canSpawnFlyer && roll < 0.28) {
      const heights = [GROUND_Y - 26, GROUND_Y - 56, GROUND_Y - 92];
      const y = heights[Math.floor(Math.random() * heights.length)];
      obstacles.push({
        kind: 'flyer',
        x: W + 40,
        y,
        w: 46,
        h: 30,
        flap: 0,
        extraSpeed: 40 + Math.random() * 35,
      });
    } else {
      const variants = [
        { count: 1, w: 26, h: 44 },
        { count: 1, w: 30, h: 58 },
        { count: 2, w: 48, h: 48 },
        { count: 3, w: 68, h: 52 },
      ];
      const v = variants[Math.floor(Math.random() * variants.length)];
      obstacles.push({
        kind: 'ground',
        x: W + 30,
        y: GROUND_Y,
        w: v.w,
        h: v.h,
        count: v.count,
        extraSpeed: 0,
      });
    }
  }

  function spawnCollectible() {
    const roll = Math.random();
    let kind = 'gem';
    if (roll < 0.14) kind = 'shield';
    else if (roll < 0.25) kind = 'double';

    const y = GROUND_Y - (34 + Math.random() * 88);
    collectibles.push({
      kind,
      x: W + 30,
      y,
      r: 13,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  function updatePowerupHUD() {
    if (!activePowerup) {
      powerupPill.hidden = true;
      return;
    }
    powerupPill.hidden = false;
    if (activePowerup.type === 'shield') {
      powerupIcon.textContent = '🛡️';
      powerupLabel.textContent = 'Escudo';
      powerupFill.style.width = '100%';
    } else {
      powerupIcon.textContent = '✨';
      powerupLabel.textContent = 'Puntos x2';
      const pct = Math.max(0, (activePowerup.timeLeft / activePowerup.maxTime) * 100);
      powerupFill.style.width = `${pct}%`;
    }
  }

  // Update loop
  function update(dt) {
    worldTime += dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);

    // Clouds & weather flakes
    for (const c of clouds) {
      c.x -= (state === 'playing' ? c.speed + speed * 0.06 : c.speed * 0.5) * dt;
      if (c.x < -120) {
        c.x = W + 60 + Math.random() * 80;
        c.y = 30 + Math.random() * 110;
      }
    }

    if (activeThemeId === 'christmas' || activeThemeId === 'easter') {
      for (const f of weatherFlakes) {
        f.x += (f.vx + Math.sin(worldTime * 2 + f.phase) * 14) * dt;
        f.y += f.vy * dt;
        if (f.y > GROUND_Y) {
          f.y = -8;
          f.x = Math.random() * (W + 80);
        }
        if (f.x < -20) f.x = W + 10;
      }
    }

    if (state !== 'playing') return;

    speed = Math.min(860, baseSpeed + score * 0.34);
    const mult = activePowerup && activePowerup.type === 'double' ? 2 : 1;
    score += dt * 16 * mult;

    if (score >= nextMilestone) {
      Sound.milestone();
      showBanner(`¡${nextMilestone} PUNTOS!`);
      nextMilestone += 100;
    }

    if (activePowerup && activePowerup.type === 'double') {
      activePowerup.timeLeft -= dt;
      if (activePowerup.timeLeft <= 0) {
        activePowerup = null;
      }
    }
    updatePowerupHUD();

    scoreEl.textContent = String(Math.floor(score)).padStart(5, '0');
    speedEl.textContent = `${(speed / baseSpeed).toFixed(1)}x`;

    // Dino physics
    dino.ducking = keys.duckHeld && dino.onGround;
    const gravity = keys.duckHeld && !dino.onGround ? 3100 : 1850;
    dino.vy += gravity * dt;
    dino.y += dino.vy * dt;

    if (dino.y >= GROUND_Y) {
      if (!dino.onGround) {
        spawnParticles(dino.x + 20, GROUND_Y, '#cbd5e1', 5, 0.5);
      }
      dino.y = GROUND_Y;
      dino.vy = 0;
      dino.onGround = true;
      dino.jumpsUsed = 0;
    }

    dino.runCycle += dt * (speed * 0.032);
    dino.blinkTimer -= dt;
    if (dino.blinkTimer < -0.12) {
      dino.blinkTimer = 2 + Math.random() * 3.5;
    }

    for (const p of pebbles) {
      p.x -= speed * dt;
      if (p.x < -20) {
        p.x = W + Math.random() * 40;
        p.y = GROUND_Y + 8 + Math.random() * 44;
      }
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnObstacle();
      const minGap = Math.max(0.62, 1.35 - (speed - baseSpeed) / 900);
      spawnTimer = minGap + Math.random() * 0.75;
    }

    collectibleTimer -= dt;
    if (collectibleTimer <= 0) {
      spawnCollectible();
      collectibleTimer = 1.6 + Math.random() * 1.9;
    }

    const dW = dino.ducking ? dino.duckW : dino.w;
    const dH = dino.ducking ? dino.duckH : dino.h;
    const dinoBox = {
      x: dino.x + 8,
      y: dino.y - dH + 6,
      w: dW - 16,
      h: dH - 10,
    };

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const ob = obstacles[i];
      ob.x -= (speed + ob.extraSpeed) * dt;
      if (ob.kind === 'flyer') ob.flap += dt * 10;

      const obBox =
        ob.kind === 'ground'
          ? { x: ob.x + 5, y: ob.y - ob.h + 5, w: ob.w - 10, h: ob.h - 6 }
          : { x: ob.x + 6, y: ob.y - ob.h + 6, w: ob.w - 12, h: ob.h - 10 };

      if (
        invulnTimer <= 0 &&
        dinoBox.x < obBox.x + obBox.w &&
        dinoBox.x + dinoBox.w > obBox.x &&
        dinoBox.y < obBox.y + obBox.h &&
        dinoBox.y + dinoBox.h > obBox.y
      ) {
        if (activePowerup && activePowerup.type === 'shield') {
          activePowerup = null;
          invulnTimer = 1.1;
          shakeTime = 0.2;
          Sound.shieldBreak();
          spawnParticles(dino.x + 22, dino.y - 25, '#38bdf8', 16, 1.2);
          addFloatingText(dino.x + 20, dino.y - 60, '¡Escudo!', '#38bdf8');
          obstacles.splice(i, 1);
          updatePowerupHUD();
          continue;
        } else {
          gameOver();
          return;
        }
      }

      if (ob.x + ob.w < -40) obstacles.splice(i, 1);
    }

    for (let i = collectibles.length - 1; i >= 0; i--) {
      const c = collectibles[i];
      c.x -= speed * 0.92 * dt;
      c.bobPhase += dt * 5;
      const cy = c.y + Math.sin(c.bobPhase) * 5;

      const distX = dinoBox.x + dinoBox.w / 2 - c.x;
      const distY = dinoBox.y + dinoBox.h / 2 - cy;
      if (Math.hypot(distX, distY) < c.r + 22) {
        if (c.kind === 'gem') {
          gemsCollected += 1;
          gemBank += 1;
          localStorage.setItem(STORAGE_KEYS.gemBank, String(gemBank));
          syncPersistentUI();

          const pts = 25 * mult;
          score += pts;
          Sound.gem();
          spawnParticles(c.x, cy, '#fbbf24', 10, 0.9);
          addFloatingText(c.x, cy - 10, `+1💎 +${pts}`, '#fbbf24');
        } else if (c.kind === 'shield') {
          activePowerup = { type: 'shield', timeLeft: 99, maxTime: 99 };
          Sound.powerup();
          spawnParticles(c.x, cy, '#38bdf8', 12, 1);
          addFloatingText(c.x, cy - 10, '🛡️ ESCUDO', '#38bdf8');
          updatePowerupHUD();
        } else if (c.kind === 'double') {
          activePowerup = { type: 'double', timeLeft: 7, maxTime: 7 };
          Sound.powerup();
          spawnParticles(c.x, cy, '#4ade80', 12, 1);
          addFloatingText(c.x, cy - 10, '✨ x2 PUNTOS', '#4ade80');
          updatePowerupHUD();
        }
        collectibles.splice(i, 1);
        continue;
      }

      if (c.x < -30) collectibles.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 36 * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
  }

  // Drawing Helpers
  function drawCloud(x, y, scale, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.arc(20, -6, 22, 0, Math.PI * 2);
    ctx.arc(42, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHills(color, offsetFactor, baseHeight, amp) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    const shift = (worldTime * speed * offsetFactor) % 300;
    for (let x = -300; x <= W + 300; x += 150) {
      const px = x - shift;
      ctx.quadraticCurveTo(px + 75, GROUND_Y - baseHeight - amp, px + 150, GROUND_Y - baseHeight * 0.45);
    }
    ctx.lineTo(W, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  function drawDino() {
    ctx.save();
    if (invulnTimer > 0 && Math.floor(invulnTimer * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const theme = getActiveTheme();
    const x = dino.x;
    const y = dino.y;
    const legOffset = dino.onGround ? Math.sin(dino.runCycle) * 6 : 4;

    if (activePowerup && activePowerup.type === 'shield') {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x + 24, y - (dino.ducking ? 16 : 27), 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    const bodyColor = theme.dinoBody;
    const bellyColor = theme.dinoBelly;
    const darkColor = theme.dinoDark;

    if (dino.ducking) {
      // Halloween vampire cape when ducking
      if (activeThemeId === 'halloween') {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(x + 12, y - 27);
        ctx.lineTo(x - 10, y - 14);
        ctx.lineTo(x + 16, y - 10);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = darkColor;
      ctx.fillRect(x - 6, y - 22, 14, 8);

      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(x + 4, y - 28, 36, 20, 8);
      ctx.roundRect(x + 34, y - 30, 22, 16, 6);
      ctx.fill();

      ctx.fillStyle = bellyColor;
      ctx.fillRect(x + 10, y - 14, 24, 6);

      // Theme accessories (ducking)
      if (activeThemeId === 'christmas') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(x + 36, y - 30);
        ctx.lineTo(x + 54, y - 30);
        ctx.lineTo(x + 40, y - 44);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x + 40, y - 44, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeThemeId === 'easter') {
        ctx.fillStyle = '#fbcfe8';
        ctx.beginPath();
        ctx.ellipse(x + 39, y - 38, 3.5, 9, -0.35, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeThemeId === 'cyber') {
        ctx.fillStyle = '#f0abfc';
        ctx.fillRect(x + 44, y - 26, 12, 5);
      }

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(x + 47, y - 23, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = darkColor;
      ctx.fillRect(x + 14 + legOffset * 0.6, y - 9, 6, 9);
      ctx.fillRect(x + 26 - legOffset * 0.6, y - 9, 6, 9);
    } else {
      // Halloween vampire cape
      if (activeThemeId === 'halloween') {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(x + 14, y - 34);
        ctx.lineTo(x - 10, y - 12);
        ctx.lineTo(x + 10, y - 10);
        ctx.closePath();
        ctx.fill();
      }

      // Easter fluffy bunny tail
      if (activeThemeId === 'easter') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x + 5, y - 19, 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = darkColor;
        ctx.beginPath();
        ctx.moveTo(x + 8, y - 22);
        ctx.lineTo(x - 8, y - 30);
        ctx.lineTo(x + 10, y - 12);
        ctx.closePath();
        ctx.fill();
      }

      // Legs
      ctx.fillStyle = darkColor;
      ctx.fillRect(x + 14, y - 14 + Math.max(0, legOffset), 7, 14 - Math.max(0, legOffset));
      ctx.fillRect(x + 26, y - 14 + Math.max(0, -legOffset), 7, 14 - Math.max(0, -legOffset));

      // Body
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(x + 8, y - 36, 26, 25, 8);
      ctx.fill();

      // Belly
      ctx.fillStyle = bellyColor;
      ctx.beginPath();
      ctx.roundRect(x + 22, y - 31, 10, 17, 4);
      ctx.fill();

      // Christmas scarf
      if (activeThemeId === 'christmas') {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(x + 12, y - 36, 22, 5);
        ctx.fillRect(x + 10, y - 34, 6, 12);
      }

      // Little arm
      ctx.fillStyle = darkColor;
      ctx.fillRect(x + 32, y - 26, 8, 4);

      // Head
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(x + 18, y - 54, 26, 21, 7);
      ctx.fill();

      // Theme Headgear
      if (activeThemeId === 'christmas') {
        // Santa hat
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(x + 18, y - 53);
        ctx.lineTo(x + 42, y - 53);
        ctx.lineTo(x + 24, y - 69);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 17, y - 55, 26, 4);
        ctx.beginPath();
        ctx.arc(x + 24, y - 69, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeThemeId === 'easter') {
        // Bunny ears
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.ellipse(x + 24, y - 64, 4, 12, -0.15, 0, Math.PI * 2);
        ctx.ellipse(x + 33, y - 64, 4, 12, 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fbcfe8';
        ctx.beginPath();
        ctx.ellipse(x + 24, y - 64, 2, 8, -0.15, 0, Math.PI * 2);
        ctx.ellipse(x + 33, y - 64, 2, 8, 0.12, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeThemeId === 'halloween') {
        // Little fangs
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(x + 35, y - 34);
        ctx.lineTo(x + 37, y - 29);
        ctx.lineTo(x + 39, y - 34);
        ctx.fill();
      }

      // Eye / Cyber Visor
      if (activeThemeId === 'cyber' && state !== 'gameover') {
        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.roundRect(x + 30, y - 48, 15, 6, 3);
        ctx.fill();
      } else if (state === 'gameover') {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 33, y - 48);
        ctx.lineTo(x + 39, y - 42);
        ctx.moveTo(x + 39, y - 48);
        ctx.lineTo(x + 33, y - 42);
        ctx.stroke();
      } else if (dino.blinkTimer > 0) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x + 36, y - 45, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = activeThemeId === 'halloween' ? '#ef4444' : '#0f172a';
        ctx.beginPath();
        ctx.arc(x + 37, y - 45, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x + 33, y - 45, 6, 2);
      }
    }

    ctx.restore();
  }

  function drawGroundObstacle(ob) {
    const unitW = ob.w / ob.count;

    for (let i = 0; i < ob.count; i++) {
      const cx = ob.x + i * unitW + unitW / 2;
      const ch = ob.h - (i % 2 === 1 ? 8 : 0);

      if (activeThemeId === 'christmas') {
        // Decorated Christmas pine tree
        ctx.fillStyle = '#78350f';
        ctx.fillRect(cx - 3, ob.y - 8, 6, 8);

        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.moveTo(cx, ob.y - ch);
        ctx.lineTo(cx - 13, ob.y - 8);
        ctx.lineTo(cx + 13, ob.y - 8);
        ctx.closePath();
        ctx.fill();

        // Ornaments + star
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(cx, ob.y - ch, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(cx - 4, ob.y - ch * 0.45, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(cx + 4, ob.y - ch * 0.3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeThemeId === 'halloween') {
        if (i % 2 === 0) {
          // Glowing Jack-o'-lantern
          const r = Math.min(13, ch * 0.36);
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.ellipse(cx, ob.y - r, r + 2, r, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#16a34a';
          ctx.fillRect(cx - 2, ob.y - r * 2 - 4, 4, 5);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(cx - 5, ob.y - r - 3, 3, 3);
          ctx.fillRect(cx + 2, ob.y - r - 3, 3, 3);
        } else {
          // Tombstone
          ctx.fillStyle = '#64748b';
          ctx.beginPath();
          ctx.roundRect(cx - 10, ob.y - ch * 0.85, 20, ch * 0.85, [10, 10, 0, 0]);
          ctx.fill();
          ctx.fillStyle = '#334155';
          ctx.fillRect(cx - 5, ob.y - ch * 0.6, 10, 3);
          ctx.fillRect(cx - 1.5, ob.y - ch * 0.72, 3, 14);
        }
      } else if (activeThemeId === 'easter') {
        // Painted Easter Egg
        const eh = ch * 0.88;
        const colors = ['#f472b6', '#38bdf8', '#a78bfa'];
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.ellipse(cx, ob.y - eh / 2, 11, eh / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(cx - 9, ob.y - eh * 0.55, 18, 4);
      } else if (activeThemeId === 'cyber') {
        // Neon laser pylon
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(cx - 7, ob.y - ch, 14, ch);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(cx - 3, ob.y - ch + 4, 6, ch - 8);
        ctx.fillStyle = '#fda4af';
        ctx.fillRect(cx - 1, ob.y - ch + 4, 2, ch - 8);
      } else {
        // Classic cactus
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.roundRect(cx - 6, ob.y - ch, 12, ch, 5);
        ctx.fill();

        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.roundRect(cx - 12, ob.y - ch * 0.68, 7, 14, 3);
        ctx.roundRect(cx + 5, ob.y - ch * 0.52, 7, 12, 3);
        ctx.fill();
      }
    }
  }

  function drawFlyer(ob) {
    const wingY = Math.sin(ob.flap) * 9;
    ctx.save();
    ctx.translate(ob.x + ob.w / 2, ob.y - ob.h / 2);

    if (activeThemeId === 'halloween') {
      // Bat
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(-20, -10 + wingY);
      ctx.lineTo(-10, 6);
      ctx.moveTo(6, 0);
      ctx.lineTo(20, -10 + wingY);
      ctx.lineTo(10, 6);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-3, -2, 2, 2);
      ctx.fillRect(1, -2, 2, 2);
    } else if (activeThemeId === 'christmas') {
      // Snowy Owl
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.lineTo(6, -15 + wingY);
      ctx.lineTo(12, -1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-16, -1, 5, 3);
    } else if (activeThemeId === 'easter') {
      // Spring Butterfly
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.ellipse(-6, -4 + wingY * 0.6, 10, 8, -0.3, 0, Math.PI * 2);
      ctx.ellipse(6, -4 + wingY * 0.6, 10, 8, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-2, -6, 4, 14);
    } else if (activeThemeId === 'cyber') {
      // Cyber Drone
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-16, -7, 32, 14, 5);
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-10, -2, 20, 4);
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(-14, -11 + wingY * 0.2, 8, 3);
      ctx.fillRect(6, -11 + wingY * 0.2, 8, 3);
    } else {
      // Classic Pterodactyl
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-14, -2);
      ctx.lineTo(-25, 1);
      ctx.lineTo(-14, 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.lineTo(6, -16 + wingY);
      ctx.lineTo(12, -1);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  function drawCollectible(c) {
    const cy = c.y + Math.sin(c.bobPhase) * 5;
    ctx.save();
    ctx.translate(c.x, cy);

    if (c.kind === 'gem') {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 12);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, 4);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
    } else if (c.kind === 'shield') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🛡️', 0, 1);
    } else {
      ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dcfce7';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('2x', 0, 1);
    }

    ctx.restore();
  }

  // Main render
  function render() {
    ctx.save();

    if (shakeTime > 0) {
      const mag = shakeTime * 18;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    const theme = getEnvironmentColors(score);

    const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    grad.addColorStop(0, theme.skyTop);
    grad.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Cyber synthwave sun
    if (activeThemeId === 'cyber') {
      const sunGrad = ctx.createLinearGradient(0, 60, 0, 190);
      sunGrad.addColorStop(0, '#fde047');
      sunGrad.addColorStop(1, '#ec4899');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(W / 2, 175, 76, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stars & Moon
    if (theme.starAlpha > 0.02) {
      for (const s of stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(worldTime * 3 + s.phase);
        ctx.fillStyle = `rgba(255, 255, 255, ${theme.starAlpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (activeThemeId === 'halloween') {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
        ctx.beginPath();
        ctx.arc(750, 74, 34, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeThemeId !== 'cyber') {
        ctx.fillStyle = `rgba(254, 249, 195, ${theme.starAlpha * 0.9})`;
        ctx.beginPath();
        ctx.arc(760, 68, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = theme.skyTop;
        ctx.beginPath();
        ctx.arc(769, 63, 19, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Clouds
    for (const c of clouds) {
      drawCloud(c.x, c.y, c.scale, theme.cloudAlpha);
    }

    // Parallax hills
    drawHills(theme.hillFar, 0.08, 70, 32);
    drawHills(theme.hillNear, 0.16, 40, 22);

    // Snowflakes (Christmas) or Cherry/Flower Petals (Easter)
    if (activeThemeId === 'christmas') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (const f of weatherFlakes) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (activeThemeId === 'easter') {
      ctx.fillStyle = 'rgba(244, 114, 182, 0.75)';
      for (const f of weatherFlakes) {
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, f.r + 1, f.r * 0.6, f.phase, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Ground
    ctx.fillStyle = theme.ground;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

    ctx.strokeStyle = theme.groundLine;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(W, GROUND_Y);
    ctx.stroke();

    // Cyber grid lines on ground
    if (activeThemeId === 'cyber') {
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.28)';
      ctx.lineWidth = 1.5;
      const shift = (worldTime * speed) % 60;
      for (let gx = -60; gx < W + 60; gx += 60) {
        ctx.beginPath();
        ctx.moveTo(gx - shift, GROUND_Y);
        ctx.lineTo(gx - shift - 40, H);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = theme.groundLine;
      for (const p of pebbles) {
        ctx.fillRect(p.x, p.y, p.w, p.h);
      }
    }

    for (const c of collectibles) drawCollectible(c);

    for (const ob of obstacles) {
      if (ob.kind === 'ground') drawGroundObstacle(ob);
      else drawFlyer(ob);
    }

    drawDino();

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const ft of floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    if (bannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, bannerTimer * 1.4);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.beginPath();
      ctx.roundRect(W / 2 - 110, 22, 220, 36, 999);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bannerText, W / 2, 40);
      ctx.restore();
    }

    ctx.restore();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Event Listeners
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && !themesModal.hidden) {
      closeThemesModal();
      return;
    }
    if (e.code === 'KeyT') {
      if (themesModal.hidden) openThemesModal();
      else closeThemesModal();
      return;
    }
    if (!themesModal.hidden) return;

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (!keys.jumpHeld) {
        keys.jumpHeld = true;
        triggerJump();
      }
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      keys.duckHeld = true;
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (state === 'playing' || state === 'paused') togglePause();
    } else if (e.code === 'KeyM') {
      Sound.toggle();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      keys.jumpHeld = false;
      releaseJump();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      keys.duckHeld = false;
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    triggerJump();
  });
  canvas.addEventListener('pointerup', () => releaseJump());
  canvas.addEventListener('pointercancel', () => releaseJump());

  btnStart.addEventListener('click', () => {
    if (state === 'paused') togglePause();
    else startGame();
  });

  btnSound.addEventListener('click', () => Sound.toggle());
  btnPause.addEventListener('click', () => togglePause());
  btnThemes.addEventListener('click', openThemesModal);
  btnOpenThemesCard.addEventListener('click', openThemesModal);
  btnCloseThemes.addEventListener('click', closeThemesModal);
  themesModal.addEventListener('click', (e) => {
    if (e.target === themesModal) closeThemesModal();
  });

  touchJump.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    triggerJump();
  });
  touchJump.addEventListener('pointerup', () => releaseJump());
  touchJump.addEventListener('pointercancel', () => releaseJump());

  touchDuck.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    keys.duckHeld = true;
  });
  touchDuck.addEventListener('pointerup', () => {
    keys.duckHeld = false;
  });
  touchDuck.addEventListener('pointerleave', () => {
    keys.duckHeld = false;
  });
  touchDuck.addEventListener('pointercancel', () => {
    keys.duckHeld = false;
  });
})();
