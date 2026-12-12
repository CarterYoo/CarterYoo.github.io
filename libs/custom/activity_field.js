// fragment-gl 1.0.1, released October 16, 2026. See libs/external/fragment-gl/LICENSE.
import { Geometry, Program, Renderer } from '../external/fragment-gl/index.js';

const vertex = `#version 300 es
  in vec3 position;
  uniform float time, focus, inset, reveal;
  uniform vec2 pointer;
  uniform vec2 totals[36];
  uniform bool landscape;
  out vec3 thread;
  out float light, depth, usage;

  // Interpolate each provider's weekly heights without overshooting a peak.
  float heightAt(float x, float layer) {
    float week = clamp(x, 0.0, 35.0);
    int i = min(int(week), 34);
    vec2 sampleHeight = mix(totals[i], totals[i+1], smoothstep(0.0, 1.0, week-float(i)));
    return mix(sampleHeight.x, sampleHeight.y, layer);
  }

  void main() {
    float u = position.x;
    float s = position.y;
    float layer = position.z;
    float x = u * 2.0 - 1.0;
    float y, z;
    thread = position;
    usage = 1.0;
    if (landscape) {
      float week = u * 35.0;
      float base = heightAt(week, layer);
      float turn = sin(week * 0.68 + time * 0.2);
      float side = s + 0.15 * turn * abs(s);
      float h = mix(base, heightAt(week + side * 1.4, layer), abs(s) * 0.8);
      usage = smoothstep(0.0, 0.28, h);
      float slope = exp(-3.9 * side * side);
      float lift = smoothstep(0.0, 0.65, reveal * 1.6 - u * 0.8);
      z = s * 0.47 + layer * 0.27;
      x = x * (1.0 - 2.0 * inset) + s * (0.024 + 0.012 * pointer.x);
      y = -0.49 - 0.21 * layer - s * (0.205 + 0.04 * pointer.y);
      y += lift * 1.36 * h * slope;
      light = exp(-pow(abs(week-focus) * 0.85, 2.0));
    } else {
      float sweep = time * 0.24;
      float a = x * 5.6 + sweep + layer * 2.4;
      float twist = a + 1.35 * s + 0.46 * sin(s * 3.6 - x * 2.8 + sweep);
      float width = 0.42 + 0.135 * sin(a * 0.85 + 0.4);
      float bend = exp(-6.0 * (x - pointer.x) * (x - pointer.x));
      z = width * s * cos(twist) + 0.24 * cos(a);
      float center = -0.76 + 1.13 * x * x + 0.14 * sin(5.9*x + sweep + 0.4);
      center += 0.24 * sin(x * 6.4 + sweep + layer * 1.8) + 0.07 * layer;
      y = center + width * s * sin(twist) + 0.15 * sin(a + 1.8*s);
      y += bend * (pointer.y * 0.27 + s * 0.12) + 0.09 * cos(twist * 1.4);
      x *= 1.16;
      light = 0.38 + 0.45 * sin(a + s * 2.5) + 0.3 * bend;
    }
    depth = z;
    float perspective = 1.0 - z * (landscape ? 0.012 : 0.22);
    gl_Position = vec4(x, y, -z * 0.4, perspective);
  }`;

const fragment = `#version 300 es
  precision highp float;
  in vec3 thread;
  in float depth, light, usage;
  uniform float time, reveal, density;
  uniform bool landscape;
  out vec4 color;

  // Use screen derivatives to soften the lines as the surface turns edge on.
  float ruled(float p, float weight) {
    float pixel = max(fwidth(p), 0.001);
    float distanceToLine = abs(fract(p + 0.5) - 0.5);
    return (1.0 - smoothstep(0.0, pixel * weight, distanceToLine))
      * (1.0 - smoothstep(0.5, 1.8, pixel));
  }

  void main() {
    float u = thread.x, s = thread.y, layer = thread.z;
    float warp = s * (landscape ? 21.0 : 38.0) * density;
    float crossing = u * (landscape ? 105.0 : 210.0) * density;
    float strands = ruled(warp, 1.1);
    float weft = ruled(crossing, 0.78);
    float beads = ruled(warp / 3.0, 2.5) * ruled(crossing * 0.38 - time * 0.9, 2.5);
    float shimmer = pow(0.5 + 0.5*cos(31.0*u - 2.7*time + 1.2*s), 12.0);
    float glow = clamp(0.26 + 0.47*light + 0.45*depth + 0.32*shimmer, 0.0, 1.0);
    vec3 teal = mix(vec3(0.015,0.16,0.33), vec3(0.0,0.81,0.77), glow);
    vec3 copper = mix(vec3(0.71,0.21,0.07), vec3(1.0,0.68,0.34), glow);
    vec3 ink = mix(teal, copper, layer);
    float edge = 1.0 - smoothstep(0.76, 1.0, abs(s));
    float opacity;
    if (landscape) {
      float face = smoothstep(-0.1, 0.25, s);
      float crest = exp(-s*s*44.0);
      opacity = (0.13 + 0.56*strands + 0.08*weft + 0.5*beads + 0.43*crest)
        * (0.44 + 0.51*face + 0.34*light + 0.18*layer) * (0.13 + 0.87*usage);
      ink = mix(ink, vec3(0.95,0.98,1.0), 0.53*abs(s));
    } else {
      opacity = (0.052 + 0.65*strands + 0.09*weft + 0.87*beads)
        * (0.86 - layer * 0.21) * (0.89 + depth * 0.44) * reveal;
    }
    color = vec4(ink, clamp(opacity * edge, 0.0, 1.0));
  }`;

