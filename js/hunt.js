import { createArt } from './art.js';

const byId = (id) => document.getElementById(id);
const field = byId('field');
const targetLayer = byId('targets');
const start = byId('start');
const soundButton = byId('sound');
const art = createArt(byId('sky'));
const ammoPerWave = 5;
const bestKey = 'san-dia-bay-best';
const soundKey = 'san-dia-bay-sound';
const waves = [
  [{ lane: .53, side: 1 }, { lane: .34, side: -1 }, { lane: .64, side: 1 }],
  [{ lane: .43, side: -1 }, { lane: .24, side: 1, gold: true }, { lane: .59, side: -1 }],
  [{ lane: .63, side: 1 }, { lane: .31, side: -1 }, { lane: .49, side: 1 }, { lane: .24, side: -1 }],
  [{ lane: .46, side: -1 }, { lane: .25, side: 1, gold: true }, { lane: .61, side: -1 }, { lane: .37, side: 1 }],
  [{ lane: .26, side: 1, gold: true }, { lane: .48, side: -1 }, { lane: .63, side: 1 }, { lane: .35, side: -1, gold: true }],
];
const melodies = {
  start: [260, 390, 520],
  hit: [440, 660],
  gold: [523, 659, 784, 988],
  miss: [140, 85],
  end: [392, 523, 659],
};

let phase = 'menu';
let wave = 0;
let ammo = ammoPerWave;
let score = 0;
let streak = 0;
let shots = 0;
let hits = 0;
let waveHits = 0;
let scheduled = 0;
let elapsed = 0;
let lastFrame = 0;
let targets = [];
let best = Number.parseInt(read(bestKey), 10) || 0;
let initialBest = best;
let sound = read(soundKey) !== 'off';
let audio;

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Scores and settings still work for the current session.
  }
}

function renderSound() {
  soundButton.textContent = sound ? 'Âm thanh bật' : 'Âm thanh tắt';
  soundButton.setAttribute('aria-pressed', sound);
}

async function enableAudio() {
  if (!sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    await audio.resume();
  } catch {
    // The game can be played with sound unavailable.
  }
}

function tone(effect) {
  if (!sound || audio?.state !== 'running') return;

  melodies[effect].forEach((pitch, i) => {
    const source = audio.createOscillator();
    const volume = audio.createGain();
    const at = audio.currentTime + i * .068;
    source.type = effect === 'miss' ? 'triangle' : 'sine';
    source.frequency.setValueAtTime(pitch, at);
    source.frequency.exponentialRampToValueAtTime(pitch * (effect === 'miss' ? .55 : 1.12), at + .09);
    volume.gain.setValueAtTime(.001, at);
    volume.gain.exponentialRampToValueAtTime(.10, at + .012);
    volume.gain.exponentialRampToValueAtTime(.001, at + .17);
    source.connect(volume).connect(audio.destination);
    source.start(at);
    source.stop(at + .18);
  });
}

function setPhase(value) {
  phase = value;
  field.dataset.phase = value;
  elapsed = 0;
}

function digits(value) {
  return String(value).padStart(4, '0');
}

function renderHud() {
  byId('wave').textContent = (wave || '—') + ' / ' + waves.length;
  byId('score').textContent = digits(score);
  byId('best').textContent = digits(best);
  byId('streak').textContent = streak > 1 ? 'Chuỗi ×' + Math.min(streak, 4) : '';
  const meter = byId('ammo');
  meter.setAttribute('aria-label', ammo + ' viên');
  [...meter.children].forEach((unit, i) => unit.classList.toggle('spent', i >= ammo));
}

function say(message) {
  byId('status').textContent = message;
}

function waveCard(title, caption) {
  byId('wave-title').textContent = title;
  byId('wave-caption').textContent = caption;
  byId('wave-card').hidden = false;
}

function beginWave() {
  wave++;
  ammo = ammoPerWave;
  waveHits = 0;
  scheduled = 0;
  waveCard('Đợt ' + wave, '5 viên đạn');
  setPhase('intro');
  say('');
  renderHud();
}

async function newRun() {
  const readyAudio = enableAudio();
  initialBest = best;
  wave = score = streak = shots = hits = 0;
  art.clear();
  byId('menu').hidden = true;
  field.focus({ preventScroll: true });
  beginWave();
  await readyAudio;
  if (phase === 'intro') tone('start');
}

function removeTarget(target) {
  target.button.remove();
  targets = targets.filter((item) => item !== target);
}

function finishWave() {
  for (const target of [...targets]) removeTarget(target);
  waveCard(waveHits + ' / ' + waves[wave - 1].length + ' UFO trúng đạn', ammo ? 'Kết thúc đợt' : 'Hết đạn');
  setPhase('between');
}

