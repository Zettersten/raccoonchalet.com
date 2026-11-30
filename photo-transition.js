// One WebGL pass for changing between real property photographs.
// The canvas shows the old photo while the next one loads, then renders for
// only the duration of the transition. Keep a regular <img> underneath it.

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = (a_position + 1.0) * 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_uv;
  uniform sampler2D u_from;
  uniform sampler2D u_to;
  uniform vec2 u_resolution;
  uniform vec2 u_from_size;
  uniform vec2 u_to_size;
  uniform float u_progress;
  uniform float u_direction;
  uniform float u_contain;

  vec2 imageUV(vec2 uv, vec2 imageSize) {
    vec2 scale = u_resolution / imageSize;
    vec2 cover = u_resolution / (imageSize * max(scale.x, scale.y));
    vec2 contained = imageSize * min(scale.x, scale.y) / u_resolution;
    return mix((uv - 0.5) * cover + 0.5,
               (uv - 0.5) / contained + 0.5, u_contain);
  }

  float inside(vec2 uv) {
    vec2 inLow = step(vec2(0.0), uv);
    vec2 inHigh = step(uv, vec2(1.0));
    return inLow.x * inLow.y * inHigh.x * inHigh.y;
  }

  void main() {
    float p = clamp(u_progress, 0.0, 1.0);
    float eased = p * p * (3.0 - 2.0 * p);
    float pulse = sin(3.14159265 * p); // exactly still at both endpoints
    float sweepX = mix(1.0 - v_uv.x, v_uv.x, step(0.0, u_direction));
    float wave = (sin(v_uv.y * 9.0 + p * 4.0) * 0.012
                + sin(v_uv.y * 19.0 - p * 6.0) * 0.004) * pulse;
    float front = 1.08 - 1.16 * eased + wave;
    float reveal = smoothstep(front - 0.018, front + 0.018, sweepX);
    float edge = 1.0 - smoothstep(0.005, 0.09, abs(sweepX - front));
    float refraction = u_direction * 0.009 * edge * pulse;
    vec2 fromUV = imageUV(v_uv + vec2(refraction, 0.0), u_from_size);
    vec2 toUV = imageUV(v_uv - vec2(refraction, 0.0), u_to_size);

    // Opaque forest letterboxing for contain; cover samples the full frame.
    vec3 forest = vec3(16.0 / 255.0, 29.0 / 255.0, 25.0 / 255.0);
    float fromMask = mix(1.0, inside(fromUV), u_contain);
    float toMask = mix(1.0, inside(toUV), u_contain);
    vec3 fromColor = mix(forest, texture2D(u_from, clamp(fromUV, 0.0, 1.0)).rgb, fromMask);
    vec3 toColor = mix(forest, texture2D(u_to, clamp(toUV, 0.0, 1.0)).rgb, toMask);
    gl_FragColor = vec4(mix(fromColor, toColor, reveal), 1.0);
  }
`;

function waitForImage(image, signal, owned = false) {
  if (signal?.aborted) return Promise.reject(new DOMException('Photo load canceled', 'AbortError'));
  if (image.complete) {
    return image.naturalWidth ? Promise.resolve(image) : Promise.reject(new Error('Photo could not load'));
  }
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      image.removeEventListener('load', loaded);
      image.removeEventListener('error', failed);
      signal?.removeEventListener('abort', aborted);
    };
    const loaded = () => { cleanup(); resolve(image); };
    const failed = () => { cleanup(); reject(new Error('Photo could not load')); };
    const aborted = () => {
      cleanup();
      if (owned) image.src = '';
      reject(new DOMException('Photo load canceled', 'AbortError'));
    };
    image.addEventListener('load', loaded, { once: true });
    image.addEventListener('error', failed, { once: true });
    signal?.addEventListener('abort', aborted, { once: true });
  });
}

function loadImage(source, signal) {
  if (source?.tagName === 'IMG') return waitForImage(source, signal);
  if (typeof source !== 'string' || !source) return Promise.reject(new TypeError('Expected an image URL or HTMLImageElement'));
  const image = new Image();
  image.decoding = 'async';
  const url = new URL(source, document.baseURI);
  if (url.origin !== location.origin && /^https?:$/.test(url.protocol)) image.crossOrigin = 'anonymous';
  image.src = url.href;
  return waitForImage(image, signal, true);
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('WebGL shader could not be created');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Photo transition shader: ${log}`);
  }
  return shader;
}

