/**
 * Shape & Color Runner - 3-Lane Web Game Demo
 * Clean, self-contained HTML5 Canvas game engine with procedural audio.
 */

// --- Game Constants & Shape/Color Definitions ---
const SHAPES = ['TRIANGLE', 'CIRCLE', 'SQUARE', 'STAR', 'DIAMOND', 'HEXAGON'];

const COLOR_PALETTE = {
  RED: '#FF3355',
  BLUE: '#2979FF',
  GREEN: '#00E676',
  YELLOW: '#FFEA00',
  PURPLE: '#D500F9',
  ORANGE: '#FF9100',
  CYAN: '#00E5FF',
  PINK: '#FF4081'
};

const COLOR_KEYS = Object.keys(COLOR_PALETTE);

// --- Web Audio Synthesizer ---
class SoundSystem {
  constructor() {
    this.ctx = null;
  }

  init() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playSteer() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(540, now + 0.08);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playSpeedUp() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(900, now + 0.25);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playSuccess() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const startTime = now + idx * 0.05;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.15, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.2);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.2);
    });
  }

  playMorph() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const startTime = now + idx * 0.06;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.18, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.35);
    });
  }

  playHit() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.25;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, now);
    filter.frequency.exponentialRampToValueAtTime(100, now + 0.25);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

    whiteNoise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    whiteNoise.start(now);
  }

  playGameOver() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [330, 293.66, 246.94, 196];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const startTime = now + idx * 0.18;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.2, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.4);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.4);
    });
  }
}

const sounds = new SoundSystem();

// --- Game Engine Class ---
class Game {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    
    // UI Elements
    this.startOverlay = document.getElementById('start-overlay');
    this.gameoverOverlay = document.getElementById('gameover-overlay');
    this.screenFlash = document.getElementById('screen-flash');
    this.morphBanner = document.getElementById('morph-banner');
    this.morphDesc = document.getElementById('morph-desc');
    this.scoreDisplay = document.getElementById('score-display');
    this.speedDisplay = document.getElementById('speed-display');
    this.finalScoreDisplay = document.getElementById('final-score');
    this.highScoreDisplay = document.getElementById('high-score');
    this.matchesCountDisplay = document.getElementById('matches-count');
    this.timeSurvivedDisplay = document.getElementById('time-survived');
    this.missionStep = document.getElementById('mission-step');
    this.missionText = document.getElementById('mission-text');
    this.targetShapeName = document.getElementById('target-shape-name');
    this.targetColorName = document.getElementById('target-color-name');
    this.targetPreviewIcon = document.getElementById('target-preview-icon');

    this.livesElements = [
      document.getElementById('life-1'),
      document.getElementById('life-2'),
      document.getElementById('life-3')
    ];

    // High Score
    this.highScore = parseInt(localStorage.getItem('shaperunner_highscore') || '0', 10);

