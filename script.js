/* =========================================================
   🥊 БОКСЁР — вся логика игры
   ========================================================= */

// ---------- ЗВУКИ (Web Audio API) ----------
class Sound {
  constructor() { this.ctx = null; }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) { this.ctx = null; }
  }

  tone(freq, duration, type = 'sine', volume = 0.3) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration / 1000);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration / 1000);
  }

  noise(duration, volume = 0.3) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const size = Math.floor(this.ctx.sampleRate * duration / 1000);
    const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration / 1000);
    src.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
  }

  punch()   { this.tone(150, 50, 'square', 0.25); }
  kick()    { this.tone(80, 100, 'sawtooth', 0.35); }
  block()   { this.tone(800, 30, 'triangle', 0.2); }
  hit()     { this.noise(80, 0.35); this.tone(100, 80, 'sine', 0.25); }
  knockout(){ this.tone(150, 500, 'sine', 0.4); setTimeout(() => this.tone(80, 600, 'sine', 0.3), 200); }
  combo()   {
    this.tone(400, 100, 'square', 0.25);
    setTimeout(() => this.tone(600, 100, 'square', 0.25), 80);
    setTimeout(() => this.tone(800, 150, 'square', 0.3), 160);
  }
  gong()    { this.tone(200, 500, 'sine', 0.4); this.tone(400, 400, 'sine', 0.2); }
  victory() {
    [523, 659, 784, 1047].forEach((n, i) =>
      setTimeout(() => this.tone(n, 220, 'triangle', 0.3), i * 150));
  }
}

// ---------- ЧАСТИЦЫ ----------
class Particle {
  constructor(x, y, color) {
    this.x = x; this.y = y;
    this.vx = (Math.random() - 0.5) * 10;
    this.vy = (Math.random() - 0.5) * 10 - 2;
    this.size = Math.random() * 5 + 2;
    this.color = color;
    this.life = 1;
  }
  update(dt) {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += 0.35;
    this.life -= dt / 500;
  }
  draw(ctx) {
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
    ctx.globalAlpha = 1;
  }
}

// ---------- ВСПЛЫВАЮЩИЙ ТЕКСТ ----------
class FloatingText {
  constructor(x, y, text, color = '#fff', size = 26) {
    this.x = x; this.y = y;
    this.text = text;
    this.color = color;
    this.size = size;
    this.life = 1;
    this.vy = -2;
  }
  update(dt) {
    this.y += this.vy;
    this.life -= dt / 900;
  }
  draw(ctx) {
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.font = `bold ${this.size}px Impact`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#000';
    ctx.strokeText(this.text, this.x, this.y);
    ctx.fillStyle = this.color;
    ctx.fillText(this.text, this.x, this.y);
    ctx.globalAlpha = 1;
  }
}

// ---------- БОЕЦ ----------
class Fighter {
  constructor(x, y, direction, color, name) {
    this.x = x; this.y = y;
    this.direction = direction;
    this.color = color;
    this.name = name;
    this.hp = 100; this.maxHp = 100;
    this.rage = 0; this.maxRage = 100;
    this.state = 'idle';
    this.stateTimer = 0;
    this.combo = 0;
    this.isBlocking = false;
    this.hitApplied = false;
    this.breathPhase = Math.random() * Math.PI * 2;
    this.vx = 0;
  }

  punch() {
    if (this.state !== 'idle' && this.state !== 'walk') return;
    this.state = 'punch';
    this.stateTimer = 300;
    this.hitApplied = false;
  }

  kick() {
    if (this.state !== 'idle' && this.state !== 'walk') return;
    this.state = 'kick';
    this.stateTimer = 500;
    this.hitApplied = false;
  }

  block(active) {
    if (this.state === 'ko' || this.state === 'hit') return;
    this.isBlocking = active;
    if (active && (this.state === 'idle' || this.state === 'walk')) {
      this.state = 'block';
    } else if (!active && this.state === 'block') {
      this.state = 'idle';
    }
  }

