import { createSpaceScene } from './space.js';

const byId = (id) => document.getElementById(id);
const deck = byId('flight-deck');
const launchButton = byId('launch');
const soundButton = byId('sound');
const space = createSpaceScene(byId('space'));
const routes = [
  [{ x: .28, y: .72 }, { x: .71, y: .27 }],
  [{ x: .70, y: .72 }, { x: .30, y: .27 }],
  [{ x: .35, y: .73 }, { x: .68, y: .32 }],
  [{ x: .71, y: .64 }, { x: .27, y: .36 }],
  [{ x: .28, y: .70 }, { x: .74, y: .32 }],
];
const labels = {
  ready: ['Sẵn sàng', 'Bắt đầu'],
  orbit: ['Đang vào quỹ đạo', 'Phóng tàu'],
  flight: ['Đang bay', 'Đang bay…'],
  transfer: ['Đã cập trạm', 'Đang cập trạm…'],
  over: ['Kết thúc chuyến bay', 'Chơi lại'],
};
const notes = {
  start: [220, 330, 440], launch: [210, 300, 420], dock: [330, 440, 660],
  perfect: [392, 523, 659, 784], miss: [185, 130], over: [196, 147, 110],
};
const maxFuel = 3;
const recordKey = 'orbit-relay-record';
const soundKey = 'orbit-relay-sound';

let mode = 'ready';
let stage = 0;
let fuel = maxFuel;
let score = 0;
let streak = 0;
let record = Number.parseInt(read(recordKey), 10) || 0;
let sound = read(soundKey) !== 'off';
let audio;
let angle = 0;
let lastFrame = 0;
let leg = routes[0];
let flight;
let transfer;
let aligned = false;

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Sessions can be played with storage disabled.
  }
}

function setMode(nextMode) {
  mode = nextMode;
  const [status, action] = labels[mode];
  byId('flight-status').lastChild.textContent = status;
  byId('launch-label').textContent = action;
  launchButton.setAttribute('aria-disabled', String(mode === 'flight' || mode === 'transfer'));
  deck.dataset.state = mode;
}

function showStats() {
  byId('station-count').textContent = String(stage).padStart(2, '0');
  byId('score').textContent = String(score).padStart(4, '0');
  byId('record').textContent = String(record).padStart(4, '0');
  const meter = byId('fuel');
  meter.setAttribute('aria-label', fuel + ' trên ' + maxFuel);
  [...meter.children].forEach((unit, index) => unit.classList.toggle('empty', index >= fuel));
}

function say(message) {
  byId('feedback').textContent = message;
}

function playSound(effect) {
  if (!sound || audio?.state !== 'running') return;

  notes[effect].forEach((frequency, index) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + index * .085;
    oscillator.type = effect === 'miss' ? 'triangle' : 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(.001, start);
    gain.gain.exponentialRampToValueAtTime(.09, start + .018);
    gain.gain.exponentialRampToValueAtTime(.001, start + .20);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + .21);
  });
}

async function enableAudio() {
  if (!sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') await audio.resume();
  } catch {
    // Sound is optional when the browser blocks Web Audio.
  }
}

function routeVector() {
  return {
    x: (leg[1].x - leg[0].x) * space.width,
    y: (leg[1].y - leg[0].y) * space.height,
  };
}

function direction() {
  const {x, y} = routeVector();
  return Math.atan2(y, x);
}

function accuracy() {
  const {x, y} = routeVector();
  const difference = angle - Math.atan2(y, x);
  const offset = Math.abs(Math.atan2(Math.sin(difference), Math.cos(difference)));
  const tolerance = Math.max(.12, .36 - stage * .017) *
    Math.min(1.25, Math.max(.85, 250 / Math.hypot(x, y)));
  return offset / tolerance;
}

function start() {
  stage = 0;
  fuel = maxFuel;
  score = 0;
  streak = 0;
  leg = routes[0];
  byId('result').hidden = true;
  byId('instructions').textContent = 'Phóng khi tia ngắm chuyển vàng. Lệch hướng sẽ mất một ô nhiên liệu.';
  say('');
  showStats();
  angle = direction() - 1.45;
  setMode('orbit');
}