function finishRun() {
  const accuracy = shots ? Math.round(hits * 100 / shots) : 0;
  byId('menu-title').textContent = score > initialBest ? 'Kỷ lục mới!' : 'Kết thúc cuộc săn';
  byId('menu-text').textContent = score + ' điểm · ' + hits + ' UFO trúng đạn · Chính xác ' + accuracy + '%';
  start.textContent = 'Săn lại';
  byId('menu').hidden = false;
  say('');
  setPhase('over');
  tone('end');
  start.focus({ preventScroll: true });
}

function spawn(spec) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'target';
  button.setAttribute('aria-label', spec.gold ? 'Bắn UFO vàng' : 'Bắn UFO');
  button.hidden = true;

  const target = {
    button,
    gold: Boolean(spec.gold),
    direction: spec.side,
    lane: spec.lane,
    age: 0,
    lifetime: 3.14 - wave * .18 - (spec.gold ? .24 : 0),
  };
  button.addEventListener('click', (event) => {
    if (event.detail === 0) fire(target, target.x, target.y);
  });
  targetLayer.append(button);
  targets.push(target);
}

function moveTarget(target, dt) {
  target.age += dt;
  if (target.age >= target.lifetime) {
    removeTarget(target);
    streak = 0;
    say('Một UFO đã thoát');
    renderHud();
    return;
  }

  const progress = target.age / target.lifetime;
  const size = Math.max(51, 78 - wave * 3 - (target.gold ? 7 : 0));
  const sizeMargin = size * .62;
  const distance = (art.width + sizeMargin * 2) * progress - sizeMargin;
  const x = target.direction === 1 ? distance : art.width - distance;
  const elevation = Math.sin(progress * Math.PI) * .095;
  const weaving = Math.sin(progress * (Math.PI * 2 + wave)) * (.012 + wave * .008);
  const y = art.height * (target.lane + .08 - elevation + weaving);
  Object.assign(target, { x, y, size });

  target.button.hidden = x < -size / 2 || x > art.width + size / 2;
  target.button.style.width = size + 'px';
  target.button.style.height = Math.max(46, size * .68) + 'px';
  target.button.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)';
}

function fire(target, x, y) {
  if (phase !== 'playing' || ammo === 0) return;
  ammo--;
  shots++;
  if (target) {
    hits++;
    waveHits++;
    streak++;
    const points = (target.gold ? 300 : 100) * Math.min(streak, 4);
    score += points;
    if (score > best) {
      best = score;
      write(bestKey, best);
    }
    art.shot(target.x, target.y, true, target.gold, points);
    tone(target.gold ? 'gold' : 'hit');
    say(target.gold ? 'Trúng UFO vàng!' : 'Trúng đích!');
    removeTarget(target);
  } else {
    streak = 0;
    art.shot(x, y, false);
    tone('miss');
    say('Bắn hụt');
  }
  renderHud();

  if (ammo === 0) finishWave();
}

function frame(now) {
  const dt = Math.min(.05, (now - (lastFrame || now)) / 1000);
  lastFrame = now;
  elapsed += dt;

  if (phase === 'intro' && elapsed >= .82) {
    byId('wave-card').hidden = true;
    setPhase('playing');
  } else if (phase === 'playing') {
    const pattern = waves[wave - 1];
    const gap = .78 - wave * .075;
    if (scheduled < pattern.length && elapsed >= scheduled * gap) {
      spawn(pattern[scheduled]);
      scheduled++;
    }
    for (const target of [...targets]) moveTarget(target, dt);
    if (scheduled === pattern.length && targets.length === 0) finishWave();
  } else if (phase === 'between' && elapsed >= 1.05) {
    byId('wave-card').hidden = true;
    if (wave === waves.length) finishRun();
    else beginWave();
  }

  art.render(now, dt, targets, phase === 'menu' || phase === 'over');
  requestAnimationFrame(frame);
}

field.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || event.target.closest('#menu') || phase !== 'playing') return;
  event.preventDefault();
  const bounds = field.getBoundingClientRect();
  const x = event.clientX - bounds.left - field.clientLeft;
  const y = event.clientY - bounds.top - field.clientTop;
  const target = targets.find((item) => item.button === event.target);
  fire(target, x, y);
});

soundButton.addEventListener('click', async () => {
  sound = !sound;
  write(soundKey, sound ? 'on' : 'off');
  renderSound();
  await enableAudio();
});

start.addEventListener('click', newRun);
setPhase('menu');
renderHud();
renderSound();
requestAnimationFrame(frame);
