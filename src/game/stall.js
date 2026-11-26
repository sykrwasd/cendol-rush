/**
 * The cendol stall: roof, counter, ice shaver, jelly tub, bowl, santan & gula jugs.
 * Built entirely from Three.js primitives. Visual only: game rules live in game.js.
 */
import * as THREE from 'three';
import { mesh, COLORS } from './scene.js';

export const COUNTER_TOP = 1.06;
const BOWL_POS = new THREE.Vector3(0, COUNTER_TOP, 0.05);
const MAX_ML = 100;

function signTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = '#4e8f3a';
  g.fillRect(0, 0, 1024, 200);
  g.strokeStyle = '#f7efd9';
  g.lineWidth = 10;
  g.strokeRect(14, 14, 996, 172);
  g.fillStyle = '#f7efd9';
  g.font = 'bold 96px "Trebuchet MS", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('CENDOL RUSH', 512, 92);
  g.font = 'bold 34px "Trebuchet MS", sans-serif';
  g.fillStyle = '#f2c14e';
  g.fillText('★ Gula Melaka Asli · Santan Segar ★', 512, 160);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function labelTexture(text, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 96);
  g.fillStyle = fg;
  g.font = 'bold 44px "Trebuchet MS", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildRoof(group) {
  const poleMat = { color: COLORS.woodDark };
  for (const [x, z] of [[-2.75, -1.3], [2.75, -1.3], [-2.75, 0.75], [2.75, 0.75]]) {
    const p = mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.6, 8), poleMat.color);
    p.position.set(x, 1.8, z);
    group.add(p);
  }
  // Striped, sloped awning
  const stripes = 12;
  const w = 6.0 / stripes;
  const roof = new THREE.Group();
  for (let i = 0; i < stripes; i++) {
    const s = mesh(new THREE.BoxGeometry(w, 0.05, 2.6), i % 2 ? COLORS.santan : COLORS.pandan, { flat: true });
    s.position.set(-3 + w / 2 + i * w, 0, 0);
    roof.add(s);
  }
  roof.position.set(0, 3.62, -0.25);
  roof.rotation.x = -0.12;
  group.add(roof);
  // Scalloped valance along the front edge (faces customers and the camera)
  for (let i = 0; i < 20; i++) {
    const x = -2.85 + i * 0.3;
    const flap = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 12, 1, false, 0, Math.PI), i % 2 ? COLORS.pandan : COLORS.santan);
    flap.rotation.x = Math.PI / 2;
    flap.rotation.y = Math.PI;
    flap.position.set(x + 0.15, 3.38, 0.98);
    group.add(flap);
  }
  const beam = mesh(new THREE.BoxGeometry(6.0, 0.14, 0.06), COLORS.woodDark);
  beam.position.set(0, 3.46, 0.98);
  group.add(beam);
  // Sign hanging inside, facing the player
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.47), new THREE.MeshStandardMaterial({ map: signTexture(), roughness: 0.7 }));
  sign.position.set(0, 2.98, 0.9);
  sign.rotation.y = Math.PI;
  sign.rotation.x = 0.08;
  // second copy facing the street
  const sign2 = sign.clone();
  sign2.rotation.y = 0;
  sign2.position.z = 1.0;
  group.add(sign, sign2);
  for (const sx of [-0.9, 0.9]) {
    const rope = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.45, 4), 0x3b2a1c, { cast: false });
    rope.position.set(sx, 3.3, 0.95);
    group.add(rope);
  }
}

