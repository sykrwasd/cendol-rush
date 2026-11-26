/**
 * Renderer, camera, lighting and the street environment (all primitives).
 */
import * as THREE from 'three';

export const COLORS = {
  pandan: 0x5f9e45,
  pandanDark: 0x3a6b2a,
  gula: 0x6b3a1e,
  gulaLight: 0xa8683a,
  santan: 0xf7efd9,
  wood: 0xb07a4a,
  woodDark: 0x7d5232,
  road: 0x6f6460,
  pavement: 0xd9b48a,
  chilli: 0xc2412d,
};

/** Shared helper: a mesh that casts/receives shadows. */
export function mesh(geometry, color, opts = {}) {
  const material = opts.material
    ?? new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.8, metalness: opts.metalness ?? 0, flatShading: opts.flat ?? false, ...opts.mat });
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? true;
  return m;
}

function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#6fa8d6');
  grad.addColorStop(0.45, '#f6c58f');
  grad.addColorStop(0.75, '#f39a6b');
  grad.addColorStop(1, '#e9805e');
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function palmTree(height = 4) {
  const g = new THREE.Group();
  const segs = 6;
  for (let i = 0; i < segs; i++) {
    const s = mesh(new THREE.CylinderGeometry(0.13 - i * 0.008, 0.16 - i * 0.008, height / segs, 7), i % 2 ? 0x8a6544 : 0x9b7450, { flat: true });
    s.position.set(Math.sin(i * 0.35) * 0.18, (i + 0.5) * (height / segs), 0);
    s.rotation.z = -0.06 * i;
    g.add(s);
  }
  const top = new THREE.Vector3(Math.sin(segs * 0.35) * 0.18, height, 0);
  for (let i = 0; i < 7; i++) {
    const leaf = mesh(new THREE.ConeGeometry(0.28, 2.0, 4, 1), i % 2 ? 0x4f8f3a : 0x3f7a2e, { flat: true });
    leaf.geometry.translate(0, 1.0, 0);
    leaf.scale.set(1, 1, 0.25);
    leaf.position.copy(top);
    leaf.rotation.y = (i / 7) * Math.PI * 2;
    leaf.rotateX(1.15 + (i % 2) * 0.25);
    g.add(leaf);
  }
  for (let i = 0; i < 3; i++) {
    const nut = mesh(new THREE.SphereGeometry(0.12, 6, 5), 0x5a3d1e, { flat: true });
    nut.position.copy(top).add(new THREE.Vector3(Math.cos(i * 2.1) * 0.15, -0.15, Math.sin(i * 2.1) * 0.15));
    g.add(nut);
  }
  return g;
}

function shophouse(w, h, color, rng) {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(w, h, 3), color, { flat: true });
  body.position.y = h / 2;
  g.add(body);
  // Five-foot-way arcade & windows
  const trim = mesh(new THREE.BoxGeometry(w + 0.1, 0.2, 3.3), 0xfff3dc);
  trim.position.y = 2.6;
  g.add(trim);
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb84d, emissiveIntensity: 0.35, roughness: 0.4 });
  const shutterMat = new THREE.MeshStandardMaterial({ color: rng() > 0.5 ? 0x3f7a6a : 0x7a4b3a, roughness: 0.7 });
  const cols = Math.max(2, Math.floor(w / 1.4));
  for (let r = 0; r < Math.floor((h - 3) / 1.6); r++) {
    for (let c = 0; c < cols; c++) {
      const x = -w / 2 + (c + 0.5) * (w / cols);
      const y = 3.6 + r * 1.6;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.05), winMat);
      win.position.set(x, y, 1.52);
      g.add(win);
      for (const s of [-1, 1]) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.95, 0.06), shutterMat);
        sh.position.set(x + s * 0.46, y, 1.53);
        g.add(sh);
      }
    }
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.9, 0.05), new THREE.MeshStandardMaterial({ color: 0x5a3a24 }));
  door.position.set(0, 0.95, 1.52);
  g.add(door);
  const roof = mesh(new THREE.BoxGeometry(w + 0.3, 0.25, 3.4), 0xb5533a, { flat: true });
  roof.position.y = h + 0.12;
  g.add(roof);
  return g;
}

