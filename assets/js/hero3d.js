/* ============================================================
   Aman Kumar — 3D neural constellation hero (WebGL / Three.js)
   Renders a real 3D point-cloud "neural network" into the hero
   canvas: nodes + links in true 3D space, auto-rotating, with
   mouse parallax, a cursor-repel force, depth fog, and gentle
   drift. Gracefully does nothing (leaving the CSS background
   visible) when reduced-motion is requested, WebGL is
   unavailable, or the module fails to load.
   ============================================================ */

import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const canvas = document.getElementById("neural-canvas");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (canvas && !reduceMotion) {
  try {
    initHero3D(canvas);
  } catch (err) {
    // Fallback: leave the canvas transparent so the CSS aurora shows through.
    console.warn("[hero3d] disabled:", err);
  }
}

function initHero3D(canvas) {
  const host = canvas.parentElement; // .hero
  let width = host.clientWidth || window.innerWidth;
  let height = host.clientHeight || window.innerHeight;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);

  const scene = new THREE.Scene();
  // Depth fog matched to the page background — distant nodes melt into the dark.
  scene.fog = new THREE.FogExp2(0x07070a, 0.05);

  const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 120);
  camera.position.set(0, 0, 23);

  const group = new THREE.Group();
  scene.add(group);

  // ---- build nodes in a soft ellipsoidal volume ----
  const isMobile = window.innerWidth < 640;
  const NODES = isMobile ? 70 : 120;
  const LINK_DIST = 5.0;

  // refined premium palette: indigo-led, cyan + violet support
  const cyan = new THREE.Color(0x4fd6e8);
  const violet = new THREE.Color(0xc48bff);
  const indigo = new THREE.Color(0x8b93ff);
  const nodePalette = [indigo, indigo, indigo, cyan, violet];

  const pts = [];
  const basePos = new Float32Array(NODES * 3);
  const curPos = new Float32Array(NODES * 3);
  const nodeCol = [];
  const nodePhase = new Float32Array(NODES);

  for (let i = 0; i < NODES; i++) {
    const r = 5.5 + Math.pow(Math.random(), 0.7) * 8.5;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const x = r * Math.sin(phi) * Math.cos(theta) * 1.7;
    const y = r * Math.sin(phi) * Math.sin(theta) * 0.95;
    const z = r * Math.cos(phi) * 1.15;
    pts.push(new THREE.Vector3(x, y, z));
    basePos[i * 3] = x;
    basePos[i * 3 + 1] = y;
    basePos[i * 3 + 2] = z;
    const c = nodePalette[(Math.random() * nodePalette.length) | 0];
    nodeCol.push(c.r, c.g, c.b);
    nodePhase[i] = Math.random() * Math.PI * 2;
  }

  // ---- soft circular sprite for glowing points ----
  const sprite = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0.0, "rgba(255,255,255,1)");
    grd.addColorStop(0.2, "rgba(255,255,255,0.9)");
    grd.addColorStop(0.5, "rgba(255,255,255,0.35)");
    grd.addColorStop(1.0, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  })();

  const nodeGeo = new THREE.BufferGeometry();
  nodeGeo.setAttribute("position", new THREE.BufferAttribute(curPos, 3));
  nodeGeo.setAttribute("color", new THREE.Float32BufferAttribute(nodeCol, 3));

  const nodeMat = new THREE.PointsMaterial({
    size: 0.6,
    map: sprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(nodeGeo, nodeMat);
  group.add(points);

  // ---- links between nearby nodes (topology stored so we can follow motion) ----
  const edges = [];
  const lineColArr = [];
  for (let i = 0; i < NODES; i++) {
    for (let j = i + 1; j < NODES; j++) {
      const d = pts[i].distanceTo(pts[j]);
      if (d < LINK_DIST) {
        const a = Math.pow(1 - d / LINK_DIST, 1.3) * 0.8;
        const col = cyan.clone().lerp(violet, Math.random() * 0.8);
        edges.push(i, j);
        lineColArr.push(col.r * a, col.g * a, col.b * a, col.r * a, col.g * a, col.b * a);
      }
    }
  }
  const edgeCount = edges.length / 2;
  const linePosArr = new Float32Array(edgeCount * 6);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.BufferAttribute(linePosArr, 3));
  lineGeo.setAttribute("color", new THREE.Float32BufferAttribute(lineColArr, 3));
  const lineMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  group.add(lines);

  // ---- pointer tracking (parallax + repel) ----
  const target = { x: 0, y: 0 }; // normalized -1..1 for parallax
  const rot = { x: 0, y: 0 };
  const pointer = new THREE.Vector2();
  let pointerActive = false;

  host.addEventListener(
    "mousemove",
    (e) => {
      const rect = host.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      target.x = (nx - 0.5) * 2;
      target.y = (ny - 0.5) * 2;
      pointer.x = nx * 2 - 1;
      pointer.y = -(ny * 2 - 1);
      pointerActive = true;
    },
    { passive: true }
  );
  host.addEventListener("mouseleave", () => {
    target.x = 0;
    target.y = 0;
    pointerActive = false;
  });

  // ---- resize ----
  const onResize = () => {
    width = host.clientWidth || window.innerWidth;
    height = host.clientHeight || window.innerHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };
  window.addEventListener("resize", onResize, { passive: true });

  // ---- pause rendering when the hero scrolls out of view ----
  let inView = true;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => entries.forEach((en) => (inView = en.isIntersecting)),
      { threshold: 0 }
    ).observe(host);
  }

  // ---- cursor-repel setup ----
  const raycaster = new THREE.Raycaster();
  const repelPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const mouseWorld = new THREE.Vector3();
  const mouseLocal = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const REPEL_RADIUS = 5.0;
  const REPEL_STRENGTH = 3.4;

  const posAttr = nodeGeo.getAttribute("position");
  let t = 0;

  const animate = () => {
    requestAnimationFrame(animate);
    if (!inView) return;
    t += 0.0055;

    // ease rotation toward the cursor + constant slow spin (drift)
    rot.y += (target.x * 0.5 - rot.y) * 0.045;
    rot.x += (target.y * 0.32 - rot.x) * 0.045;
    group.rotation.y += 0.0015;
    group.rotation.x = rot.x;
    group.rotation.z = rot.y * 0.12;
    group.position.x += (target.x * 1.1 - group.position.x) * 0.04;
    group.position.y += (-target.y * 0.7 - group.position.y) * 0.04;
    group.updateMatrixWorld();

    // project the cursor onto the mid-plane and convert to the group's local space
    let repelOn = false;
    if (pointerActive) {
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(repelPlane, mouseWorld)) {
        mouseLocal.copy(mouseWorld);
        group.worldToLocal(mouseLocal);
        repelOn = true;
      }
    }

    // update node positions: breathing + cursor repel
    for (let i = 0; i < NODES; i++) {
      const k = i * 3;
      let px = basePos[k] + Math.sin(t + nodePhase[i]) * 0.2;
      let py = basePos[k + 1] + Math.cos(t * 0.9 + nodePhase[i]) * 0.2;
      let pz = basePos[k + 2] + Math.sin(t + nodePhase[i]) * 0.2;

      if (repelOn) {
        tmp.set(px - mouseLocal.x, py - mouseLocal.y, pz - mouseLocal.z);
        const d = tmp.length();
        if (d < REPEL_RADIUS && d > 0.0001) {
          const push = Math.pow(1 - d / REPEL_RADIUS, 2) * REPEL_STRENGTH;
          tmp.multiplyScalar(push / d);
          px += tmp.x;
          py += tmp.y;
          pz += tmp.z;
        }
      }

      curPos[k] = px;
      curPos[k + 1] = py;
      curPos[k + 2] = pz;
    }
    posAttr.needsUpdate = true;

    // follow the moved nodes with the links
    for (let e = 0; e < edgeCount; e++) {
      const a = edges[e * 2] * 3;
      const b = edges[e * 2 + 1] * 3;
      const o = e * 6;
      linePosArr[o] = curPos[a];
      linePosArr[o + 1] = curPos[a + 1];
      linePosArr[o + 2] = curPos[a + 2];
      linePosArr[o + 3] = curPos[b];
      linePosArr[o + 4] = curPos[b + 1];
      linePosArr[o + 5] = curPos[b + 2];
    }
    lineGeo.getAttribute("position").needsUpdate = true;

    renderer.render(scene, camera);
  };
  animate();
}
