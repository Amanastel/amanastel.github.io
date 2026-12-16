/* ============================================================
   Scroll-driven WebGL scene (Three.js).
   One particle system, five formations blended on the GPU:
   agent graph -> neural layers -> Pass@5 matrix -> data flow -> embedding space.
   Build: npx esbuild src/scene.js --bundle --minify --format=iife --outfile=assets/js/scene.min.js
   ============================================================ */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Points, LineSegments, BufferGeometry,
  BufferAttribute, ShaderMaterial, LineBasicMaterial, AdditiveBlending, Color,
  Mesh, SphereGeometry, IcosahedronGeometry, EdgesGeometry, Vector3,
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


/* ============================================================
   The AI core: an original holographic visualization.
   A glowing energy core inside a wireframe lattice, dashed rings turning
   on different axes, an orbiting particle shell, and six data streams,
   one per project. It reacts to the pointer, to taps, to scrolling,
   and to the project the visitor selects.
   ============================================================ */
const GOLD = [0.96, 0.72, 0.36], BLUE = [0.42, 0.62, 1.0];

function dashedRing(radius, dashes, fill, z) {
  const pts = [], seg = 4;
  for (let d = 0; d < dashes; d++) {
    const a0 = (d / dashes) * TAU, span = (TAU / dashes) * fill;
    for (let k = 0; k < seg; k++) {
      const a = a0 + (span * k) / seg, b = a0 + (span * (k + 1)) / seg;
      pts.push(Math.cos(a) * radius, Math.sin(a) * radius, z || 0, Math.cos(b) * radius, Math.sin(b) * radius, z || 0);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pts), 3));
  return g;
}
function tickRing(radius, count, len) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU, l = i % 5 === 0 ? len * 2 : len;
    pts.push(Math.cos(a) * radius, Math.sin(a) * radius, 0, Math.cos(a) * (radius + l), Math.sin(a) * (radius + l), 0);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pts), 3));
  return g;
}

const CORE_VERT = `
varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position;
  gl_Position = projectionMatrix * mv;
}`;
const CORE_FRAG = `
precision mediump float;
uniform float uTime; uniform float uEnergy; uniform float uMix;
varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  float fres = pow(1.0 - abs(dot(vN, vV)), 2.0);
  float bands = 0.5 + 0.5 * sin(vP.y * 9.0 + uTime * 1.8 + sin(vP.x * 5.0 + uTime) * 1.4);
  vec3 gold = vec3(0.96, 0.72, 0.36), blue = vec3(0.42, 0.62, 1.0);
  vec3 col = mix(mix(gold, blue, fres), blue, uMix * 0.6);
  float a = (0.10 + fres * 0.85 + bands * 0.10 * (1.0 - fres)) * uEnergy;
  gl_FragColor = vec4(col, a);
}`;
const ORBIT_VERT = `
attribute float aSpeed; attribute float aSeed; attribute float aSize; attribute vec3 color;
uniform float uTime; uniform float uSize; uniform float uPulse; uniform float uEnergy;
varying vec3 vColor; varying float vFade;
void main() {
  float a = uTime * aSpeed + aSeed * 6.2831;
  float c = cos(a), s = sin(a);
  vec3 p = vec3(position.x * c - position.z * s, position.y + sin(uTime * 0.7 + aSeed * 30.0) * 0.06, position.x * s + position.z * c);
  float ring = exp(-pow((length(p) - uPulse * 4.2) * 2.6, 2.0)) * (1.0 - uPulse) * step(0.001, uPulse);
  p += normalize(p) * ring * 0.35;
  vColor = color;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vFade = (0.55 + 0.45 * sin(uTime * 2.0 + aSeed * 50.0)) * (1.0 + ring * 2.5) * uEnergy;
  gl_PointSize = aSize * uSize * (8.0 / -mv.z) * (1.0 + ring * 1.5);
  gl_Position = projectionMatrix * mv;
}`;
const STREAM_VERT = `
attribute float aT; attribute float aIdx; attribute float aSize;
uniform float uTime; uniform float uSize; uniform float uAct[6];
varying vec3 vColor; varying float vFade;
void main() {
  float act = uAct[int(aIdx)];
  float t = fract(aT + uTime * (0.10 + act * 0.42));
  vec3 p = position * (1.0 - t * 0.86);
  p += vec3(sin(aT * 40.0 + uTime), cos(aT * 31.0 + uTime * 0.8), sin(aT * 23.0)) * 0.03;
  vColor = mix(vec3(0.42, 0.62, 1.0), vec3(0.96, 0.72, 0.36), act);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vFade = (0.34 + act * 0.9) * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.8, t);
  gl_PointSize = aSize * uSize * (8.0 / -mv.z) * (0.8 + act * 0.9);
  gl_Position = projectionMatrix * mv;
}`;
const GLOW_FRAG = `
precision mediump float;
varying vec3 vColor; varying float vFade;
void main() {
  float r = length(gl_PointCoord - 0.5);
  float core = smoothstep(0.5, 0.05, r);
  gl_FragColor = vec4(vColor, core * core * vFade);
}`;

