const tau = 2 * Math.PI;
const mint = '#82eadd';
const amber = '#ffcc85';
const palettes = [
  ['#77c5b8', '#23565c', '#10252f'],
  ['#f0b07f', '#98554d', '#352634'],
  ['#aaa2e6', '#5e577d', '#242339'],
  ['#89bedf', '#385577', '#162939'],
];

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function disc(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
}

function drawPlanet(ctx, x, y, radius, palette, seed) {
  const random = seeded(seed);
  ctx.save();
  disc(ctx, x, y, radius);
  ctx.clip();
  const body = ctx.createRadialGradient(x - radius * .42, y - radius * .44, 0, x, y, radius * 1.19);
  body.addColorStop(0, palette[0]);
  body.addColorStop(.66, palette[1]);
  body.addColorStop(1, palette[2]);
  ctx.fillStyle = body;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);

  ctx.translate(x, y);
  ctx.rotate(-.32);
  for (let i = 0; i < 16; i++) {
    const offset = (random() * 2 - 1) * radius;
    ctx.strokeStyle = i % 2 === 0 ? palette[0] : palette[2];
    ctx.globalAlpha = .09 + random() * .24;
    ctx.lineWidth = .45 + random() * radius * .16;
    ctx.beginPath();
    ctx.moveTo(-radius * 1.4, offset);
    ctx.bezierCurveTo(-radius * .45, offset - radius * .24,
      radius * .49, offset + radius * .25, radius * 1.4, offset - radius * .07);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = palette[0];
  ctx.lineWidth = 1;
  ctx.globalAlpha = .9;
  disc(ctx, x, y, radius);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawBackdrop(ctx, width, height) {
  const background = ctx.createLinearGradient(0, height, width, 0);
  background.addColorStop(0, '#081423');
  background.addColorStop(.48, '#111b32');
  background.addColorStop(1, '#101b27');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  const nebula = ctx.createRadialGradient(width * .63, height * .3, 0, width * .63, height * .3, width * .7);
  nebula.addColorStop(0, '#2e456756');
  nebula.addColorStop(.52, '#25455f2b');
  nebula.addColorStop(1, '#0b101400');
  ctx.fillStyle = nebula;
  ctx.fillRect(0, 0, width, height);

  const random = seeded(28103);
  for (let index = 0; index < 155; index++) {
    const x = random() * width;
    const y = random() * height;
    const light = random();
    ctx.globalAlpha = .17 + random() * .53;
    ctx.fillStyle = light > .84 ? '#b6eedf' : '#839cb5';
    if (light > .96) {
      ctx.fillRect(x - 2.8, y - .4, 5.6, .8);
      ctx.fillRect(x - .4, y - 2.8, .8, 5.6);
    } else {
      ctx.fillRect(x, y, light + .45, light + .45);
    }
  }
  ctx.globalAlpha = 1;

  const radius = Math.min(width, height) * .34;
  const x = width * .99;
  const y = height * .98;
  ctx.save();
  ctx.globalAlpha = .44;
  ctx.strokeStyle = '#7097a7';
  for (let index = 0; index < 5; index++) {
    ctx.beginPath();
    ctx.ellipse(x, y, radius * (1.35 + index * .09), radius * (.31 + index * .04), -.54, 0, tau);
    ctx.stroke();
  }
  ctx.restore();
  drawPlanet(ctx, x, y, radius * .83, ['#416379', '#24384c', '#111d32'], 179);
}

function drawBeacon(ctx, x, y, radius, color, active, label) {
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = color;
  ctx.globalAlpha = active ? .8 : .45;
  disc(ctx, x, y, radius + 8);
  ctx.stroke();
  ctx.setLineDash([2, 5]);
  disc(ctx, x, y, radius + 15);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.font = '10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + radius + 29);
  ctx.restore();
}

function drawRocket(ctx, x, y, angle, thrust) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (thrust) {
    const plume = ctx.createLinearGradient(-30, 0, -6, 0);
    plume.addColorStop(0, '#f8a85200');
    plume.addColorStop(1, amber);
    ctx.fillStyle = plume;
    ctx.beginPath();
    ctx.moveTo(-32, 0);
    ctx.lineTo(-7, -4);
    ctx.lineTo(-7, 4);
    ctx.fill();
  }

  ctx.fillStyle = '#111e30';
  ctx.strokeStyle = '#f7edd5';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-7, -7);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-7, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = mint;
  disc(ctx, 3, 0, 2.25);
  ctx.fill();
  ctx.restore();
}

export function createSpaceScene(canvas) {
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  const bg = backdrop.getContext('2d');
  let width = 0;
  let height = 0;
  let scale = 1;

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = backdrop.width = Math.round(width * scale);
    canvas.height = backdrop.height = Math.round(height * scale);
    bg.setTransform(scale, 0, 0, scale, 0, 0);
    drawBackdrop(bg, width, height);
  }

  function draw({ now, leg, angle, stage, ship, aligned, aimVisible, targetVisible }) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.drawImage(backdrop, 0, 0, width, height);
    const [from, to] = leg;
    const x = from.x * width;
    const y = from.y * height;
    const nextX = to.x * width;
    const nextY = to.y * height;
    const radius = Math.max(15, Math.min(width, height) * .073);
    const targetRadius = radius * .76;
    const color = aligned ? amber : mint;
    const glow = (Math.sin(now / 320) + 1) / 2;

    if (aimVisible) {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const length = Math.hypot(width, height);
      const trail = ctx.createLinearGradient(x, y, x + cos * length, y + sin * length);
      trail.addColorStop(0, color);
      trail.addColorStop(aligned ? .74 : .65, color + '55');
      trail.addColorStop(1, color + '00');
      ctx.strokeStyle = trail;
      ctx.lineWidth = aligned ? 2 : 1.2;
      ctx.setLineDash(aligned ? [] : [5, 7]);
      ctx.beginPath();
      ctx.moveTo(x + cos * (radius + 19), y + sin * (radius + 19));
      ctx.lineTo(x + cos * length, y + sin * length);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    drawPlanet(ctx, x, y, radius, palettes[stage % palettes.length], stage % 12 + 27);
    drawBeacon(ctx, x, y, radius, mint, true, 'TRẠM ' + String(stage + 1).padStart(2, '0'));
    if (targetVisible) {
      ctx.globalAlpha = aligned ? .22 + glow * .18 : .1;
      ctx.fillStyle = color;
      disc(ctx, nextX, nextY, targetRadius + 15);
      ctx.fill();
      ctx.globalAlpha = 1;
      drawPlanet(ctx, nextX, nextY, targetRadius, palettes[(stage + 1) % palettes.length], (stage + 1) % 12 + 27);
      drawBeacon(ctx, nextX, nextY, targetRadius, color, aligned, 'ĐÍCH');
    }

    if (ship) {
      drawRocket(ctx, ship.x * width, ship.y * height, angle, true);
    } else if (aimVisible) {
      drawRocket(ctx, x + Math.cos(angle) * (radius + 13), y + Math.sin(angle) * (radius + 13), angle, false);
    }
  }

  resize();
  new ResizeObserver(resize).observe(canvas);
  return { get width() { return width; }, get height() { return height; }, draw };
}
