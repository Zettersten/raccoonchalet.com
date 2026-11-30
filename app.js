const root = document.documentElement;
import { createPhotoTransition } from './photo-transition.js?v=20261130-1';

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
root.classList.add('js-ready');

function initArrival() {
  const hero = document.querySelector('.hero');
  const image = hero?.querySelector('.hero-fallback');
  if (!hero || !image) return;
  let hasArrived = false;
  try { hasArrived = sessionStorage.getItem('raccoon-arrival-v1') === 'seen'; } catch { /* Storage is optional. */ }
  if (prefersReducedMotion.matches || hasArrived) {
    hero.classList.add('is-ready');
    return;
  }
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    hero.classList.add('is-ready');
    try { sessionStorage.setItem('raccoon-arrival-v1', 'seen'); } catch { /* Storage is optional. */ }
    clearTimeout(fallbackTimer);
  };
  const unveil = () => requestAnimationFrame(() => requestAnimationFrame(finish));
  const ready = () => {
    if (typeof image.decode === 'function') image.decode().then(unveil, unveil);
    else unveil();
  };
  const fallbackTimer = setTimeout(finish, 3200);
  if (image.complete) ready();
  else {
    image.addEventListener('load', ready, { once: true });
    image.addEventListener('error', finish, { once: true });
  }
}

function initReveals() {
  const elements = document.querySelectorAll('.reveal');
  if (prefersReducedMotion.matches || !('IntersectionObserver' in window)) {
    elements.forEach(element => element.classList.add('is-visible'));
    return;
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: .08, rootMargin: '0px 0px -6% 0px' });
  elements.forEach(element => observer.observe(element));
}

