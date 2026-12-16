const arena = document.getElementById('arena');
const circle = document.getElementById('circle');
const intro = document.getElementById('intro');
const results = document.getElementById('results');
const startBtn = document.getElementById('start');
const restartBtn = document.getElementById('restart');
const scoreText = document.getElementById('score');
const timerText = document.getElementById('timer');
const comboText = document.getElementById('combo');
const highScoreText = document.getElementById('highScoreText');
const speech = document.querySelector('.speech');
const volumeSlider = document.getElementById('volumeSlider');
const volumeIcon = document.getElementById('volume-icon');
const sfxToggle = document.getElementById('sfxToggle');
const voiceToggle = document.getElementById('voiceToggle');

const clickSound = new Audio('assets/audio/click.mp3');
const backgroundMusic = new Audio('assets/audio/music.mp3');
const perfectAudio = new Audio('assets/audio/perfect.wav');
const winAudio = new Audio('assets/audio/win.wav');
const greetings = [
  { text: 'Hello! 👋', audio: new Audio('assets/audio/hello.wav') },
  { text: 'Nice to meet you!', audio: new Audio('assets/audio/ntmy.wav') },
  { text: 'Ready to play?', audio: new Audio('assets/audio/readytp.wav') },
  { text: 'Tap me if you can! 😉', audio: new Audio('assets/audio/tapme.wav') },
];

const roundDuration = 30_000;
const comboWindow = 1_500;
const comboThreshold = 5;
const startingSize = 100;
const minimumSize = 48;

let score = 0;
let highScore = loadHighScore();
let combo = 0;
let longestCombo = 0;
let lastHitAt = -Infinity;
let circleSize = startingSize;
let playing = false;
let roundEndsAt = 0;
let countdown;
let comboTimeout;
let speechTimeout;
let activeVoice;
let greetingIndex = 0;

function loadHighScore() {
  try {
    return Number.parseInt(localStorage.getItem('highScore'), 10) || 0;
  } catch {
    return 0;
  }
}

function startGame() {
  if (playing) return;

  const fromKeyboard = document.activeElement === startBtn || document.activeElement === restartBtn;
  clearInterval(greetingsInterval);
  stopFireworksAnimation();
  clearTimeout(speechTimeout);
  speech.style.opacity = 0;
  activeVoice?.pause();
  intro.hidden = true;
  results.hidden = true;
  arena.dataset.state = 'playing';
  circle.hidden = false;
  circle.disabled = false;

  score = 0;
  longestCombo = 0;
  resetCombo();
  circleSize = startingSize;
  scoreText.textContent = '0';
  timerText.textContent = '30s';
  playing = true;
  roundEndsAt = performance.now() + roundDuration;
  moveCircle();
  countdown = setInterval(updateTimer, 100);

  if (fromKeyboard) circle.focus({ preventScroll: true });
}

function updateTimer(now = performance.now()) {
  const secondsLeft = Math.max(0, Math.ceil((roundEndsAt - now) / 1000));
  timerText.textContent = secondsLeft + 's';
  if (secondsLeft === 0) endGame();
}

function endGame() {
  clearInterval(countdown);
  clearTimeout(comboTimeout);
  clearTimeout(speechTimeout);
  playing = false;
  speech.style.opacity = 0;
  arena.dataset.state = 'results';
  circle.hidden = true;
  circle.disabled = true;

  const newRecord = score > highScore;
  if (newRecord) {
    highScore = score;
    try {
      localStorage.setItem('highScore', String(highScore));
    } catch {
      // The record still works for the current page when storage is unavailable.
    }
    highScoreText.textContent = highScore;
  }

  document.getElementById('results-title').textContent = newRecord ? 'New high score!' : 'Time’s up!';
  document.getElementById('results-score').textContent = 'Score: ' + score;
  document.getElementById('results-best').textContent = 'Best score: ' + highScore;
  document.getElementById('results-combo').textContent = 'Longest combo: ' + longestCombo;
  results.hidden = false;
  restartBtn.focus({ preventScroll: true });

  if (newRecord) {
    playVoice(winAudio);
    startFireworksAnimation();
  }
}

function resetCombo() {
  clearTimeout(comboTimeout);
  combo = 0;
  lastHitAt = -Infinity;
  renderCombo();
}

function renderCombo() {
  const multiplied = combo >= comboThreshold;
  comboText.textContent = multiplied ? combo + ' · ×2' : combo;
  comboText.classList.toggle('is-multiplied', multiplied);
  circle.classList.toggle('is-multiplied', multiplied);
}

function moveCircle() {
  const margin = 10;
  const speechSpace = 50;
  const size = Math.min(circleSize, arena.clientWidth - margin * 2, arena.clientHeight - margin * 2 - speechSpace);
  const x = margin + Math.random() * (arena.clientWidth - size - margin * 2);
  const y = margin + Math.random() * (arena.clientHeight - size - margin * 2 - speechSpace);

  circle.style.width = size + 'px';
  circle.style.height = size + 'px';
  circle.style.left = x + 'px';
  circle.style.top = y + 'px';
}