function buildCounter(group) {
  const body = mesh(new THREE.BoxGeometry(5.6, 1.0, 0.9), COLORS.wood, { flat: true });
  body.position.set(0, 0.5, 0);
  group.add(body);
  const front = mesh(new THREE.BoxGeometry(5.62, 0.75, 0.04), COLORS.pandan);
  front.position.set(0, 0.5, 0.45);
  group.add(front);
  for (let i = 0; i < 9; i++) {
    const plank = mesh(new THREE.BoxGeometry(0.03, 0.75, 0.05), COLORS.pandanDark);
    plank.position.set(-2.4 + i * 0.6, 0.5, 0.46);
    group.add(plank);
  }
  const top = mesh(new THREE.BoxGeometry(5.8, 0.06, 1.0), 0xf3e6c8, { roughness: 0.5 });
  top.position.set(0, 1.03, 0);
  group.add(top);
  // tiled backsplash strip on the player side edge
  for (let i = 0; i < 29; i++) {
    const tile = mesh(new THREE.BoxGeometry(0.19, 0.02, 0.1), i % 2 ? 0x8fc6c0 : 0xffffff, { cast: false });
    tile.position.set(-2.8 + i * 0.2, 1.065, -0.45);
    group.add(tile);
  }
  // price tag
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.19), new THREE.MeshStandardMaterial({ map: labelTexture('RM 3.50', '#fff8e6', '#6b3a1e') }));
  tag.position.set(2.45, 1.16, -0.2);
  tag.rotation.set(-0.5, Math.PI, 0);
  const stand = mesh(new THREE.BoxGeometry(0.5, 0.2, 0.02), 0xfff8e6);
  stand.position.copy(tag.position).add(new THREE.Vector3(0, 0, 0.012));
  stand.rotation.copy(tag.rotation);
  group.add(stand, tag);
}

function buildShaver() {
  const g = new THREE.Group();
  const base = mesh(new THREE.BoxGeometry(0.55, 0.08, 0.45), COLORS.chilli, { metalness: 0.2, roughness: 0.5 });
  base.position.y = 0.04;
  const column = mesh(new THREE.BoxGeometry(0.1, 0.62, 0.1), COLORS.chilli, { metalness: 0.2, roughness: 0.5 });
  column.position.set(0, 0.35, 0.16);
  const hopper = mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.22, 12, 1, true), 0xdcdcdc, { metalness: 0.6, roughness: 0.3, mat: { side: THREE.DoubleSide } });
  hopper.position.set(0, 0.5, 0);
  const arm = mesh(new THREE.BoxGeometry(0.1, 0.05, 0.22), COLORS.chilli);
  arm.position.set(0, 0.64, 0.07);
  const ice = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.2, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xd8f1ff, transparent: true, opacity: 0.75, roughness: 0.1, metalness: 0.1 }),
  );
  ice.position.set(0, 0.52, 0);
  ice.castShadow = true;
  const crank = new THREE.Group();
  const wheel = mesh(new THREE.TorusGeometry(0.11, 0.015, 6, 16), 0x444444, { metalness: 0.6 });
  const spoke = mesh(new THREE.BoxGeometry(0.22, 0.02, 0.02), 0x444444);
  const handle = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 6), 0xf2c14e);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0.11, 0, 0.05);
  crank.add(wheel, spoke, handle);
  crank.position.set(0, 0.7, 0.07);
  crank.rotation.x = Math.PI / 2;
  const plate = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 14), 0xeeeeee);
  plate.position.set(0, 0.09, -0.02);
  g.add(base, column, hopper, arm, ice, crank, plate);
  g.userData = { action: 'shave', crank, ice };
  return g;
}

function buildJellyTub() {
  const g = new THREE.Group();
  const tub = mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.18, 16, 1, true), 0xfafafa, { mat: { side: THREE.DoubleSide } });
  tub.position.y = 0.09;
  const bottom = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.01, 16), 0xfafafa);
  g.add(tub, bottom);
  const jellyMat = new THREE.MeshStandardMaterial({ color: 0x5fbf3f, roughness: 0.35, emissive: 0x1d4a10, emissiveIntensity: 0.2 });
  const strandGeo = new THREE.CapsuleGeometry(0.018, 0.09, 3, 6);
  for (let i = 0; i < 40; i++) {
    const s = new THREE.Mesh(strandGeo, jellyMat);
    const r = Math.random() * 0.19;
    const a = Math.random() * Math.PI * 2;
    s.position.set(Math.cos(a) * r, 0.11 + Math.random() * 0.06, Math.sin(a) * r);
    s.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    g.add(s);
  }
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.12), new THREE.MeshStandardMaterial({ map: labelTexture('CENDOL', '#4e8f3a', '#f7efd9') }));
  lbl.position.set(0, 0.09, -0.235);
  lbl.rotation.y = Math.PI;
  g.add(lbl);
  g.userData = { action: 'jelly', strandGeo, jellyMat };
  return g;
}

