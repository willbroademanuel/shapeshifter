/**
 * Shape & Color Runner — Refined Edition
 *
 * Refinements applied:
 *  1) Smooth lerp-based speed escalation — no sudden spikes
 *  2) Wrong-answer retry loop — player retries the same gate until correct
 *  3) Colour challenge FIRST (phase 0), then shape challenge (phase 1)
 *  4) Four power-ups: 🛡️ Shield, 🐢 Slow-Mo, 💥 3× Score Blast, ❤️ Extra Life
 *  5) Colour-coded wrong-answer screen flash (orange = wrong colour, cyan = wrong shape)
 *  6) SHIELD power-up absorbs ALL damage; visual shield aura on player
 *  7) Magnetic pull draws power-up orbs toward the player when nearby
 *  8) Active power-up timer bars drawn on canvas (top-left)
 */

// ─── Constants ────────────────────────────────────────────────────────────────

const SHAPES    = ['TRIANGLE', 'CIRCLE', 'SQUARE', 'STAR', 'DIAMOND', 'HEXAGON', 'PENTAGON', 'CROSS', 'HEART', 'PARALLELOGRAM', 'OVAL'];

const COLOR_PALETTE = {
  RED:    '#FF0000',
  BLUE:   '#0000FF',
  GREEN:  '#00E676',
  YELLOW: '#FFEA00',
  PURPLE: '#D500F9',
  ORANGE: '#FF6600',
  CYAN:   '#00E5FF',
  PINK:   '#FF4081'
};
const COLOR_KEYS = Object.keys(COLOR_PALETTE);

/**
 * Power-up definitions.
 * duration = 0  →  instant one-shot effect (LIFE).
 */
const POWERUP_DEFS = {
  SHIELD: { icon: '🛡️', color: '#00E5FF', label: 'SHIELD!',   duration: 6 },
  SLOW:   { icon: '🐢', color: '#00E676', label: 'SLOW-MO!',  duration: 5 },
  BLAST:  { icon: '💥', color: '#FFD028', label: '3× SCORE!', duration: 8 },
  LIFE:   { icon: '❤️', color: '#FF3366', label: '+1 LIFE!',  duration: 0 },
  MAGNET: { icon: '🧲', color: '#E91E63', label: 'MAGNET!',   duration: 8 },
  BOOST:  { icon: '🚀', color: '#D500F9', label: 'BOOST!',    duration: 15 }
};
const POWERUP_KEYS = Object.keys(POWERUP_DEFS);
// Weighted spawn distribution (indices map to POWERUP_KEYS)
const POWERUP_WEIGHTS = [3, 3, 4, 2, 3, 2]; // SHIELD, SLOW, BLAST, LIFE, MAGNET, BOOST

// ─── Web Audio Synthesizer ────────────────────────────────────────────────────

class SoundSystem {
  constructor() { this.ctx = null; }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  /** Generic tone helper */
  _tone(freq, type, startTime, dur, vol) {
    const osc  = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + dur);
  }

  playSteer() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc  = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(540, now + 0.08);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.08);
  }

  playSpeedUp() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc  = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(900, now + 0.25);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.25);
  }

  playSuccess() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, i) =>
      this._tone(f, 'triangle', now + i * 0.05, 0.2, 0.15));
  }

  playMorph() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((f, i) =>
      this._tone(f, 'sine', now + i * 0.06, 0.35, 0.18));
  }

  playPowerup() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 783.99, 1046.50, 1567.98].forEach((f, i) =>
      this._tone(f, 'sine', now + i * 0.07, 0.25, 0.2));
  }

  playHit() {
    if (!this.ctx) return;
    const now        = this.ctx.currentTime;
    const bufSz      = this.ctx.sampleRate * 0.25;
    const buf        = this.ctx.createBuffer(1, bufSz, this.ctx.sampleRate);
    const out        = buf.getChannelData(0);
    for (let i = 0; i < bufSz; i++) out[i] = Math.random() * 2 - 1;

    const src    = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type  = 'lowpass';
    filter.frequency.setValueAtTime(800, now);
    filter.frequency.exponentialRampToValueAtTime(100, now + 0.25);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
    src.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
    src.start(now);
  }

  playGameOver() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [330, 293.66, 246.94, 196].forEach((f, i) =>
      this._tone(f, 'sawtooth', now + i * 0.18, 0.4, 0.2));
  }

  playCoin() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this._tone(1200, 'sine', now, 0.1, 0.1);
    this._tone(1600, 'sine', now + 0.1, 0.15, 0.1);
  }

  startSlowMoSound() {
    if (!this.ctx) return;
    this.stopSlowMoSound();

    const now = this.ctx.currentTime;
    this.slowMoOsc = this.ctx.createOscillator();
    this.slowMoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    this.slowMoOsc.type = 'sawtooth';
    // Pitch drops to a heavy low drone and holds
    this.slowMoOsc.frequency.setValueAtTime(200, now);
    this.slowMoOsc.frequency.exponentialRampToValueAtTime(30, now + 0.8); 

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1500, now);
    filter.frequency.exponentialRampToValueAtTime(150, now + 0.8);

    // Initial attack, then sustain volume
    this.slowMoGain.gain.setValueAtTime(0.01, now);
    this.slowMoGain.gain.linearRampToValueAtTime(0.4, now + 0.1);

    this.slowMoOsc.connect(filter);
    filter.connect(this.slowMoGain);
    this.slowMoGain.connect(this.ctx.destination);

    this.slowMoOsc.start(now);
  }

  stopSlowMoSound() {
    if (!this.slowMoGain || !this.slowMoOsc || !this.ctx) return;
    const now = this.ctx.currentTime;
    
    this.slowMoGain.gain.cancelScheduledValues(now);
    const currentGain = Math.max(0.01, this.slowMoGain.gain.value);
    this.slowMoGain.gain.setValueAtTime(currentGain, now);
    this.slowMoGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    
    this.slowMoOsc.stop(now + 0.15);
    
    this.slowMoOsc = null;
    this.slowMoGain = null;
  }
}

const sounds = new SoundSystem();

// ─── Game Engine ─────────────────────────────────────────────────────────────

class Game {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx    = this.canvas.getContext('2d');

    // UI element refs
    this.startOverlay        = document.getElementById('start-overlay');
    this.gameoverOverlay     = document.getElementById('gameover-overlay');
    this.screenFlash         = document.getElementById('screen-flash');
    this.morphBanner         = document.getElementById('morph-banner');
    this.morphDesc           = document.getElementById('morph-desc');
    this.scoreDisplay        = document.getElementById('score-display');
    this.speedDisplay        = document.getElementById('speed-display');
    this.coinsDisplay        = document.getElementById('coins-display');
    this.finalScoreDisplay   = document.getElementById('final-score');
    this.finalCoinsDisplay   = document.getElementById('final-coins');
    this.highScoreDisplay    = document.getElementById('high-score');
    this.matchesCountDisplay = document.getElementById('matches-count');
    this.timeSurvivedDisplay = document.getElementById('time-survived');
    this.missionStep         = document.getElementById('mission-step');
    this.missionText         = document.getElementById('mission-text');
    this.targetShapeName     = document.getElementById('target-shape-name');
    this.targetPreviewIcon   = document.getElementById('target-preview-icon');
    this.livesElements       = [
      document.getElementById('life-1'),
      document.getElementById('life-2'),
      document.getElementById('life-3')
    ];

    // Persisted high score
    this.highScore = parseInt(localStorage.getItem('shaperunner_highscore') || '0', 10);

    // Speed constants
    this.baseSpeed = 150;
    this.maxSpeed  = 480;