// Two woven sheets. Each strip shares one edge with the next row.
function surface(gl, columns) {
  const positions = [];
  const rows = 48;
  for (let layer = 0; layer < 2; layer++) {
    for (let row = 0; row < rows; row++) {
      const s = row * 2 / rows - 1;
      if (positions.length) {
        positions.push(...positions.slice(-3), 0, s, layer);
      }
      for (let i = 0; i <= columns; i++) {
        positions.push(i / columns, s, layer, i / columns, s + 2 / rows, layer);
      }
    }
  }
  return new Geometry(gl, { attributes: { position: { data: new Float32Array(positions), size: 3 } } });
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function weave(canvas, heights) {
  const renderer = new Renderer({ canvas, alpha: false, antialias: true });
  const { gl } = renderer;
  if (!(gl instanceof WebGL2RenderingContext)) return;
  const uniforms = {
    landscape: { type: 'bool', value: !!heights },
    totals: { type: 'vec2[]', value: heights || new Float32Array(72) },
    pointer: { type: 'vec2', value: [0, 0] },
    inset: { type: 'float', value: 0 },
    density: { type: 'float', value: 1 },
    reveal: { type: 'float', value: 0 },
    focus: { type: 'float', value: -1 },
    time: { type: 'float', value: 0 },
  };
  let geometry, program;
  function prepare() {
    gl.clearColor(1, 1, 1, 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    geometry = surface(gl, heights ? 350 : 192);
    program = new Program(gl, { vertex, fragment, uniforms });
  }
  prepare();
  if (!program.ready) return;
  const host = canvas.parentElement;
  const target = [0, 0];
  let visible = false;
  let frame = 0;
  let last = 0;
  let movingUntil = 0;
  let elapsed = 0;

  function draw(now) {
    frame = 0;
    if (!visible || document.hidden || gl.isContextLost()) return;
    if (now - last < 15) return requestDraw();
    const dt = Math.min(0.15, (now - last) / 1000);
    last = now;
    elapsed += dt;
    const pointer = uniforms.pointer.value;
    for (let i = 0; i < 2; i++) pointer[i] = reduced.matches ? 0 : target[i] + (pointer[i] - target[i]) * Math.exp(-7 * dt);
    uniforms.time.value = reduced.matches ? 0 : elapsed;
    uniforms.reveal.value = reduced.matches ? 1 : Math.min(1, elapsed / (heights ? 1.25 : 0.6));
    if (heights && uniforms.reveal.value === 1) host.classList.add('is-ready');
    renderer.render({ geometry, program, primitiveType: gl.TRIANGLE_STRIP });
    if (!reduced.matches && (elapsed < 4.5 || now < movingUntil)) requestDraw();
  }
  function requestDraw() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    const pixelRatio = Math.min(2, Math.max(1.5, devicePixelRatio), 3200 / width);
    renderer.setSize({ width, height, pixelRatio });
    uniforms.density.value = Math.min(1, Math.max(0.56, width / (heights ? 740 : 980)));
    if (heights) uniforms.inset.value = host.querySelector('.week-track').offsetLeft / width;
    requestDraw();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    requestDraw();
  });
  observer.observe(host);
  new ResizeObserver(resize).observe(host);
  document.addEventListener('visibilitychange', requestDraw);
  reduced.addEventListener('change', requestDraw);
  canvas.addEventListener('webglcontextlost', event => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { prepare(); resize(); });
  const move = (x, y) => {
    if (reduced.matches) return;
    target[0] = x;
    target[1] = y;
    movingUntil = performance.now() + 900;
    requestDraw();
  };
  const region = heights ? host : document.querySelector('.header');
  region.addEventListener('pointermove', event => {
    const box = host.getBoundingClientRect();
    move((event.clientX - box.left) * 2 / box.width - 1, 1 - (event.clientY - box.top) * 2 / box.height);
  });
  region.addEventListener('pointerleave', () => move(0, 0));
  return index => {
    uniforms.focus.value = index;
    requestDraw();
  };
}