function buildJug(bodyColor, label, labelBg, labelFg, liquidColor, action) {
  const pivot = new THREE.Group(); // rotates around the base for tilting
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.34, 16), bodyColor, { roughness: 0.35 });
  body.position.y = 0.17;
  const neck = mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.06, 16), bodyColor, { roughness: 0.35 });
  neck.position.y = 0.37;
  const spout = mesh(new THREE.ConeGeometry(0.04, 0.12, 8), bodyColor);
  spout.rotation.z = Math.PI / 2;
  spout.position.set(-0.15, 0.37, 0);
  const handle = mesh(new THREE.TorusGeometry(0.08, 0.018, 6, 12, Math.PI), bodyColor);
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.14, 0.2, 0);
  const top = mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.01, 16), liquidColor, { cast: false });
  top.position.y = 0.395;
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.1), new THREE.MeshStandardMaterial({ map: labelTexture(label, labelBg, labelFg) }));
  lbl.position.set(0, 0.17, 0.142); // faces the camera once the jug is turned around
  g.add(body, neck, spout, handle, top, lbl);
  pivot.add(g);

  const stream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.02, 1, 6),
    new THREE.MeshStandardMaterial({ color: liquidColor, roughness: 0.3 }),
  );
  stream.visible = false;
  stream.castShadow = false;

  pivot.userData = { action, stream, spoutLocal: new THREE.Vector3(-0.21, 0.37, 0), home: new THREE.Vector3(), tilt: 0 };
  return pivot;
}

// ---------- condiments: durian, sagu, pulut ----------
const TOPPING_MATS = {
  durian: () => new THREE.MeshStandardMaterial({ color: 0xf0c93c, roughness: 0.55, flatShading: true }),
  sagu: () => new THREE.MeshStandardMaterial({ color: 0xe3f0f0, roughness: 0.08, transparent: true, opacity: 0.85 }),
  pulut: () => new THREE.MeshStandardMaterial({ color: 0xf7f2e6, roughness: 0.9, flatShading: true }),
};

/** A small cluster of one topping; `scale` 1 for the bowl, bigger for the dishes. */
function toppingCluster(kind, scale = 1, count = 1) {
  const g = new THREE.Group();
  const mat = TOPPING_MATS[kind]();
  for (let n = 0; n < count; n++) {
    const off = new THREE.Vector3((Math.random() - 0.5) * 0.09, n * 0.004, (Math.random() - 0.5) * 0.09).multiplyScalar(count > 1 ? 1 : 0);
    if (kind === 'durian') {
      // creamy yellow flesh lobes
      for (let i = 0; i < 2; i++) {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04, 0), mat);
        m.scale.set(1.35, 0.8, 1);
        m.position.set(off.x + i * 0.035, off.y + 0.015, off.z + i * 0.01);
        m.rotation.y = Math.random() * 3;
        m.castShadow = true;
        g.add(m);
      }
    } else if (kind === 'sagu') {
      // translucent pearls
      for (let i = 0; i < 9; i++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), mat);
        const a = (i / 9) * Math.PI * 2;
        m.position.set(off.x + Math.cos(a) * 0.03 * (i % 2 ? 1 : 0.4), off.y + 0.012 + (i % 3) * 0.008, off.z + Math.sin(a) * 0.03 * (i % 2 ? 1 : 0.4));
        g.add(m);
      }
    } else {
      // sticky glutinous rice clump with a few loose grains
      const clump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), mat);
      clump.scale.set(1.1, 0.7, 1);
      clump.position.set(off.x, off.y + 0.02, off.z);
      clump.castShadow = true;
      g.add(clump);
      for (let i = 0; i < 5; i++) {
        const grain = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.012, 2, 4), mat);
        grain.position.set(off.x + (Math.random() - 0.5) * 0.09, off.y + 0.012, off.z + (Math.random() - 0.5) * 0.09);
        grain.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        g.add(grain);
      }
    }
  }
  g.scale.setScalar(scale);
  return g;
}

