/* ============================================================
   Scroll-driven WebGL scene (Three.js).
   One particle system, five formations blended on the GPU:
   agent graph -> neural layers -> Pass@5 matrix -> data flow -> embedding space.
   Build: npx esbuild src/scene.js --bundle --minify --format=iife --outfile=assets/js/scene.min.js
   ============================================================ */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Points, LineSegments, BufferGeometry,
  BufferAttribute, ShaderMaterial, LineBasicMaterial, AdditiveBlending, Color,
} from "three";

const STAGES = 5;
const TAU = Math.PI * 2;

function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function build(count) {
  const R = rng(11);
  const gauss = () => (R() + R() + R() + R() - 2) / 2;
  const inSphere = (r) => {
    const u = R() * 2 - 1, th = R() * TAU, s = Math.sqrt(1 - u * u), k = r * Math.cbrt(R());
    return [k * s * Math.cos(th), k * s * Math.sin(th), k * u];
  };
  const pos = Array.from({ length: STAGES }, () => new Float32Array(count * 3));
  const dirA = new Float32Array(count * 3);   // flow direction in the agent graph
  const dirB = new Float32Array(count * 3);   // flow direction in the neural layers
  const color = new Float32Array(count * 3);
  const colorC = new Float32Array(count * 3); // colours used by the Pass@5 matrix
  const size = new Float32Array(count);
  const seed = new Float32Array(count);

  const bone = [0.93, 0.91, 0.87], amber = [0.95, 0.71, 0.36], blue = [0.48, 0.62, 0.95];
  const pass = [0.39, 0.85, 0.65], fail = [0.93, 0.46, 0.44], dim = [0.35, 0.42, 0.58];
  const put = (arr, i, v) => { arr[i * 3] = v[0]; arr[i * 3 + 1] = v[1]; arr[i * 3 + 2] = v[2]; };

  /* ---- A: agent graph (supervisor + six specialists) ---- */
  const workers = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.35;
    workers.push([Math.cos(a) * 2.15, Math.sin(a) * 1.7, Math.sin(a * 2.0 + 1.0) * 0.9]);
  }
  const edgesA = workers.map((w) => [[0, 0, 0], w]);
  for (let k = 0; k < 6; k++) edgesA.push([workers[k], workers[(k + 1) % 6]]);

  /* ---- B: neural layers ---- */
  const layerSizes = [4, 6, 7, 6, 3];
  const layers = layerSizes.map((n, li) => {
    const x = (li - 2) * 1.3;
    return Array.from({ length: n }, (_, j) => [x, (j - (n - 1) / 2) * 0.72, 0]);
  });
  const edgesB = [];
  for (let li = 0; li < layers.length - 1; li++)
    layers[li].forEach((a) => layers[li + 1].forEach((b) => { if (R() < 0.34) edgesB.push([a, b]); }));
  const nodesB = layers.flat();

  /* ---- C: Pass@5 matrix, six tasks by five attempts ---- */
  const outcome = [];
  const chance = [0.8, 0.5, 0.35, 0.65, 0.2, 0.05];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) outcome.push(R() < chance[r]);

  for (let i = 0; i < count; i++) {
    const f = i / count;
    seed[i] = R();
    let s = 1, col = bone;

    // A
    if (f < 0.16) {                                   // supervisor core
      put(pos[0], i, inSphere(0.5)); col = amber; s = 1.25;
    } else if (f < 0.46) {                            // specialists
      const w = workers[i % 6], p = inSphere(0.3);
      put(pos[0], i, [w[0] + p[0], w[1] + p[1], w[2] + p[2]]); col = i % 5 === 0 ? amber : bone;
    } else if (f < 0.8) {                             // messages travelling along edges
      const e = edgesA[i % edgesA.length], a = e[0], b = e[1];
      put(pos[0], i, [(a[0] + b[0]) / 2 + gauss() * 0.02, (a[1] + b[1]) / 2 + gauss() * 0.02, (a[2] + b[2]) / 2 + gauss() * 0.02]);
      put(dirA, i, [b[0] - a[0], b[1] - a[1], b[2] - a[2]]); col = i % 3 === 0 ? amber : blue; s = 0.8;
    } else {                                          // ambient depth
      const p = inSphere(4.6); put(pos[0], i, [p[0] * 1.5, p[1], p[2] - 1.5]); col = dim; s = 0.6;
    }

    // B
    if (f < 0.5) {
      const n = nodesB[i % nodesB.length], p = inSphere(0.15);
      put(pos[1], i, [n[0] + p[0], n[1] + p[1], n[2] + p[2]]);
    } else if (f < 0.86) {
      const e = edgesB[i % edgesB.length], a = e[0], b = e[1];
      put(pos[1], i, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, gauss() * 0.02]);
      put(dirB, i, [b[0] - a[0], b[1] - a[1], 0]);
    } else {
      const p = inSphere(4.6); put(pos[1], i, [p[0] * 1.5, p[1], p[2] - 1.5]);
    }

    // C
    if (f < 0.88) {
      const cell = i % 30, r = Math.floor(cell / 5), c = cell % 5, ok = outcome[cell];
      const cx = (c - 2) * 0.95, cy = (2.5 - r) * 0.62;
      let dx, dy;
      if (ok) { dx = (R() - 0.5) * 0.72; dy = (R() - 0.5) * 0.4; }
      else {                                          // failed attempts are outlines only
        const t = R() * 4, e = Math.floor(t), u = t - e - 0.5;
        dx = e % 2 === 0 ? u * 0.72 : (e === 1 ? 0.36 : -0.36);
        dy = e % 2 === 0 ? (e === 0 ? 0.2 : -0.2) : u * 0.4;
      }
      put(pos[2], i, [cx + dx, cy + dy, gauss() * 0.015]);
      put(colorC, i, ok ? pass : fail);
    } else {
      const p = inSphere(4.6); put(pos[2], i, [p[0] * 1.5, p[1], p[2] - 1.5]); put(colorC, i, dim);
    }

    // D: data flow, a double helix with rungs
    {
      const t = R(), y = (t - 0.5) * 9, a = t * TAU * 3.2;
      const strand = i % 5;
      if (strand < 2) {
        const ph = strand === 0 ? 0 : Math.PI;
        put(pos[3], i, [Math.cos(a + ph) * 0.85 + gauss() * 0.03, y, Math.sin(a + ph) * 0.85 + gauss() * 0.03]);
      } else if (strand < 4) {
        const step = Math.round(t * 46) / 46, ys = (step - 0.5) * 9, as = step * TAU * 3.2, u = R() * 2 - 1;
        put(pos[3], i, [Math.cos(as) * 0.85 * u, ys, Math.sin(as) * 0.85 * u]);
      } else {
        const p = inSphere(4.2); put(pos[3], i, [p[0], p[1] * 1.4, p[2] - 1.5]);
      }
    }

    // E: embedding space, a sphere of clustered points
    {
      const u = 1 - 2 * ((i + 0.5) / count), th = i * 2.399963, sn = Math.sqrt(1 - u * u);
      const rr = 1.9 + (i % 7 === 0 ? gauss() * 0.5 : gauss() * 0.03);
      put(pos[4], i, [rr * sn * Math.cos(th), rr * u, rr * sn * Math.sin(th)]);
    }

    put(color, i, col);
    size[i] = s * (0.7 + R() * 0.6);
  }

  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos[0], 3));
  for (let k = 1; k < STAGES; k++) g.setAttribute("p" + k, new BufferAttribute(pos[k], 3));
  g.setAttribute("dirA", new BufferAttribute(dirA, 3));
  g.setAttribute("dirB", new BufferAttribute(dirB, 3));
  g.setAttribute("color", new BufferAttribute(color, 3));
  g.setAttribute("colorC", new BufferAttribute(colorC, 3));
  g.setAttribute("aSize", new BufferAttribute(size, 1));
  g.setAttribute("aSeed", new BufferAttribute(seed, 1));

  const linePos = new Float32Array(edgesA.length * 6);
  edgesA.forEach((e, k) => { linePos.set(e[0], k * 6); linePos.set(e[1], k * 6 + 3); });
  const lines = new BufferGeometry();
  lines.setAttribute("position", new BufferAttribute(linePos, 3));
  const linePosB = new Float32Array(edgesB.length * 6);
  edgesB.forEach((e, k) => { linePosB.set(e[0], k * 6); linePosB.set(e[1], k * 6 + 3); });
  const linesB = new BufferGeometry();
  linesB.setAttribute("position", new BufferAttribute(linePosB, 3));
  // outlines of the 30 matrix cells
  const cellPos = [];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) {
    const x = (c - 2) * 0.95, y = (2.5 - r) * 0.62, w = 0.4, h = 0.24;
    cellPos.push(x - w, y - h, 0, x + w, y - h, 0, x + w, y - h, 0, x + w, y + h, 0, x + w, y + h, 0, x - w, y + h, 0, x - w, y + h, 0, x - w, y - h, 0);
  }
  const linesC = new BufferGeometry();
  linesC.setAttribute("position", new BufferAttribute(new Float32Array(cellPos), 3));
  return { points: g, lines, linesB, linesC };
}