export function initCore(canvas, opts) {
  const mobile = opts.mobile;
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, alpha: true, antialias: !mobile, powerPreference: "high-performance" }); }
  catch (e) { return null; }
  const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr); renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(36, 1, 0.1, 50);
  camera.position.z = 9.6;
  const rig = new Group(); scene.add(rig);
  const R = rng(23);
  const add = { transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending };

  // energy core
  const coreU = { uTime: { value: 0 }, uEnergy: { value: 1 }, uMix: { value: 0 } };
  const core = new Mesh(new SphereGeometry(0.78, mobile ? 28 : 44, mobile ? 20 : 32), new ShaderMaterial({ uniforms: coreU, vertexShader: CORE_VERT, fragmentShader: CORE_FRAG, ...add }));
  const heart = new Mesh(new SphereGeometry(0.3, 20, 14), new ShaderMaterial({ uniforms: coreU, vertexShader: CORE_VERT, fragmentShader: CORE_FRAG.replace("0.10 + fres * 0.85", "0.9 + fres * 0.6"), ...add }));
  rig.add(core, heart);

  // neural lattice around the core
  const ico = new IcosahedronGeometry(1.12, 1);
  const lattice = new LineSegments(new EdgesGeometry(ico), new LineBasicMaterial({ color: new Color(0x6b9eff), opacity: 0.32, ...add }));
  const latticeDots = new Points(ico, new ShaderMaterial({
    uniforms: { uSize: { value: 3.2 * dpr } },
    vertexShader: "uniform float uSize; varying vec3 vColor; varying float vFade; void main(){ vColor=vec3(0.96,0.72,0.36); vFade=0.9; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=uSize*(8.0/-mv.z); gl_Position=projectionMatrix*mv; }",
    fragmentShader: GLOW_FRAG, ...add }));
  const latticeGroup = new Group(); latticeGroup.add(lattice, latticeDots); rig.add(latticeGroup);

  // holographic rings on different axes
  const ringDefs = [
    { g: dashedRing(1.62, 36, 0.55), c: 0xf2b55c, o: 0.75, rx: 1.25, ry: 0.0, sp: 0.32 },
    { g: dashedRing(2.02, 6, 0.72), c: 0x6b9eff, o: 0.7, rx: 0.5, ry: 0.5, sp: -0.2 },
    { g: tickRing(2.3, 90, 0.07), c: 0xece8df, o: 0.4, rx: 1.45, ry: 0.15, sp: 0.07 },
    { g: dashedRing(2.62, 3, 0.5), c: 0xf2b55c, o: 0.5, rx: -0.45, ry: 0.35, sp: 0.13 },
  ];
  const rings = ringDefs.map((d) => {
    const holder = new Group(); holder.rotation.set(d.rx, d.ry, 0);
    const line = new LineSegments(d.g, new LineBasicMaterial({ color: new Color(d.c), opacity: d.o, ...add }));
    holder.add(line); rig.add(holder);
    return { line, sp: d.sp, base: d.o };
  });

  // orbiting particle shell
  const n = mobile ? 900 : 2200;
  const op = new Float32Array(n * 3), oc = new Float32Array(n * 3), os = new Float32Array(n), oseed = new Float32Array(n), osz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = R() * 2 - 1, th = R() * TAU, sn = Math.sqrt(1 - u * u), r = 1.25 + Math.pow(R(), 1.6) * 1.9;
    op.set([r * sn * Math.cos(th), r * u * 0.72, r * sn * Math.sin(th)], i * 3);
    oc.set(R() < 0.45 ? GOLD : R() < 0.6 ? [0.93, 0.91, 0.87] : BLUE, i * 3);
    os[i] = (0.08 + R() * 0.3) * (1.9 / r); oseed[i] = R(); osz[i] = 0.5 + R() * 0.9;
  }
  const og = new BufferGeometry();
  og.setAttribute("position", new BufferAttribute(op, 3)); og.setAttribute("color", new BufferAttribute(oc, 3));
  og.setAttribute("aSpeed", new BufferAttribute(os, 1)); og.setAttribute("aSeed", new BufferAttribute(oseed, 1)); og.setAttribute("aSize", new BufferAttribute(osz, 1));
  const orbitU = { uTime: coreU.uTime, uSize: { value: 4.2 * dpr }, uPulse: { value: 0 }, uEnergy: coreU.uEnergy };
  const orbit = new Points(og, new ShaderMaterial({ uniforms: orbitU, vertexShader: ORBIT_VERT, fragmentShader: GLOW_FRAG, ...add }));
  orbit.frustumCulled = false; rig.add(orbit);

  // six data streams, one per project, flowing into the core
  const COUNT = 6, sats = [];
  for (let i = 0; i < COUNT; i++) {
    const a = (i / COUNT) * TAU + Math.PI / 6;
    sats.push(new Vector3(Math.cos(a) * 3.15, Math.sin(a) * 2.5, Math.sin(a * 2.0) * 0.35));
  }
  const per = mobile ? 34 : 60, sp = new Float32Array(COUNT * per * 3), st = new Float32Array(COUNT * per), si = new Float32Array(COUNT * per), ss = new Float32Array(COUNT * per);
  for (let i = 0; i < COUNT; i++) for (let k = 0; k < per; k++) {
    const j = i * per + k; sp.set([sats[i].x, sats[i].y, sats[i].z], j * 3); st[j] = R(); si[j] = i; ss[j] = 0.6 + R() * 0.8;
  }
  const sg = new BufferGeometry();
  sg.setAttribute("position", new BufferAttribute(sp, 3)); sg.setAttribute("aT", new BufferAttribute(st, 1));
  sg.setAttribute("aIdx", new BufferAttribute(si, 1)); sg.setAttribute("aSize", new BufferAttribute(ss, 1));
  const act = [0, 0, 0, 0, 0, 0], actTarget = [0, 0, 0, 0, 0, 0];
  const streamU = { uTime: coreU.uTime, uSize: { value: 5.6 * dpr }, uAct: { value: act } };
  const streams = new Points(sg, new ShaderMaterial({ uniforms: streamU, vertexShader: STREAM_VERT, fragmentShader: GLOW_FRAG, ...add }));
  streams.frustumCulled = false; rig.add(streams);

  let w = 1, h = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize();

  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  const user = { rot: 0, vel: 0, held: false, pulse: 0, boost: 0, mix: 0, selected: -1 };
  const tmp = new Vector3(), projected = sats.map(() => ({ x: 0, y: 0 }));
  let visible = false, raf = 0, last = performance.now(), time = 0;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt * (1 + user.boost * 1.6);
    coreU.uTime.value = time;
    user.boost *= Math.pow(0.12, dt);
    if (user.pulse > 0) { user.pulse += dt / 1.3; if (user.pulse >= 1) user.pulse = 0; }
    orbitU.uPulse.value = user.pulse;
    const busy = user.selected >= 0 ? 1 : 0;
    user.mix += (busy - user.mix) * (1 - Math.pow(0.02, dt));
    coreU.uMix.value = user.mix;
    const flash = user.pulse > 0 ? (1 - user.pulse) * 0.7 : 0;
    coreU.uEnergy.value = 0.9 + Math.sin(time * 1.3) * 0.08 + user.boost * 0.35 + flash + user.mix * 0.15;
    for (let i = 0; i < COUNT; i++) act[i] += (actTarget[i] - act[i]) * (1 - Math.pow(0.01, dt));

    ptr.sx += (ptr.x - ptr.sx) * 0.06; ptr.sy += (ptr.y - ptr.sy) * 0.06;
    if (!user.held) { user.rot += user.vel * dt; user.vel *= Math.pow(0.05, dt); user.rot *= Math.pow(0.4, dt); }
    rig.rotation.y = ptr.sx * 0.5 + user.rot; rig.rotation.x = ptr.sy * 0.35;
    const spin = 1 + user.boost * 2.2 + user.mix * 0.8;
    rings.forEach((r) => { r.line.rotation.z += dt * r.sp * spin; r.line.material.opacity = r.base * (0.8 + flash * 0.6 + user.mix * 0.2); });
    latticeGroup.rotation.y += dt * 0.18 * spin; latticeGroup.rotation.x += dt * 0.07;
    const s = 1 + Math.sin(time * 1.3) * 0.02 + flash * 0.12;
    core.scale.setScalar(s); heart.scale.setScalar(1 + Math.sin(time * 2.6) * 0.08 + flash * 0.5);

    renderer.render(scene, camera);
    if (opts.onFrame) {
      rig.updateMatrixWorld();
      for (let i = 0; i < COUNT; i++) {
        tmp.copy(sats[i]).applyMatrix4(rig.matrixWorld).project(camera);
        projected[i].x = (tmp.x * 0.5 + 0.5) * 100; projected[i].y = (-tmp.y * 0.5 + 0.5) * 100;
      }
      opts.onFrame(projected);
    }
  }
  function setVisible(on) {
    if (on === visible) return;
    visible = on;
    if (on) { last = performance.now(); raf = requestAnimationFrame(frame); } else cancelAnimationFrame(raf);
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelAnimationFrame(raf); else if (visible) { last = performance.now(); raf = requestAnimationFrame(frame); } });

  return {
    setVisible, resize,
    pointer(x, y) { ptr.x = x; ptr.y = y; },
    pulse() { user.pulse = 0.0001; },
    boost(v) { user.boost = Math.min(1, user.boost + v); },
    hold(on) { user.held = on; if (on) user.vel = 0; },
    drag(dx) { const d = (dx / w) * 4; user.rot += d; user.vel = d * 40; },
    select(i) { user.selected = i; for (let k = 0; k < COUNT; k++) actTarget[k] = k === i ? 1 : 0; if (i >= 0) user.pulse = 0.0001; },
  };
}

window.PortfolioScene = { initScene, initCore };
