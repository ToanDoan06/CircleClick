const tau = Math.PI * 2;

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

function randomFrom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function drawSky(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#211933');
  sky.addColorStop(.45, '#533451');
  sky.addColorStop(.73, '#a46275');
  sky.addColorStop(1, '#e9987f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const random = randomFrom(71216);
  for (let i = 0; i < 115; i++) {
    const x = random() * w;
    const y = random() * h * .78;
    const size = .55 + random() * 1.15;
    ctx.globalAlpha = .25 + random() * .48;
    ctx.fillStyle = i % 4 === 0 ? '#f9ba99' : '#ffebd9';
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = 1;

  const x = w * .76;
  const y = h * .35;
  const r = Math.min(w, h) * .235;
  const planet = ctx.createLinearGradient(x, y - r, x, y + r);
  planet.addColorStop(0, '#ffe4b1');
  planet.addColorStop(.45, '#e79c91');
  planet.addColorStop(1, '#a65c7f');
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.clip();
  ctx.fillStyle = planet;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  for (let i = 0; i < 12; i++) {
    const stripeY = y - r + i * r / 5.6;
    ctx.fillStyle = i % 2 === 0 ? '#6d36573b' : '#fff1d030';
    ctx.fillRect(x - r, stripeY, r * 2, r * (.025 + random() * .16));
  }
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-.23);
  for (const [rx, ry, shade] of [[1.63, .21, '#f8b59cbd'], [1.75, .265, '#e5a5afa1'], [1.87, .32, '#cea1c188']]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * rx, r * ry, 0, 0, Math.PI);
    ctx.strokeStyle = shade;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();

  drawRidge(ctx, w, h, .78, .12, '#754b69', 472);
  drawRidge(ctx, w, h, .87, .16, '#503854', 54);
  drawRidge(ctx, w, h, .92, .12, '#30243e', 17);
  drawRidge(ctx, w, h, .98, .075, '#20192f', 449);

  // Survey antenna silhouette and slow beacon on the horizon.
  const mastX = w * .16;
  const base = h * .91;
  ctx.strokeStyle = '#241b34';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mastX - 12, base);
  ctx.lineTo(mastX, base - 50);
  ctx.lineTo(mastX + 10, base);
  ctx.moveTo(mastX - 7, base - 18);
  ctx.lineTo(mastX + 5, base - 18);
  ctx.moveTo(mastX - 4, base - 32);
  ctx.lineTo(mastX + 4, base - 32);
  ctx.stroke();
  ellipse(ctx, mastX, base - 52, 2.5, 2.5, '#ffd0a0');
}

function drawRidge(ctx, w, h, altitude, depth, seedColor, seed) {
  const random = randomFrom(seed);
  ctx.beginPath();
  ctx.moveTo(0, h);
  const segments = 34;
  for (let i = 0; i <= segments; i++) {
    const valley = (Math.cos(i * .57 + seed) + 1) / 2;
    const level = altitude - depth * (valley * .72 + random() * .28);
    ctx.lineTo(i * w / segments, h * level);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = seedColor;
  ctx.fill();
}

function drawUfo(ctx, target, t) {
  const {x, y, size, gold, direction} = target;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(direction * (.13 + Math.sin(t / 200 + x / 70) * .08));
  const s = size / 2;
  const light = gold ? '#ffe091' : '#a2ffde';
  const rim = gold ? '#d7974b' : '#66bcbe';
  const shadow = gold ? '#694058' : '#315672';

  const glow = ctx.createRadialGradient(0, s * .21, 0, 0, s * .21, s * 1.18);
  glow.addColorStop(0, gold ? '#ffd27676' : '#66fed276');
  glow.addColorStop(1, '#00000000');
  ellipse(ctx, 0, s * .22, s * 1.18, s * .64, glow);
  ellipse(ctx, 0, s * .2, s * .83, s * .36, shadow);
  ellipse(ctx, 0, 0, s, s * .36, light);
  ellipse(ctx, 0, s * .08, s * .91, s * .22, rim);
  ellipse(ctx, 0, -s * .23, s * .51, s * .39, shadow);
  ellipse(ctx, -s * .04, -s * .29, s * .42, s * .29, light);
  ellipse(ctx, -s * .18, -s * .39, s * .15, s * .065, '#fff9e2');

  for (let i = -2; i <= 2; i++) {
    const pulse = .75 + .25 * Math.sin(t / 90 + i * 1.7);
    ctx.globalAlpha = pulse;
    ellipse(ctx, i * s * .29, s * .2, s * .065, s * .045, '#fff5d1');
  }
  ctx.restore();
}

export function createArt(canvas) {
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  const bg = backdrop.getContext('2d');
  const points = [];
  let width, height, scale;

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    scale = Math.min(window.devicePixelRatio, 2) || 1;
    canvas.width = backdrop.width = Math.round(width * scale);
    canvas.height = backdrop.height = Math.round(height * scale);
    bg.setTransform(scale, 0, 0, scale, 0, 0);
    drawSky(bg, width, height);
  }

  function shot(x, y, hit, gold, score) {
    points.push({x, y, hit, gold, score, age: 0, spin: Math.random() * tau});
  }

  function render(now, dt, targets, idle) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.drawImage(backdrop, 0, 0, width, height);
    if (idle) {
      const t = now / 900;
      drawUfo(ctx, { x: width * .39, y: height * .36 + Math.sin(t) * 5, size: 88, direction: 1 }, now);
      drawUfo(ctx, { x: width * .16, y: height * .21 + Math.cos(t) * 3, size: 47, direction: -1, gold: true }, now);
    }
    for (const target of targets) drawUfo(ctx, target, now);

    for (const burst of points) {
      burst.age += dt;
      const {x, y, hit, gold, score, age, spin} = burst;
      if (age >= .68) continue;
      ctx.save();
      const ink = gold || !hit ? '#ffcf83' : '#a1ffdc';
      ctx.globalAlpha = Math.max(0, 1 - age / .68);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 9 + age * (hit ? 68 : 24), 0, tau);
      ctx.stroke();
      if (hit) {
        for (let i = 0; i < 11; i++) {
          const angle = spin + i * tau / 11;
          const distance = 9 + age * (30 + i * 7);
          ellipse(ctx, x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, 2, 2, ink);
        }
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff0bd';
        ctx.fillText('+' + score, Math.max(32, Math.min(width - 32, x)), Math.max(21, y - 14 - age * 46));
      }
      ctx.restore();
    }
    while (points[0]?.age >= .68) points.shift();
  }

  resize();
  new ResizeObserver(resize).observe(canvas);
  return { get width() { return width; }, get height() { return height; }, render, shot, clear: () => { points.length = 0; } };
}