const VERT = `
attribute vec3 p1; attribute vec3 p2; attribute vec3 p3; attribute vec3 p4;
attribute vec3 dirA; attribute vec3 dirB; attribute vec3 color; attribute vec3 colorC;
attribute float aSize; attribute float aSeed;
uniform float uW[5]; uniform float uTime; uniform float uSize; uniform float uScatter; uniform float uPulse;
varying vec3 vColor; varying float vFade;
void main() {
  float fa = fract(uTime * 0.11 + aSeed) - 0.5;
  float fb = fract(uTime * 0.16 + aSeed) - 0.5;
  vec3 a = position + dirA * fa;
  vec3 b = p1 + dirB * fb;
  vec3 d = p3; d.y = mod(d.y + uTime * 0.25 + 4.5, 9.0) - 4.5;
  vec3 p = a * uW[0] + b * uW[1] + p2 * uW[2] + d * uW[3] + p4 * uW[4];
  // particles loosen while travelling between formations
  float n = aSeed * 6.2831;
  p += vec3(sin(n * 3.0 + uTime * 0.6), cos(n * 5.0 + uTime * 0.5), sin(n * 7.0)) * (0.035 + uScatter * 0.55);
  vColor = mix(color, colorC, uW[2]);
  float pulse = 0.75 + 0.25 * sin(uTime * 1.6 + aSeed * 40.0);
  // a signal sent by the visitor: a shell that expands outward from the centre
  float ring = exp(-pow((length(p) - uPulse * 5.0) * 2.4, 2.0)) * (1.0 - uPulse) * step(0.001, uPulse);
  p += normalize(p + 0.0001) * ring * 0.22;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vFade = smoothstep(16.0, 6.0, -mv.z) * pulse * (1.0 + ring * 2.5);
  gl_PointSize = aSize * uSize * (9.0 / -mv.z) * (1.0 + ring * 1.6);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = `
precision mediump float;
uniform float uAlpha;
varying vec3 vColor; varying float vFade;
void main() {
  float r = length(gl_PointCoord - 0.5);
  float core = smoothstep(0.5, 0.08, r);
  gl_FragColor = vec4(vColor, core * core * vFade * uAlpha);
}`;

export function initScene(canvas, opts) {
  const mobile = opts.mobile;
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "high-performance" });
  } catch (e) { return null; }
  const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 60);
  camera.position.z = 9;
  const group = new Group();
  scene.add(group);

  const geo = build(mobile ? 2200 : 5200);
  const uniforms = {
    uW: { value: [1, 0, 0, 0, 0] }, uTime: { value: 0 }, uSize: { value: 5.2 * dpr },
    uAlpha: { value: 0 }, uScatter: { value: 0 }, uPulse: { value: 0 },
  };
  const points = new Points(geo.points, new ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
  }));
  points.frustumCulled = false;
  const lineMat = new LineBasicMaterial({ color: new Color(0xf2b55c), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
  const lines = new LineSegments(geo.lines, lineMat);
  const lineMatB = new LineBasicMaterial({ color: new Color(0x7b9ef2), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
  const lineMatC = new LineBasicMaterial({ color: new Color(0xece8df), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
  const linesB = new LineSegments(geo.linesB, lineMatB), linesC = new LineSegments(geo.linesC, lineMatC);
  group.add(lines, linesB, linesC, points);

  let w = 0, h = 0, viewH = 0, viewW = 0;
  function resize() {
    w = window.innerWidth; h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    viewH = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
    viewW = viewH * camera.aspect;
  }
  resize();
  window.addEventListener("resize", resize);

  // state the page drives: stage (0..4), where the formation sits, how visible it is
  const target = { stage: 0, x: 0, y: 0, scale: 1, alpha: 1, tilt: 0 };
  const cur = { stage: 0, x: 0, y: 0, scale: 1, alpha: 0, tilt: 0 };
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const user = { rot: 0, vel: 0, held: false, pulse: 0 };   // drag-to-turn and tap-to-pulse
  if (!mobile) window.addEventListener("pointermove", (e) => {
    mouse.x = e.clientX / w - 0.5; mouse.y = e.clientY / h - 0.5;
  }, { passive: true });

  let running = true, last = performance.now(), time = 0, raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
    const k = 1 - Math.pow(0.0025, dt);          // frame-rate independent easing
    const prev = cur.stage;
    const kPos = 1 - Math.pow(1e-7, dt);          // position tracks the page closely so the graph stays on its anchor
    for (const key in cur) cur[key] += (target[key] - cur[key]) * (key === 'x' || key === 'y' ? kPos : k);
    const speed = Math.min(1, Math.abs(cur.stage - prev) / Math.max(dt, 0.001) * 0.55);
    uniforms.uScatter.value += (speed - uniforms.uScatter.value) * 0.12;

    const wts = uniforms.uW.value;
    for (let i = 0; i < STAGES; i++) wts[i] = Math.max(0, 1 - Math.abs(cur.stage - i));
    uniforms.uTime.value = time;
    if (user.pulse > 0) { user.pulse += dt / 1.5; if (user.pulse >= 1) user.pulse = 0; }
    uniforms.uPulse.value = user.pulse;
    if (!user.held) { user.rot += user.vel * dt; user.vel *= Math.pow(0.05, dt); user.rot *= Math.pow(0.35, dt); }
    uniforms.uAlpha.value = cur.alpha;
    lineMat.opacity = wts[0] * 0.22 * cur.alpha;
    const solid = (v) => Math.max(0, v * 2 - 1);   // lines appear only once a formation has mostly settled
    lineMatB.opacity = solid(wts[1]) * 0.55 * cur.alpha; lineMatC.opacity = solid(wts[2]) * 0.5 * cur.alpha;
    linesB.visible = lineMatB.opacity > 0.002; linesC.visible = lineMatC.opacity > 0.002; lines.visible = lineMat.opacity > 0.002;

    mouse.sx += (mouse.x - mouse.sx) * 0.05; mouse.sy += (mouse.y - mouse.sy) * 0.05;
    group.position.set(cur.x * viewW * 0.5, cur.y * viewH * 0.5, 0);
    group.scale.setScalar((cur.scale * viewH) / 5.4);   // scale = formation height as a share of the viewport
    const spin = wts[0] * 0.12 + wts[3] * 0.5 + wts[4] * 0.22;
    group.rotation.y += dt * spin;
    // formations that must be read face-on (layers, matrix) settle to a fixed angle
    const settle = wts[1] + wts[2];
    if (settle > 0.02) group.rotation.y += (Math.round(group.rotation.y / TAU) * TAU - group.rotation.y) * settle * 0.09;
    group.rotation.x = cur.tilt + mouse.sy * 0.25;
    group.rotation.z = -mouse.sx * 0.06;
    points.rotation.y = lines.rotation.y = linesB.rotation.y = linesC.rotation.y = mouse.sx * 0.5 + user.rot;
    if (cur.alpha < 0.012 && target.alpha < 0.012) return;   // nothing visible: skip the draw
    renderer.render(scene, camera);
  }
  function start() { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { running = false; cancelAnimationFrame(raf); }
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  raf = requestAnimationFrame(frame);

  return {
    target, start, stop,
    pulse() { user.pulse = 0.0001; },
    hold(on) { user.held = on; if (on) user.vel = 0; },
    drag(dx) { const d = (dx / Math.max(1, w)) * 5; user.rot += d; user.vel = d * 40; },
  };
}

window.PortfolioScene = { initScene };