/** A shallow dish holding one condiment; clicking it toggles that condiment. */
function buildCondimentDish(kind, label) {
  const g = new THREE.Group();
  const dish = mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.05, 18, 1, true), 0xfafafa, { mat: { side: THREE.DoubleSide } });
  dish.position.y = 0.025;
  const base = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 18), 0xfafafa);
  const rim = mesh(new THREE.TorusGeometry(0.12, 0.006, 5, 24), 0x6fa8d6, { cast: false });
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.05;
  const pile = toppingCluster(kind, 1.4, 3);
  pile.position.y = 0.0;
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.075), new THREE.MeshStandardMaterial({ map: labelTexture(label, '#fff8e6', '#6b3a1e') }));
  tag.position.set(0, 0.03, -0.125);
  tag.rotation.y = Math.PI; // face the camera
  g.add(dish, base, rim, pile, tag);
  g.userData = { action: kind };
  return g;
}

function buildBowl() {
  const g = new THREE.Group();
  const profile = [
    [0, 0], [0.1, 0], [0.11, 0.02], [0.17, 0.05], [0.24, 0.11], [0.29, 0.19], [0.3, 0.2],
    [0.285, 0.2], [0.27, 0.18], [0.22, 0.11], [0.15, 0.06], [0, 0.04],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, side: THREE.DoubleSide });
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), bowlMat);
  bowl.castShadow = bowl.receiveShadow = true;
  const rim = mesh(new THREE.TorusGeometry(0.293, 0.008, 6, 32), 0x4e8f3a, { cast: false });
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.2;
  const band = mesh(new THREE.TorusGeometry(0.25, 0.006, 6, 32), 0x6fa8d6, { cast: false });
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.14;
  g.add(bowl, rim, band);

  // Santan pool (rises with ml poured)
  const santan = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.15, 1, 24),
    new THREE.MeshStandardMaterial({ color: 0xfaf3e0, roughness: 0.3 }),
  );
  santan.visible = false;
  g.add(santan);

  // Shaved ice mound
  const ice = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.95, transparent: true, opacity: 1, flatShading: true }),
  );
  ice.position.y = 0.1;
  ice.scale.setScalar(0.001);
  ice.castShadow = true;
  g.add(ice);

  // Gula melaka drizzle cap on the mound
  const gula = new THREE.Mesh(
    new THREE.SphereGeometry(0.225, 18, 10, 0, Math.PI * 2, 0, 0.75),
    new THREE.MeshStandardMaterial({ color: 0x5a2e14, roughness: 0.25, transparent: true, opacity: 0.9 }),
  );
  gula.visible = false;
  ice.add(gula);

  // Jelly strands on the mound
  const jelly = new THREE.Group();
  const jMat = new THREE.MeshStandardMaterial({ color: 0x5fbf3f, roughness: 0.35, emissive: 0x1d4a10, emissiveIntensity: 0.2 });
  const jGeo = new THREE.CapsuleGeometry(0.016, 0.08, 3, 6);
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Mesh(jGeo, jMat);
    const a = (i / 14) * Math.PI * 2;
    const r = 0.16 + Math.random() * 0.06;
    s.position.set(Math.cos(a) * r, 0.14 + Math.random() * 0.03, Math.sin(a) * r);
    s.rotation.set(Math.random() * 3, a, Math.PI / 2);
    jelly.add(s);
  }
  jelly.visible = false;
  g.add(jelly);

  // Condiment toppings sitting on the mound
  const toppings = {};
  ['durian', 'sagu', 'pulut'].forEach((kind, i) => {
    const t = toppingCluster(kind, 1);
    const a = (i / 3) * Math.PI * 2 + 0.6;
    t.position.set(Math.cos(a) * 0.08, 0.28, Math.sin(a) * 0.08);
    t.visible = false;
    g.add(t);
    toppings[kind] = t;
  });

  g.userData = { action: 'serve', ice, santan, gula, jelly, toppings };
  return g;
}