function initGallery() {
  const grid = document.getElementById('gallery-grid');
  const expand = document.getElementById('gallery-expand');
  const viewer = document.getElementById('photo-viewer');
  if (!grid) return;

  const photos = [...grid.querySelectorAll('[data-gallery-photo]')];
  if (!photos.length) return;

  if (expand) {
    const label = expand.querySelector('[data-gallery-expand-label]') || expand;
    const setExpanded = expanded => {
      grid.classList.toggle('is-expanded', expanded);
      expand.setAttribute('aria-expanded', String(expanded));
      label.textContent = expanded ? 'Show fewer photos' : `View all ${photos.length} photos`;
    };
    setExpanded(false);
    expand.addEventListener('click', () => setExpanded(!grid.classList.contains('is-expanded')));
  }

  if (!viewer || typeof viewer.showModal !== 'function') return;
  const image = document.getElementById('viewer-image');
  const caption = document.getElementById('viewer-caption');
  const count = document.getElementById('viewer-count');
  const close = document.getElementById('viewer-close');
  const fit = document.getElementById('viewer-fit');
  const previous = document.getElementById('viewer-prev');
  const next = document.getElementById('viewer-next');
  const stage = viewer.querySelector('.photo-viewer-stage');
  const transitionCanvas = document.getElementById('viewer-transition-canvas');
  if (!image || !caption || !count || !close || !previous || !next || !stage) return;
  const photoTransition = transitionCanvas ? createPhotoTransition(transitionCanvas, { mode: 'contain' }) : null;
  const phoneViewer = matchMedia('(max-width:700px), (max-height:500px) and (pointer:coarse)');

  let activeIndex = 0;
  let transitionRun = 0;
  let trigger = null;
  let previousOverflow = '';
  let previousRootOverflowY = '';
  let neighborPreloads = [];

  function syncPhotoMode() {
    if (!photoTransition) return;
    photoTransition.mode = !phoneViewer.matches || viewer.classList.contains('is-contained') ? 'contain' : 'cover';
    photoTransition.resize();
  }

  fit?.addEventListener('click', () => {
    const contained = viewer.classList.toggle('is-contained');
    fit.textContent = contained ? 'Fill screen' : 'View full photo';
    syncPhotoMode();
  });
  phoneViewer.addEventListener('change', syncPhotoMode);

  function warmNeighborPhotos() {
    if (navigator.connection?.saveData) return;
    neighborPreloads = [-1, 1].map(offset => {
      const preload = new Image();
      preload.src = photos[(activeIndex + offset + photos.length) % photos.length].href;
      return preload;
    });
  }

  function showPhoto(index, direction = 1) {
    syncPhotoMode();
    const oldPhoto = photos[activeIndex];
    activeIndex = (index + photos.length) % photos.length;
    const photo = photos[activeIndex];
    const thumbnail = photo.querySelector('img');
    const alt = thumbnail?.alt || photo.dataset.caption || '';
    caption.textContent = photo.dataset.caption || alt;
    count.textContent = `${activeIndex + 1} / ${photos.length}`;
    if (viewer.open) warmNeighborPhotos();
    const run = ++transitionRun;
    if (!viewer.open || !photoTransition || oldPhoto.href === photo.href) {
      photoTransition?.hide();
      transitionCanvas?.classList.remove('is-active');
      image.src = photo.href;
      image.alt = alt;
      return;
    }

    let revealed = false;
    transitionCanvas.classList.add('is-active');
    photoTransition.transition(oldPhoto.href, photo.href, direction, () => {
      if (run !== transitionRun || !viewer.open) return;
      revealed = true;
      image.src = photo.href;
      image.alt = alt;
    }).then(async succeeded => {
      if (run !== transitionRun || !viewer.open) return;
      if (!revealed) {
        image.src = photo.href;
        image.alt = alt;
      }
      if (succeeded) {
        try { await image.decode?.(); } catch { /* Keep the rendered frame if the fallback fails. */ }
        if (run !== transitionRun || !viewer.open) return;
        if (!image.naturalWidth) return;
      }
      photoTransition.hide();
      transitionCanvas.classList.remove('is-active');
    });
  }

  function openPhoto(index, source) {
    trigger = source;
    showPhoto(index);
    previousOverflow = document.body.style.overflow;
    previousRootOverflowY = document.documentElement.style.overflowY;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflowY = 'hidden';
    viewer.showModal();
    warmNeighborPhotos();
    close.focus();
  }

  photos.forEach((photo, index) => {
    photo.addEventListener('click', event => {
      event.preventDefault();
      openPhoto(index, photo);
    });
  });
  document.querySelectorAll('[data-hero-gallery]').forEach(link => {
    const index = photos.findIndex(photo => photo.href === link.href);
    if (index < 0) return;
    link.addEventListener('click', event => {
      event.preventDefault();
      openPhoto(index, link);
    });
  });
  const heroOpenGallery = document.getElementById('hero-open-gallery');
  heroOpenGallery?.addEventListener('click', event => {
    event.preventDefault();
    openPhoto(0, heroOpenGallery);
  });

  previous.addEventListener('click', () => showPhoto(activeIndex - 1, -1));
  next.addEventListener('click', () => showPhoto(activeIndex + 1, 1));
  close.addEventListener('click', () => viewer.close());

  let touchStart = null;
  viewer.addEventListener('touchstart', event => {
    if (!stage.contains(event.target) || event.target.closest('button') || event.touches.length !== 1) {
      touchStart = null;
      return;
    }
    const touch = event.touches[0];
    touchStart = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
  }, { passive: true });
  viewer.addEventListener('touchmove', event => {
    if (event.touches.length > 1) touchStart = null;
  }, { passive: true });
  viewer.addEventListener('touchend', event => {
    if (!touchStart || event.changedTouches.length !== 1) return;
    const touch = event.changedTouches[0];
    if (touch.identifier !== touchStart.id) return;
    const deltaX = touch.clientX - touchStart.x;
    const deltaY = touch.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(deltaX) < 50 || Math.abs(deltaX) < Math.abs(deltaY) * 1.35) return;
    showPhoto(activeIndex + (deltaX < 0 ? 1 : -1), deltaX < 0 ? 1 : -1);
  }, { passive: true });
  viewer.addEventListener('touchcancel', () => { touchStart = null; }, { passive: true });

  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showPhoto(activeIndex + (event.key === 'ArrowRight' ? 1 : -1), event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('close', () => {
    transitionRun++;
    photoTransition?.hide();
    transitionCanvas?.classList.remove('is-active');
    neighborPreloads = [];
    viewer.classList.remove('is-contained');
    if (fit) fit.textContent = 'View full photo';
    syncPhotoMode();
    document.body.style.overflow = previousOverflow;
    document.documentElement.style.overflowY = previousRootOverflowY;
    image.removeAttribute('src');
    trigger?.focus();
    trigger = null;
  });
}

