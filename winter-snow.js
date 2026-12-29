// Basye's winter months get a light snowfall that never blocks page controls.
const month = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric' }).format(new Date()));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
if ([12, 1, 2].includes(month) && !reducedMotion.matches && !navigator.connection?.saveData) {
  startWinterSnow();
}

function startWinterSnow() {
  const canvas = document.createElement('canvas');
  canvas.className = 'winter-snow';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d', { alpha: true, desynchronized: true });
  if (!context) return;
  document.body.append(canvas);

  const ledgeSelector = [
    '.site-header',
    '.hero-photo--hot-tub',
    '.gallery-grid .photo-tile:nth-child(-n+4)',
    '.gallery-grid .photo-tile--lead',
    '.sleep-photo',
    '.calendar-card',
    '.booking-panel',
    '.guide-feature-image',
    '.guide-article-media',
    '.manual-hero-visual',
  ].join(',');
  const random = (low, high) => low + Math.random() * (high - low);
  const states = new Map();
  const flakes = [];
  const scattered = [];
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 24;
  const spriteContext = sprite.getContext('2d');
  const glow = spriteContext.createRadialGradient(12, 12, 1, 12, 12, 12);
  glow.addColorStop(0, 'rgba(255,255,255,.96)');
  glow.addColorStop(.24, 'rgba(251,253,250,.88)');
  glow.addColorStop(.55, 'rgba(245,250,247,.28)');
  glow.addColorStop(.78, 'rgba(24,47,37,.11)');
  glow.addColorStop(1, 'rgba(24,47,37,0)');
  spriteContext.fillStyle = glow;
  spriteContext.fillRect(0, 0, 24, 24);

  let width = 0;
  let height = 0;
  let pixelRatio = 0;
  let ledges = [];
  let frame = 0;
  let previousFrame = 0;
  let previousMeasure = 0;
  let measureQueued = false;
  let previousScatter = 0;

  function seedFlake(flake, above = false) {
    flake.x = random(0, width);
    flake.y = above ? random(-45, -5) : random(0, height);
    flake.speed = random(19, 38);
    flake.drift = random(-8, 8);
    flake.radius = random(.8, 1.8);
    flake.alpha = random(.42, .78);
    flake.phase = random(0, Math.PI * 2);
  }

  function fitCanvas() {
    const nextWidth = Math.max(1, window.innerWidth);
    const nextHeight = Math.max(1, window.innerHeight);
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2400000 / (nextWidth * nextHeight)));
    if (nextWidth === width && nextHeight === height && ratio === pixelRatio) return;
    width = nextWidth;
    height = nextHeight;
    pixelRatio = ratio;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = Math.min(72, Math.max(14, Math.round(width * height / 21000)));
    while (flakes.length < count) {
      const flake = {};
      seedFlake(flake);
      flakes.push(flake);
    }
    flakes.length = count;
    for (const flake of flakes) {
      if (flake.x > width || flake.y > height) seedFlake(flake);
    }
    measureLedges();
  }

  function measureLedges() {
    previousMeasure = performance.now();
    measureQueued = false;
    const visible = [];
    for (const element of document.querySelectorAll(ledgeSelector)) {
      if (element.classList.contains('site-header') && !element.classList.contains('is-scrolled')) continue;
      const bounds = element.getBoundingClientRect();
      if (bounds.width < 90 || bounds.top < -8 || bounds.top > height + 8 || bounds.right < 0 || bounds.left > width) continue;
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) < .08) continue;

      const ledgeWidth = Math.max(1, bounds.width - 16);
      const count = Math.max(8, Math.ceil(ledgeWidth / 14));
      let state = states.get(element);
      if (!state) {
        state = {
          cells: Array.from({ length: count }, () => random(.39, .64)),
          texture: Array.from({ length: count }, () => random(.82, 1.18)),
        };
        states.set(element, state);
      } else if (state.cells.length !== count) {
        const prior = state.cells;
        state.cells = Array.from({ length: count }, (_, index) => prior[Math.min(prior.length - 1, Math.floor(index * prior.length / count))]);
        state.texture = Array.from({ length: count }, () => random(.82, 1.18));
      }
      state.left = bounds.left + 8;
      state.top = bounds.top;
      state.width = ledgeWidth;
      state.capture = element.classList.contains('site-header') ? .12 : .34;
      visible.push(state);
    }
    for (const element of states.keys()) {
      if (!element.isConnected) states.delete(element);
    }
    ledges = visible;
  }

  function queueMeasure() {
    if (measureQueued) return;
    measureQueued = true;
    requestAnimationFrame(measureLedges);
  }

  function drawLedge(ledge) {
    const { cells, texture, left, top, width: ledgeWidth } = ledge;
    const step = ledgeWidth / Math.max(1, cells.length - 1);
    context.save();
    context.fillStyle = 'rgba(247,251,247,.86)';
    context.shadowColor = 'rgba(8,23,17,.24)';
    context.shadowBlur = 2;
    context.shadowOffsetY = 1;
    context.beginPath();
    context.moveTo(left, top + 1);
    for (let index = 0; index < cells.length; index += 1) {
      context.lineTo(left + index * step, top - cells[index] * texture[index] * 5);
    }
    context.lineTo(left + ledgeWidth, top + 1);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawSpeck(x, y, radius, alpha) {
    const size = radius * 6;
    context.globalAlpha = alpha;
    context.drawImage(sprite, x - size / 2, y - size / 2, size, size);
  }

  function tick(now) {
    frame = 0;
    if (now - previousFrame < 32) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const elapsed = previousFrame ? Math.min((now - previousFrame) / 1000, .06) : 1 / 30;
    previousFrame = now;
    if (document.body.classList.contains('menu-open') || document.querySelector('dialog[open]')) {
      canvas.style.visibility = 'hidden';
      frame = requestAnimationFrame(tick);
      return;
    }
    canvas.style.visibility = '';
    if (now - previousMeasure > 1200) measureLedges();
    context.clearRect(0, 0, width, height);

    for (const ledge of ledges) {
      for (let index = 0; index < ledge.cells.length; index += 1) {
        if (ledge.cells[index] < .68) ledge.cells[index] = Math.min(.68, ledge.cells[index] + elapsed * .018);
      }
      drawLedge(ledge);
    }
    for (const flake of flakes) {
      const oldY = flake.y;
      flake.y += flake.speed * elapsed;
      flake.x += (flake.drift + Math.sin(now * .0008 + flake.phase) * 5) * elapsed;
      let landed = false;
      for (const ledge of ledges) {
        if (oldY > ledge.top || flake.y < ledge.top || flake.x < ledge.left || flake.x > ledge.left + ledge.width) continue;
        if (Math.random() >= ledge.capture) continue;
        const index = Math.min(ledge.cells.length - 1, Math.floor((flake.x - ledge.left) / ledge.width * ledge.cells.length));
        ledge.cells[index] = Math.min(1, ledge.cells[index] + .28);
        seedFlake(flake, true);
        landed = true;
        break;
      }
      if (!landed && (flake.y > height + 10 || flake.x < -12 || flake.x > width + 12)) seedFlake(flake, true);
      drawSpeck(flake.x, flake.y, flake.radius, flake.alpha);
    }
    for (let index = scattered.length - 1; index >= 0; index -= 1) {
      const speck = scattered[index];
      speck.life -= elapsed;
      if (speck.life <= 0) { scattered.splice(index, 1); continue; }
      speck.x += speck.vx * elapsed;
      speck.y += speck.vy * elapsed;
      speck.vy += 65 * elapsed;
      drawSpeck(speck.x, speck.y, speck.radius, Math.min(1, speck.life * 1.4));
    }
    context.globalAlpha = 1;
    frame = requestAnimationFrame(tick);
  }

  function brush(event) {
    if (document.body.classList.contains('menu-open') || document.querySelector('dialog[open]')) return;
    if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    for (const ledge of ledges) {
      const distanceY = event.clientY - ledge.top;
      if (distanceY < -18 || distanceY > 42 || event.clientX < ledge.left - 45 || event.clientX > ledge.left + ledge.width + 45) continue;
      const radius = 48;
      let cleared = false;
      for (let index = 0; index < ledge.cells.length; index += 1) {
        const x = ledge.left + index / Math.max(1, ledge.cells.length - 1) * ledge.width;
        const closeness = Math.max(0, 1 - Math.abs(x - event.clientX) / radius);
        if (!closeness) continue;
        ledge.cells[index] = Math.max(0, ledge.cells[index] - closeness * .48);
        cleared = true;
      }
      if (cleared && performance.now() - previousScatter > 70) {
        previousScatter = performance.now();
        for (let index = 0; index < 4 && scattered.length < 80; index += 1) {
          scattered.push({
            x: event.clientX + random(-13, 13), y: ledge.top - random(0, 5),
            vx: random(-28, 28), vy: random(-38, -10),
            radius: random(.55, 1.1), life: random(.35, .8),
          });
        }
      }
    }
  }

  fitCanvas();
  window.addEventListener('resize', () => { fitCanvas(); queueMeasure(); }, { passive: true });
  window.addEventListener('scroll', queueMeasure, { passive: true });
  window.addEventListener('pointermove', brush, { passive: true });
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function resume() {
    if (document.hidden || reducedMotion.matches || navigator.connection?.saveData || frame) return;
    previousFrame = 0;
    frame = requestAnimationFrame(tick);
  }
  function updatePreference() {
    const disabled = reducedMotion.matches || navigator.connection?.saveData;
    canvas.style.display = disabled ? 'none' : '';
    if (disabled) pause(); else resume();
  }
  document.addEventListener('visibilitychange', () => document.hidden ? pause() : resume());
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', resume);
  reducedMotion.addEventListener('change', updatePreference);
  navigator.connection?.addEventListener?.('change', updatePreference);
  resume();
}