export function createStall(scene) {
  const group = new THREE.Group();
  scene.add(group);
  buildRoof(group);
  buildCounter(group);

  const shaver = buildShaver();
  shaver.position.set(1.85, COUNTER_TOP, -0.05);
  shaver.rotation.y = Math.PI;
  const jellyTub = buildJellyTub();
  jellyTub.position.set(0.95, COUNTER_TOP, -0.1);
  const bowl = buildBowl();
  bowl.position.copy(BOWL_POS);
  const santanJug = buildJug(0xf7efd9, 'SANTAN', '#6fa8d6', '#ffffff', 0xfaf3e0, 'santan');
  santanJug.userData.home.set(-0.95, COUNTER_TOP, -0.1);
  const gulaJug = buildJug(0x7a4220, 'GULA', '#f2c14e', '#5a2e14', 0x4a240f, 'gula');
  gulaJug.userData.home.set(-1.75, COUNTER_TOP, -0.1);
  for (const j of [santanJug, gulaJug]) {
    j.position.copy(j.userData.home);
    j.rotation.y = Math.PI; // spout points at the bowl (+x)
    group.add(j.userData.stream);
  }
  const dishes = [
    ['durian', 'DURIAN', 0.5],
    ['sagu', 'SAGU', 0],
    ['pulut', 'PULUT', -0.5],
  ].map(([kind, label, x]) => {
    const d = buildCondimentDish(kind, label);
    d.position.set(x, COUNTER_TOP, -0.33);
    return d;
  });
  group.add(shaver, jellyTub, bowl, santanJug, gulaJug, ...dishes);

  // Shaved-ice particles flying from the shaver to the bowl
  const snowGeo = new THREE.SphereGeometry(0.018, 5, 4);
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const snow = [];
  for (let i = 0; i < 40; i++) {
    const s = new THREE.Mesh(snowGeo, snowMat);
    s.visible = false;
    s.userData = { t: 0, life: 0 };
    group.add(s);
    snow.push(s);
  }
  // Falling jelly strands
  const falling = [];
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Mesh(jellyTub.userData.strandGeo, jellyTub.userData.jellyMat);
    s.visible = false;
    s.userData = { t: 0 };
    group.add(s);
    falling.push(s);
  }

  const shaverSpout = new THREE.Vector3(1.85, COUNTER_TOP + 0.35, -0.05);
  const bowlTop = BOWL_POS.clone().add(new THREE.Vector3(0, 0.25, 0));
  const tmp = new THREE.Vector3();

  const anim = { shaving: 0, jelly: 0, pour: { santan: false, gula: false }, hover: null, wobble: 0 };

  function emitSnow() {
    const s = snow.find((p) => !p.visible);
    if (!s) return;
    s.visible = true;
    s.userData.t = 0;
    s.userData.life = 0.35 + Math.random() * 0.2;
    s.userData.off = new THREE.Vector3((Math.random() - 0.5) * 0.15, 0, (Math.random() - 0.5) * 0.15);
  }

  /** Sync the bowl contents with the game state. */
  function setBowl(b) {
    const { ice, santan, gula, jelly } = bowl.userData;
    const iceGrow = b.stage === 'shaving' ? b.progress : b.hasIce ? 1 : 0;
    const melt = b.hasIce ? Math.min(1, b.iceTemp / 10) : 0;
    const spread = Math.max(0.001, iceGrow * (1 + melt * 0.12));
    ice.scale.set(spread, Math.max(0.001, iceGrow * (1 - melt * 0.55)), spread);
    ice.material.opacity = 1 - melt * 0.35;
    ice.material.color.setHSL(0.55, 0.6 - melt * 0.4, 0.97 - melt * 0.12);
    jelly.visible = b.hasJelly;
    jelly.position.y = (1 - melt * 0.55) * 0.08 - 0.04;

    const sFrac = Math.min(1, b.santan / MAX_ML);
    santan.visible = b.santan > 0;
    const h = 0.02 + sFrac * 0.15;
    santan.scale.set(0.55 + sFrac * 0.45, h, 0.55 + sFrac * 0.45);
    santan.position.y = 0.04 + h / 2;
    santan.material.color.setRGB(0.98 - b.gula / 600, 0.95 - b.gula / 380, 0.88 - b.gula / 250);

    gula.visible = b.gula > 0;
    const gFrac = Math.min(1, b.gula / MAX_ML);
    gula.scale.set(1, 0.6 + gFrac * 0.5, 1);
    gula.material.opacity = 0.35 + gFrac * 0.6;

    // toppings ride on top of the (melting) mound
    const top = 0.1 + 0.2 * Math.max(0.001, iceGrow * (1 - melt * 0.55));
    for (const [kind, t] of Object.entries(bowl.userData.toppings)) {
      t.visible = b.hasIce && b.condiments.includes(kind);
      t.position.y = top;
    }
  }

  function placeStream(jug) {
    const { stream, spoutLocal } = jug.userData;
    jug.updateMatrixWorld(true);
    const spout = jug.children[0].localToWorld(spoutLocal.clone());
    const end = bowlTop.clone().setY(COUNTER_TOP + 0.18);
    end.x = spout.x;
    end.z = spout.z;
    const len = Math.max(0.01, spout.y - end.y);
    stream.scale.set(1, len, 1);
    stream.position.set(spout.x, end.y + len / 2, spout.z);
  }

  function update(dt, t) {
    // Ice shaver crank & particles
    const crank = shaver.userData.crank;
    if (anim.shaving > 0) {
      crank.rotation.y += dt * 14;
      for (let i = 0; i < 3; i++) emitSnow();
      shaver.userData.ice.position.y = 0.52 + Math.sin(t * 40) * 0.004;
    }
    for (const s of snow) {
      if (!s.visible) continue;
      s.userData.t += dt;
      const k = s.userData.t / s.userData.life;
      if (k >= 1) {
        s.visible = false;
        continue;
      }
      tmp.copy(shaverSpout).lerp(bowlTop, k).add(s.userData.off);
      tmp.y += Math.sin(k * Math.PI) * 0.25;
      s.position.copy(tmp);
    }

    // Jelly drop
    for (const s of falling) {
      if (!s.visible) continue;
      s.userData.t += dt;
      const k = Math.max(0, s.userData.t / 0.45);
      if (k >= 1) {
        s.visible = false;
        continue;
      }
      s.position.copy(s.userData.from).lerp(bowlTop, k);
      s.position.y += Math.sin(k * Math.PI) * 0.3;
      s.rotation.x += dt * 8;
    }

    // Jugs: glide over the bowl and tilt while pouring
    for (const jug of [santanJug, gulaJug]) {
      const which = jug.userData.action;
      const on = anim.pour[which];
      const target = on ? new THREE.Vector3(BOWL_POS.x - 0.33, COUNTER_TOP + 0.3, BOWL_POS.z) : jug.userData.home;
      const k = 1 - Math.exp(-dt * 12);
      jug.position.lerp(target, k);
      const near = jug.position.distanceTo(target) < 0.05;
      jug.userData.tilt += ((on && near ? 1.05 : 0) - jug.userData.tilt) * k;
      jug.rotation.z = jug.userData.tilt;
      const hovered = anim.hover === jug;
      jug.scale.setScalar(1 + (hovered ? 0.06 : 0));
      jug.userData.stream.visible = on && jug.userData.tilt > 0.85;
      if (jug.userData.stream.visible) placeStream(jug);
    }

    // Hover feedback for the other tools
    for (const obj of [shaver, jellyTub, bowl, ...dishes]) {
      const s = anim.hover === obj ? 1.05 : 1;
      obj.scale.lerp(new THREE.Vector3(s, s, s), 1 - Math.exp(-dt * 15));
    }
    // Bowl wobble after an action
    anim.wobble = Math.max(0, anim.wobble - dt * 3);
    bowl.rotation.z = Math.sin(t * 30) * 0.05 * anim.wobble;
  }

  return {
    group,
    pickables: [shaver, jellyTub, santanJug, gulaJug, bowl, ...dishes],
    bowlPosition: BOWL_POS.clone(),
    setBowl,
    update,
    setShaving: (on) => { anim.shaving = on ? 1 : 0; },
    setPouring: (which, on) => { anim.pour[which] = on; },
    setHover: (obj) => { anim.hover = obj; },
    dropJelly: () => {
      falling.forEach((s, i) => {
        s.visible = true;
        s.userData.t = -i * 0.03;
        s.userData.from = new THREE.Vector3(0.95 + (Math.random() - 0.5) * 0.15, COUNTER_TOP + 0.2, -0.1);
        s.position.copy(s.userData.from);
      });
    },
    wobble: () => { anim.wobble = 1; },
  };
}