function initHeroShader() {
  const hero = document.querySelector('.hero');
  const canvas = document.getElementById('hero-canvas');
  if (!hero || !canvas || prefersReducedMotion.matches || navigator.connection?.saveData) return;
  const media = canvas.closest('.hero-photo') || hero;
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    hero.classList.remove('has-shader');
    loaded = false;
    cancelAnimationFrame(frame);
    frame = 0;
  });

  const vertexSource = `
    attribute vec2 a_position;
    varying vec2 v_uv;
    void main() {
      v_uv = (a_position + 1.0) * 0.5;
      gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `;
  const fragmentSource = `
    precision highp float;
    varying vec2 v_uv;
    uniform sampler2D u_image;
    uniform vec2 u_resolution;
    uniform vec2 u_image_resolution;
    uniform vec2 u_mouse;
    uniform float u_time;
    uniform float u_scroll;
    uniform float u_pointer_strength;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    void main() {
      vec2 uv = v_uv;
      vec2 scale = u_resolution / u_image_resolution;
      float cover = max(scale.x, scale.y);
      vec2 visible = u_resolution / (u_image_resolution * cover);
      vec2 sampleUV = (uv - 0.5) * visible + vec2(0.5);

      // The still photograph stays legible; only the area under the pointer refracts.
      float current = sin(sampleUV.y * 13.0 + u_time * 0.27) * sin(sampleUV.x * 8.0 - u_time * 0.18);
      sampleUV.x += current * 0.0025;
      vec2 delta = uv - u_mouse;
      float lens = exp(-dot(delta, delta) * 23.0) * u_pointer_strength;
      sampleUV += delta * lens * 0.045;
      sampleUV.y += u_scroll * 0.018;

      vec3 color = texture2D(u_image, sampleUV).rgb;
      if (u_pointer_strength > 0.01) {
        vec2 fringe = normalize(delta + vec2(0.0001)) * lens * 0.0025;
        color.r = texture2D(u_image, sampleUV + fringe).r;
        color.b = texture2D(u_image, sampleUV - fringe).b;
      }
      float luminance = dot(color, vec3(0.299, 0.587, 0.114));
      color = mix(color * vec3(0.80, 0.91, 0.82), color * vec3(1.03, 0.98, 0.88), smoothstep(0.18, 0.9, luminance));
      float veil = 0.025 * sin(uv.y * 3.4 + u_time * 0.22) * sin(uv.x * 4.2 - u_time * 0.12);
      color += vec3(0.12, 0.10, 0.06) * veil;
      float grain = hash(floor(uv * u_resolution * 0.75) + floor(u_time * 12.0)) - 0.5;
      color += grain * 0.022;
      float vignette = 1.0 - smoothstep(0.25, 1.15, length((uv - 0.5) * vec2(1.05, 0.85)));
      color *= mix(0.79, 1.0, vignette);
      gl_FragColor = vec4(color, 1.0);
    }
  `;

  function shader(type, source) {
    const item = gl.createShader(type);
    gl.shaderSource(item, source);
    gl.compileShader(item);
    if (!gl.getShaderParameter(item, gl.COMPILE_STATUS)) {
      console.warn('Hero shader could not compile:', gl.getShaderInfoLog(item));
      gl.deleteShader(item);
      return null;
    }
    return item;
  }
  const vertex = shader(gl.VERTEX_SHADER, vertexSource);
  const fragment = shader(gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertex || !fragment) return;
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Hero shader could not link:', gl.getProgramInfoLog(program));
    return;
  }
  gl.useProgram(program);
  const vertices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const attribute = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(attribute);
  gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);

  const uniforms = {
    resolution: gl.getUniformLocation(program, 'u_resolution'),
    imageResolution: gl.getUniformLocation(program, 'u_image_resolution'),
    mouse: gl.getUniformLocation(program, 'u_mouse'),
    time: gl.getUniformLocation(program, 'u_time'),
    scroll: gl.getUniformLocation(program, 'u_scroll'),
    pointerStrength: gl.getUniformLocation(program, 'u_pointer_strength'),
    image: gl.getUniformLocation(program, 'u_image'),
  };
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.uniform1i(uniforms.image, 0);

  const pointer = { x: .5, y: .5 };
  const mouse = { x: .5, y: .5 };
  let pointerTarget = 0;
  let pointerStrength = 0;
  media.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' || event.pointerType === 'pen') pointerTarget = 1;
  });
  media.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    const bounds = media.getBoundingClientRect();
    pointer.x = (event.clientX - bounds.left) / bounds.width;
    pointer.y = 1 - (event.clientY - bounds.top) / bounds.height;
  }, { passive: true });
  media.addEventListener('pointerleave', () => { pointerTarget = 0; });

  let visible = true;
  let loaded = false;
  let frame = 0;
  let start = performance.now();
  let lastFrame = start;
  let lastDraw = 0;
  const frozenTime = new URLSearchParams(location.search).get('t');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? false; if (visible && loaded && !frame) frame = requestAnimationFrame(render); }, { threshold: 0 });
    observer.observe(hero);
  }
  function resize() {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.round(canvas.clientWidth * pixelRatio);
    const height = Math.round(canvas.clientHeight * pixelRatio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    gl.uniform2f(uniforms.resolution, width, height);
  }
  function render(now) {
    frame = 0;
    if (!loaded || !visible || document.hidden) return;
    if (frozenTime === null && now - lastDraw < 32) {
      frame = requestAnimationFrame(render);
      return;
    }
    lastDraw = now;
    resize();
    const time = frozenTime === null ? (now - start) / 1000 : Number(frozenTime) || 0;
    const step = Math.min(.05, Math.max(0, (now - lastFrame) / 1000));
    const ease = 1 - Math.exp(-step * 8);
    mouse.x += (pointer.x - mouse.x) * ease;
    mouse.y += (pointer.y - mouse.y) * ease;
    pointerStrength += (pointerTarget - pointerStrength) * ease;
    lastFrame = now;
    gl.uniform1f(uniforms.time, time);
    gl.uniform2f(uniforms.mouse, mouse.x, mouse.y);
    gl.uniform1f(uniforms.scroll, Math.min(1, window.scrollY / Math.max(1, hero.clientHeight)));
    gl.uniform1f(uniforms.pointerStrength, pointerStrength);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (frozenTime === null) frame = requestAnimationFrame(render);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && loaded && !frame) { start = performance.now(); lastFrame = start; frame = requestAnimationFrame(render); }
  });
  window.addEventListener('resize', resize, { passive: true });

  const image = new Image();
  image.onload = () => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.uniform2f(uniforms.imageResolution, image.naturalWidth, image.naturalHeight);
    loaded = true;
    hero.classList.add('has-shader');
    frame = requestAnimationFrame(render);
  };
  const fallback = hero.querySelector('.hero-fallback');
  image.src = fallback?.currentSrc || fallback?.src || 'assets/deck-view-02.jpg';
}

initArrival();
initReveals();
initGallery();
initHeroShader();