function hitCircle(event) {
  event.stopPropagation();
  const now = performance.now();
  if (!playing || now >= roundEndsAt) {
    if (playing) updateTimer(now);
    return;
  }

  if (now - lastHitAt >= comboWindow) resetCombo();
  lastHitAt = now;
  combo++;
  longestCombo = Math.max(longestCombo, combo);
  score += combo >= comboThreshold ? 2 : 1;
  scoreText.textContent = score;
  renderCombo();
  clearTimeout(comboTimeout);
  comboTimeout = setTimeout(resetCombo, comboWindow);

  if (sfxToggle.checked) playAudio(clickSound);
  if (combo === comboThreshold) {
    showSpeech('Double points! ×2');
    playVoice(perfectAudio);
  }

  circleSize = Math.max(minimumSize, circleSize - 5);
  moveCircle();
}

function showSpeech(message) {
  clearTimeout(speechTimeout);
  speech.textContent = message;
  speech.style.opacity = 1;
  speechTimeout = setTimeout(() => {
    speech.style.opacity = 0;
  }, 1000);
}

function playAudio(audio) {
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

function playVoice(audio) {
  if (!voiceToggle.checked || !audio) return;

  activeVoice?.pause();
  activeVoice = audio;
  playAudio(audio);
}

let fireworks = [];
let fireworksAnimating = false;
let fireworksCanvas, ctx;
let fireworksFrame;
let fireworksTimeout;

function startFireworksAnimation() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  fireworksCanvas = document.getElementById('fireworksCanvas');
  ctx = fireworksCanvas.getContext('2d');
  fireworksCanvas.width = window.innerWidth;
  fireworksCanvas.height = window.innerHeight;
  fireworksAnimating = true;
  fireworks = [];
  animateFireworks();
  fireworksTimeout = setTimeout(stopFireworksAnimation, 3500);
}

function stopFireworksAnimation() {
  fireworksAnimating = false;
  clearTimeout(fireworksTimeout);
  cancelAnimationFrame(fireworksFrame);
  if (ctx) ctx.clearRect(0, 0, fireworksCanvas.width, fireworksCanvas.height);
}

class Firework {
  constructor() {
    this.x = Math.random() * fireworksCanvas.width;
    this.y = fireworksCanvas.height;
    this.targetY = Math.random() * (fireworksCanvas.height / 2);
    this.speed = 4 + Math.random() * 2;
    this.exploded = false;
    this.particles = [];
  }

  update() {
    if (!this.exploded) {
      this.y -= this.speed;
      if (this.y <= this.targetY) {
        this.exploded = true;
        this.createParticles();
      }
    } else {
      this.particles.forEach(p => p.update());
      this.particles = this.particles.filter(p => p.alpha > 0);
    }
  }

  draw() {
    if (!this.exploded) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'white';
      ctx.fill();
    } else {
      this.particles.forEach(p => p.draw());
    }
  }

  createParticles() {
    const colors = ['#ff4b4b', '#ffe24b', '#4bff4b', '#4bcfff', '#ff4bcf'];
    for (let i = 0; i < 50; i++) {
      this.particles.push(new Particle(this.x, this.y, colors[Math.floor(Math.random() * colors.length)]));
    }
  }
}

class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.speedX = (Math.random() - 0.5) * 6;
    this.speedY = (Math.random() - 0.5) * 6;
    this.alpha = 1;
    this.gravity = 0.05;
    this.size = 2 + Math.random() * 2;
  }

  update() {
    this.speedY += this.gravity;
    this.x += this.speedX;
    this.y += this.speedY;
    this.alpha -= 0.02;
  }

  draw() {
    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function animateFireworks() {
  if (!fireworksAnimating) return;

  ctx.clearRect(0, 0, fireworksCanvas.width, fireworksCanvas.height);

  if (fireworks.length < 5) {
    fireworks.push(new Firework());
  }

  fireworks.forEach(firework => {
    firework.update();
    firework.draw();
  });

  fireworksFrame = requestAnimationFrame(animateFireworks);
}

highScoreText.textContent = highScore;
backgroundMusic.loop = true;
window.addEventListener('click', () => playAudio(backgroundMusic), { once: true });

volumeSlider.addEventListener('input', () => {
  const volume = Number(volumeSlider.value);
  backgroundMusic.volume = volume;
  volumeIcon.textContent = volume === 0 ? '🔇' : volume <= 0.5 ? '🔉' : '🔊';
});

voiceToggle.addEventListener('change', () => {
  if (!voiceToggle.checked) activeVoice?.pause();
});

const greetingsInterval = setInterval(() => {
  const greeting = greetings[greetingIndex];
  showSpeech(greeting.text);
  playVoice(greeting.audio);
  greetingIndex = (greetingIndex + 1) % greetings.length;
}, 2200);

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);
circle.addEventListener('click', hitCircle);
arena.addEventListener('click', () => {
  if (playing) resetCombo();
});

new ResizeObserver(() => {
  if (playing) moveCircle();
}).observe(arena);