    // Initial state
    this.state = 'START';
    this._resetState();

    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
    this.initControls();
  }

  // ─── State Reset ─────────────────────────────────────────────────────────

  /** Resets all mutable game-state fields (used at start + restart). */
  _resetState() {
    if (sounds.stopSlowMoSound) sounds.stopSlowMoSound();

    this.score            = 0;
    this.coins            = 0;
    this.lives            = 3;
    this.matchesCompleted = 0;
    this.gameTime         = 0;
    this.roadScrollY      = 0;
    this.shakeAmount      = 0;

    this.speed            = this.baseSpeed;
    this.speedMultiplier  = 1.0;
    this.currentSpeedTier = 1;

    // challengePhase: 0 = COLOUR gate (first), 1 = SHAPE gate (second)
    this.challengePhase  = 0;
    this.retryRoadblock  = false; // when true, re-spawn the same gate type after exit

    this.sequenceStep  = 0;
    this.sequenceTimer = 0.8;

    this.player = {
      lane: 1,
      x: 0, targetX: 0, y: 0,
      radius: 28,
      shape: 'TRIANGLE',
      colorName: 'RED',
      colorHex:  COLOR_PALETTE.RED,
      invulnerableTimer: 0,
      tilt: 0
    };

    // Entity pools
    this.roadblocks    = [];
    this.obstacles     = [];
    this.particles     = [];
    this.floatingTexts = [];
    this.speedLines    = [];
    this.powerups      = []; // floating collectible orbs
    this.coinEntities  = []; // floating collectible coins

    // Active power-up remaining durations (seconds)
    this.activePowerups = { SHIELD: 0, SLOW: 0, BLAST: 0, MAGNET: 0, BOOST: 0 };

    // Time until next power-up orb spawns (randomised to 5-9 s after start)
    this.powerupSpawnTimer = 5 + Math.random() * 4;

    // Proximity slow-mo: 1.0 = full speed, lower = slowed near a gate
    this.proximitySlowFactor = 1.0;
    this.burstToNormal = false;
    this.inSlowZone = false;

    this.lastTime = performance.now();
  }

  // ─── Canvas & Layout ─────────────────────────────────────────────────────

  resizeCanvas() {
    const c = document.getElementById('canvas-container');
    const w = c.clientWidth  || this.canvas.offsetWidth  || 360;
    const h = c.clientHeight || this.canvas.offsetHeight || 600;
    this.canvas.width  = w;
    this.canvas.height = h;
    // Always at least 1 so laneWidth is never 0 / NaN
    this.laneWidth = Math.max(1, w) / 3;
    if (this.player) {
      this.player.y       = h - 90;
      this.player.x       = this.getLaneX(this.player.lane);
      this.player.targetX = this.player.x;
    }
    // Refresh any already-spawned obstacles/powerups that used the old laneWidth
    this.obstacles && this.obstacles.forEach(obs => {
      obs.x     = this.getLaneX(obs.lane);
      obs.width = this.laneWidth * 0.78;
    });
    this.powerups && this.powerups.forEach(pu => {
      pu.x = this.getLaneX(pu.lane);
    });
    this.coinEntities && this.coinEntities.forEach(coin => {
      coin.x = this.getLaneX(coin.lane);
    });
  }

  getLaneX(lane) { return (lane + 0.5) * this.laneWidth; }

  // ─── Controls ────────────────────────────────────────────────────────────

  initControls() {
    window.addEventListener('keydown', e => {
      if (e.code === 'KeyP' || e.code === 'Escape') {
        this.togglePause();
        return;
      }
      if (this.state === 'START'    && (e.code === 'Space' || e.code === 'Enter')) { this.startGame(); return; }
      if (this.state === 'GAMEOVER' && (e.code === 'Space' || e.code === 'Enter')) { this.restartGame(); return; }
      if (this.state === 'PLAYING') {
        if (e.code === 'ArrowLeft'  || e.code === 'KeyA') this.steer(-1);
        if (e.code === 'ArrowRight' || e.code === 'KeyD') this.steer(1);
      }
    });

    document.getElementById('start-btn').addEventListener('click', () => { sounds.init(); this.startGame(); });
    document.getElementById('restart-btn').addEventListener('click', () => { sounds.init(); this.restartGame(); });

    this.canvas.addEventListener('pointerdown', e => {
      sounds.init();
      if (this.state !== 'PLAYING') return;
      const rect = this.canvas.getBoundingClientRect();
      const lane = Math.floor((e.clientX - rect.left) / this.laneWidth);
      if (lane >= 0 && lane <= 2 && lane !== this.player.lane) {
        this.player.lane    = lane;
        this.player.targetX = this.getLaneX(lane);
        sounds.playSteer();
        this.createSteerParticles();
      }
    });
  }

  steer(dir) {
    const next = this.player.lane + dir;
    if (next >= 0 && next <= 2) {
      this.player.lane    = next;
      this.player.targetX = this.getLaneX(next);
      this.player.tilt    = dir * 0.25;
      sounds.playSteer();
      this.createSteerParticles();
    }
  }

  togglePause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
    }
  }

  // ─── Game Lifecycle ───────────────────────────────────────────────────────

  startGame() {
    sounds.init();
    // Re-measure canvas NOW (layout is definitely complete when user clicks START)
    this.resizeCanvas();
    this._resetState();
    this.state = 'PLAYING';

    this.player.lane    = 1;
    this.player.x       = this.getLaneX(1);
    this.player.targetX = this.player.x;
    this.player.y       = this.canvas.height - 90;

    this.pickNewTargetShape(false);
    this.updateHUD();
    this.startOverlay.classList.remove('active');
    this.gameoverOverlay.classList.remove('active');
  }

  restartGame() { this.startGame(); }

  // ─── Target Management ────────────────────────────────────────────────────

  pickNewTargetShape(showBanner = true) {
    const prev = this.player;

    // Bag randomizer for shapes: ensures all shapes are played before repeating
    if (!this.shapeBag || this.shapeBag.length === 0) {
      this.shapeBag = [...SHAPES];
      for (let i = this.shapeBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.shapeBag[i], this.shapeBag[j]] = [this.shapeBag[j], this.shapeBag[i]];
      }
      // Prevent immediate repeat when refilling the bag
      if (this.shapeBag[this.shapeBag.length - 1] === prev.shape && this.shapeBag.length > 1) {
        [this.shapeBag[0], this.shapeBag[this.shapeBag.length - 1]] = [this.shapeBag[this.shapeBag.length - 1], this.shapeBag[0]];
      }
    }
    const newShape = this.shapeBag.pop();

    let newColor = prev.colorName;
    while (newColor === prev.colorName) newColor = COLOR_KEYS[Math.floor(Math.random() * COLOR_KEYS.length)];

    this.player.shape     = newShape;
    this.player.colorName = newColor;
    this.player.colorHex  = COLOR_PALETTE[newColor];

    if (showBanner) {
      sounds.playMorph();
      this.triggerMorphBanner(newShape, newColor);
      this.createMorphExplosion();
    }
    this.updateTargetPreview();
  }

  triggerMorphBanner(shape, color) {
    const tShape = shape.charAt(0).toUpperCase() + shape.slice(1).toLowerCase();
    const tColor = color.charAt(0).toUpperCase() + color.slice(1).toLowerCase();
    this.morphDesc.textContent = `NEW TARGET: ${tColor} ${tShape}`;
    this.morphBanner.classList.add('show');
    setTimeout(() => this.morphBanner.classList.remove('show'), 1800);
  }

  updateTargetPreview() {
    const tShape = this.player.shape.charAt(0).toUpperCase() + this.player.shape.slice(1).toLowerCase();
    const tColor = this.player.colorName.charAt(0).toUpperCase() + this.player.colorName.slice(1).toLowerCase();
    this.targetShapeName.textContent    = `${tColor} ${tShape}`;
    this.targetShapeName.style.color    = this.player.colorHex;
    this.targetPreviewIcon.innerHTML    = this._shapeSVG(this.player.shape, this.player.colorHex);
    this.updateHUD();
  }

  _shapeSVG(shape, hex) {
    const s = 22;
    switch (shape) {
      case 'TRIANGLE': return `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><polygon points="12,2 22,21 2,21" fill="${hex}"/></svg>`;
      case 'CIRCLE':   return `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="${hex}"/></svg>`;
      case 'SQUARE':   return `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3" fill="${hex}"/></svg>`;
      case 'STAR':     return `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><polygon points="12,1.5 15.2,8.3 22.5,9.3 17.2,14.5 18.5,22 12,18.5 5.5,22 6.8,14.5 1.5,9.3 8.8,8.3" fill="${hex}"/></svg>`;
      case 'DIAMOND':  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><polygon points="12,2 22,12 12,22 2,12" fill="${hex}"/></svg>`;
      case 'HEXAGON':  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><polygon points="12,2 21,7.2 21,17.8 12,23 3,17.8 3,7.2" fill="${hex}"/></svg>`;
      default:         return `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="${hex}"/></svg>`;
    }
  }

  // ─── HUD ─────────────────────────────────────────────────────────────────

  updateHUD() {
    this.scoreDisplay.textContent = this.score;
    if (this.coinsDisplay) this.coinsDisplay.textContent = this.coins;

    if (this.speedDisplay) {
      this.speedDisplay.textContent = `${this.speedMultiplier.toFixed(1)}x`;
      this.speedDisplay.className   = `hud-value speed-val tier-${this.currentSpeedTier}`;
    }

    this.livesElements.forEach((el, i) => el.classList.toggle('lost', i >= this.lives));

    // Phase 0 = COLOUR first (orange badge), Phase 1 = SHAPE second (cyan badge)
    if (this.challengePhase === 0) {
      this.missionStep.textContent      = 'STEP 1/2';
      this.missionStep.style.background = '#FF9100';
      const tColor = this.player.colorName.charAt(0).toUpperCase() + this.player.colorName.slice(1).toLowerCase();
      this.missionText.innerHTML        =
        `Match Roadblock: <strong>${tColor}</strong> [Color]`;
    } else {
      this.missionStep.textContent      = 'STEP 2/2';
      this.missionStep.style.background = '#00E5FF';
      const tShape = this.player.shape.charAt(0).toUpperCase() + this.player.shape.slice(1).toLowerCase();
      this.missionText.innerHTML        =
        `Match Roadblock: <strong>${tShape}</strong> [Shape]`;
    }
  }

  // ─── Entity Spawners ──────────────────────────────────────────────────────

  spawnObstacleWave(count = 1) {
    const lanes = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, Math.min(count, 2));
    lanes.forEach(lane => this.obstacles.push({
      lane, x: this.getLaneX(lane), y: -70,
      width: this.laneWidth * 0.78, height: 50,
      active: true, pulse: 0, blinkTime: 0
    }));
    return lanes;
  }

  spawnCoinPattern(occupiedLanes = []) {
    const freeLanes = [0, 1, 2].filter(l => !occupiedLanes.includes(l));
    if (freeLanes.length === 0) return;
    
    // Spawns a line of 3 to 5 coins in a random free lane
    const count = Math.floor(Math.random() * 3) + 3;
    const lane = freeLanes[Math.floor(Math.random() * freeLanes.length)];
    for (let i = 0; i < count; i++) {
      this.coinEntities.push({
        lane,
        x: this.getLaneX(lane),
        y: -50 - i * 40,
        radius: 12,
        active: true,
        angle: Math.random() * Math.PI // for spinning animation
      });
    }
  }

  /**
   * Phase 0 → COLOUR gate.   Phase 1 → SHAPE gate.
   */
  spawnRoadblock() {
    const isColorPhase = (this.challengePhase === 0);
    const correctLane  = Math.floor(Math.random() * 3);
    const lanesData    = [];

    if (isColorPhase) {
      const correct     = this.player.colorName;
      const distractors = COLOR_KEYS.filter(c => c !== correct).sort(() => Math.random() - 0.5);
      let di = 0;
      for (let l = 0; l < 3; l++) {
        lanesData.push(l === correctLane
          ? { text: correct,           isCorrect: true,  type: 'color' }
          : { text: distractors[di++], isCorrect: false, type: 'color' });
      }
    } else {
      const correct     = this.player.shape;
      const distractors = SHAPES.filter(s => s !== correct).sort(() => Math.random() - 0.5);
      let di = 0;
      for (let l = 0; l < 3; l++) {
        lanesData.push(l === correctLane
          ? { text: correct,           isCorrect: true,  type: 'shape' }
          : { text: distractors[di++], isCorrect: false, type: 'shape' });
      }
    }

    this.roadblocks.push({
      y: -90, height: 72,
      lanes: lanesData,
      correctLane,
      type: isColorPhase ? 'COLOR' : 'SHAPE',
      checked: false
    });
  }

  /** Spawn a random power-up orb in a random lane. */
  spawnPowerup() {
    // Weighted random type selection
    const total = POWERUP_WEIGHTS.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    let typeIdx = 0;
    for (; typeIdx < POWERUP_WEIGHTS.length - 1; typeIdx++) {
      r -= POWERUP_WEIGHTS[typeIdx];
      if (r <= 0) break;
    }
    const lane = Math.floor(Math.random() * 3);
    this.powerups.push({
      lane,
      x: this.getLaneX(lane),
      y: -50,
      type: POWERUP_KEYS[typeIdx],
      size: 26,
      pulseTimer: Math.random() * Math.PI * 2, // random phase so orbs pulse differently
      active: true
    });
  }

  // ─── Power-Up Collection ──────────────────────────────────────────────────

  collectPowerup(type) {
    sounds.playPowerup();
    const def = POWERUP_DEFS[type];

    if (type === 'LIFE') {
      if (this.lives < 3) {
        this.lives++;
        this.updateHUD();
      } else {
        // Already at full health → bonus score
        this.score += 300;
        this.addFloatingText('+300 BONUS!', this.player.x, this.player.y - 55, '#FFD028');
      }
      this.addFloatingText('❤️ +1 LIFE!', this.player.x, this.player.y - 35, def.color);
    } else {
      this.activePowerups[type] = def.duration;
      this.addFloatingText(`${def.icon} ${def.label}`, this.player.x, this.player.y - 45, def.color);
    }

    this.createPowerupBurst(this.player.x, this.player.y, def.color);

    // Inline coloured screen flash (not a CSS class — avoids conflict)
    this.screenFlash.className = '';
    this.screenFlash.style.background = `radial-gradient(circle, ${def.color}55 0%, ${def.color}22 100%)`;
    this.screenFlash.style.opacity    = '1';
    setTimeout(() => {
      this.screenFlash.style.opacity = '0';
      setTimeout(() => { this.screenFlash.style.background = ''; }, 200);
    }, 220);
  }

  // ─── Particle / Visual Helpers ────────────────────────────────────────────

  createSteerParticles() {
    for (let i = 0; i < 6; i++) this.particles.push({
      x: this.player.x + (Math.random() - 0.5) * 20,
      y: this.player.y + 20,
      vx: (Math.random() - 0.5) * 120, vy: Math.random() * 80 + 60,
      color: this.player.colorHex,
      radius: Math.random() * 3 + 2,
      life: 0.35, maxLife: 0.35
    });
  }

  createMatchCelebration(x, y, color) {
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2, spd = Math.random() * 240 + 80;
      this.particles.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        color: Math.random() < 0.5 ? color : '#FFFFFF',
        radius: Math.random() * 4 + 2, life: 0.6, maxLife: 0.6
      });
    }
  }

  createMorphExplosion() {
    const colors = ['#00E5FF', '#FF2A8D', '#FFE600', '#00E676', '#FFFFFF'];
    for (let i = 0; i < 45; i++) {
      const a = Math.random() * Math.PI * 2, spd = Math.random() * 320 + 100;
      this.particles.push({
        x: this.player.x, y: this.player.y,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        color: colors[Math.floor(Math.random() * colors.length)],
        radius: Math.random() * 5 + 3, life: 0.8, maxLife: 0.8
      });
    }
  }

  createCrashDebris(x, y) {
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2, spd = Math.random() * 220 + 60;
      this.particles.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        color: Math.random() < 0.5 ? '#FF3355' : '#FFEA00',
        radius: Math.random() * 4 + 2, life: 0.55, maxLife: 0.55
      });
    }
  }

  createPowerupBurst(x, y, color) {
    for (let i = 0; i < 25; i++) {
      const a = Math.random() * Math.PI * 2, spd = Math.random() * 200 + 80;
      this.particles.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        color: Math.random() < 0.5 ? color : '#FFFFFF',
        radius: Math.random() * 4 + 2, life: 0.7, maxLife: 0.7
      });
    }
  }

  addFloatingText(text, x, y, color = '#00E5FF') {
    this.floatingTexts.push({ text, x, y, color, life: 1.0, maxLife: 1.0 });
  }

  // ─── Proximity Slow-Mo ────────────────────────────────────────────────────

  /**
   * Computes this.proximitySlowFactor (0.22 … 1.0) based on the nearest
   * unchecked roadblock's distance from the player.
   * Factor starts at 1.0 (full speed), lerps smoothly to 0.22 (very slow)
   * as the gate centre enters a 220 px window above the player, then
   * lerps back to 1.0 once the gate is checked/cleared.
   */
  _updateProximitySlowFactor(dt) {
    const SLOW_LINE_DIST = 250; 
    const SLOW_FACTOR = 0.28; // Slower than tortoise power-up for dramatic effect

    let closestDist = Infinity;
    for (const rb of this.roadblocks) {
      if (rb.checked) continue;
      const dist = this.player.y - (rb.y + rb.height); 
      if (dist >= -rb.height && dist < closestDist) closestDist = dist;
    }

    if (closestDist <= SLOW_LINE_DIST && closestDist >= -10) {
      if (!this.inSlowZone) {
        this.inSlowZone = true;
        sounds.startSlowMoSound();
      }
      this.proximitySlowFactor = SLOW_FACTOR;
    } else {
      if (this.inSlowZone) {
        this.inSlowZone = false;
        sounds.stopSlowMoSound();
      }
      this.proximitySlowFactor = 1.0;
    }
  }

  // ─── Speed Escalation (Smooth Lerp) ─────────────────────────────────────

  /**
   * Speed target grows continuously via a smooth time curve.
   * this.speed lerps toward it every frame → no sudden jumps.
   * Tier detection uses the underlying target (unaffected by SLOW power-up)
   * so tier-up notifications fire correctly even during Slow-Mo.
   */
  updateSpeedCurve(dt) {
    this.gameTime += dt;

    // Smooth S-ish curve: reaches ~3.2× at ≈ 60 s
    const t           = this.gameTime / 20.0;
    const targetSpeed = Math.min(this.maxSpeed, this.baseSpeed * (1.0 + 1.8 * Math.pow(t, 1.1)));

    // SLOW power-up cuts effective target to 42 %; proximity zone scales on top
    let effectiveTarget = (this.activePowerups.SLOW > 0 ? targetSpeed * 0.42 : targetSpeed)
      * this.proximitySlowFactor;
      
    if (this.activePowerups.BOOST > 0) {
      effectiveTarget = targetSpeed * 2.5; // override speed to be super fast
    }

    if (this.burstToNormal) {
      this.speed = effectiveTarget;
      this.burstToNormal = false;
    } else {
      // Lerp toward effective target — never teleports
      this.speed += (effectiveTarget - this.speed) * Math.min(1, dt * 2.8);
    }
    // Safety: if speed somehow becomes NaN (e.g. bad resize timing), self-heal
    if (!isFinite(this.speed)) this.speed = this.baseSpeed;
    this.speedMultiplier = this.speed / this.baseSpeed;

    // Tier based on underlying target (SLOW doesn't suppress tier milestones)
    const rawMult = targetSpeed / this.baseSpeed;
    let newTier   = 1;
    if      (rawMult >= 2.4) newTier = 5;
    else if (rawMult >= 1.9) newTier = 4;
    else if (rawMult >= 1.5) newTier = 3;
    else if (rawMult >= 1.25) newTier = 2;

    if (newTier > this.currentSpeedTier) {
      this.currentSpeedTier = newTier;
      sounds.playSpeedUp();
      this.addFloatingText(`⚡ SPEED UP! ${rawMult.toFixed(1)}×`, this.player.x, this.player.y - 65, '#FFEA00');
      if (this.speedDisplay) {
        this.speedDisplay.classList.add('speed-pulse');
        setTimeout(() => { if (this.speedDisplay) this.speedDisplay.classList.remove('speed-pulse'); }, 400);
      }
    }

    // Decorative speed streaks at higher speeds
    if (this.speedMultiplier > 1.35 && Math.random() < 0.35) {
      const isLeft = Math.random() < 0.5;
      this.speedLines.push({
        x: isLeft ? Math.random() * 25 + 5 : this.canvas.width - Math.random() * 25 - 5,
        y: -40,
        length: Math.random() * 40 + 30,
        speedMultiplier: Math.random() * 0.3 + 1.1,
        alpha: Math.random() * 0.4 + 0.2
      });
    }
  }

  // ─── Feedback Triggers ────────────────────────────────────────────────────

  /**
   * @param {'damage'|'wrong-color'|'wrong-shape'} flashType
   */
  triggerDamageFeedback(flashType = 'damage') {
    this.shakeAmount = 14;
    this.screenFlash.style.background = ''; // clear any inline style
    this.screenFlash.className = flashType;
    setTimeout(() => { this.screenFlash.className = ''; }, 200);
    sounds.playHit();

    const heartIdx = this.lives; // already decremented before this call
    if (this.livesElements[heartIdx]) {
      this.livesElements[heartIdx].classList.add('animate-loss');
      setTimeout(() => {
        if (this.livesElements[heartIdx]) this.livesElements[heartIdx].classList.remove('animate-loss');
      }, 400);
    }
  }

  triggerSuccessFeedback() {
    this.screenFlash.style.background = '';
    this.screenFlash.className = 'success';
    setTimeout(() => { this.screenFlash.className = ''; }, 180);
    sounds.playSuccess();
  }

  // ─── Main Update Loop ─────────────────────────────────────────────────────

  update(dt) {
    if (this.state !== 'PLAYING') return;

    // 0. Proximity slow-mo — compute before speed curve so it feeds into it
    this._updateProximitySlowFactor(dt);

    // 1. Smooth speed escalation
    this.updateSpeedCurve(dt);

    // 2. Road scroll
    this.roadScrollY = (this.roadScrollY + this.speed * dt) % 60;

    // 3. Shake decay
    if (this.shakeAmount > 0) this.shakeAmount = Math.max(0, this.shakeAmount - dt * 25);

    // 4. Player lateral interpolation
    if (this.activePowerups.BOOST > 0) {
      // Auto-steer logic
      let targetRb = null;
      let closestRbY = -Infinity;
      for (const rb of this.roadblocks) {
        if (!rb.checked && rb.y > closestRbY) {
          targetRb = rb;
          closestRbY = rb.y;
        }
      }
      
      if (targetRb) {
        const tgtLane = targetRb.correctLane;
        if (this.player.lane !== tgtLane) {
          this.player.lane = tgtLane;
          this.player.targetX = this.getLaneX(tgtLane);
        }
      }

      // Trail effect
      this.particles.push({
        x: this.player.x + (Math.random() - 0.5) * 20,
        y: this.player.y + 20,
        vx: (Math.random() - 0.5) * 60, vy: Math.random() * 80 + 100,
        color: Object.values(COLOR_PALETTE)[Math.floor(Math.random() * Object.keys(COLOR_PALETTE).length)],
        radius: Math.random() * 4 + 3,
        life: 0.5, maxLife: 0.5
      });
      
      // Move to mid screen
      this.player.y += ((this.canvas.height / 2) - this.player.y) * Math.min(1, dt * 4.0);
    } else {
      // Lerp back to normal Y
      this.player.y += ((this.canvas.height - 90) - this.player.y) * Math.min(1, dt * 3.0);
    }

    const steerRate = 18 + this.speedMultiplier * 6;
    this.player.x    += (this.player.targetX - this.player.x) * Math.min(1, dt * steerRate);
    this.player.tilt  *= Math.max(0, 1 - dt * 10);

    // 5. Invulnerability countdown
    if (this.player.invulnerableTimer > 0) this.player.invulnerableTimer -= dt;

    // 6. Active power-up countdowns
    for (const key of ['SHIELD', 'SLOW', 'BLAST', 'MAGNET', 'BOOST']) {
      if (this.activePowerups[key] > 0) {
        this.activePowerups[key] -= dt;
        if (this.activePowerups[key] <= 0) {
          this.activePowerups[key] = 0;
          this.addFloatingText(`${POWERUP_DEFS[key].icon} EXPIRED`, this.player.x, this.player.y - 40, '#888888');
        }
      }
    }

    // 7. Power-up orb spawn timer
    this.powerupSpawnTimer -= dt;
    if (this.powerupSpawnTimer <= 0) {
      // Check if top of screen is busy to prevent spawning on top of gates/obstacles
      const topBusy = this.roadblocks.some(r => r.y < 50) || this.obstacles.some(o => o.y < 50);
      if (topBusy) {
        this.powerupSpawnTimer = 0.5; // try again shortly
      } else {
        this.powerupSpawnTimer = 8 + Math.random() * 8; // next orb in 8-16 s
        this.spawnPowerup();
      }
    }

    // 8. Move power-up orbs + magnetic pull + collection
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const pu = this.powerups[i];
      pu.y          += this.speed * dt;
      pu.pulseTimer += dt * 3;

      if (pu.active) {
        const dx   = this.player.x - pu.x;
        const dy   = this.player.y - pu.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // Magnetic attraction when within range
        const magnetR = (this.player.radius + pu.size) * 3.8;
        if (dist < magnetR && dist > 1) {
          const strength = 140 * (1 - dist / magnetR);
          pu.x += (dx / dist) * strength * dt;
          pu.y += (dy / dist) * strength * dt;
        }

        if (dist < this.player.radius + pu.size * 0.75) {
          pu.active = false;
          this.collectPowerup(pu.type);
        }
      }

      if (pu.y > this.canvas.height + 80) this.powerups.splice(i, 1);
    }

    // 8.5 Coins
    for (let i = this.coinEntities.length - 1; i >= 0; i--) {
      const coin = this.coinEntities[i];
      coin.y += this.speed * dt;
      coin.angle += dt * 5;

      if (coin.active) {
        const dx   = this.player.x - coin.x;
        const dy   = this.player.y - coin.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        let magnetR = this.player.radius * 2.5;
        if (this.activePowerups.MAGNET > 0) {
           magnetR = this.canvas.width * 1.5; // Huge pull
        }

        if (dist < magnetR && dist > 1) {
          const strength = (this.activePowerups.MAGNET > 0 ? 800 : 100) * (1 - dist / magnetR);
          coin.x += (dx / dist) * strength * dt;
          coin.y += (dy / dist) * strength * dt;
        }

        if (dist < this.player.radius + coin.radius * 0.75) {
          coin.active = false;
          this.coins++;
          sounds.playCoin();
          this.addFloatingText('+1', this.player.x, this.player.y - 20, '#FFD028');
        }
      }

      if (coin.y > this.canvas.height + 80) this.coinEntities.splice(i, 1);
    }

    // 9. Round sequencer
    this.sequenceTimer -= dt;
    if (this.sequenceTimer <= 0) {
      switch (this.sequenceStep) {
        case 0: {
          const count = Math.random() < 0.6 ? 1 : 2;
          const occ = this.spawnObstacleWave(count);
          if (count === 1 && Math.random() < 0.7) this.spawnCoinPattern(occ);
          this.sequenceStep  = 1;
          this.sequenceTimer = Math.max(1.0, 2.0 / Math.pow(this.speedMultiplier, 0.7));
          break;
        }
        case 1: {
          const occ = this.spawnObstacleWave(1);
          if (Math.random() < 0.7) this.spawnCoinPattern(occ);
          this.sequenceStep  = 2;
          this.sequenceTimer = Math.max(1.2, 2.3 / Math.pow(this.speedMultiplier, 0.7));
          break;
        }
        case 2: {
          const count = Math.random() < 0.6 ? 1 : 2;
          const occ = this.spawnObstacleWave(count);
          if (count === 1 && Math.random() < 0.7) this.spawnCoinPattern(occ);
          this.sequenceStep  = 3;
          this.sequenceTimer = Math.max(1.0, 2.0 / Math.pow(this.speedMultiplier, 0.7));
          break;
        }
        case 3: {
          const occ = this.spawnObstacleWave(1);
          if (Math.random() < 0.7) this.spawnCoinPattern(occ);
          this.sequenceStep  = 4;
          this.sequenceTimer = Math.max(1.2, 2.3 / Math.pow(this.speedMultiplier, 0.7));
          break;
        }
        case 4:
          this.spawnRoadblock();
          this.sequenceStep  = 5;
          this.sequenceTimer = 999; // holds until roadblock exits the screen
          break;
        // case 3 is sustained; resolved in roadblock-exit below
      }
    }

    // 10. Update roadblocks
    for (let i = this.roadblocks.length - 1; i >= 0; i--) {
      const rb = this.roadblocks[i];
      rb.y += this.speed * dt;

      // Evaluation zone (Tunneling fix: just check if bottom edge has passed the player)
      if (!rb.checked && (rb.y + rb.height >= this.player.y - 20)) {
        rb.checked = true;
        this.burstToNormal = true; // burst speed back
        this.evaluateRoadblock(rb);
      }

      // Roadblock exits bottom
      if (rb.y > this.canvas.height + 100) {
        this.roadblocks.splice(i, 1);

        if (this.retryRoadblock) {
          // Wrong answer was given — skip obstacle waves, re-spawn same gate type
          this.retryRoadblock = false;
          this.sequenceStep   = 4;
          this.sequenceTimer  = 0.7;
        } else {
          // Successful or no retry needed — start full sequence
          this.sequenceStep  = 0;
          this.sequenceTimer = Math.max(0.7, 1.2 / Math.pow(this.speedMultiplier, 0.6));
        }
      }
    }

    // 11. Update obstacle hazard blocks
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.y         += this.speed * dt;
      obs.pulse     += dt * 6;
      obs.blinkTime += dt * 10;

      if (obs.active && this.player.invulnerableTimer <= 0 && this.activePowerups.BOOST <= 0) {
        const pb = {
          left:   this.player.x - this.player.radius * 0.65,
          right:  this.player.x + this.player.radius * 0.65,
          top:    this.player.y - this.player.radius * 0.65,
          bottom: this.player.y + this.player.radius * 0.65
        };
        const ob = {
          left: obs.x - obs.width / 2, right: obs.x + obs.width / 2,
          top: obs.y,                   bottom: obs.y + obs.height
        };

        if (pb.right > ob.left && pb.left < ob.right && pb.bottom > ob.top && pb.top < ob.bottom) {
          obs.active = false;
          this.createCrashDebris(obs.x, obs.y + obs.height / 2);
          this.handleDamage('Hit Hazard Block!', 'damage');
        }
      }

      if (obs.y > this.canvas.height + 80) this.obstacles.splice(i, 1);
    }

    // 12. Speed lines
    for (let i = this.speedLines.length - 1; i >= 0; i--) {
      const sl = this.speedLines[i];
      sl.y += this.speed * sl.speedMultiplier * dt;
      if (sl.y > this.canvas.height + 60) this.speedLines.splice(i, 1);
    }

    // 13. Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // 14. Floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 45 * dt; ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // 15. Refresh HUD labels
    this.updateHUD();
  }

  // ─── Roadblock Evaluation ─────────────────────────────────────────────────

  evaluateRoadblock(rb) {
    const isCorrect = (this.player.lane === rb.correctLane);

    if (isCorrect) {
      const mult = this.activePowerups.BLAST > 0 ? 3 : 1;
      const pts  = 100 * mult;
      this.score += pts;

      this.triggerSuccessFeedback();
      this.createMatchCelebration(this.player.x, this.player.y, this.player.colorHex);
      this.addFloatingText(`+${pts} MATCH!`, this.player.x, this.player.y - 30, '#00E676');

      if (this.challengePhase === 0) {
        // COLOUR gate cleared → move to SHAPE gate
        this.challengePhase = 1;
        this.retryRoadblock = false;
      } else {
        // SHAPE gate cleared → full morph!
        this.matchesCompleted++;
        const bonus = 250 * mult;
        this.score += bonus;
        this.addFloatingText(`+${bonus} MORPH BONUS!`, this.player.x, this.player.y - 55, '#FFD028');
        this.pickNewTargetShape(true);
        this.challengePhase = 0;
        this.retryRoadblock = false;
      }
      this.updateHUD();

    } else {
      // ── Wrong gate ──────────────────────────────────────────────────────
      // Do NOT advance challengePhase — the player retries this exact gate type.
      this.createCrashDebris(this.player.x, this.player.y);
      const expectedName = rb.lanes[rb.correctLane].text;
      this.retryRoadblock = true;

      // Colour-coded flash: orange for wrong COLOUR gate, cyan for wrong SHAPE gate
      const flashType = rb.type === 'COLOR' ? 'wrong-color' : 'wrong-shape';
      this.handleDamage(`Wrong! Needed: ${expectedName}`, flashType);
      this.updateHUD();
    }
  }

  // ─── Damage & Shield ──────────────────────────────────────────────────────

  /**
   * @param {string} reason
   * @param {'damage'|'wrong-color'|'wrong-shape'} flashType
   */
  handleDamage(reason, flashType = 'damage') {
    // SHIELD absorbs ALL damage
    if (this.activePowerups.SHIELD > 0) {
      this.addFloatingText('🛡️ BLOCKED!', this.player.x, this.player.y - 40, '#00E5FF');
      this.shakeAmount               = 6;
      this.screenFlash.style.background = '';
      this.screenFlash.className     = 'shield-block';
      setTimeout(() => { this.screenFlash.className = ''; }, 220);
      return;
    }

    this.lives--;
    this.player.invulnerableTimer = 1.4;
    this.addFloatingText('-1 LIFE!', this.player.x, this.player.y - 30, '#FF3355');
    this.triggerDamageFeedback(flashType);
    this.updateHUD();

    if (this.lives <= 0) this.gameOver();
  }

  // ─── Game Over ────────────────────────────────────────────────────────────

  formatTime(s) {
    const m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
  }

  gameOver() {
    sounds.stopSlowMoSound();
    this.state = 'GAMEOVER';
    sounds.playGameOver();

    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem('shaperunner_highscore', this.highScore.toString());
    }

    this.finalScoreDisplay.textContent   = this.score;
    if (this.finalCoinsDisplay) this.finalCoinsDisplay.textContent = this.coins;
    this.highScoreDisplay.textContent    = this.highScore;
    this.matchesCountDisplay.textContent = this.matchesCompleted;
    if (this.timeSurvivedDisplay) this.timeSurvivedDisplay.textContent = this.formatTime(this.gameTime);

    setTimeout(() => this.gameoverOverlay.classList.add('active'), 400);
  }

  // ─── Render Pipeline ──────────────────────────────────────────────────────

  render() {
    const ctx = this.ctx;
    const w   = this.canvas.width;
    const h   = this.canvas.height;

    ctx.save();

    if (this.shakeAmount > 0) {
      ctx.translate(
        (Math.random() - 0.5) * this.shakeAmount,
        (Math.random() - 0.5) * this.shakeAmount
      );
    }

    // Background
    ctx.fillStyle = '#0e111d';
    ctx.fillRect(0, 0, w, h);

    this.drawRoadLanes(ctx, w, h);
    this.drawSpeedLines(ctx);
    this.drawRoadblocks(ctx);
    this.drawProximityEffect(ctx);  // edge vignette when gate is near
    this.drawObstacles(ctx);
    this.drawCoins(ctx);
    this.drawPowerups(ctx);
    this.drawPlayer(ctx);
    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);
    this.drawActivePowerupHUD(ctx);

    if (this.state === 'PAUSED') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(0, 0, w, h);
      ctx.font = '900 42px Outfit, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED', w / 2, h / 2);
      ctx.font = '600 16px Outfit, sans-serif';
      ctx.fillText('Press P or ESC to Resume', w / 2, h / 2 + 40);
    }

    ctx.restore();
  }

  // ─── Draw: Road Lanes ─────────────────────────────────────────────────────

  drawRoadLanes(ctx, w, h) {
    const lw = this.laneWidth;

    ctx.strokeStyle = '#22283d'; ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3;
    ctx.setLineDash([25, 25]); ctx.lineDashOffset = -this.roadScrollY;
    [lw, lw * 2].forEach(x => {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    });
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(255,255,255,0.02)';
    ctx.fillRect(this.player.lane * lw, 0, lw, h);
  }

  // ─── Draw: Speed Lines ────────────────────────────────────────────────────

  drawSpeedLines(ctx) {
    ctx.strokeStyle = 'rgba(0,229,255,0.4)'; ctx.lineWidth = 1.5;
    this.speedLines.forEach(sl => {
      ctx.save(); ctx.globalAlpha = sl.alpha;
      ctx.beginPath(); ctx.moveTo(sl.x, sl.y); ctx.lineTo(sl.x, sl.y + sl.length); ctx.stroke();
      ctx.restore();
    });
  }

  // ─── Draw: Roadblocks ─────────────────────────────────────────────────────

  drawRoadblocks(ctx) {
    const lw = this.laneWidth;
    this.roadblocks.forEach(rb => {
      ctx.save();
      const isColor   = rb.type === 'COLOR';
      const gateColor = isColor ? '#FF9100' : '#00E5FF';
      const gateFill  = isColor ? 'rgba(255,145,0,0.35)' : 'rgba(0,229,255,0.35)';

      // Proximity intensity: how far bottom of gate is above player (0..1)
      const distToPlayer = this.player.y - (rb.y + rb.height);
      const THRESHOLD    = 320;
      const proximity    = rb.checked ? 0 : Math.max(0, Math.min(1, 1 - distToPlayer / THRESHOLD));

      // Glow border pulses stronger as gate approaches
      const borderW = 3.5 + proximity * 5;
      const glowAlpha = 0.18 + proximity * 0.55;
      ctx.save();
      ctx.shadowColor = gateColor;
      ctx.shadowBlur  = 6 + proximity * 28;
      ctx.fillStyle   = '#181e33';
      ctx.strokeStyle = gateColor;
      ctx.lineWidth   = borderW;
      ctx.globalAlpha = 1;
      ctx.fillRect(0, rb.y, this.canvas.width, rb.height);
      ctx.strokeRect(0, rb.y, this.canvas.width, rb.height);
      ctx.restore();

      ctx.fillStyle = gateFill;
      ctx.fillRect(0, rb.y, this.canvas.width, 10);

      // Draw Green Line before the checkpoint
      if (!rb.checked) {
        const lineY = rb.y + rb.height + 250; // SLOW_LINE_DIST
        ctx.save();
        ctx.strokeStyle = '#00E676'; // Green color
        ctx.lineWidth = 3;
        ctx.setLineDash([15, 10]);
        ctx.beginPath();
        ctx.moveTo(0, lineY);
        ctx.lineTo(this.canvas.width, lineY);
        ctx.stroke();
        ctx.restore();
      }

      rb.lanes.forEach((ld, idx) => {
        const lx = idx * lw;
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5;
        ctx.strokeRect(lx + 4, rb.y + 6, lw - 8, rb.height - 12);
        ctx.fillStyle = 'rgba(10,13,24,0.88)';
        ctx.fillRect(lx + 4, rb.y + 6, lw - 8, rb.height - 12);

        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        // Scale text slightly larger when close for readability
        const fontSize = 13 + Math.round(proximity * 4);
        ctx.font = `bold ${fontSize}px Outfit, sans-serif`;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(ld.text, lx + lw / 2, rb.y + rb.height / 2 + 4);

        ctx.font = '800 8.5px Outfit, sans-serif';
        ctx.fillStyle = gateColor;
        ctx.fillText(isColor ? 'COLOR' : 'SHAPE', lx + lw / 2, rb.y + 16);
      });

      // "▼ MATCH ▼" indicator arrow above gate when in slow-mo zone
      if (proximity > 0.15 && !rb.checked) {
        const pulse   = 0.65 + 0.35 * Math.sin(performance.now() / 140);
        const alpha   = proximity * pulse;
        const arrowY  = rb.y - 10;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font        = `900 ${Math.round(9 + proximity * 5)}px Outfit, sans-serif`;
        ctx.fillStyle   = gateColor;
        ctx.textAlign   = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = gateColor;
        ctx.shadowBlur  = 10;
        ctx.fillText('▼  MATCH  ▼', this.canvas.width / 2, arrowY);
        ctx.restore();
      }

      ctx.restore();
    });
  }

  // ─── Draw: Proximity Edge Vignette ────────────────────────────────────────

  /**
   * Draws a coloured radial vignette around the screen edges when a gate is
   * close, reinforcing the slow-mo effect visually.
   */
  drawProximityEffect(ctx) {
    // Find nearest unchecked roadblock and its proximity
    let bestProximity = 0;
    let gateColor     = '#ffffff';
    for (const rb of this.roadblocks) {
      if (rb.checked) continue;
      const dist      = this.player.y - (rb.y + rb.height);
      const THRESHOLD = 320;
      const prox      = Math.max(0, Math.min(1, 1 - dist / THRESHOLD));
      if (prox > bestProximity) { bestProximity = prox; gateColor = rb.type === 'COLOR' ? '#FF9100' : '#00E5FF'; }
    }
    if (bestProximity < 0.08) return;

    const w   = this.canvas.width;
    const h   = this.canvas.height;
    const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 160);
    const alpha = bestProximity * 0.38 * pulse;

    ctx.save();
    // Outer edge gradient — colour seeps in from all sides
    const grad = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, h * 0.92);
    grad.addColorStop(0,   'rgba(0,0,0,0)');
    grad.addColorStop(0.7, 'rgba(0,0,0,0)');
    grad.addColorStop(1,   gateColor + Math.round(alpha * 255).toString(16).padStart(2, '0'));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // ─── Draw: Coins ──────────────────────────────────────────────────────────
  
  drawCoins(ctx) {
    this.coinEntities.forEach(coin => {
      if (!coin.active) return;
      ctx.save();
      ctx.translate(coin.x, coin.y);
      // Spin effect using scaleX
      const scaleX = Math.cos(coin.angle);
      ctx.scale(scaleX, 1);
      
      ctx.beginPath();
      ctx.arc(0, 0, coin.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#FFEA00';
      ctx.fill();
      
      ctx.strokeStyle = '#F57F17';
      ctx.lineWidth = 2;
      ctx.stroke();

      // inner ring
      ctx.beginPath();
      ctx.arc(0, 0, coin.radius * 0.6, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    });
  }

  // ─── Draw: Obstacles ──────────────────────────────────────────────────────

  drawObstacles(ctx) {
    this.obstacles.forEach(obs => {
      if (!obs.active) return;
      // Guard: skip if dimensions are invalid (can happen on first frame before canvas is sized)
      if (!isFinite(obs.x) || !isFinite(obs.y) || !(obs.width > 0)) return;

      ctx.save();
      const x = obs.x - obs.width / 2, y = obs.y, w = obs.width, h = obs.height;

      // Glow aura (safe: w > 0 guaranteed by guard above)
      const auraR = Math.max(w * 0.85, 1);
      const aura  = ctx.createRadialGradient(obs.x, y+h/2, 0, obs.x, y+h/2, auraR * 1.4);
      aura.addColorStop(0, 'rgba(255,23,68,0.35)'); aura.addColorStop(1, 'rgba(255,23,68,0)');
      ctx.fillStyle = aura; ctx.fillRect(x-20, y-15, w+40, h+30);

      ctx.fillStyle = '#1c0909';
      ctx.beginPath(); ctx.roundRect(x, y, w, h, [8]); ctx.fill();

      // Hazard stripes
      ctx.save();
      ctx.beginPath(); ctx.roundRect(x, y, w, h, [8]); ctx.clip();
      ctx.fillStyle = '#FFD600'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#D50000';
      for (let s = -w; s < w + h * 2; s += 28) {
        ctx.beginPath(); ctx.moveTo(x+s, y); ctx.lineTo(x+s+14, y);
        ctx.lineTo(x+s+14-h, y+h); ctx.lineTo(x+s-h, y+h); ctx.closePath(); ctx.fill();
      }
      const bw = w * 0.76, bh = 22, bx = obs.x - bw / 2, by = y + (h - bh) / 2;
      ctx.fillStyle = 'rgba(10,5,5,0.92)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, [5]); ctx.fill();
      ctx.strokeStyle = '#FFEA00'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#FFEA00'; ctx.font = '900 11px Outfit, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⚠️ HAZARD', obs.x, by + bh / 2);
      ctx.restore();

      ctx.strokeStyle = '#FF1744'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, [8]); ctx.stroke();

      const blink = Math.sin(obs.blinkTime) > 0;
      ctx.fillStyle = blink ? '#FFEA00' : '#FF1744';
      [[x+8, y+8], [x+w-8, y+8]].forEach(([bx, by]) => {
        ctx.beginPath(); ctx.arc(bx, by, 4.5, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    });
  }

  // ─── Draw: Power-up Orbs ──────────────────────────────────────────────────

  drawPowerups(ctx) {
    this.powerups.forEach(pu => {
      if (!pu.active) return;
      const def   = POWERUP_DEFS[pu.type];
      const pulse = 1 + Math.sin(pu.pulseTimer) * 0.14;
      const r     = pu.size * pulse;

      ctx.save();
      ctx.translate(pu.x, pu.y);

      // Outer glow ring (guard against zero/invalid r)
      const glowR = Math.max(r * 2.4, 1);
      if (isFinite(pu.x) && isFinite(pu.y) && isFinite(glowR)) {
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, glowR);
        glow.addColorStop(0, def.color + '55');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(0, 0, glowR, 0, Math.PI * 2); ctx.fill();
      }

      // Inner orb
      ctx.fillStyle = '#101520';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = def.color; ctx.lineWidth = 2.5; ctx.stroke();

      // Emoji icon
      ctx.font = `${Math.round(r * 0.98)}px serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(def.icon, 0, 1);

      ctx.restore();
    });
  }

  // ─── Draw: Active Power-up Timer Bars (Canvas Overlay) ────────────────────

  drawActivePowerupHUD(ctx) {
    const active = Object.entries(this.activePowerups).filter(([, t]) => t > 0);
    if (active.length === 0) return;

    const padX = 8, padY = 8;
    const barW = 74, barH = 22, gap = 5;

    active.forEach(([key, timer], i) => {
      const def      = POWERUP_DEFS[key];
      const progress = Math.max(0, timer / def.duration);
      const x        = padX + i * (barW + gap);
      const y        = padY;

      ctx.save();

      // Background track
      ctx.fillStyle = 'rgba(0,0,0,0.78)';
      ctx.beginPath(); ctx.roundRect(x, y, barW, barH, [6]); ctx.fill();

      // Fill bar
      ctx.fillStyle = def.color + '44';
      if (barW * progress > 0) {
        ctx.beginPath(); ctx.roundRect(x, y, barW * progress, barH, [6]); ctx.fill();
      }

      // Border
      ctx.strokeStyle = def.color; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(x, y, barW, barH, [6]); ctx.stroke();

      // Label
      ctx.font = 'bold 10px Outfit, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${def.icon} ${Math.ceil(timer)}s`, x + barW / 2, y + barH / 2);

      ctx.restore();
    });
  }

  // ─── Draw: Player ─────────────────────────────────────────────────────────

  drawPlayer(ctx) {
    const p = this.player;
    if (p.invulnerableTimer > 0 && Math.floor(p.invulnerableTimer * 14) % 2 === 0) return;

    ctx.save();
    
    // Blinking effect during rocket boost to show invincibility to obstacles
    if (this.activePowerups.BOOST > 0 && Math.floor(performance.now() / 150) % 2 === 0) {
      ctx.globalAlpha = 0.35;
    }
    
    ctx.translate(p.x, p.y); ctx.rotate(p.tilt);

    // SHIELD aura ring
    if (this.activePowerups.SHIELD > 0) {
      const alpha = 0.5 + 0.3 * Math.sin(performance.now() / 200);
      ctx.strokeStyle = `rgba(0,229,255,${alpha.toFixed(2)})`;
      ctx.lineWidth   = 4;
      ctx.beginPath(); ctx.arc(0, 0, p.radius * 1.75, 0, Math.PI * 2); ctx.stroke();
    }

    // Glow halo (inner radius 0 avoids inner>outer issues with tiny radii)
    const glowR = Math.max(p.radius * 1.8, 1);
    if (isFinite(glowR)) {
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, glowR);
      glow.addColorStop(0, p.colorHex); glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, glowR, 0, Math.PI * 2); ctx.fill();
    }

    // Shape fill + stroke
    ctx.fillStyle   = p.colorHex;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth   = 3;
    this.renderShapeGeometry(ctx, p.shape, p.radius);

    ctx.restore();
  }

  renderShapeGeometry(ctx, shape, r) {
    ctx.beginPath();
    switch (shape) {
      case 'TRIANGLE': {
        const h = r * 2.1;
        ctx.moveTo(0, -h * 0.6); ctx.lineTo(r * 1.05, h * 0.4); ctx.lineTo(-r * 1.05, h * 0.4);
        ctx.closePath(); break;
      }
      case 'CIRCLE':
        ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2); break;
      case 'SQUARE': {
        const s = r * 1.6;
        ctx.roundRect(-s / 2, -s / 2, s, s, [6]); break;
      }
      case 'STAR': {
        const spikes = 5, outer = r * 1.1, inner = r * 0.52;
        let rot = (Math.PI / 2) * 3, step = Math.PI / spikes;
        ctx.moveTo(0, -outer);
        for (let i = 0; i < spikes; i++) {
          ctx.lineTo(Math.cos(rot) * outer, Math.sin(rot) * outer); rot += step;
          ctx.lineTo(Math.cos(rot) * inner, Math.sin(rot) * inner); rot += step;
        }
        ctx.closePath(); break;
      }
      case 'DIAMOND':
        ctx.moveTo(0, -r*1.25); ctx.lineTo(r*0.9, 0);
        ctx.lineTo(0, r*1.25); ctx.lineTo(-r*0.9, 0);
        ctx.closePath(); break;
      case 'HEXAGON': {
        const hr = r * 1.05;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 - Math.PI / 6;
          if (i === 0) ctx.moveTo(Math.cos(a)*hr, Math.sin(a)*hr);
          else         ctx.lineTo(Math.cos(a)*hr, Math.sin(a)*hr);
        }
        ctx.closePath(); break;
      }
      case 'PENTAGON': {
        const hr = r * 1.05;
        for (let i = 0; i < 5; i++) {
          const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a)*hr, Math.sin(a)*hr);
          else         ctx.lineTo(Math.cos(a)*hr, Math.sin(a)*hr);
        }
        ctx.closePath(); break;
      }
      case 'CROSS': {
        const w = r * 0.45;
        const h = r * 1.1;
        ctx.moveTo(-w, -h); ctx.lineTo(w, -h); ctx.lineTo(w, -w);
        ctx.lineTo(h, -w); ctx.lineTo(h, w); ctx.lineTo(w, w);
        ctx.lineTo(w, h); ctx.lineTo(-w, h); ctx.lineTo(-w, w);
        ctx.lineTo(-h, w); ctx.lineTo(-h, -w); ctx.lineTo(-w, -w);
        ctx.closePath(); break;
      }
      case 'HEART': {
        const top = -r * 0.8;
        ctx.moveTo(0, r * 0.7);
        ctx.bezierCurveTo(-r * 1.5, -r * 0.2, -r * 1.1, top - r * 0.5, 0, top);
        ctx.bezierCurveTo(r * 1.1, top - r * 0.5, r * 1.5, -r * 0.2, 0, r * 0.7);
        ctx.closePath(); break;
      }
      case 'PARALLELOGRAM': {
        const w = r * 1.1;
        const h = r * 0.7;
        const skew = r * 0.4;
        ctx.moveTo(-w + skew, -h);
        ctx.lineTo(w + skew, -h);
        ctx.lineTo(w - skew, h);
        ctx.lineTo(-w - skew, h);
        ctx.closePath(); break;
      }
      case 'OVAL': {
        ctx.ellipse(0, 0, r * 1.3, r * 0.8, 0, 0, Math.PI * 2);
        break;
      }
      default: ctx.arc(0, 0, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
  }

  // ─── Draw: Particles ──────────────────────────────────────────────────────

  drawParticles(ctx) {
    this.particles.forEach(p => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle   = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  }

  // ─── Draw: Floating Texts ─────────────────────────────────────────────────

  drawFloatingTexts(ctx) {
    this.floatingTexts.forEach(ft => {
      ctx.save();
      ctx.globalAlpha  = Math.max(0, ft.life / ft.maxLife);
      ctx.font         = '900 16px Outfit, sans-serif';
      ctx.fillStyle    = ft.color;
      ctx.textAlign    = 'center';
      ctx.shadowColor  = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur   = 6;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    });
  }

  // ─── Main Loop ────────────────────────────────────────────────────────────

  loop(timestamp) {
    const dt      = Math.min((timestamp - this.lastTime) / 1000, 0.1);
    this.lastTime = timestamp;
    this.update(dt);
    this.render();
    requestAnimationFrame(t => this.loop(t));
  }

  run() {
    this.updateTargetPreview();
    this.lastTime = performance.now();
    // Defer first resize until the browser has completed its initial layout pass
    // (clientWidth of flex containers is 0 inside DOMContentLoaded before rAF)
    requestAnimationFrame(() => {
      this.resizeCanvas();
      requestAnimationFrame(t => this.loop(t));
    });
  }
}

// ─── Bootstrap ───────────────────────────────────────────────────────────────

window.addEventListener('DOMContentLoaded', () => {
  const game = new Game();
  game.run();
});