function stringLights(from, to, count, sag = 0.25) {
  const g = new THREE.Group();
  const colors = [0xffd27a, 0xff9e7a, 0xfff1b0, 0xa9e88a];
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const p = from.clone().lerp(to, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    pts.push(p);
  }
  const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x3b2a1c }));
  g.add(wire);
  const bulbs = [];
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const p = from.clone().lerp(to, t);
    p.y -= Math.sin(t * Math.PI) * sag + 0.06;
    const c = colors[i % colors.length];
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.4 }));
    b.position.copy(p);
    g.add(b);
    bulbs.push(b);
  }
  g.userData.bulbs = bulbs;
  return g;
}

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // soft edges come from shadow.radius below
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.fog = new THREE.Fog(0xf3b585, 16, 42);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  const camBase = new THREE.Vector3(0, 3.25, -3.2);
  const camLook = new THREE.Vector3(0, 1.2, 1.5);
  camera.position.copy(camBase);
  camera.lookAt(camLook);

  // ---------- lighting: warm late-afternoon sun ----------
  scene.add(new THREE.HemisphereLight(0xffe2b8, 0x6b4a2e, 1.1));
  const sun = new THREE.DirectionalLight(0xffc98a, 2.6);
  sun.position.set(-6, 9, -4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -9;
  sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 30;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  sun.target.position.set(0, 0, 1.5);
  scene.add(sun, sun.target);
  const fill = new THREE.PointLight(0xffb070, 6, 7, 1.5);
  fill.position.set(0, 2.6, -0.4);
  scene.add(fill);

  // ---------- ground ----------
  const pavement = mesh(new THREE.PlaneGeometry(60, 9), COLORS.pavement, { cast: false });
  pavement.rotation.x = -Math.PI / 2;
  pavement.position.set(0, 0, 0.5);
  scene.add(pavement);
  // tiles
  const tileMat = new THREE.MeshStandardMaterial({ color: 0xcfa478, roughness: 0.9 });
  for (let x = -14; x <= 14; x += 1.2) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.005, 9), tileMat);
    line.position.set(x, 0.003, 0.5);
    line.receiveShadow = true;
    scene.add(line);
  }
  const kerb = mesh(new THREE.BoxGeometry(60, 0.18, 0.35), 0xe8e0d0);
  kerb.position.set(0, 0.09, 5.0);
  scene.add(kerb);
  const road = mesh(new THREE.PlaneGeometry(60, 9), COLORS.road, { cast: false });
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, -0.01, 9.5);
  scene.add(road);
  for (let x = -26; x <= 26; x += 3) {
    const dash = mesh(new THREE.PlaneGeometry(1.4, 0.15), 0xf2e3b3, { cast: false });
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.0, 9.5);
    scene.add(dash);
  }
  const farPave = mesh(new THREE.PlaneGeometry(60, 6), 0xd2a77d, { cast: false });
  farPave.rotation.x = -Math.PI / 2;
  farPave.position.set(0, 0, 17);
  scene.add(farPave);
  // behind the stall (player side)
  const back = mesh(new THREE.PlaneGeometry(60, 12), 0xc99c70, { cast: false });
  back.rotation.x = -Math.PI / 2;
  back.position.set(0, -0.005, -9.5);
  scene.add(back);

  // ---------- shophouses across the road ----------
  const rng = mulberry32(7);
  const houseColors = [0xf2c14e, 0x9ccfb8, 0xf4a6a0, 0xb8d8e8, 0xf7e1a1, 0xd9b8e8, 0xe8a66a];
  let x = -22;
  let i = 0;
  while (x < 22) {
    const w = 3 + rng() * 1.6;
    const h = 5 + rng() * 3.5;
    const house = shophouse(w, h, houseColors[i % houseColors.length], rng);
    house.position.set(x + w / 2, 0, 21);
    house.rotation.y = Math.PI;
    scene.add(house);
    x += w + 0.05;
    i++;
  }

  // ---------- palm trees ----------
  for (const [px, pz, h] of [[-6.5, 4.4, 4.2], [6.8, 4.3, 3.8], [-12, 16, 5], [11, 15.5, 4.6], [-4, -5, 4.5], [5, -5.5, 4.0], [17, 4.4, 4.4], [-17, 4.5, 4.8]]) {
    const p = palmTree(h);
    p.position.set(px, 0, pz);
    p.rotation.y = rng() * Math.PI * 2;
    scene.add(p);
  }

  // ---------- lamp posts ----------
  for (const lx of [-9, 9]) {
    const post = mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.6, 8), 0x3d4a45);
    post.position.set(lx, 1.8, 4.7);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffc870, emissiveIntensity: 1.5 }));
    lamp.position.set(lx, 3.7, 4.7);
    scene.add(post, lamp);
  }

  // ---------- plastic stools & table for ambience ----------
  for (const [sx, sz, c] of [[-4.2, 2.2, 0xd8433a], [-3.4, 3.0, 0x3a7fd8], [4.4, 2.6, 0xd8433a]]) {
    const stool = mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.45, 10), c);
    stool.position.set(sx, 0.225, sz);
    scene.add(stool);
  }
  const table = new THREE.Group();
  const top = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 16), 0xf0f0f0);
  top.position.y = 0.72;
  const leg = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), 0x9a9a9a);
  leg.position.y = 0.36;
  table.add(top, leg);
  table.position.set(-3.8, 0, 2.6);
  scene.add(table);

  const lights = stringLights(new THREE.Vector3(-8, 3.4, 4.6), new THREE.Vector3(8, 3.4, 4.6), 30, 0.5);
  scene.add(lights);

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the counter in frame on narrow (portrait) screens.
    camera.fov = camera.aspect < 1 ? 50 + (1 - camera.aspect) * 38 : 50;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  let shake = 0;
  function update(dt, t) {
    lights.userData.bulbs.forEach((b, k) => {
      b.material.emissiveIntensity = 1.1 + Math.sin(t * 2 + k * 1.7) * 0.35;
    });
    // gentle camera breathing + optional shake
    shake = Math.max(0, shake - dt * 3);
    camera.position.set(
      camBase.x + Math.sin(t * 0.3) * 0.04 + (Math.random() - 0.5) * shake * 0.05,
      camBase.y + Math.sin(t * 0.5) * 0.02,
      camBase.z,
    );
    camera.lookAt(camLook);
  }

  return {
    renderer,
    scene,
    camera,
    update,
    resize,
    kick: (amount = 1) => { shake = amount; },
    render: () => renderer.render(scene, camera),
  };
}