export function startField({ section, days, reports, lastDay }) {
  const header = document.querySelector('.profile-field canvas');
  if (header) weave(header);
  const panel = section.querySelector('.token-landscape');
  const weeks = Array.from({ length: days.length / 7 }, (_, i) => {
    const dates = days.slice(i * 7, i * 7 + 7).filter(day => day <= lastDay);
    return ['codex', 'claude'].map(provider => dates.reduce((sum, day) =>
      sum + (reports[provider][day.toISOString().slice(0, 10)] || 0), 0));
  });
  const peak = Math.max(...weeks.flat());
  if (!peak) return;
  // Both ridges use the same square root scale as the daily calendars.
  const heights = weeks.flat().map(count => Math.sqrt(count / peak));
  const setFocus = weave(panel.querySelector('canvas'), heights);
  if (!setFocus) return;
  const slider = panel.querySelector('input');
  const play = panel.querySelector('button');
  const date = panel.querySelector('.week-date');
  const amounts = panel.querySelectorAll('.week-value b');
  const short = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
  const month = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
  const period = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const whole = new Intl.NumberFormat('en-US');
  const grids = section.querySelectorAll('.token-grid');
  const lastWeek = weeks.length - 1;
  let current = -1;
  let timer;
  let paused = false;

  function selectWeek(index, source) {
    if (index === current) return;
    for (const grid of grids) {
      for (let d = 0; d < 7; d++) {
        grid.children[current * 7 + d]?.classList.remove('in-week');
        grid.children[index * 7 + d]?.classList.add('in-week');
      }
      const scroll = grid.parentElement;
      if (grid === source || scroll.scrollWidth <= scroll.clientWidth) continue;
      const cell = grid.children[index * 7].getBoundingClientRect();
      const box = scroll.getBoundingClientRect();
      if (cell.left < box.left || cell.right > box.right) {
        scroll.scrollLeft += cell.left - box.left - box.width / 2;
      }
    }
    current = index;
    slider.value = index;
    const end = index === lastWeek ? lastDay : days[index * 7 + 6];
    date.textContent = period.formatRange(days[index * 7], end);
    const [codex, claude] = weeks[index];
    slider.setAttribute('aria-valuetext', date.textContent + ', ChatGPT ' + whole.format(codex) + ', Claude ' + whole.format(claude) + ' tokens');
    amounts.forEach((amount, i) => {
      const count = weeks[index][i];
      amount.textContent = count ? short.format(count) : '—';
      amount.title = count ? whole.format(count) + ' tokens' : 'No recorded usage';
    });
    panel.style.setProperty('--week', (index / lastWeek * 100) + '%');
    // The front of each ridge at s = 0, mapped to the height of the track.
    panel.style.setProperty('--codex-height', (25.5 + 68 * heights[2 * index]) + '%');
    panel.style.setProperty('--claude-height', (15 + 68 * heights[2 * index + 1]) + '%');
    setFocus(index);
  }

  for (let w = 0; w <= lastWeek; w++) {
    if (w && days[w * 7].getUTCMonth() === days[(w-1) * 7].getUTCMonth()) continue;
    const label = document.createElement('span');
    label.textContent = month.format(days[w * 7]);
    label.style.left = (w / lastWeek * 100) + '%';
    panel.querySelector('.week-months').append(label);
  }

  function stop(pause = false) {
    clearInterval(timer);
    timer = undefined;
    paused = pause;
    play.classList.remove('is-playing');
    play.setAttribute('aria-label', 'Play weekly activity');
  }
  play.addEventListener('click', () => {
    if (timer) return stop(true);
    play.classList.add('is-playing');
    play.setAttribute('aria-label', 'Pause weekly activity');
    if (!paused || current === lastWeek) selectWeek(0);
    timer = setInterval(() => {
      selectWeek(current + 1);
      if (current === lastWeek) stop();
    }, 480);
  });
  slider.addEventListener('input', () => { stop(); selectWeek(slider.valueAsNumber); });
  slider.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || event.buttons || timer) return;
    const box = slider.getBoundingClientRect();
    const index = Math.round((event.clientX - box.left) / box.width * lastWeek);
    selectWeek(Math.min(lastWeek, Math.max(0, index)));
  });
  for (const grid of grids) {
    const selectDay = event => {
      if (event.target.tagName !== 'BUTTON') return;
      stop();
      selectWeek(Math.floor(Array.prototype.indexOf.call(grid.children, event.target) / 7), grid);
    };
    grid.addEventListener('pointerover', selectDay);
    grid.addEventListener('focusin', selectDay);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) stop(); }).observe(panel);
  selectWeek(weeks.findIndex(week => week.includes(peak)));
  panel.hidden = false;
}