    // Dynamic resolution setup
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());

    // Game state
    this.state = 'START'; // START, PLAYING, GAMEOVER
    this.score = 0;
    this.lives = 3;
    this.matchesCompleted = 0;
    this.gameTime = 0;
    this.roadScrollY = 0;

    // Exponential Speed Escalation System
    this.baseSpeed = 150; // Comfortable starting speed (1.0x)
    this.maxSpeed = 480;  // High top-speed cap (3.2x)
    this.speed = this.baseSpeed;
    this.speedMultiplier = 1.0;
    this.currentSpeedTier = 1; // 1 to 5

    // Challenge Phase: 0 = Shape Gate, 1 = Color Gate
    this.challengePhase = 0;

    // Deterministic Round Sequencing
    this.sequenceStep = 0;
    this.sequenceTimer = 0.8;

    // Player definition
    this.player = {
      lane: 1, // 0: Left, 1: Center, 2: Right
      x: 0,
      targetX: 0,
      y: 0,
      radius: 28,
      shape: 'TRIANGLE',
      colorName: 'RED',
      colorHex: COLOR_PALETTE.RED,
      invulnerableTimer: 0,
      tilt: 0
    };

    // Entities
    this.roadblocks = [];
    this.obstacles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.speedLines = []; // Fast wind streaks

    // Screen Shake
    this.shakeAmount = 0;

    // Time tracking
    this.lastTime = performance.now();

    // Bind controls
    this.initControls();
  }

  resizeCanvas() {
    const container = document.getElementById('canvas-container');
    const width = container.clientWidth;
    const height = container.clientHeight;
    
    this.canvas.width = width;
    this.canvas.height = height;
    this.laneWidth = width / 3;

    if (this.player) {
      this.player.y = height - 90;
      this.player.x = this.getLaneX(this.player.lane);
      this.player.targetX = this.player.x;
    }
  }

  getLaneX(laneIndex) {
    return (laneIndex + 0.5) * this.laneWidth;
  }

  initControls() {
    // Keyboard
    window.addEventListener('keydown', (e) => {
      if (this.state === 'START') {
        if (e.code === 'Space' || e.code === 'Enter') {
          this.startGame();
        }
        return;
      }
      if (this.state === 'GAMEOVER') {
        if (e.code === 'Space' || e.code === 'Enter') {
          this.restartGame();
        }
        return;
      }
      if (this.state === 'PLAYING') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          this.steer(-1);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          this.steer(1);
        }
      }
    });

    // Start & Restart Buttons
    document.getElementById('start-btn').addEventListener('click', () => {
      sounds.init();
      this.startGame();
    });

    document.getElementById('restart-btn').addEventListener('click', () => {
      sounds.init();
      this.restartGame();
    });

    // Bottom touch buttons
    document.getElementById('btn-left').addEventListener('click', (e) => {
      e.stopPropagation();
      sounds.init();
      if (this.state === 'PLAYING') this.steer(-1);
    });

    document.getElementById('btn-right').addEventListener('click', (e) => {
      e.stopPropagation();
      sounds.init();
      if (this.state === 'PLAYING') this.steer(1);
    });

    // Tap directly on lanes on canvas
    this.canvas.addEventListener('pointerdown', (e) => {
      sounds.init();
      if (this.state !== 'PLAYING') return;

      const rect = this.canvas.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickedLane = Math.floor(clickX / this.laneWidth);
      if (clickedLane >= 0 && clickedLane <= 2) {
        if (clickedLane !== this.player.lane) {
          this.player.lane = clickedLane;
          this.player.targetX = this.getLaneX(clickedLane);
          sounds.playSteer();
          this.createSteerParticles();
        }
      }
    });
  }

  steer(dir) {
    const nextLane = this.player.lane + dir;
    if (nextLane >= 0 && nextLane <= 2) {
      this.player.lane = nextLane;
      this.player.targetX = this.getLaneX(nextLane);
      this.player.tilt = dir * 0.25;
      sounds.playSteer();
      this.createSteerParticles();
    }
  }

  startGame() {
    sounds.init();
    this.state = 'PLAYING';
    this.score = 0;
    this.lives = 3;
    this.matchesCompleted = 0;
    this.gameTime = 0;
    this.speed = this.baseSpeed;
    this.speedMultiplier = 1.0;
    this.currentSpeedTier = 1;
    this.challengePhase = 0;
    this.roadblocks = [];
    this.obstacles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.speedLines = [];
    this.shakeAmount = 0;

    // Reset sequence loop
    this.sequenceStep = 0;
    this.sequenceTimer = 0.8;

    // Reset player position & shape
    this.player.lane = 1;
    this.player.x = this.getLaneX(1);
    this.player.targetX = this.player.x;
    this.player.y = this.canvas.height - 90;
    this.player.invulnerableTimer = 0;
    this.pickNewTargetShape(false);

    this.updateHUD();
    this.startOverlay.classList.remove('active');
    this.gameoverOverlay.classList.remove('active');
  }

  restartGame() {
    this.startGame();
  }

  pickNewTargetShape(showBanner = true) {
    const prevShape = this.player.shape;
    const prevColor = this.player.colorName;

    // Pick shape different from previous
    let newShape = prevShape;
    while (newShape === prevShape) {
      newShape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    }

    // Pick color different from previous
    let newColor = prevColor;
    while (newColor === prevColor) {
      newColor = COLOR_KEYS[Math.floor(Math.random() * COLOR_KEYS.length)];
    }

    this.player.shape = newShape;
    this.player.colorName = newColor;
    this.player.colorHex = COLOR_PALETTE[newColor];

    if (showBanner) {
      sounds.playMorph();
      this.triggerMorphBanner(newShape, newColor);
      this.createMorphExplosion();
    }

    this.updateTargetPreview();
  }

  triggerMorphBanner(shape, color) {
    this.morphDesc.textContent = `NEW TARGET: ${color} ${shape}`;
    this.morphBanner.classList.add('show');
    setTimeout(() => {
      this.morphBanner.classList.remove('show');
    }, 1800);
  }

  updateTargetPreview() {
    this.targetShapeName.textContent = this.player.shape;
    this.targetColorName.textContent = this.player.colorName;
    this.targetShapeName.style.color = this.player.colorHex;

    // Render mini target preview
    this.targetPreviewIcon.innerHTML = this.getShapeSVG(this.player.shape, this.player.colorHex);
    this.updateHUD();
  }

  getShapeSVG(shape, colorHex) {
    const size = 22;
    switch (shape) {
      case 'TRIANGLE':
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><polygon points="12,2 22,21 2,21" fill="${colorHex}"/></svg>`;
      case 'CIRCLE':
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="${colorHex}"/></svg>`;
      case 'SQUARE':
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3" fill="${colorHex}"/></svg>`;
      case 'STAR':
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><polygon points="12,1.5 15.2,8.3 22.5,9.3 17.2,14.5 18.5,22 12,18.5 5.5,22 6.8,14.5 1.5,9.3 8.8,8.3" fill="${colorHex}"/></svg>`;
      case 'DIAMOND':
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><polygon points="12,2 22,12 12,22 2,12" fill="${colorHex}"/></svg>`;
      case 'HEXAGON':
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><polygon points="12,2 21,7.2 21,17.8 12,23 3,17.8 3,7.2" fill="${colorHex}"/></svg>`;
      default:
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="${colorHex}"/></svg>`;
    }
  }

  updateHUD() {
    this.scoreDisplay.textContent = this.score;

    // Update Speed in HUD
    if (this.speedDisplay) {
      this.speedDisplay.textContent = `${this.speedMultiplier.toFixed(1)}x`;
      this.speedDisplay.className = `hud-value speed-val tier-${this.currentSpeedTier}`;
    }

    // Update hearts
    this.livesElements.forEach((el, index) => {
      if (index < this.lives) {
        el.classList.remove('lost');
      } else {
        el.classList.add('lost');
      }
    });

    // Update mission challenge banner
    if (this.challengePhase === 0) {
      this.missionStep.textContent = 'STEP 1/2';
      this.missionStep.style.background = '#00E5FF';
      this.missionText.innerHTML = `Match Roadblock: <strong>${this.player.shape}</strong> [Shape Name]`;
    } else {
      this.missionStep.textContent = 'STEP 2/2';
      this.missionStep.style.background = '#FF9100';
      this.missionText.innerHTML = `Match Roadblock: <strong>${this.player.colorName}</strong> [Color Name]`;
    }
  }

  // --- Entity Spawners ---

  spawnObstacleWave(count = 1) {
    const availableLanes = [0, 1, 2].sort(() => Math.random() - 0.5);
    const chosenLanes = availableLanes.slice(0, Math.min(count, 2));

    chosenLanes.forEach(lane => {
      this.obstacles.push({
        lane: lane,
        x: this.getLaneX(lane),
        y: -70,
        width: this.laneWidth * 0.78,
        height: 50,
        active: true,
        pulse: 0,
        blinkTime: 0
      });
    });
  }

  spawnRoadblock() {
    const isShapePhase = (this.challengePhase === 0);
    const correctLane = Math.floor(Math.random() * 3);
    const lanesData = [];

    if (isShapePhase) {
      const correctName = this.player.shape;
      const distractors = SHAPES.filter(s => s !== correctName);
      distractors.sort(() => Math.random() - 0.5);

      let distractorIdx = 0;
      for (let lane = 0; lane < 3; lane++) {
        if (lane === correctLane) {
          lanesData.push({ text: correctName, isCorrect: true, type: 'shape' });
        } else {
          lanesData.push({ text: distractors[distractorIdx++], isCorrect: false, type: 'shape' });
        }
      }
    } else {
      const correctName = this.player.colorName;
      const distractors = COLOR_KEYS.filter(c => c !== correctName);
      distractors.sort(() => Math.random() - 0.5);

      let distractorIdx = 0;
      for (let lane = 0; lane < 3; lane++) {
        if (lane === correctLane) {
          lanesData.push({ text: correctName, isCorrect: true, type: 'color' });
        } else {
          lanesData.push({ text: distractors[distractorIdx++], isCorrect: false, type: 'color' });
        }
      }
    }

    this.roadblocks.push({
      y: -90,
      height: 72,
      lanes: lanesData,
      correctLane: correctLane,
      type: isShapePhase ? 'SHAPE' : 'COLOR',
      checked: false,
      glowAlpha: 0.8
    });
  }

  // --- Particle & Visual Systems ---

  createSteerParticles() {
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x: this.player.x + (Math.random() - 0.5) * 20,
        y: this.player.y + 20,
        vx: (Math.random() - 0.5) * 120,
        vy: Math.random() * 80 + 60,
        color: this.player.colorHex,
        radius: Math.random() * 3 + 2,
        life: 0.35,
        maxLife: 0.35
      });
    }
  }

  createMatchCelebration(x, y, color) {
    for (let i = 0; i < 30; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 240 + 80;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: Math.random() < 0.5 ? color : '#FFFFFF',
        radius: Math.random() * 4 + 2,
        life: 0.6,
        maxLife: 0.6
      });
    }
  }

  createMorphExplosion() {
    for (let i = 0; i < 45; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 320 + 100;
      const colors = ['#00E5FF', '#FF2A8D', '#FFE600', '#00E676', '#FFFFFF'];
      this.particles.push({
        x: this.player.x,
        y: this.player.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: colors[Math.floor(Math.random() * colors.length)],
        radius: Math.random() * 5 + 3,
        life: 0.8,
        maxLife: 0.8
      });
    }
  }

  createCrashDebris(x, y) {
    for (let i = 0; i < 22; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 220 + 60;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: Math.random() < 0.5 ? '#FF3355' : '#FFEA00',
        radius: Math.random() * 4 + 2,
        life: 0.55,
        maxLife: 0.55
      });
    }
  }

  addFloatingText(text, x, y, color = '#00E5FF') {
    this.floatingTexts.push({
      text: text,
      x: x,
      y: y,
      color: color,
      life: 1.0,
      maxLife: 1.0
    });
  }

  // --- Speed Escalation Update ---

  updateSpeedCurve(dt) {
    this.gameTime += dt;

    // Exponential Speed Escalation:
    // f(t) = base + base * 0.12 * (t / 12)^1.3 + matchesCompleted * 18
    const timeRatio = this.gameTime / 12.0;
    const exponentialGrowth = this.baseSpeed * 0.12 * Math.pow(timeRatio, 1.3);
    const matchBonus = this.matchesCompleted * 18;

    const rawSpeed = this.baseSpeed + exponentialGrowth + matchBonus;
    this.speed = Math.min(this.maxSpeed, rawSpeed);
    this.speedMultiplier = this.speed / this.baseSpeed;

    // Detect Speed Tier Thresholds
    let newTier = 1;
    if (this.speedMultiplier >= 2.4) newTier = 5;
    else if (this.speedMultiplier >= 1.9) newTier = 4;
    else if (this.speedMultiplier >= 1.5) newTier = 3;
    else if (this.speedMultiplier >= 1.25) newTier = 2;

    if (newTier > this.currentSpeedTier) {
      this.currentSpeedTier = newTier;
      sounds.playSpeedUp();
      this.addFloatingText(`⚡ SPEED UP! ${this.speedMultiplier.toFixed(1)}X`, this.player.x, this.player.y - 65, '#FFEA00');
      
      if (this.speedDisplay) {
        this.speedDisplay.classList.add('speed-pulse');
        setTimeout(() => {
          if (this.speedDisplay) this.speedDisplay.classList.remove('speed-pulse');
        }, 400);
      }
    }

    // Spawn wind speed lines when fast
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

  // --- Gameplay Feedback Effects ---

  triggerDamageFeedback() {
    this.shakeAmount = 14;
    this.screenFlash.className = 'damage';
    setTimeout(() => {
      this.screenFlash.className = '';
    }, 200);

    sounds.playHit();

    const heartIdx = this.lives;
    if (this.livesElements[heartIdx]) {
      this.livesElements[heartIdx].classList.add('animate-loss');
      setTimeout(() => {
        if (this.livesElements[heartIdx]) {
          this.livesElements[heartIdx].classList.remove('animate-loss');
        }
      }, 400);
    }
  }

  triggerSuccessFeedback() {
    this.screenFlash.className = 'success';
    setTimeout(() => {
      this.screenFlash.className = '';
    }, 180);
    sounds.playSuccess();
  }

  // --- Main Update Loop ---

  update(dt) {
    if (this.state !== 'PLAYING') return;

    // 1. Update Exponential Speed Escalation
    this.updateSpeedCurve(dt);

    // 2. Smooth road scrolling
    this.roadScrollY = (this.roadScrollY + this.speed * dt) % 60;

    // 3. Screen Shake decay
    if (this.shakeAmount > 0) {
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 25);
    }

    // 4. Player smooth lane interpolation (scales with speed)
    const steerResponse = 18 + this.speedMultiplier * 6;
    this.player.x += (this.player.targetX - this.player.x) * Math.min(1, dt * steerResponse);
    this.player.tilt *= Math.max(0, 1 - dt * 10);

    // 5. Player invulnerability
    if (this.player.invulnerableTimer > 0) {
      this.player.invulnerableTimer -= dt;
    }

    // 6. Deterministic Round Sequencer
    this.sequenceTimer -= dt;
    if (this.sequenceTimer <= 0) {
      if (this.sequenceStep === 0) {
        // Step 0: Spawn Obstacle Wave 1
        const hazardCount = Math.random() < 0.6 ? 1 : 2;
        this.spawnObstacleWave(hazardCount);
        this.sequenceStep = 1;
        this.sequenceTimer = Math.max(1.0, 2.0 / Math.pow(this.speedMultiplier, 0.7));
      } else if (this.sequenceStep === 1) {
        // Step 1: Spawn Obstacle Wave 2
        this.spawnObstacleWave(1);
        this.sequenceStep = 2;
        this.sequenceTimer = Math.max(1.2, 2.3 / Math.pow(this.speedMultiplier, 0.7));
      } else if (this.sequenceStep === 2) {
        // Step 2: Spawn Main Choice Roadblock
        this.spawnRoadblock();
        this.sequenceStep = 3;
        this.sequenceTimer = 999;
      }
    }

    // 7. Update Roadblocks
    for (let i = this.roadblocks.length - 1; i >= 0; i--) {
      const rb = this.roadblocks[i];
      rb.y += this.speed * dt;

      const collisionY = this.player.y;
      if (!rb.checked && (rb.y + rb.height >= collisionY - 10) && (rb.y <= collisionY + 20)) {
        rb.checked = true;
        this.evaluateRoadblock(rb);
      }

      if (rb.y > this.canvas.height + 100) {
        this.roadblocks.splice(i, 1);
        // Start next round sequence
        this.sequenceStep = 0;
        this.sequenceTimer = Math.max(0.7, 1.2 / Math.pow(this.speedMultiplier, 0.6));
      }
    }

    // 8. Update Obstacle Hazard Blocks
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.y += this.speed * dt;
      obs.pulse += dt * 6;
      obs.blinkTime += dt * 10;

      if (obs.active && this.player.invulnerableTimer <= 0) {
        const playerBox = {
          left: this.player.x - this.player.radius * 0.65,
          right: this.player.x + this.player.radius * 0.65,
          top: this.player.y - this.player.radius * 0.65,
          bottom: this.player.y + this.player.radius * 0.65
        };
        const obsBox = {
          left: obs.x - obs.width / 2,
          right: obs.x + obs.width / 2,
          top: obs.y,
          bottom: obs.y + obs.height
        };

        if (
          playerBox.right > obsBox.left &&
          playerBox.left < obsBox.right &&
          playerBox.bottom > obsBox.top &&
          playerBox.top < obsBox.bottom
        ) {
          obs.active = false;
          this.createCrashDebris(obs.x, obs.y + obs.height / 2);
          this.handleDamage('Hit Hazard Block!');
        }
      }

      if (obs.y > this.canvas.height + 80) {
        this.obstacles.splice(i, 1);
      }
    }

    // 9. Update Speed Lines
    for (let i = this.speedLines.length - 1; i >= 0; i--) {
      const sl = this.speedLines[i];
      sl.y += this.speed * sl.speedMultiplier * dt;
      if (sl.y > this.canvas.height + 60) {
        this.speedLines.splice(i, 1);
      }
    }

    // 10. Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // 11. Update Floating Texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 45 * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }

    // 12. Refresh HUD
    this.updateHUD();
  }

  evaluateRoadblock(rb) {
    const playerLane = this.player.lane;
    const isCorrect = (playerLane === rb.correctLane);

    if (isCorrect) {
      this.score += 100;
      this.triggerSuccessFeedback();
      this.createMatchCelebration(this.player.x, this.player.y, this.player.colorHex);
      this.addFloatingText('+100 MATCH!', this.player.x, this.player.y - 30, '#00E676');

      if (this.challengePhase === 0) {
        this.challengePhase = 1;
      } else {
        this.matchesCompleted++;
        this.score += 250;
        this.addFloatingText('+250 MORPH BONUS!', this.player.x, this.player.y - 55, '#FFD028');
        
        this.pickNewTargetShape(true);
        this.challengePhase = 0;
      }

      this.updateHUD();
    } else {
      this.createCrashDebris(this.player.x, this.player.y);
      const expectedName = rb.lanes[rb.correctLane].text;
      this.handleDamage(`Wrong Gate! Needed: ${expectedName}`);

      if (this.challengePhase === 0) {
        this.challengePhase = 1;
      } else {
        this.challengePhase = 0;
        this.pickNewTargetShape(false);
      }
      this.updateHUD();
    }
  }

  handleDamage(reason) {
    this.lives--;
    this.player.invulnerableTimer = 1.4;
    this.addFloatingText('-1 LIFE!', this.player.x, this.player.y - 30, '#FF3355');
    this.triggerDamageFeedback();
    this.updateHUD();

    if (this.lives <= 0) {
      this.gameOver();
    }
  }

  formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    if (mins > 0) {
      return `${mins}m ${secs}s`;
    }
    return `${secs}s`;
  }

  gameOver() {
    this.state = 'GAMEOVER';
    sounds.playGameOver();

    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem('shaperunner_highscore', this.highScore.toString());
    }

    this.finalScoreDisplay.textContent = this.score;
    this.highScoreDisplay.textContent = this.highScore;
    this.matchesCountDisplay.textContent = this.matchesCompleted;
    if (this.timeSurvivedDisplay) {
      this.timeSurvivedDisplay.textContent = this.formatTime(this.gameTime);
    }

    setTimeout(() => {
      this.gameoverOverlay.classList.add('active');
    }, 400);
  }

  // --- Rendering Pipeline ---

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.save();

    // Apply Screen Shake
    if (this.shakeAmount > 0) {
      const shakeX = (Math.random() - 0.5) * this.shakeAmount;
      const shakeY = (Math.random() - 0.5) * this.shakeAmount;
      ctx.translate(shakeX, shakeY);
    }

    // 1. Clear & Background Road
    ctx.fillStyle = '#0e111d';
    ctx.fillRect(0, 0, w, h);

    // 2. Draw 3-Lane Lines
    this.drawRoadLanes(ctx, w, h);

    // 3. Draw Speed Lines (Wind streaks)
    this.drawSpeedLines(ctx);

    // 4. Draw Roadblocks (Main Choice Gates)
    this.drawRoadblocks(ctx);

    // 5. Draw Intermediate Obstacle Hazard Blocks
    this.drawObstacles(ctx);

    // 6. Draw Player
    this.drawPlayer(ctx);

    // 7. Draw Particle System
    this.drawParticles(ctx);

    // 8. Draw Floating Texts
    this.drawFloatingTexts(ctx);

    ctx.restore();
  }

  drawRoadLanes(ctx, w, h) {
    const laneW = this.laneWidth;

    ctx.strokeStyle = '#22283d';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 3;
    ctx.setLineDash([25, 25]);
    ctx.lineDashOffset = -this.roadScrollY;

    // Lane 1 divider
    ctx.beginPath();
    ctx.moveTo(laneW, 0);
    ctx.lineTo(laneW, h);
    ctx.stroke();

    // Lane 2 divider
    ctx.beginPath();
    ctx.moveTo(laneW * 2, 0);
    ctx.lineTo(laneW * 2, h);
    ctx.stroke();

    ctx.setLineDash([]);

    // Lane highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
    ctx.fillRect(this.player.lane * laneW, 0, laneW, h);
  }

  drawSpeedLines(ctx) {
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.4)';
    ctx.lineWidth = 1.5;
    this.speedLines.forEach(sl => {
      ctx.save();
      ctx.globalAlpha = sl.alpha;
      ctx.beginPath();
      ctx.moveTo(sl.x, sl.y);
      ctx.lineTo(sl.x, sl.y + sl.length);
      ctx.stroke();
      ctx.restore();
    });
  }

  drawRoadblocks(ctx) {
    const laneW = this.laneWidth;

    this.roadblocks.forEach(rb => {
      ctx.save();

      ctx.fillStyle = '#181e33';
      ctx.strokeStyle = rb.type === 'SHAPE' ? '#00E5FF' : '#FF9100';
      ctx.lineWidth = 3.5;
      ctx.fillRect(0, rb.y, this.canvas.width, rb.height);
      ctx.strokeRect(0, rb.y, this.canvas.width, rb.height);

      ctx.fillStyle = rb.type === 'SHAPE' ? 'rgba(0, 229, 255, 0.35)' : 'rgba(255, 145, 0, 0.35)';
      ctx.fillRect(0, rb.y, this.canvas.width, 10);

      rb.lanes.forEach((laneData, idx) => {
        const laneX = idx * laneW;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(laneX + 4, rb.y + 6, laneW - 8, rb.height - 12);

        ctx.fillStyle = 'rgba(10, 13, 24, 0.88)';
        ctx.fillRect(laneX + 4, rb.y + 6, laneW - 8, rb.height - 12);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.font = 'bold 15px Outfit, sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(laneData.text, laneX + laneW / 2, rb.y + rb.height / 2 + 4);

        ctx.font = '800 8.5px Outfit, sans-serif';
        ctx.fillStyle = rb.type === 'SHAPE' ? '#00E5FF' : '#FF9100';
        ctx.fillText(rb.type === 'SHAPE' ? 'SHAPE' : 'COLOR', laneX + laneW / 2, rb.y + 16);
      });

      ctx.restore();
    });
  }

  drawObstacles(ctx) {
    this.obstacles.forEach(obs => {
      if (!obs.active) return;
      ctx.save();

      const x = obs.x - obs.width / 2;
      const y = obs.y;
      const w = obs.width;
      const h = obs.height;

      // Outer Neon Red Glow Aura
      const auraGradient = ctx.createRadialGradient(obs.x, y + h / 2, 10, obs.x, y + h / 2, w * 0.85);
      auraGradient.addColorStop(0, 'rgba(255, 23, 68, 0.35)');
      auraGradient.addColorStop(1, 'rgba(255, 23, 68, 0)');
      ctx.fillStyle = auraGradient;
      ctx.fillRect(x - 20, y - 15, w + 40, h + 30);

      // Base fill
      ctx.fillStyle = '#1c0909';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, [8]);
      ctx.fill();

      // Bold Hazard Stripes
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, [8]);
      ctx.clip();

      ctx.fillStyle = '#FFD600';
      ctx.fillRect(x, y, w, h);

      ctx.fillStyle = '#D50000';
      const stripeWidth = 14;
      const stripeSpacing = 28;
      for (let i = -w; i < w + h * 2; i += stripeSpacing) {
        ctx.beginPath();
        ctx.moveTo(x + i, y);
        ctx.lineTo(x + i + stripeWidth, y);
        ctx.lineTo(x + i + stripeWidth - h, y + h);
        ctx.lineTo(x + i - h, y + h);
        ctx.closePath();
        ctx.fill();
      }

      // Central dark badge
      const badgeW = w * 0.76;
      const badgeH = 22;
      const badgeX = obs.x - badgeW / 2;
      const badgeY = y + (h - badgeH) / 2;

      ctx.fillStyle = 'rgba(10, 5, 5, 0.92)';
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeW, badgeH, [5]);
      ctx.fill();
      ctx.strokeStyle = '#FFEA00';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Badge warning text
      ctx.fillStyle = '#FFEA00';
      ctx.font = '900 11px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚠️ HAZARD', obs.x, badgeY + badgeH / 2);

      ctx.restore();

      // Glowing border
      ctx.strokeStyle = '#FF1744';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, [8]);
      ctx.stroke();

      // Flashing Beacons
      const isBlink = Math.sin(obs.blinkTime) > 0;
      const lightColor = isBlink ? '#FFEA00' : '#FF1744';

      ctx.fillStyle = lightColor;
      ctx.beginPath();
      ctx.arc(x + 8, y + 8, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x + w - 8, y + 8, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
  }

  drawPlayer(ctx) {
    const p = this.player;

    if (p.invulnerableTimer > 0) {
      if (Math.floor(p.invulnerableTimer * 14) % 2 === 0) {
        return;
      }
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.tilt);

    const glowGradient = ctx.createRadialGradient(0, 0, 5, 0, 0, p.radius * 1.8);
    glowGradient.addColorStop(0, p.colorHex);
    glowGradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glowGradient;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.colorHex;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;

    this.renderShapeGeometry(ctx, p.shape, p.radius);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    this.renderShapeGeometry(ctx, p.shape, p.radius * 0.45);

    ctx.restore();
  }

  renderShapeGeometry(ctx, shape, r) {
    ctx.beginPath();
    switch (shape) {
      case 'TRIANGLE': {
        const height = r * 2.1;
        ctx.moveTo(0, -height * 0.6);
        ctx.lineTo(r * 1.05, height * 0.4);
        ctx.lineTo(-r * 1.05, height * 0.4);
        ctx.closePath();
        break;
      }
      case 'CIRCLE': {
        ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
        break;
      }
      case 'SQUARE': {
        const side = r * 1.6;
        ctx.roundRect(-side / 2, -side / 2, side, side, [6]);
        break;
      }
      case 'STAR': {
        const spikes = 5;
        const outerRadius = r * 1.1;
        const innerRadius = r * 0.52;
        let rot = (Math.PI / 2) * 3;
        let step = Math.PI / spikes;

        ctx.moveTo(0, -outerRadius);
        for (let i = 0; i < spikes; i++) {
          let x = Math.cos(rot) * outerRadius;
          let y = Math.sin(rot) * outerRadius;
          ctx.lineTo(x, y);
          rot += step;

          x = Math.cos(rot) * innerRadius;
          y = Math.sin(rot) * innerRadius;
          ctx.lineTo(x, y);
          rot += step;
        }
        ctx.closePath();
        break;
      }
      case 'DIAMOND': {
        ctx.moveTo(0, -r * 1.25);
        ctx.lineTo(r * 0.9, 0);
        ctx.lineTo(0, r * 1.25);
        ctx.lineTo(-r * 0.9, 0);
        ctx.closePath();
        break;
      }
      case 'HEXAGON': {
        const hexR = r * 1.05;
        for (let i = 0; i < 6; i++) {
          const angle = (i * Math.PI) / 3 - Math.PI / 6;
          const x = Math.cos(angle) * hexR;
          const y = Math.sin(angle) * hexR;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        break;
      }
      default:
        ctx.arc(0, 0, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
  }

  drawParticles(ctx) {
    this.particles.forEach(p => {
      ctx.save();
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  drawFloatingTexts(ctx) {
    this.floatingTexts.forEach(ft => {
      ctx.save();
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = '900 16px Outfit, sans-serif';
      ctx.fillStyle = ft.color;
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 6;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    });
  }

  // --- Main Animation Loop ---

  loop(timestamp) {
    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.1);
    this.lastTime = timestamp;

    this.update(dt);
    this.render();

    requestAnimationFrame((t) => this.loop(t));
  }

  run() {
    this.updateTargetPreview();
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }
}

// Start Game Engine on load
window.addEventListener('DOMContentLoaded', () => {
  const game = new Game();
  game.run();
});