  superAttack() {
    if (this.rage < this.maxRage) return;
    if (this.state !== 'idle' && this.state !== 'walk') return;
    this.state = 'super';
    this.stateTimer = 600;
    this.rage = 0;
    this.hitApplied = false;
  }

  takeDamage(amount) {
    let dmg = amount;
    if (this.isBlocking) dmg = Math.floor(amount * 0.3);
    this.hp = Math.max(0, this.hp - dmg);
    this.rage = Math.min(this.maxRage, this.rage + 5);
    if (!this.isBlocking && this.state !== 'ko') {
      this.state = 'hit';
      this.stateTimer = 220;
    }
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateTimer = 99999;
    }
    return dmg;
  }

  update(dt) {
    this.breathPhase += dt / 400;
    if (this.stateTimer > 0) {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0 && this.state !== 'ko') {
        this.state = this.isBlocking ? 'block' : 'idle';
      }
    }
    // Во время атаки/хита/нокаута — не двигаться
    if (['punch', 'kick', 'hit', 'super', 'ko'].includes(this.state)) {
      this.vx = 0;
    }
  }

  draw(ctx) {
    const breath = Math.sin(this.breathPhase) * 2;
    const dir = this.direction;
    const x = this.x;
    const y = this.y + breath;

    ctx.save();

    // Тень
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(x, this.y + 10, 38, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ноги
    ctx.fillStyle = '#2c3e50';
    if (this.state === 'kick' && this.stateTimer > 200) {
      ctx.fillRect(x - 10, y - 40, 15, 40);
      ctx.save();
      ctx.translate(x + dir * 10, y - 35);
      ctx.fillRect(0, 0, dir * 65, 16);
      ctx.restore();
    } else if (this.state === 'ko') {
      ctx.fillRect(x - 30, y - 15, 60, 15);
    } else {
      ctx.fillRect(x - 16, y - 40, 13, 40);
      ctx.fillRect(x + 3, y - 40, 13, 40);
    }

    // Тело
    ctx.fillStyle = this.color;
    if (this.state === 'ko') {
      ctx.fillRect(x - 35, y - 30, 70, 25);
    } else {
      ctx.fillRect(x - 26, y - 100, 52, 65);
    }

    // Голова
    ctx.fillStyle = '#f4c28a';
    if (this.state === 'ko') {
      ctx.beginPath();
      ctx.arc(x - dir * 30, y - 20, 20, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(x, y - 120, 22, 0, Math.PI * 2);
      ctx.fill();
      // Глаза
      ctx.fillStyle = '#000';
      ctx.fillRect(x + dir * 5 - 2, y - 125, 3, 3);
      ctx.fillRect(x + dir * 13 - 2, y - 125, 3, 3);
      // Рот
      if (this.state === 'hit') {
        ctx.beginPath();
        ctx.arc(x + dir * 8, y - 112, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Перчатки
    const gloveColor = this.state === 'super' ? '#ff3030' : '#c0392b';
    ctx.fillStyle = gloveColor;

    if (this.state === 'punch') {
      const extend = this.stateTimer > 150 ? 65 : 30;
      ctx.fillRect(x + dir * 25, y - 95, dir * extend, 16);
      ctx.beginPath();
      ctx.arc(x + dir * (25 + extend), y - 87, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x - dir * 5, y - 110, 13, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.state === 'kick') {
      ctx.beginPath();
      ctx.arc(x + dir * 25, y - 85, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x - dir * 25, y - 85, 13, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.state === 'block') {
      ctx.beginPath();
      ctx.arc(x + dir * 12, y - 120, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + dir * 18, y - 105, 15, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.state === 'super') {
      const ext = this.stateTimer > 300 ? 75 : 40;
      ctx.fillRect(x + dir * 25, y - 100, dir * ext, 18);
      ctx.beginPath();
      ctx.arc(x + dir * (25 + ext), y - 91, 16, 0, Math.PI * 2);
      ctx.fill();
      // Огненный эффект
      ctx.fillStyle = 'rgba(255, 200, 0, 0.7)';
      ctx.beginPath();
      ctx.arc(x + dir * (25 + ext), y - 91, 28 + Math.sin(Date.now() / 50) * 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 100, 0, 0.5)';
      ctx.beginPath();
      ctx.arc(x + dir * (25 + ext), y - 91, 40 + Math.sin(Date.now() / 40) * 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.state === 'hit') {
      ctx.beginPath();
      ctx.arc(x - dir * 18, y - 100, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x - dir * 8, y - 85, 13, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.state === 'ko') {
      ctx.beginPath();
      ctx.arc(x + dir * 25, y - 20, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x - dir * 25, y - 20, 13, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Стойка
      ctx.beginPath();
      ctx.arc(x + dir * 30, y - 95, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + dir * 5, y - 115, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    // Звёздочки над головой при KO
    if (this.state === 'ko') {
      ctx.fillStyle = '#FFD700';
      for (let i = 0; i < 3; i++) {
        const angle = Date.now() / 300 + i * Math.PI * 2 / 3;
        const sx = x + Math.cos(angle) * 32;
        const sy = y - 40 + Math.sin(angle) * 10;
        ctx.beginPath();
        ctx.arc(sx, sy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}

// ---------- ИИ ----------
class AI {
  constructor(fighter, target) {
    this.fighter = fighter;
    this.target = target;
    this.decisionTimer = 500;
  }

  update(dt) {
    if (this.fighter.state === 'ko') { this.fighter.vx = 0; return; }
    if (['punch', 'kick', 'hit', 'super'].includes(this.fighter.state)) return;

    this.decisionTimer -= dt;
    if (this.decisionTimer > 0) return;

    const dist = Math.abs(this.fighter.x - this.target.x);
    this.decisionTimer = 300 + Math.random() * 500;

    // Суперудар
    if (this.fighter.rage >= this.fighter.maxRage && dist < 150 && Math.random() < 0.5) {
      this.fighter.superAttack();
      this.fighter.vx = 0;
      return;
    }

    if (dist > 130) {
      this.fighter.vx = this.fighter.direction * 2.2;
    } else if (dist < 90) {
      this.fighter.vx = 0;
      const r = Math.random();
      if (r < 0.55) {
        Math.random() < 0.6 ? this.fighter.punch() : this.fighter.kick();
      } else if (r < 0.8) {
        this.fighter.block(true);
        setTimeout(() => { if (this.fighter) this.fighter.block(false); }, 400 + Math.random() * 400);
      } else {
        this.fighter.vx = -this.fighter.direction * 2;
        setTimeout(() => { if (this.fighter) this.fighter.vx = 0; }, 400);
      }
    } else {
      this.fighter.vx = 0;
      if (Math.random() < 0.4) {
        this.fighter.vx = this.fighter.direction * 2;
      } else {
        Math.random() < 0.7 ? this.fighter.punch() : this.fighter.kick();
      }
    }
  }
}

// ---------- UI ----------
class UI {
  drawHUD(ctx, player, enemy, round, timer, score) {
    const barW = 260, barH = 22;

    // HP игрока (слева)
    ctx.fillStyle = '#222';
    ctx.fillRect(30, 30, barW, barH);
    const pHpW = barW * (player.hp / player.maxHp);
    const pGrad = ctx.createLinearGradient(30, 0, 30 + barW, 0);
    pGrad.addColorStop(0, '#27ae60');
    pGrad.addColorStop(1, '#2ecc71');
    ctx.fillStyle = pGrad;
    ctx.fillRect(30, 30, pHpW, barH);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, barW, barH);

    // HP врага (справа, заполняется справа налево)
    ctx.fillStyle = '#222';
    ctx.fillRect(800 - 30 - barW, 30, barW, barH);
    const eHpW = barW * (enemy.hp / enemy.maxHp);
    const eGrad = ctx.createLinearGradient(800 - 30 - barW, 0, 800 - 30, 0);
    eGrad.addColorStop(0, '#e74c3c');
    eGrad.addColorStop(1, '#c0392b');
    ctx.fillStyle = eGrad;
    ctx.fillRect(800 - 30 - eHpW, 30, eHpW, barH);
    ctx.strokeRect(800 - 30 - barW, 30, barW, barH);

    // Имена
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px Impact';
    ctx.textAlign = 'left';
    ctx.fillText('ИГРОК', 32, 25);
    ctx.textAlign = 'right';
    ctx.fillText('ПРИВЕР', 800 - 32, 25);

    // HP числа
    ctx.font = 'bold 14px Impact';
    ctx.textAlign = 'left';
    ctx.fillText(`${player.hp} / ${player.maxHp}`, 35, 48);
    ctx.textAlign = 'right';
    ctx.fillText(`${enemy.hp} / ${enemy.maxHp}`, 800 - 35, 48);

    // Шкала ярости игрока
    ctx.fillStyle = '#222';
    ctx.fillRect(30, 58, barW, 10);
    const rageReady = player.rage >= player.maxRage;
    ctx.fillStyle = rageReady ? '#FFD700' : '#f39c12';
    ctx.fillRect(30, 58, barW * (player.rage / player.maxRage), 10);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.strokeRect(30, 58, barW, 10);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px Impact';
    ctx.textAlign = 'left';
    ctx.fillText('ЯРОСТЬ', 32, 67);

    // Таймер
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px Impact';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#000';
    const timerText = Math.ceil(Math.max(0, timer));
    ctx.strokeText(timerText, 400, 50);
    ctx.fillStyle = timer <= 10 ? '#e74c3c' : '#fff';
    ctx.fillText(timerText, 400, 50);

    // Счёт и раунд
    ctx.font = 'bold 18px Impact';
    ctx.fillStyle = '#FFD700';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    const info = `Раунд ${round}  •  ${score.player} : ${score.enemy}`;
    ctx.strokeText(info, 400, 78);
    ctx.fillText(info, 400, 78);
  }
}

// ---------- ГЛАВНЫЙ КЛАСС ИГРЫ ----------
class Game {
  constructor() {
    this.state = 'menu';
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.sound = new Sound();
    this.ui = new UI();
    this.particles = [];
    this.floatingTexts = [];
    this.round = 1;
    this.timer = 60;
    this.score = { player: 0, enemy: 0 };
    this.shake = 0;
    this.flash = 0;
    this.record = parseInt(localStorage.getItem('boxingRecord') || '0');
    this.keys = {};
    this.touchLeft = false;
    this.touchRight = false;
    this.lastTime = 0;
    this.player = null;
    this.enemy = null;
    this.ai = null;
  }

  init() {
    document.getElementById('record').textContent = this.record;
    this.setupScreens();
    this.setupInput();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  setupScreens() {
    const show = (id) => {
      document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
      if (id) document.getElementById(id).classList.add('active');
    };

    document.querySelector('.play-btn').onclick = () => {
      this.sound.init();
      this.startMatch();
      show('game-screen');
      this.state = 'playing';
    };
    document.querySelector('.controls-btn').onclick = () => show('controls-screen');
    document.querySelector('.back-btn').onclick = () => show('menu-screen');
    document.querySelector('.next-btn').onclick = () => {
      this.startRound();
      show('game-screen');
      this.state = 'playing';
    };
    document.querySelector('.restart-btn').onclick = () => {
      this.startMatch();
      show('game-screen');
      this.state = 'playing';
    };
    document.querySelectorAll('.quit-btn').forEach(b => b.onclick = () => {
      show('menu-screen');
      this.state = 'menu';
    });
    document.querySelector('.resume-btn').onclick = () => {
      show('game-screen');
      this.state = 'playing';
    };
  }

  setupInput() {
    document.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      this.keys[k] = true;
      if (k === 'escape') {
        if (this.state === 'playing') {
          this.state = 'pause';
          document.getElementById('pause-screen').classList.add('active');
        } else if (this.state === 'pause') {
          this.state = 'playing';
          document.getElementById('pause-screen').classList.remove('active');
        }
      }
      if (['arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    });
    document.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });

    // Кнопки управления
    const bind = (action, down, up) => {
      const btn = document.querySelector(`[data-action="${action}"]`);
      if (!btn) return;
      const start = (e) => { e.preventDefault(); this.sound.init(); down(); };
      const end = (e) => { e.preventDefault(); if (up) up(); };
      btn.addEventListener('mousedown', start);
      btn.addEventListener('mouseup', end);
      btn.addEventListener('mouseleave', end);
      btn.addEventListener('touchstart', start, { passive: false });
      btn.addEventListener('touchend', end, { passive: false });
      btn.addEventListener('touchcancel', end, { passive: false });
    };

    bind('left',  () => this.touchLeft = true,  () => this.touchLeft = false);
    bind('right', () => this.touchRight = true, () => this.touchRight = false);
    bind('punch', () => this.player && this.player.punch());
    bind('kick',  () => this.player && this.player.kick());
    bind('block', () => this.player && this.player.block(true),
                   () => this.player && this.player.block(false));
    bind('super', () => this.player && this.player.superAttack());
    bind('pause', () => {
      if (this.state === 'playing') {
        this.state = 'pause';
        document.getElementById('pause-screen').classList.add('active');
      }
    });
  }

  startMatch() {
    this.round = 1;
    this.score = { player: 0, enemy: 0 };
    this.startRound();
  }

  startRound() {
    this.player = new Fighter(220, 400, 1, '#3498db', 'Игрок');
    this.enemy  = new Fighter(580, 400, -1, '#e74c3c', 'Привер');
    this.ai = new AI(this.enemy, this.player);
    this.timer = 60;
    this.particles = [];
    this.floatingTexts = [];
    this.shake = 0;
    this.flash = 0;
  }

  handleInput() {
    if (this.state !== 'playing' || !this.player) return;
    const k = this.keys;
    const left  = k['arrowleft']  || k['a'] || this.touchLeft;
    const right = k['arrowright'] || k['d'] || this.touchRight;

    if (left && !right) this.player.vx = -3.2;
    else if (right && !left) this.player.vx = 3.2;
    else this.player.vx = 0;

    if (k['j']) { this.player.punch(); k['j'] = false; }
    if (k['k']) { this.player.kick();  k['k'] = false; }
    if (k['l']) this.player.block(true);
    else if (this.player.isBlocking && !this.touchBlockHeld) this.player.block(false);
    if (k[';']) { this.player.superAttack(); k[';'] = false; }
  }

  checkCollisions() {
    const check = (attacker, defender) => {
      if (attacker.hitApplied) return;
      if (!['punch', 'kick', 'super'].includes(attacker.state)) return;

      // Активная фаза удара
      let inActivePhase = false;
      if (attacker.state === 'punch') inActivePhase = attacker.stateTimer < 200 && attacker.stateTimer > 50;
      else if (attacker.state === 'kick') inActivePhase = attacker.stateTimer < 350 && attacker.stateTimer > 100;
      else if (attacker.state === 'super') inActivePhase = attacker.stateTimer < 400 && attacker.stateTimer > 100;
      if (!inActivePhase) return;

      const dist = Math.abs(attacker.x - defender.x);
      const range = attacker.state === 'super' ? 140 : attacker.state === 'kick' ? 115 : 95;

      // Проверка направления
      const correctDir = (defender.x - attacker.x) * attacker.direction > 0;
      if (dist < range && correctDir) {
        attacker.hitApplied = true;
        let dmg = attacker.state === 'punch' ? 10 : attacker.state === 'kick' ? 20 : 40;

        // Комбо
        if (attacker.combo >= 2) {
          dmg *= 2;
          this.floatingTexts.push(new FloatingText(defender.x, defender.y - 160, 'COMBO x2!', '#FFD700', 34));
          this.sound.combo();
          attacker.combo = 0;
        } else {
          attacker.combo++;
        }

        const actualDmg = defender.takeDamage(dmg);
        attacker.rage = Math.min(attacker.maxRage, attacker.rage + 10);

        if (defender.isBlocking) {
          this.sound.block();
          this.floatingTexts.push(new FloatingText(defender.x, defender.y - 140, `-${actualDmg}`, '#bdc3c7', 22));
          for (let i = 0; i < 4; i++) {
            this.particles.push(new Particle(defender.x + attacker.direction * 30, defender.y - 90, '#fff'));
          }
        } else {
          this.sound.hit();
          if (attacker.state === 'punch') this.sound.punch();
          if (attacker.state === 'kick')  this.sound.kick();
          this.floatingTexts.push(new FloatingText(defender.x, defender.y - 140, `-${actualDmg}`, '#ff3030', 26));
          this.shake = attacker.state === 'super' ? 18 : 10;
          for (let i = 0; i < (attacker.state === 'super' ? 20 : 10); i++) {
            this.particles.push(new Particle(
              defender.x, defender.y - 80,
              attacker.state === 'super' ? '#FFD700' : '#ff6b6b'
            ));
          }
          if (attacker.state === 'super') this.flash = 25;
        }

        if (defender.hp <= 0) {
          this.sound.knockout();
          for (let i = 0; i < 35; i++) {
            this.particles.push(new Particle(defender.x, defender.y - 80, '#FFD700'));
          }
        }
      }
    };

    check(this.player, this.enemy);
    check(this.enemy, this.player);
  }

  update(dt) {
    if (this.state !== 'playing') return;

    this.handleInput();

    this.player.x += this.player.vx;
    this.enemy.x += this.enemy.vx || 0;

    // Границы ринга
    this.player.x = Math.max(50, Math.min(750, this.player.x));
    this.enemy.x  = Math.max(50, Math.min(750, this.enemy.x));

    // Направление друг к другу
    this.player.direction = this.player.x < this.enemy.x ? 1 : -1;
    this.enemy.direction  = this.enemy.x < this.player.x ? 1 : -1;

    this.player.update(dt);
    this.enemy.update(dt);
    this.ai.update(dt);

    this.checkCollisions();

    this.particles = this.particles.filter(p => { p.update(dt); return p.life > 0; });
    this.floatingTexts = this.floatingTexts.filter(t => { t.update(dt); return t.life > 0; });

    this.timer -= dt / 1000;
    if (this.shake > 0) this.shake -= dt / 40;
    if (this.flash > 0) this.flash -= dt / 40;

    // Обновление кнопки супер
    const superBtn = document.querySelector('[data-action="super"]');
    if (this.player.rage >= this.player.maxRage) superBtn.classList.add('ready');
    else superBtn.classList.remove('ready');

    // Конец раунда
    if (this.timer <= 0 || this.player.hp <= 0 || this.enemy.hp <= 0) {
      this.endRound();
    }
  }

  endRound() {
    let winner;
    if (this.player.hp <= 0) winner = 'enemy';
    else if (this.enemy.hp <= 0) winner = 'player';
    else winner = this.player.hp >= this.enemy.hp ? 'player' : 'enemy';

    if (winner === 'player') this.score.player++;
    else this.score.enemy++;

    this.sound.gong();

    if (this.score.player >= 2 || this.score.enemy >= 2 || this.round >= 3) {
      this.endGame();
    } else {
      this.round++;
      const res = document.getElementById('round-result');
      res.textContent = winner === 'player' ? '🏆 Вы выиграли раунд!' : '💥 Противник выиграл раунд!';
      res.style.color = winner === 'player' ? '#2ecc71' : '#e74c3c';
      document.getElementById('score-display').textContent = `${this.score.player} : ${this.score.enemy}`;
      document.getElementById('round-end-screen').classList.add('active');
      this.state = 'roundEnd';
    }
  }

  endGame() {
    const win = this.score.player > this.score.enemy;
    const res = document.getElementById('game-result');
    res.textContent = win ? '🏆 ПОБЕДА!' : '💀 ПОРАЖЕНИЕ';
    res.style.color = win ? '#2ecc71' : '#e74c3c';
    document.getElementById('final-score').textContent = `Счёт: ${this.score.player} : ${this.score.enemy}`;

    if (win) {
      this.sound.victory();
      if (this.score.player > this.record) {
        this.record = this.score.player;
        localStorage.setItem('boxingRecord', this.record);
        document.getElementById('record').textContent = this.record;
      }
    }

    document.getElementById('game-over-screen').classList.add('active');
    this.state = 'gameOver';
  }

  drawArena(ctx) {
    // Фон
    const grad = ctx.createLinearGradient(0, 0, 0, 500);
    grad.addColorStop(0, '#1a1a2e');
    grad.addColorStop(0.5, '#16213e');
    grad.addColorStop(1, '#0f3460');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 800, 500);

    // Прожекторы
    const spot1 = ctx.createRadialGradient(200, 0, 0, 200, 0, 400);
    spot1.addColorStop(0, 'rgba(255, 220, 100, 0.15)');
    spot1.addColorStop(1, 'rgba(255, 220, 100, 0)');
    ctx.fillStyle = spot1;
    ctx.fillRect(0, 0, 400, 400);

    const spot2 = ctx.createRadialGradient(600, 0, 0, 600, 0, 400);
    spot2.addColorStop(0, 'rgba(255, 220, 100, 0.15)');
    spot2.addColorStop(1, 'rgba(255, 220, 100, 0)');
    ctx.fillStyle = spot2;
    ctx.fillRect(400, 0, 400, 400);

    // Канаты ринга
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 200 + i * 45);
      ctx.lineTo(800, 200 + i * 45);
      ctx.stroke();
    }

    // Пол ринга
    const floor = ctx.createLinearGradient(0, 410, 0, 500);
    floor.addColorStop(0, '#34495e');
    floor.addColorStop(1, '#1a252f');
    ctx.fillStyle = floor;
    ctx.fillRect(0, 410, 800, 90);
    ctx.fillStyle = '#FFD700';
    ctx.fillRect(0, 408, 800, 3);

    // Угловые столбы
    ctx.fillStyle = '#ecf0f1';
    ctx.fillRect(18, 180, 16, 230);
    ctx.fillRect(766, 180, 16, 230);
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(14, 175, 24, 12);
    ctx.fillRect(762, 175, 24, 12);
  }

  draw() {
    const ctx = this.ctx;
    ctx.save();

    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    this.drawArena(ctx);

    if (this.player && this.enemy) {
      // Рисуем дальнего первым
      if (this.player.y >= this.enemy.y) {
        this.enemy.draw(ctx);
        this.player.draw(ctx);
      } else {
        this.player.draw(ctx);
        this.enemy.draw(ctx);
      }

      this.particles.forEach(p => p.draw(ctx));
      this.floatingTexts.forEach(t => t.draw(ctx));

      this.ui.drawHUD(ctx, this.player, this.enemy, this.round, this.timer, this.score);
    }

    // Красная вспышка при суперударе
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255, 50, 50, ${this.flash / 50})`;
      ctx.fillRect(0, 0, 800, 500);
    }

    ctx.restore();
  }

  loop(timestamp) {
    if (!this.lastTime) this.lastTime = timestamp;
    const dt = Math.min(50, timestamp - this.lastTime);
    this.lastTime = timestamp;

    if (this.state === 'playing') this.update(dt);
    if (['playing', 'pause', 'roundEnd', 'gameOver'].includes(this.state)) this.draw();

    requestAnimationFrame(this.loop);
  }
}

// ---------- ЗАПУСК ----------
const game = new Game();
game.init();