function launch() {
  const aim = accuracy();
  const landed = aim <= 1;
  const {x, y} = routeVector();
  const travel = Math.max(130, Math.hypot(x, y) * .93);
  const [from, destination] = leg;
  flight = {
    start: performance.now(),
    from,
    to: landed ? destination : {
      x: from.x + Math.cos(angle) * travel / space.width,
      y: from.y + Math.sin(angle) * travel / space.height,
    },
    landed,
    perfect: aim <= .34,
  };
  say('');
  playSound('launch');
  setMode('flight');
}

function finishFlight(now) {
  if (!flight.landed) {
    fuel--;
    streak = 0;
    showStats();
    if (fuel === 0) {
      setMode('over');
      playSound('over');
      byId('instructions').textContent = 'Cập đúng trạm để tiến xa. Mỗi 5 trạm hồi một ô nhiên liệu.';
      byId('result-detail').textContent = stage + ' trạm · ' + score + ' điểm';
      byId('result').hidden = false;
      return;
    }

    playSound('miss');
    say('Lệch quỹ đạo · −1 nhiên liệu');
    angle = direction() - turnDirection() * 1.25;
    setMode('orbit');
    return;
  }

  stage++;
  streak = flight.perfect ? streak + 1 : 0;
  const points = flight.perfect ? 150 + (streak - 1) * 25 : 100;
  score += points;
  const refueled = stage % 5 === 0 && fuel < maxFuel;
  if (refueled) fuel++;
  if (score > record) {
    record = score;
    store(recordKey, record);
  }

  const message = flight.perfect ? 'Cập trạm hoàn hảo · +' : 'Đã cập trạm · +';
  say(message + points + (refueled ? ' · +1 nhiên liệu' : ''));
  playSound(flight.perfect ? 'perfect' : 'dock');
  showStats();

  const next = routes[stage % routes.length];
  transfer = { start: now, from: leg[1], to: next[0], next };
  setMode('transfer');
}

function turnDirection() {
  return stage % 4 === 3 ? -1 : 1;
}

function interpolate(from, to, progress) {
  return { x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress };
}

function frame(now) {
  const dt = Math.min(.05, (now - (lastFrame || now)) / 1000);
  lastFrame = now;
  let ship;
  let shownLeg = leg;

  if (mode === 'orbit') {
    angle += turnDirection() * dt * Math.min(2.8, 1.28 + stage * .115);
  } else if (mode === 'ready') {
    angle = direction();
  } else if (mode === 'flight') {
    const progress = Math.min(1, (now - flight.start) / 435);
    ship = interpolate(flight.from, flight.to, progress);
    if (progress === 1) finishFlight(now);
  } else if (mode === 'transfer') {
    const progress = Math.min(1, (now - transfer.start) / 420);
    const eased = progress * progress * (3 - 2 * progress);
    shownLeg = [interpolate(transfer.from, transfer.to, eased), transfer.next[1]];
    if (progress === 1) {
      leg = transfer.next;
      angle = direction() - turnDirection() * 1.55;
      setMode('orbit');
    }
  }

  const readyToLaunch = mode === 'orbit' && accuracy() <= 1;
  if (readyToLaunch !== aligned) {
    aligned = readyToLaunch;
    deck.dataset.aligned = String(aligned);
  }

  space.draw({
    now, leg: shownLeg, angle, stage,
    ship: mode === 'flight' ? ship : undefined,
    aligned: aligned || mode === 'ready',
    aimVisible: mode === 'ready' || mode === 'orbit',
    targetVisible: mode !== 'over' && mode !== 'transfer',
  });
  requestAnimationFrame(frame);
}

async function takeAction() {
  if (mode === 'ready' || mode === 'over') {
    start();
    await enableAudio();
    if (mode === 'orbit') playSound('start');
  } else if (mode === 'orbit') {
    launch();
  }
}

function showSound() {
  soundButton.setAttribute('aria-pressed', String(sound));
  soundButton.textContent = sound ? 'Âm thanh bật' : 'Âm thanh tắt';
}

soundButton.addEventListener('click', async () => {
  sound = !sound;
  store(soundKey, sound ? 'on' : 'off');
  showSound();
  await enableAudio();
});
launchButton.addEventListener('click', takeAction);
window.addEventListener('keydown', (event) => {
  if (event.code !== 'Space' || event.repeat || event.target.closest('button, input')) return;
  event.preventDefault();
  takeAction();
});

setMode('ready');
showStats();
showSound();
requestAnimationFrame(frame);
