'use strict';
/*
 * The opening globe. Visitors can drag it, click it, pick a skill on it, or turn it into
 * scattered records, a clean table and a bar chart (progress 0, 1, 2 and 3).
 * Without WebGL2 the page shows sphere.svg and the skills as a plain row of buttons.
 */
(() => {
  const canvas = document.getElementById('stage'), orb = document.getElementById('orb');
  const nodes = [...document.querySelectorAll('.knob')], modes = [...document.querySelectorAll('.modes button')];
  const infoName = document.getElementById('infoname'), infoText = document.getElementById('infotext'), tip = document.getElementById('tip');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ---------- skills and modes ---------- */
  const TIPS = ['Drag to spin it. Click it. Pick a skill.', 'Raw records, with errors in orange. Move the mouse through them.', 'Every record in its place, errors corrected.', 'The same records as a chart. An illustration, not real figures.'];
  let mode = 0, aim = null, lean = 0.15;
  const setMode = (m) => {
    mode = m;
    modes.forEach((b, i) => b.setAttribute('aria-pressed', i === m));
    tip.textContent = TIPS[m];
    orb.classList.toggle('off', m > 0);
    nodes.forEach((n) => { n.tabIndex = m > 0 ? -1 : 0; });
  };
  modes.forEach((b, i) => b.addEventListener('click', () => setMode(i)));
  const spots = nodes.map((node, i) => {
    const a = (i / nodes.length) * Math.PI * 2, y = [0.12, 0.62, -0.5, 0.3, -0.62, 0.55, -0.2][i % 7], r = Math.sqrt(1 - y * y);
    return { node, x: Math.sin(a) * r, y, z: Math.cos(a) * r };
  });
  const choose = (spot, turn = true) => {
    nodes.forEach((n) => n.setAttribute('aria-pressed', n === spot.node));
    infoName.textContent = spot.node.textContent;
    infoText.textContent = spot.node.dataset.text;
    if (turn) { aim = Math.atan2(-spot.x, spot.z); lean = Math.asin(spot.y) * 0.75; }
  };
  spots.forEach((s) => s.node.addEventListener('click', () => choose(s)));
  choose(spots[0], false);

  if (!gl) { document.documentElement.classList.add('no-gl'); return; }

  /* ---------- geometry ---------- */
  const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  const mesh = [];
  {
    const g = (1 + Math.sqrt(5)) / 2, F = 3;
    const V = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(unit);
    const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1.06;
    const add = (tri) => {
      const mid = [0, 1, 2].map((k) => (tri[0][k] + tri[1][k] + tri[2][k]) / 3), s = rnd();
      tri.forEach((p, i) => mesh.push(...p, ...mid, i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0, s));
    };
    for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) {
      if (!near(V[a], V[b]) || !near(V[b], V[c]) || !near(V[a], V[c])) continue;
      const P = (i, k) => unit([0, 1, 2].map((t) => (V[a][t] * (F - i - k) + V[b][t] * i + V[c][t] * k) / F));
      for (let i = 0; i < F; i++) for (let k = 0; k < F - i; k++) {
        add([P(i, k), P(i + 1, k), P(i, k + 1)]);
        if (i + k < F - 1) add([P(i + 1, k), P(i + 1, k + 1), P(i, k + 1)]);
      }
    }
  }

  const COLS = 72, ROWS = 50, N = COLS * ROWS, dots = [];
  {
    // Bar heights are decorative: they show the idea of a report, not real figures.
    const shape = [14, 19, 16, 24, 21, 29, 26, 33, 31, 40, 44, 63], WIDE = 10, slots = [];
    const sum = shape.reduce((a, b) => a + b, 0);
    shape.forEach((h, bar) => {
      for (let r = 0; r < h; r++) for (let c = 0; c < WIDE; c++) slots.push([-1.34 + bar * 0.232 + c * 0.0185, -0.82 + r * 0.0265, bar === shape.length - 1 ? 1 : 0]);
    });
    if (sum * WIDE !== N) console.warn('Chart slots', slots.length, 'of', N);
    for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
    for (let i = 0; i < N; i++) {
      const z = rnd() * 2 - 1, t = rnd() * Math.PI * 2, q = Math.sqrt(1 - z * z), R = 1.02 + rnd() ** 3 * 0.5;
      const col = i % COLS, row = Math.floor(i / COLS), slot = slots[i % slots.length];
      dots.push(
        q * Math.cos(t) * R, q * Math.sin(t) * R, z * R,
        (rnd() - 0.5) * 2.9, (rnd() - 0.5) * 2.3, (rnd() - 0.5) * 2,
        -1.34 + col * 0.0325 + Math.floor(col / 12) * 0.07, 0.86 - row * 0.032 - Math.floor(row / 5) * 0.018,
        slot[0], slot[1],
        rnd(), rnd() < 0.05 ? 1 : 0, slot[2],
      );
    }
  }

  /* ---------- shaders ---------- */
  const HEAD = `#version 300 es
precision highp float;
uniform mat3 uRot, uTilt; uniform vec2 uC, uS; uniform float uP, uT, uPx; uniform vec4 uHot, uWave; uniform vec2 uPtr;
const vec3 INK = vec3(.09,.14,.13), TEAL = vec3(.067,.392,.4), SAND = vec3(.851,.69,.549), PEACH = vec3(1.,.796,.604), MINT = vec3(.82,.91,.886);
float ease(float x) { x = clamp(x, 0., 1.); return x * x * (3. - 2. * x); }
`;
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, HEAD + src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (const n of ['uRot', 'uTilt', 'uC', 'uS', 'uP', 'uT', 'uPx', 'uHot', 'uWave', 'uPtr']) u[n] = gl.getUniformLocation(p, n);
    return { p, u };
  };
  const buffer = (prog, data, layout) => {
    const vao = gl.createVertexArray(), stride = layout.reduce((a, [, n]) => a + n, 0) * 4;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    let off = 0;
    for (const [name, n] of layout) {
      const loc = gl.getAttribLocation(prog.p, name);
      if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off); }
      off += n * 4;
    }
    return vao;
  };

  let beam, globe, points, vBeam, vGlobe, vPoints;
  const build = () => {
    beam = program(`in vec2 aPos; out vec2 v; void main() { v = aPos * 3.4; gl_Position = vec4(uC + v * uS, 0., 1.); }`,
      `in vec2 v; out vec4 o;
      float ray(float a, float w) { vec2 d = vec2(cos(a), sin(a)); float side = abs(v.x * d.y - v.y * d.x); return exp(-side * w) ; }
      void main() {
        float r = length(v), a = uT * .05;
        float b = ray(a + .35, 26.) + ray(a + 1.4, 34.) * .8 + ray(a + 2.45, 22.) * .7;
        float fall = exp(-max(r - .7, 0.) * 1.15) * smoothstep(3.4, 2., r);
        float glow = exp(-abs(r - .95) * 3.2) * .3;
        float k = (b * .5 * fall + glow) * smoothstep(.9, 1., r) * (1. - ease(uP * 1.4));
        o = vec4(mix(vec3(.12,.62,.6), MINT, b * .3) * k, k * .25);
      }`);
    globe = program(`in vec3 aPos, aMid, aBary; in float aSeed; out vec3 vB; out vec3 vN; out float vE, vS, vHot;
      void main() {
        float e = ease(uP * 1.6 - aSeed * .6);
        vB = aBary; vN = uRot * normalize(aMid);
        float ring = uWave.w > 0. ? exp(-pow((acos(clamp(dot(vN, uWave.xyz), -1., 1.)) - uWave.w * 2.6) * 4.5, 2.)) * exp(-uWave.w * 1.1) : 0.;
        vHot = uHot.w * smoothstep(.62, .05, distance(vN, uHot.xyz)) + ring;
        vec3 q = uRot * (aMid * (1. + e * (.7 + aSeed * 1.5) + vHot * .16) + (aPos - aMid) * (1. - e)); vE = e; vS = aSeed;
        gl_Position = vec4(uC + q.xy * (4. / (4. - min(q.z, 2.4))) * uS, 0., 1.);
      }`,
      `in vec3 vB; in vec3 vN; in float vE, vS, vHot; out vec4 o;
      void main() {
        float lit = dot(normalize(vN), normalize(vec3(-.75, .6, .35))) * .5 + .5, rim = 1. - abs(vN.z);
        vec3 c = mix(INK, TEAL, smoothstep(.1, .5, lit));
        c = mix(c, TEAL * 1.7, smoothstep(.45, .72, lit));
        c = mix(c, SAND, smoothstep(.74, .86, lit)); c = mix(c, PEACH, smoothstep(.86, .97, lit));
        float spark = pow(.5 + .5 * sin(uT * .8 + vS * 60.), 10.);
        c += spark * mix(TEAL, PEACH, lit) * .55;
        vec3 w = fwidth(vB), d = vB / w; float line = 1. - smoothstep(.5, 1.7, min(d.x, min(d.y, d.z)));
        c = mix(c, PEACH, clamp(vHot, 0., 1.) * .85);
        float open = smoothstep(0., .6, rim);
        float a = vN.z > 0. ? mix(.62, .92, open) + vHot * .2 : .25; a = min(a, .97);
        float la = line * (vN.z > 0. ? mix(.5, .9, open) : .12);
        vec3 col = mix(c * a, mix(PEACH, MINT, step(lit, .45) * .6), la); a = max(a, la);
        float k = 1. - vE; o = vec4(col * k, a * k);
      }`);
    points = program(`in vec3 aA, aB; in vec2 aC, aD; in vec3 aK; out vec4 vCol;
      void main() {
        float s = aK.x, odd = aK.y;
        float e0 = ease(uP * 1.5 - s * .5), e1 = ease((uP - 1.) * 1.5 - s * .5), e2 = ease((uP - 2.) * 1.5 - s * .5);
        vec3 drift = vec3(sin(uT * .5 + s * 40.), cos(uT * .43 + s * 70.), sin(uT * .37 + s * 20.)) * .07;
        vec3 flat3 = mix(vec3(aC, 0.), vec3(aD, 0.), e2);
        float fix = ease((uP - 1.75) * 5.);
        flat3.xy += odd * (1. - fix) * vec2(sin(s * 90.), cos(s * 50.)) * .06;
        vec3 q = mix(mix(uRot * aA, uTilt * aB + drift, e0), uTilt * flat3, e1);
        q.z += sin(e1 * 3.1416) * (s - .5) * 1.2 + sin(e2 * 3.1416) * (s - .5) * 1.2;
        float k = 4. / (4. - min(q.z, 2.4));
        vec2 at = q.xy * k, away = at - uPtr; float near = length(away);
        at += away / max(near, .001) * pow(max(0., 1. - near / .42), 2.) * .2 * e0; // the pointer pushes records aside
        gl_Position = vec4(uC + at * uS, 0., 1.);
        gl_PointSize = uPx * k * (mix(.65, 1., e0) + odd * .7 * (1. - fix) * e0);
        vec3 c = mix(mix(TEAL * 2., MINT, s), PEACH, odd * (1. - fix));
        c = mix(c, mix(mix(TEAL * 1.75, MINT, s * .35), PEACH, aK.z), e2);
        float clear = smoothstep(.9, 1.05, length((uRot * aA).xy)); // only around the edge of the globe
        vCol = vec4(c, mix((.28 + .4 * s) * clear, .92, e0));
      }`,
      `in vec4 vCol; out vec4 o; void main() { float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .36, d) * vCol.a; o = vec4(vCol.rgb * a, a); }`);
    vBeam = buffer(beam, [-1, -1, 1, -1, -1, 1, 1, 1], [['aPos', 2]]);
    vGlobe = buffer(globe, mesh, [['aPos', 3], ['aMid', 3], ['aBary', 3], ['aSeed', 1]]);
    vPoints = buffer(points, dots, [['aA', 3], ['aB', 3], ['aC', 2], ['aD', 2], ['aK', 3]]);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
  try { build(); } catch (error) {
    console.error('Scene:', error);
    document.documentElement.classList.add('no-gl');
    return;
  }

  /* ---------- frame ---------- */
  const rot = (x, y) => { // column-major, y turn then x tilt
    const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y);
    return [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
  };
  const ptr = { x: 9, y: 9, over: 0, heat: 0 }, wave = { x: 0, y: 0, z: 1, t: 0 };
  let cx = 0, cy = 0, R = 1, drag = null, speed = 0.14, tilt = 0.3;
  const place = (e) => {
    const b = orb.getBoundingClientRect();
    ptr.x = (e.clientX - b.left - b.width / 2) / R; ptr.y = -(e.clientY - b.top - b.height / 2) / R;
    ptr.over = Math.hypot(ptr.x, ptr.y) < 1.02 ? 1 : 0;
  };
  const onBall = () => { const d = Math.min(0.999, Math.hypot(ptr.x, ptr.y)), z = Math.sqrt(1 - d * d); return [ptr.x, ptr.y, z]; };
  const hero = canvas.closest('.hero');
  hero.addEventListener('pointermove', (e) => {
    place(e);
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY; drag.far += Math.abs(dx) + Math.abs(dy);
    aim = null; spin += dx / R; tilt = clamp(tilt + dy / R, -0.9, 0.9); speed = (dx / R) * 40;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { ptr.x = ptr.y = 9; ptr.over = 0; });
  orb.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.knob') || e.button) return;
    place(e); drag = { x: e.clientX, y: e.clientY, far: 0 }; orb.setPointerCapture(e.pointerId); orb.classList.add('held');
  });
  const drop = (e) => {
    if (!drag) return;
    if (e.type === 'pointerup' && drag.far < 6 && ptr.over) { const [x, y, z] = onBall(); Object.assign(wave, { x, y, z, t: 0.001 }); }
    drag = null; orb.classList.remove('held');
    if (e.pointerType !== 'mouse') { ptr.x = ptr.y = 9; ptr.over = 0; }
  };
  orb.addEventListener('pointerup', drop);
  orb.addEventListener('pointercancel', drop);

  let raf = 0, visible = true, born = 0, last = 0, p = calm ? 0 : 1, spin = 0.25, quality = 1, slow = 0;
  const render = (now) => {
    raf = 0;
    born ||= now;
    const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
    // Render fewer pixels if this device cannot hold about 40 frames a second.
    slow = dt > 0.025 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 45 && quality > 0.5) { quality -= 0.25; slow = 0; }
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 1.75) * quality;
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }

    // The globe assembles from scattered points on load, then moves to the chosen mode.
    const intro = calm ? 0 : 1 - smooth(100, 1500, now - born);
    if (calm) p = mode; else if (intro > 0 && mode === 0) p = intro;
    else p += clamp(mode - p, -dt * 1.5, dt * 1.5);

    if (!drag) {
      if (aim !== null) {
        const d = Math.atan2(Math.sin(aim - spin), Math.cos(aim - spin));
        spin += calm ? d : d * (1 - Math.exp(-dt * 6)); speed = 0;
        tilt += (lean - tilt) * (1 - Math.exp(-dt * 6));
      } else {
        const rest = calm || ptr.over ? 0 : 0.14; // it waits while the pointer is on it
        speed += (rest - speed) * (1 - Math.exp(-dt * 2.2)); spin += speed * dt;
      }
    }
    ptr.heat += ((mode === 0 ? ptr.over : 0) - ptr.heat) * (1 - Math.exp(-dt * 10));
    if (wave.t > 0) { wave.t += dt; if (wave.t > 2.4) wave.t = 0; }

    const base = canvas.getBoundingClientRect(), a = orb.getBoundingClientRect();
    cx = a.left + a.width / 2 - base.left; cy = a.top + a.height / 2 - base.top;
    R = a.width / 2.5;

    const R3 = rot(tilt, spin), T3 = rot(calm || ptr.x > 5 ? 0 : -ptr.y * 0.08, calm || ptr.x > 5 ? 0 : ptr.x * 0.1);
    const show = clamp(1 - p * 2.5);
    for (const s of spots) {
      const x = R3[0] * s.x + R3[3] * s.y + R3[6] * s.z, y = R3[1] * s.x + R3[4] * s.y + R3[7] * s.z, z = R3[2] * s.x + R3[5] * s.y + R3[8] * s.z;
      const k = (4 / (4 - z)) * 1.06 * R;
      s.node.style.transform = `translate(-50%, -50%) translate(${(x * k).toFixed(1)}px, ${(-y * k).toFixed(1)}px) scale(${(0.86 + z * 0.14).toFixed(3)})`;
      s.node.style.opacity = show * smooth(-0.3, 0.05, z);
      s.node.style.zIndex = Math.round(z * 10) + 20;
      s.node.style.pointerEvents = z < -0.2 ? 'none' : '';
    }

    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const hot = onBall(), chart = clamp(p), reach = R * (1 - chart * 0.14);
    const draw = (prog, vao, type, n) => {
      gl.useProgram(prog.p); gl.bindVertexArray(vao);
      gl.uniformMatrix3fv(prog.u.uRot, false, R3); gl.uniformMatrix3fv(prog.u.uTilt, false, T3);
      gl.uniform2f(prog.u.uC, (cx / w) * 2 - 1, 1 - (cy / h) * 2);
      gl.uniform2f(prog.u.uS, (reach / w) * 2, (reach / h) * 2);
      gl.uniform1f(prog.u.uP, p); gl.uniform1f(prog.u.uT, calm ? 2 : now / 1000);
      gl.uniform1f(prog.u.uPx, Math.max(2.2, reach * 0.0165) * dpr);
      gl.uniform4f(prog.u.uHot, ...hot, ptr.heat); gl.uniform4f(prog.u.uWave, wave.x, wave.y, wave.z, wave.t);
      gl.uniform2f(prog.u.uPtr, ptr.x * R / reach, ptr.y * R / reach);
      gl.drawArrays(type, 0, n);
    };
    if (p < 0.98) { draw(beam, vBeam, gl.TRIANGLE_STRIP, 4); draw(globe, vGlobe, gl.TRIANGLES, mesh.length / 10); }
    draw(points, vPoints, gl.POINTS, N);
    queue();
  };
  const queue = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(render); };
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; queue(); }).observe(canvas.parentElement);
  document.addEventListener('visibilitychange', queue);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); document.documentElement.classList.add('no-gl'); visible = false; });
  addEventListener('resize', queue);
  queue();
})();