class PhotoTransition {
  constructor(canvas, { mode = 'cover', duration = 550, dprCap = 1.5, onError } = {}) {
    if (!(canvas instanceof HTMLCanvasElement)) throw new TypeError('Expected a canvas element');
    this.canvas = canvas;
    this.mode = mode === 'contain' ? 'contain' : 'cover';
    this.duration = Math.max(0, Number(duration) || 0);
    this.dprCap = Math.max(1, Math.min(2, Number(dprCap) || 1.5));
    this.onError = onError;
    this.originalVisibility = canvas.style.visibility;
    this.canvas.style.visibility = 'hidden';
    this.gl = null;
    this.program = null;
    this.buffer = null;
    this.textures = [];
    this.uniforms = null;
    this.pair = null;
    this.progress = 0;
    this.direction = 1;
    this.hasTarget = false;
    this.request = 0;
    this.frame = 0;
    this.resolveRun = null;
    this.loadAbort = null;
    this.destroyed = false;

    this.contextLost = event => {
      event.preventDefault();
      this.hide();
      this.program = null;
      this.buffer = null;
      this.textures = [];
    };
    this.contextRestored = () => {
      this.program = null;
      this.buffer = null;
      this.textures = [];
      this.pair = null;
    };
    canvas.addEventListener('webglcontextlost', this.contextLost);
    canvas.addEventListener('webglcontextrestored', this.contextRestored);
    this.observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => this.resize()) : null;
    if (this.observer) this.observer.observe(canvas);
    else window.addEventListener('resize', this.resizeBound = () => this.resize(), { passive: true });
  }

  report(error) {
    this.canvas.style.visibility = 'hidden';
    if (typeof this.onError === 'function') this.onError(error);
  }

  initialize() {
    if (this.program) return true;
    const gl = this.gl || this.canvas.getContext('webgl', {
      alpha: false, antialias: false, premultipliedAlpha: false,
      preserveDrawingBuffer: true, powerPreference: 'low-power',
    });
    if (!gl || gl.isContextLost()) return false;
    this.gl = gl;
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const program = gl.createProgram();
    if (!program) throw new Error('WebGL program could not be created');
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(`Photo transition program: ${log}`);
    }
    this.program = program;
    this.buffer = gl.createBuffer();
    if (!this.buffer) throw new Error('WebGL buffer could not be created');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.uniforms = Object.fromEntries(
      ['resolution', 'from_size', 'to_size', 'progress', 'direction', 'contain', 'from', 'to']
        .map(name => [name, gl.getUniformLocation(program, `u_${name}`)]),
    );
    gl.useProgram(program);
    gl.uniform1i(this.uniforms.from, 0);
    gl.uniform1i(this.uniforms.to, 1);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    return true;
  }

  upload(index, image) {
    const gl = this.gl;
    const unit = index === 0 ? gl.TEXTURE0 : gl.TEXTURE1;
    if (!this.textures[index]) this.textures[index] = gl.createTexture();
    if (!this.textures[index]) throw new Error('WebGL texture could not be created');
    gl.activeTexture(unit);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[index]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  }

  resizeCanvas() {
    if (!this.gl) return false;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!width || !height) return false;
    const ratio = Math.min(window.devicePixelRatio || 1, this.dprCap);
    const pixelsWide = Math.max(1, Math.round(width * ratio));
    const pixelsHigh = Math.max(1, Math.round(height * ratio));
    if (this.canvas.width !== pixelsWide || this.canvas.height !== pixelsHigh) {
      this.canvas.width = pixelsWide;
      this.canvas.height = pixelsHigh;
    }
    this.gl.viewport(0, 0, pixelsWide, pixelsHigh);
    return true;
  }

  draw(progress) {
    if (!this.pair || !this.program || !this.resizeCanvas()) return false;
    const gl = this.gl;
    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const position = gl.getAttribLocation(this.program, 'a_position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[0]);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.hasTarget ? this.textures[1] : this.textures[0]);
    gl.uniform2f(this.uniforms.resolution, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.uniforms.from_size, this.pair.from.naturalWidth, this.pair.from.naturalHeight);
    const to = this.hasTarget ? this.pair.to : this.pair.from;
    gl.uniform2f(this.uniforms.to_size, to.naturalWidth, to.naturalHeight);
    gl.uniform1f(this.uniforms.progress, progress);
    gl.uniform1f(this.uniforms.direction, this.direction);
    gl.uniform1f(this.uniforms.contain, this.mode === 'contain' ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }

  resize() {
    if (this.destroyed || !this.pair || !this.program) return;
    try { this.draw(this.progress); } catch (error) { this.cancel(); this.report(error); }
  }

  cancel() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (this.resolveRun) this.resolveRun(false);
    this.resolveRun = null;
  }

  hide() {
    this.request++;
    this.cancel();
    this.loadAbort?.abort();
    this.loadAbort = null;
    this.canvas.style.visibility = 'hidden';
    this.pair = null;
    this.hasTarget = false;
  }

  async transition(fromSource, toSource, direction = 1, onReveal) {
    const request = ++this.request;
    this.cancel();
    this.loadAbort?.abort();
    this.loadAbort = null;
    if (this.destroyed || matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData) {
      this.canvas.style.visibility = 'hidden';
      return false;
    }
    const abort = new AbortController();
    this.loadAbort = abort;
    this.direction = direction === -1 || direction === 'previous' ? -1 : 1;
    try {
      const from = await loadImage(fromSource, abort.signal);
      if (request !== this.request || this.destroyed) return false;
      if (!this.initialize()) throw new Error('WebGL unavailable');
      this.upload(0, from);
      this.pair = { from, to: from };
      this.hasTarget = false;
      this.progress = 0;
      if (!this.draw(0)) throw new Error('Photo transition canvas has no size');
      if (typeof onReveal === 'function') onReveal();
      this.canvas.style.visibility = 'visible';

      const to = await loadImage(toSource, abort.signal);
      if (request !== this.request || this.destroyed) return false;
      this.loadAbort = null;
      this.upload(1, to);
      this.pair.to = to;
      this.hasTarget = true;
      if (!this.duration) {
        this.progress = 1;
        this.draw(1);
        return true;
      }
      return await new Promise(resolve => {
        this.resolveRun = resolve;
        const start = performance.now();
        const step = now => {
          if (request !== this.request || this.destroyed) return;
          this.progress = Math.min(1, (now - start) / this.duration);
          try {
            this.draw(this.progress);
          } catch (error) {
            this.cancel();
            this.report(error);
            return;
          }
          if (this.progress < 1) this.frame = requestAnimationFrame(step);
          else {
            this.frame = 0;
            this.resolveRun = null;
            resolve(true);
          }
        };
        this.frame = requestAnimationFrame(step);
      });
    } catch (error) {
      if (request === this.request) {
        this.loadAbort = null;
        this.report(error);
      }
      return false;
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.hide();
    this.observer?.disconnect();
    if (this.resizeBound) window.removeEventListener('resize', this.resizeBound);
    this.canvas.removeEventListener('webglcontextlost', this.contextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.contextRestored);
    if (this.gl && !this.gl.isContextLost()) {
      this.textures.forEach(texture => this.gl.deleteTexture(texture));
      if (this.buffer) this.gl.deleteBuffer(this.buffer);
      if (this.program) this.gl.deleteProgram(this.program);
    }
    this.canvas.style.visibility = this.originalVisibility;
    this.pair = null;
  }
}

export function createPhotoTransition(canvas, options) {
  return new PhotoTransition(canvas, options);
}
