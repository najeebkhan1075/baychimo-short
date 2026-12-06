// Baychimo world: Arctic sea / pack ice (y=0), a ~68 m steel cargo steamer
// near the origin, coast town z~70, wooden hut (-35,35), giant-bathtub
// analogy at PARK. Sky/light/post contracts and final look values unchanged
// from the bridge template. update(id, f, camera) is a pure function of id+f:
// ship pose, ice closing, smoke (crewed shots only), plane, dogsled, snow,
// drifting floes and mist all derive from story.ts anchors + tau.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, Kit, kitClone, prop, house } from "./build";
import { ctex, cloudHD, planksHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, snapFx, SU_SWING } from "./cast";
import {
  FPS, PARK, HUT, SHOTS, camAt, bridgeState, shipPose, shipLocal, blizzardAt, sledPose, furCarrier,
  smooth, clamp01, FOREGROUND, ShotDef, PLANE0, CLIMB0, FOUND0, FURS0, GONE0,
} from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_detailed", "tree_fat", "tree-high-round", "tree", "tree_cone", "plant_bushLarge", "plant_bushDetailed",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass", "lily_large", "lantern", "cart", "stall-red",
  "stall-green", "stall-bench", "banner-red", "banner-green", "windmill", "canoe"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 24 }, 2: { az: 150 }, 3: { az: 155 }, 4: { az: 150 }, 5: { az: 45 },
  6: { az: 155 }, 7: { az: -30, el: 18 }, 8: { az: 150 }, 9: { az: 155 }, 10: { az: 18 },
};
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const mat = (col: string, shininess = 25, extra: THREE.MeshPhongMaterialParameters = {}) =>
  twoTone(new THREE.MeshPhongMaterial({ color: col, specular: "#9aa4ae", shininess, ...extra }), 0.25);
const box = (g: THREE.Group, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, ry = 0) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh;
};
const cyl = (g: THREE.Group, r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 14) => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh;
};
/** cylinder between two points (booms, struts, rigging spars) */
const spar = (g: THREE.Group, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) => {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), m);
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  mesh.castShadow = true; g.add(mesh); return mesh;
};
const makeCrate = (s: number, col: string) => {
  const g = new THREE.Group();
  box(g, s, s, s, mat(col, 15), 0, s / 2, 0);
  box(g, s * 1.04, s * 0.14, s * 1.04, mat("#6e4b33", 10), 0, s * 0.5, 0);
  box(g, s * 1.04, s * 0.12, s * 1.04, mat("#7a5638", 10), 0, s * 0.94, 0);
  return g;
};
const makeBale = (s = 1) => { // fur bale: rectangular tan bundle tied with dark straps
  const g = new THREE.Group();
  box(g, 1.55 * s, 0.92 * s, 1.12 * s, mat("#b08a5a", 8), 0, 0.46 * s, 0);
  box(g, 1.62 * s, 0.2 * s, 1.19 * s, mat("#c09a68", 8), 0, 0.86 * s, 0);
  for (const dx of [-0.42, 0.42]) box(g, 0.1 * s, 0.98 * s, 1.18 * s, mat("#5a4028", 8), dx * s, 0.47 * s, 0);
  return g;
};

// ---------------- the ship ----------------
const STATIONS: [number, number, number][] = [ // x, half-beam, keel y (deck y = 6)
  [-34, 2.2, -0.4], [-31, 4.6, -2.4], [-24, 5.5, -3.1], [-10, 5.6, -3.2], [6, 5.6, -3.2],
  [18, 5.4, -3.1], [26, 4.7, -2.6], [31, 3.0, -1.2], [34, 0.25, 2.6],
];
const loft = (section: (hb: number, keel: number) => [number, number][]) => {
  const pos: number[] = [], uv: number[] = [];
  const ring = STATIONS.map(([x, hb, keel]) => section(hb, keel).map(([z, y]) => V(x, y, z)));
  for (let i = 0; i + 1 < ring.length; i++) for (let j = 0; j + 1 < ring[i].length; j++) {
    const a = ring[i][j], b = ring[i + 1][j], c = ring[i + 1][j + 1], d = ring[i][j + 1];
    for (const p of [a, b, c, a, c, d]) { pos.push(p.x, p.y, p.z); uv.push(p.x / 8, p.y / 8); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
};
const makeShip = () => {
  const g = new THREE.Group();
  const black = mat("#2e2a26", 45), red = mat("#8c3226", 35), white = mat("#f2ead8", 30),
    deckM = lam("shipDeck", () => ({ map: planksHD(), color: "#9a7a5c" })), steel = mat("#5a626e", 60),
    wood = mat("#7a5638", 15), snow = mat("#f4f8fc", 10), glass = mat("#1d2c3e", 90);
  const hullRed = new THREE.Mesh(loft((hb, keel) => [[-hb * 0.5, keel], [-hb * 0.92, Math.min(0.9, keel + 2.2)], [-hb, 0.9], [hb, 0.9], [hb * 0.92, Math.min(0.9, keel + 2.2)], [hb * 0.5, keel]]), red);
  const hullBlack = new THREE.Mesh(loft((hb) => [[-hb, 0.9], [-hb * 0.98, 6], [hb * 0.98, 6], [hb, 0.9]]), black);
  const deck = new THREE.Mesh(loft((hb) => [[-hb * 0.98, 6.02], [hb * 0.98, 6.02]]), deckM);
  for (const m of [hullRed, hullBlack, deck]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
  // bulwark segments following the deck edge + snow on the rail
  for (let i = 0; i + 1 < STATIONS.length; i++) {
    const [x0, h0] = STATIONS[i], [x1, h1] = STATIONS[i + 1];
    for (const s of [-1, 1]) {
      const len = Math.hypot(x1 - x0, h1 - h0);
      const seg = box(g, len, 1.15, 0.22, black, (x0 + x1) / 2, 6.55, s * (h0 + h1) / 2 * 0.98);
      seg.rotation.y = -s * Math.atan2(h1 - h0, x1 - x0);
      const cap = box(g, len, 0.16, 0.34, snow, (x0 + x1) / 2, 7.18, s * (h0 + h1) / 2 * 0.98);
      cap.rotation.y = seg.rotation.y;
    }
  }
  // portholes along both sides
  const portM = mat("#e8d9a8", 70, { emissive: "#4a3a18" });
  for (let x = -27; x <= 27; x += 4.5) for (const s of [-1, 1]) {
    const p = cyl(g, 0.34, 0.34, 0.18, portM, x, 3.9, s * 5.55, 12);
    p.rotation.x = Math.PI / 2;
  }
  // cargo hatches fore + aft, with fur bales and crates on deck
  for (const hx of [15.5, -15.5]) {
    box(g, 11, 1.7, 8.2, mat("#6e6258", 20), hx, 6.85, 0);
    box(g, 11.3, 0.28, 8.5, snow, hx, 7.82, 0);
  }
  const deckLoad: [number, number, number][] = [[12, 8.6, -2.4], [15, 8.6, 1.8], [18.5, 8.6, -1], [-12.5, 8.6, 2.2], [-16, 8.6, -2], [-19, 8.6, 1.4]];
  deckLoad.forEach(([x, y, z], i) => {
    const o = i % 2 ? makeBale(1.5) : makeCrate(1.9, ["#a8724a", "#8c6a42", "#7a8c5a"][i % 3]);
    o.position.set(x, y - 0.7, z); o.rotation.y = i * 0.7; g.add(o);
  });
  // white superstructure: two tiers + bridge with window band and wings
  box(g, 17, 4.6, 8.8, white, 0, 8.3, 0);
  box(g, 13, 2.7, 7.8, white, 0.5, 11.95, 0);
  box(g, 7.5, 2.5, 9.6, white, 4.5, 14.5, 0);
  box(g, 7.7, 1.05, 9.8, glass, 4.5, 15.05, 0);
  box(g, 8.1, 0.3, 10.2, snow, 4.5, 15.9, 0);
  box(g, 13.4, 0.26, 8.2, snow, 0.5, 13.42, 0);
  for (let x = -7; x <= 7; x += 2.3) for (const s of [-1, 1]) box(g, 1.15, 1.3, 0.16, glass, x, 9.1, s * 4.46);
  // funnel: black with a buff band (smoke added in world space)
  cyl(g, 1.65, 1.85, 6.4, black, -3.5, 16.4, 0, 20);
  cyl(g, 1.72, 1.72, 1.5, mat("#d9a441", 40), -3.5, 18.2, 0, 20);
  cyl(g, 1.7, 1.7, 0.5, mat("#14161c", 40), -3.5, 19.7, 0, 20);
  // lifeboat on davits, port side
  const boat = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 3.6, 6, 12), mat("#e8e2d2", 30));
  boat.rotation.z = Math.PI / 2; boat.scale.set(1, 1, 0.72); boat.position.set(-1, 11.6, 5.1); boat.castShadow = true; g.add(boat);
  box(g, 4.6, 0.3, 1.2, mat("#c2453a", 30), -1, 12.25, 5.1);
  // masts, booms, rigging
  const rig: number[] = [];
  for (const mx of [22, -22]) {
    cyl(g, 0.22, 0.34, 23, wood, mx, 17.5, 0, 10);
    box(g, 0.18, 0.18, 5.2, wood, mx, 25.5, 0);
    spar(g, V(mx, 7.5, 0), V(mx + (mx > 0 ? -7 : 7), 15.5, 3.6), 0.16, wood);
    spar(g, V(mx, 7.5, 0), V(mx + (mx > 0 ? -7 : 7), 15.5, -3.6), 0.16, wood);
    const top = V(mx, 28.8, 0);
    for (const [tx, tz] of [[mx > 0 ? 33.5 : -33.5, 0], [mx, 5.2], [mx, -5.2], [mx > 0 ? 8 : -8, 0]] as const)
      rig.push(top.x, top.y, top.z, tx, 7, tz);
  }
  rig.push(22, 28.8, 0, -22, 28.8, 0);
  const rigGeo = new THREE.BufferGeometry();
  rigGeo.setAttribute("position", new THREE.Float32BufferAttribute(rig, 3));
  g.add(new THREE.LineSegments(rigGeo, new THREE.LineBasicMaterial({ color: "#2a2e38" })));
  // windlass + anchor at the bow, snow patches on deck
  box(g, 2.6, 1.3, 3.4, steel, 27.5, 6.7, 0);
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.9 + hh(i, 3) * 0.9, 12, 8), snow);
    s.scale.y = 0.16; s.position.set(-26 + i * 6.5, 6.12, (hh(i, 5) - 0.5) * 4); s.receiveShadow = true; g.add(s);
  }
  g.traverse((o) => { o.frustumCulled = false; });
  return g;
};

// ---------------- plane / dogsled / bathtub ----------------
const makePlane = () => {
  const g = new THREE.Group();
  const red = mat("#c2453a", 45), cream = mat("#f2ead8", 40), glass = mat("#1d2c3e", 90);
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 4.6, 6, 14), red);
  fus.rotation.z = Math.PI / 2; fus.position.y = 1.55; fus.castShadow = true; g.add(fus);
  box(g, 2.2, 0.95, 1.55, glass, 0.9, 2.15, 0);
  box(g, 1.9, 0.16, 9.6, cream, 0.7, 2.85, 0);            // high wing
  box(g, 1.15, 0.13, 3.4, cream, -3.1, 2.0, 0);           // tailplane
  box(g, 1.2, 1.5, 0.14, red, -3.15, 2.6, 0);             // fin
  for (const s of [-1, 1]) {
    spar(g, V(0.7, 1.2, s * 0.7), V(0.7, 2.8, s * 2.6), 0.07, cream);
    box(g, 3.4, 0.14, 0.34, mat("#6e4b33", 20), 0.5, 0.16, s * 1.05); // skis
    spar(g, V(0.2, 0.25, s * 1.05), V(0.4, 1.1, s * 0.55), 0.07, cream);
    spar(g, V(1.4, 0.25, s * 1.05), V(1.2, 1.1, s * 0.55), 0.07, cream);
  }
  const propG = new THREE.Group(); propG.position.set(3.35, 1.55, 0);
  box(propG, 0.1, 2.9, 0.34, mat("#4a3426", 30), 0, 0, 0);
  box(propG, 0.1, 0.34, 2.9, mat("#4a3426", 30), 0, 0, 0);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), cream); propG.add(hub);
  g.add(propG);
  g.traverse((o) => { o.frustumCulled = false; });
  return { g, propG };
};
const makeDog = (col: string) => {
  const g = new THREE.Group(), m = mat(col, 12);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 9), m);
  body.scale.set(1.5, 0.85, 0.75); body.position.y = 0.58; body.castShadow = true; g.add(body);
  const head = box(g, 0.42, 0.36, 0.34, m, 0.62, 0.78, 0);
  box(g, 0.3, 0.2, 0.22, mat("#e8ddc4", 12), 0.92, 0.68, 0);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 7), m);
    ear.position.set(0.5, 1.05, s * 0.13); g.add(ear);
  }
  const legs: THREE.Mesh[] = [];
  for (const [lx, lz] of [[0.34, 0.16], [0.34, -0.16], [-0.34, 0.16], [-0.34, -0.16]] as const) {
    const leg = cyl(g, 0.055, 0.045, 0.55, m, lx, 0.28, lz, 7);
    legs.push(leg);
  }
  const tail = cyl(g, 0.05, 0.03, 0.55, m, -0.58, 0.82, 0, 7);
  tail.rotation.z = 0.9;
  void head;
  return { g, legs };
};
const makeSled = () => {
  const g = new THREE.Group(), wood = mat("#7a5638", 15);
  for (const s of [-1, 1]) {
    box(g, 3.4, 0.14, 0.16, wood, 0, 0.14, s * 0.55);
    const tip = box(g, 0.8, 0.14, 0.16, wood, 1.95, 0.34, s * 0.55); tip.rotation.z = 0.55;
    for (const lx of [-1.3, -0.4, 0.5, 1.3]) box(g, 0.12, 0.5, 0.12, wood, lx, 0.42, s * 0.55);
  }
  for (let i = 0; i < 6; i++) box(g, 0.42, 0.1, 1.3, wood, -1.45 + i * 0.58, 0.7, 0);
  spar(g, V(-1.7, 0.7, 0.55), V(-2.15, 1.55, 0.55), 0.06, wood);
  spar(g, V(-1.7, 0.7, -0.55), V(-2.15, 1.55, -0.55), 0.06, wood);
  spar(g, V(-2.15, 1.55, 0.55), V(-2.15, 1.55, -0.55), 0.06, wood);
  const bale = makeBale(1.15); bale.position.set(0.2, 0.75, 0); g.add(bale);
  const crate = makeCrate(0.95, "#a8724a"); crate.position.set(-1.0, 0.75, 0); g.add(crate);
  const dogs: { g: THREE.Group; legs: THREE.Mesh[] }[] = [];
  const cols = ["#8a6a4a", "#e8ddc4", "#5a4a3a", "#a87a52", "#3e3630"];
  const lines: number[] = [];
  for (let i = 0; i < 5; i++) {
    const d = makeDog(cols[i]);
    const dx = 3.6 + Math.floor(i / 2) * 1.9, dz = (i % 2 ? 1 : -1) * (0.55 + (i === 4 ? 0 : 0.35));
    d.g.position.set(i === 4 ? 7.6 : dx, 0, i === 4 ? 0 : dz);
    g.add(d.g); dogs.push(d);
    lines.push(1.8, 0.55, 0, d.g.position.x - 0.5, 0.6, d.g.position.z);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: "#4a3426" })));
  g.traverse((o) => { o.frustumCulled = false; });
  return { g, dogs };
};
const makeTub = () => {
  const g = new THREE.Group();
  const enamel = mat("#f4efe2", 70), gold = mat("#c9a24e", 60), chrome = mat("#b8c2cc", 90);
  // oval tub shell: lathe profile stretched along x
  const pts: THREE.Vector2[] = [];
  for (const [r, y] of [[0.2, 0.55], [1.05, 0.55], [1.55, 0.8], [1.78, 1.5], [1.86, 2.15], [1.92, 2.32]] as const)
    pts.push(new THREE.Vector2(r, y));
  const shell = new THREE.Mesh(new THREE.LatheGeometry(pts, 36), new THREE.MeshPhongMaterial({
    color: "#f4efe2", specular: "#ffffff", shininess: 70, side: THREE.DoubleSide }));
  twoTone(shell.material as THREE.MeshPhongMaterial, 0.2);
  shell.scale.set(2.05, 1, 1); shell.castShadow = true; shell.receiveShadow = true; g.add(shell);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.14, 12, 44), enamel);
  rim.rotation.x = Math.PI / 2; rim.scale.set(2.05, 1, 1); rim.position.y = 2.34; rim.castShadow = true; g.add(rim);
  for (const [fx, fz] of [[-2.9, 1.05], [2.9, 1.05], [-2.9, -1.05], [2.9, -1.05]] as const) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 9), gold);
    foot.scale.y = 1.5; foot.position.set(fx, 0.32, fz); foot.castShadow = true; g.add(foot);
  }
  // faucet at the west end: riser, gooseneck spout, two cross handles
  cyl(g, 0.11, 0.13, 1.15, chrome, -3.85, 2.85, 0, 10);
  const neck = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 10, 18, Math.PI), chrome);
  neck.position.set(-3.45, 3.42, 0); neck.rotation.z = 0; neck.castShadow = true; g.add(neck);
  cyl(g, 0.12, 0.15, 0.34, chrome, -3.03, 3.3, 0, 10);
  for (const s of [-1, 1]) {
    cyl(g, 0.07, 0.07, 0.4, chrome, -3.85, 3.05, s * 0.55, 8);
    box(g, 0.5, 0.09, 0.12, s < 0 ? mat("#c2453a", 50) : mat("#3f6fb5", 50), -3.85, 3.3, s * 0.55);
    box(g, 0.12, 0.09, 0.5, s < 0 ? mat("#c2453a", 50) : mat("#3f6fb5", 50), -3.85, 3.3, s * 0.55);
  }
  // icy water inside + circling ice chunks + the toy boat
  const water = new THREE.Mesh(new THREE.CircleGeometry(1.78, 36),
    new THREE.MeshPhongMaterial({ color: "#2a6e9e", specular: "#cfeeff", shininess: 130, emissive: "#0e2c42" }));
  water.rotation.x = -Math.PI / 2; water.scale.set(2.02, 1, 1); water.position.y = 2.02; g.add(water);
  const chunks: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22 + hh(i, 7) * 0.3, 0.3 + hh(i, 7) * 0.3, 0.14, 7), mat("#eef6fc", 20));
    c.castShadow = true; g.add(c); chunks.push(c);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.035, 8, 48),
    new THREE.MeshBasicMaterial({ color: "#dff2fc", transparent: true, opacity: 0.55 }));
  ring.rotation.x = Math.PI / 2; ring.scale.set(1.85, 1, 1); ring.position.y = 2.05; g.add(ring);
  const toy = new THREE.Group();
  const th = new THREE.Mesh(loft((hb, keel) => [[-hb * 0.5, keel], [-hb, 0.9], [hb, 0.9], [hb * 0.5, keel]]), mat("#2e2a26", 45));
  th.scale.setScalar(0.042); toy.add(th);
  box(toy, 0.62, 0.34, 0.4, mat("#f2ead8", 30), -0.05, 0.36, 0);
  cyl(toy, 0.09, 0.1, 0.42, mat("#2e2a26", 40), -0.22, 0.68, 0, 10);
  cyl(toy, 0.025, 0.03, 0.85, mat("#7a5638", 20), 0.55, 0.6, 0, 8);
  cyl(toy, 0.025, 0.03, 0.8, mat("#7a5638", 20), -0.62, 0.58, 0, 8);
  toy.scale.setScalar(2.1); g.add(toy);
  g.traverse((o) => { o.frustumCulled = false; });
  return { g, toy, chunks };
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private swing: Actor;
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private clouds: THREE.Mesh[] = [];
  private ship: THREE.Group;
  private smoke: THREE.Mesh[] = [];
  private hutSmoke: THREE.Mesh[] = [];
  private packFloes: { m: THREE.Mesh; a: number; rx: number; rz: number; s: number }[] = [];
  private fieldFloes: { m: THREE.Mesh; x: number; z: number; ph: number }[] = [];
  private channel: THREE.Mesh;
  private channelTex: THREE.Texture;
  private wake: THREE.Mesh;
  private plane: { g: THREE.Group; propG: THREE.Group };
  private sled: { g: THREE.Group; dogs: { g: THREE.Group; legs: THREE.Mesh[] }[] };
  private tub: { g: THREE.Group; toy: THREE.Group; chunks: THREE.Mesh[] };
  private ladder: THREE.Group;
  private carried: THREE.Group[] = [];
  private cache: THREE.Group;
  private snowPts: THREE.Points;
  private snowBase: Float32Array;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- static geography: pack-ice sea, snow coast, town, park ----
    const b = new Batch();
    const iceTex = ctex("baychimoIce", 1024, 1024, (g, r) => {
      g.fillStyle = "#dcecf6"; g.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 260; i++) { // floe plates
        g.fillStyle = ["#e8f2fa", "#d2e4f2", "#c4dcee", "#eef6fc"][i % 4];
        g.beginPath();
        const cx = r() * 1024, cy = r() * 1024, rad = 30 + r() * 90;
        for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2 + r() * 0.5; const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad * 0.7; k ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.closePath(); g.fill();
      }
      g.strokeStyle = "rgba(70,130,175,0.26)"; // dark water cracks between plates
      for (let i = 0; i < 90; i++) {
        g.lineWidth = 1.5 + r() * 3; g.beginPath();
        let x = r() * 1024, y = r() * 1024; g.moveTo(x, y);
        for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 260; y += (r() - 0.5) * 160; g.lineTo(x, y); }
        g.stroke();
      }
      for (let i = 0; i < 500; i++) { g.fillStyle = "rgba(255,255,255,0.75)"; g.fillRect(r() * 1024, r() * 1024, 8 + r() * 26, 3); }
    });
    iceTex.wrapS = iceTex.wrapT = THREE.RepeatWrapping; iceTex.repeat.set(9, 7);
    const sea = new THREE.PlaneGeometry(760, 560); sea.rotateX(-Math.PI / 2);
    b.add(sea, lam("seaIce", () => ({ map: iceTex })), new THREE.Matrix4().makeTranslation(0, -0.06, -40));
    const snowTex = ctex("baychimoSnow", 512, 512, (g, r) => {
      g.fillStyle = "#eef4fa"; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 200; i++) { g.fillStyle = r() < 0.5 ? "rgba(205,225,242,0.6)" : "rgba(255,255,255,0.8)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 24 + r() * 60, 8 + r() * 16, r(), 0, 7); g.fill(); }
    });
    snowTex.wrapS = snowTex.wrapT = THREE.RepeatWrapping; snowTex.repeat.set(10, 4);
    const coast = new THREE.PlaneGeometry(760, 150); coast.rotateX(-Math.PI / 2);
    b.add(coast, lam("coastSnow", () => ({ map: snowTex })), new THREE.Matrix4().makeTranslation(0, 0.32, 127));
    // distant snow hills on the horizon (north + east/west)
    const hillM = lam("snowHill", () => ({ color: "#d8e6f2" }));
    for (const [x, z, r, h] of [[-190, -230, 130, 34], [40, -270, 160, 42], [230, -200, 120, 30], [-290, -40, 110, 26], [300, 30, 120, 28]] as const) {
      const hill = new THREE.ConeGeometry(r, h, 22);
      b.add(hill, hillM, new THREE.Matrix4().makeTranslation(x, h / 2 - 3, z));
    }
    // coast town (Barrow): colourful houses facing the sea + trading post
    for (let i = 0; i < 8; i++) house(b, -44 + i * 12.5, 72 + (i % 2) * 4, Math.PI, 8, 7, 5.4 + (i % 3) * 0.9, i, 0.32);
    for (let i = 0; i < 6; i++) house(b, -36 + i * 14, 88 + (i % 2) * 4, Math.PI, 8.5, 7.5, 6 + ((i + 1) % 3), i + 3, 0.32);
    house(b, 22, 60, Math.PI, 12, 9, 7.5, 5, 0.32); // trading post
    // snow drifts + pines around town and park (never between park camera and tub)
    const driftM = lam("drift", () => ({ color: "#f2f7fc" }));
    for (let i = 0; i < 26; i++) {
      const d = new THREE.SphereGeometry(1.6 + hh(i, 9) * 2.6, 12, 8);
      b.add(d, driftM, new THREE.Matrix4().compose(V(-70 + hh(i, 11) * 150, 0.1, 54 + hh(i, 13) * 46),
        new THREE.Quaternion(), V(1, 0.24, 0.7)));
    }
    for (const [x, z] of [[-56, 66], [56, 64], [-52, 84], [52, 86], [-24, 96], [30, 98]] as const)
      prop(b, kit, "tree_cone", x, 0.32, z, 9);
    const lawn = new THREE.CircleGeometry(15, 36); lawn.rotateX(-Math.PI / 2);
    b.add(lawn, lam("parkDeck", () => ({ map: snowTex, color: "#d9c39a" })), new THREE.Matrix4().makeTranslation(PARK[0], 0.36, PARK[2]));
    for (const [dx, dz] of [[-17, 9], [17, 10], [-14, 16], [15, 17], [0, 20], [-19, 2], [19, 3]] as const)
      prop(b, kit, "tree_cone", PARK[0] + dx, 0.32, PARK[2] + dz, 7.5);
    prop(b, kit, "stall-bench", PARK[0] - 7.5, 0.36, PARK[2] + 4.5, 1.0);
    prop(b, kit, "lantern", PARK[0] + 7, 0.36, PARK[2] + 4, 3.0);
    for (const [x, z] of [[-30, 58], [34, 58]] as const) prop(b, kit, "lantern", x, 0.32, z, 3.0);
    b.build(R);

    // trading-post yard: crates, fur bales, barrels on the shore ice
    const yard = new THREE.Group();
    const yardLoad: [number, number][] = [[10, 52], [14, 54], [18, 51], [26, 53], [30, 55], [-12, 54], [-8, 52]];
    yardLoad.forEach(([x, z], i) => {
      const o = i % 2 ? makeBale(1.6) : makeCrate(2.0, ["#a8724a", "#7a8c5a", "#8c6a42"][i % 3]);
      o.position.set(x, 0.3, z); o.rotation.y = i * 0.8; yard.add(o);
    });
    for (let i = 0; i < 5; i++) cyl(yard, 0.62, 0.62, 1.5, mat(["#7a4a32", "#3f6fb5", "#8c3226"][i % 3], 30), 20 + i * 1.6, 1.05, 57);
    R.add(yard);

    // ---- wooden hut (-35, 35): log walls, snow roof, warm window, wood pile ----
    const hut = new THREE.Group(); hut.position.set(HUT[0], 0, HUT[2]); hut.rotation.y = 0.5;
    const logM = lam("hutLogs", () => ({ map: planksHD(), color: "#8a6a4a" }));
    box(hut, 7.5, 3.6, 5.4, logM, 0, 1.8, 0);
    for (const s of [-1, 1]) {
      const roof = box(hut, 8.3, 0.24, 3.6, mat("#5a4230", 15), 0, 4.45, s * 1.42);
      roof.rotation.x = s * 0.62;
      const snowCap = box(hut, 8.4, 0.2, 3.7, mat("#f4f8fc", 10), 0, 4.62, s * 1.42);
      snowCap.rotation.x = s * 0.62;
    }
    box(hut, 1.15, 2.3, 0.16, mat("#4a3426", 15), 1.6, 1.15, 2.76);
    box(hut, 1.25, 1.1, 0.16, mat("#ffca7a", 60, { emissive: "#8c5a18" }), -1.7, 2.0, 2.76);
    box(hut, 0.7, 1.7, 0.7, mat("#8a7a6a", 20), -2.6, 4.9, -0.8);
    for (let i = 0; i < 7; i++) {
      const log = cyl(hut, 0.17, 0.17, 2.2, mat("#6e4b33", 12), 4.6, 0.2 + Math.floor(i / 3) * 0.36, -1 + (i % 3) * 0.42, 8);
      log.rotation.z = Math.PI / 2;
    }
    const hutCrate = makeCrate(1.5, "#a8724a"); hutCrate.position.set(-4.8, 0, 2.2); hut.add(hutCrate);
    const hutBale = makeBale(1.3); hutBale.position.set(-4.6, 0, 0.2); hut.add(hutBale);
    hut.traverse((o) => { o.frustumCulled = false; });
    R.add(hut);

    // ---- ship + funnel smoke + open-water channel + wake ----
    this.ship = makeShip(); R.add(this.ship);
    const smokeMat = () => new THREE.MeshPhongMaterial({ color: "#d8dce0", transparent: true, opacity: 0.34, emissive: "#5a564c", depthWrite: false });
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), smokeMat());
      m.frustumCulled = false; m.renderOrder = 3; this.smoke.push(m); R.add(m);
    }
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), smokeMat());
      m.frustumCulled = false; m.renderOrder = 3; this.hutSmoke.push(m); R.add(m);
    }
    this.channelTex = ctex("baychimoWater", 512, 512, (g, r) => {
      g.fillStyle = "#17557e"; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 150; i++) {
        g.fillStyle = r() < 0.5 ? "rgba(140,210,240,0.5)" : "rgba(16,60,105,0.55)";
        g.fillRect(r() * 512, r() * 512, 36 + r() * 120, 4 + r() * 6);
      }
      for (let i = 0; i < 200; i++) { g.fillStyle = "rgba(255,255,255,0.65)"; g.fillRect(r() * 512, r() * 512, 10 + r() * 22, 3); }
    });
    this.channelTex.wrapS = this.channelTex.wrapT = THREE.RepeatWrapping; this.channelTex.repeat.set(5, 3);
    this.channel = new THREE.Mesh(new THREE.CircleGeometry(1, 40),
      new THREE.MeshPhongMaterial({ map: this.channelTex, color: "#cfeeff", specular: "#e8f6ff", shininess: 120, emissive: "#123a56", transparent: true, opacity: 0.96 }));
    this.channel.rotation.x = -Math.PI / 2; this.channel.position.y = 0.04; this.channel.receiveShadow = true;
    this.channel.frustumCulled = false; R.add(this.channel);
    this.wake = new THREE.Mesh(new THREE.PlaneGeometry(46, 13),
      new THREE.MeshBasicMaterial({ color: "#eaf6fc", transparent: true, opacity: 0.5, depthWrite: false }));
    this.wake.rotation.x = -Math.PI / 2; this.wake.position.y = 0.07; this.wake.frustumCulled = false; R.add(this.wake);

    // ---- ice floes: pack ring that closes on the hull + drifting field ----
    const floeMats = [mat("#eef6fc", 18), mat("#dcecf6", 18), mat("#cfe2f0", 18)];
    const floeGeo = (i: number) => new THREE.CylinderGeometry(1, 0.82, 0.75, 7);
    for (let i = 0; i < 72; i++) {
      const m = new THREE.Mesh(floeGeo(i), floeMats[i % 3]);
      const s = 1.5 + hh(i, 17) * 3.2;
      m.scale.set(s, 0.55 + hh(i, 19) * 0.7, s * (0.65 + hh(i, 23) * 0.5));
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
      this.packFloes.push({ m, a: (i / 72) * Math.PI * 2 + hh(i, 29) * 0.3, rx: 39 + hh(i, 31) * 30, rz: 12.5 + hh(i, 37) * 17, s });
      R.add(m);
    }
    for (let i = 0; i < 120; i++) {
      const x = -175 + hh(i, 41) * 350, z = -155 + hh(i, 43) * 200;
      if (z > 46 || (x > 62 && z > 48) || Math.hypot(x, z + 6) < 46) continue; // keep town/park/ship clear
      const m = new THREE.Mesh(floeGeo(i), floeMats[i % 3]);
      const s = 2.0 + hh(i, 47) * 5;
      m.scale.set(s, 0.9 + hh(i, 53) * 1.6, s * (0.6 + hh(i, 59) * 0.55));
      m.rotation.y = hh(i, 61) * 3;
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
      this.fieldFloes.push({ m, x, z, ph: hh(i, 67) * 6.28 });
      R.add(m);
    }
    // pressure-ridge ice blocks scattered on the field
    const ridge = new THREE.Group();
    for (let i = 0; i < 46; i++) {
      const x = -150 + hh(i, 71) * 300, z = -130 + hh(i, 73) * 165;
      if (z > 42 || Math.hypot(x, z + 6) < 50) continue;
      const blk = box(ridge, 2.4 + hh(i, 79) * 2.4, 1.1 + hh(i, 83), 1.6 + hh(i, 89) * 1.6, floeMats[i % 3], x, 0.55, z, hh(i, 97) * 3);
      blk.rotation.z = (hh(i, 101) - 0.5) * 0.8; blk.rotation.x = (hh(i, 103) - 0.5) * 0.5;
    }
    R.add(ridge);

    // ---- plane, dogsled, bathtub, ladder, carried furs ----
    this.plane = makePlane(); R.add(this.plane.g);
    this.sled = makeSled(); R.add(this.sled.g);
    this.tub = makeTub(); this.tub.g.scale.setScalar(0.92); this.tub.g.position.set(PARK[0], 0.36, PARK[2]); R.add(this.tub.g);
    this.ladder = new THREE.Group();
    const ropeM = mat("#8a6a4a", 10);
    for (const s of [-1, 1]) spar(this.ladder, V(9 + s * 0.55, 7.1, 5.6), V(9 + s * 0.55, 0.1, 7.6), 0.055, ropeM);
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      spar(this.ladder, V(8.45, 6.7 - u * 6.2, 5.75 + u * 1.75), V(9.55, 6.7 - u * 6.2, 5.75 + u * 1.75), 0.05, ropeM);
    }
    R.add(this.ladder);
    for (let i = 0; i < 5; i++) { const bale = makeBale(1.25); this.carried.push(bale); R.add(bale); }
    this.cache = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const bale = makeBale(1.5);
      bale.position.set(17 + (i % 3) * 2.6, Math.floor(i / 3) * 1.15, 13 + (i % 2) * 2.2);
      bale.rotation.y = i * 0.6; this.cache.add(bale);
    }
    R.add(this.cache);

    // ---- blizzard snow particles (shot 5) ----
    const N = 2400;
    this.snowBase = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      this.snowBase[i * 3] = -95 + hh(i, 107) * 190;
      this.snowBase[i * 3 + 1] = hh(i, 109) * 46;
      this.snowBase[i * 3 + 2] = -70 + hh(i, 113) * 150;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.snowBase), 3));
    const flake = ctex("snowFlake", 64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.55, "rgba(255,255,255,0.85)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });
    this.snowPts = new THREE.Points(snowGeo, new THREE.PointsMaterial({
      map: flake, color: "#ffffff", size: 0.55, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false }));
    this.snowPts.frustumCulled = false; this.snowPts.renderOrder = 4; this.snowPts.layers.set(NOINK);
    R.add(this.snowPts);

    this.swing = new Actor(R, swingGeo);
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    const bliz = id === 5 ? blizzardAt(tau) : 0;
    if (bliz > 0.01) for (let i = 0; i < 5; i++)
      (su["c" + i].value as THREE.Color).lerp(new THREE.Color(1.45, 1.47, 1.52), bliz * 0.88);
    if (bliz > 0.01) { // whiteout: fog closes in and whitens
      this.fog.color.lerp(new THREE.Color(1.6, 1.62, 1.66), bliz * 0.85);
      this.fog.near = L.fogNear + (6 - L.fogNear) * bliz;
      this.fog.far = L.fogFar + (85 - L.fogFar) * bliz;
    }
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden" && bliz < 0.5;
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mtl = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mtl.map = this.cloudMaps[s.light][i % 4];
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- ship pose, smoke, channel, wake, pack ice ----
    const pose = shipPose(id, tau);
    this.ship.visible = pose.visible;
    this.ship.position.set(...pose.pos);
    this.ship.rotation.set(pose.pitch, pose.yaw, pose.roll, "YXZ");
    const funnel = shipLocal(id, tau, -3.5, 19.9, 0);
    for (let i = 0; i < this.smoke.length; i++) {
      const m = this.smoke[i], u = (tau * 0.22 + i / this.smoke.length) % 1;
      m.visible = pose.visible && pose.smoke > 0.03;
      if (!m.visible) continue;
      m.position.set(funnel[0] - u * 14 - u * u * 6, funnel[1] + u * 12, funnel[2] + u * 5 + Math.sin(tau * 1.4 + i) * 0.7);
      const sc2 = (1.0 + u * 3.8) * (0.55 + 0.45 * pose.smoke);
      m.scale.set(sc2, sc2 * 0.72, sc2);
      (m.material as THREE.MeshPhongMaterial).opacity = 0.36 * pose.smoke * (1 - u) * smooth(u / 0.12);
    }
    const hutSmokeOn = id === 4 || id === 5 || id === 6;
    for (let i = 0; i < this.hutSmoke.length; i++) {
      const m = this.hutSmoke[i], u = (tau * 0.3 + i / this.hutSmoke.length) % 1;
      m.visible = hutSmokeOn;
      if (!m.visible) continue;
      m.position.set(HUT[0] - 2.2 - u * 4.5, 5.9 + u * 4.2, HUT[2] - 1.6 + u * 1.4);
      const sc2 = 0.4 + u * 1.5;
      m.scale.set(sc2, sc2 * 0.75, sc2);
      (m.material as THREE.MeshPhongMaterial).opacity = 0.45 * (1 - u);
    }
    this.channel.visible = pose.visible && pose.iceClose < 0.38;
    if (this.channel.visible) {
      const open = 1.18 - pose.iceClose;
      this.channel.position.set(pose.pos[0], 0.04, pose.pos[2]);
      this.channel.rotation.z = -pose.yaw;
      this.channel.scale.set(47 * open, 17 * open, 1);
      this.channelTex.offset.x = -(tau * 0.03 % 1); this.channelTex.offset.y = (tau * 0.017 % 1);
    }
    this.wake.visible = pose.visible && pose.wake > 0.04;
    if (this.wake.visible) {
      const stern = shipLocal(id, tau, -52, 0, 0);
      this.wake.position.set(stern[0], 0.07, stern[2]);
      this.wake.rotation.z = -pose.yaw;
      (this.wake.material as THREE.MeshBasicMaterial).opacity = 0.42 * pose.wake;
    }
    const packOn = pose.visible && pose.iceClose > 0.22;
    for (let i = 0; i < this.packFloes.length; i++) {
      const fl = this.packFloes[i];
      fl.m.visible = packOn;
      if (!packOn) continue;
      const spread = 1.85 - 0.85 * pose.iceClose; // floes close in as iceClose -> 1
      const lx = Math.cos(fl.a) * fl.rx * spread, lz = Math.sin(fl.a) * fl.rz * spread;
      const cs = Math.cos(pose.yaw), sn = Math.sin(pose.yaw);
      fl.m.position.set(
        pose.pos[0] + lx * cs + lz * sn + Math.sin(tau * 0.22 + i * 1.7) * 0.5,
        0.12 + Math.sin(tau * 0.8 + i * 2.3) * 0.09,
        pose.pos[2] - lx * sn + lz * cs + Math.cos(tau * 0.19 + i) * 0.5);
      fl.m.rotation.y = fl.a + tau * 0.012 * (i % 2 ? 1 : -1);
      fl.m.rotation.z = Math.sin(tau * 0.6 + i) * 0.03;
    }
    for (const fl of this.fieldFloes) { // the whole field drifts, never frozen
      fl.m.position.set(fl.x + Math.sin(tau * 0.045 + fl.ph) * 2.4, 0.1 + Math.sin(tau * 0.7 + fl.ph) * 0.1, fl.z + Math.cos(tau * 0.038 + fl.ph) * 1.8);
      fl.m.rotation.y += 0; // pure function: set from tau below
      fl.m.rotation.y = fl.ph + tau * 0.008;
    }

    // ---- plane: parked by the hut, then takes 22 men away (shot 4) ----
    const planeOn = id === 4 && tau > PLANE0 - 0.4;
    this.plane.g.visible = planeOn;
    if (planeOn) {
      const u = smooth((tau - 21.9) / 2.9); // takeoff run + climb away east
      const x = -20 + u * 105, z = 24 - u * 62, y = Math.max(0, (u - 0.22)) * 34;
      this.plane.g.position.set(x, y, z);
      this.plane.g.rotation.order = "YXZ";
      this.plane.g.rotation.y = 0.53;
      this.plane.g.rotation.z = -0.2 * smooth((u - 0.3) / 0.5);
      this.plane.g.rotation.x = -0.16 * smooth((u - 0.2) / 0.4);
      this.plane.propG.rotation.x = tau * 55;
    }
    // ---- dogsled (shot 8 approach; parked far off in shot 9) ----
    this.sled.g.visible = id === 8 || id === 9;
    if (id === 8) {
      const sp = sledPose(tau);
      this.sled.g.position.set(sp.pos[0], 0, sp.pos[2]);
      this.sled.g.rotation.y = sp.yaw;
      const trot = sp.speed * (tau < CLIMB0 ? 1 : 0);
      this.sled.dogs.forEach((d, di) => {
        d.g.position.y = Math.abs(Math.sin(tau * 7 + di * 1.3)) * 0.09 * trot;
        d.legs.forEach((leg, li) => { leg.rotation.z = Math.sin(tau * 7 + di * 1.3 + (li % 2) * Math.PI) * 0.55 * trot; });
      });
    } else if (id === 9) {
      this.sled.g.position.set(18, 0, 34);
      this.sled.g.rotation.y = 2.4;
      this.sled.dogs.forEach((d) => { d.g.position.y = 0; d.legs.forEach((leg) => { leg.rotation.z = 0; }); });
    }
    // ---- bathtub analogy (shot 7): toy boat circles the frozen tub ----
    this.tub.g.visible = id === 7;
    if (id === 7) {
      const ang = tau * 0.85; // one lap ~7.4 s: the merry-go-round reads clearly
      const rx = 2.35, rz = 1.12;
      this.tub.toy.position.set(Math.cos(ang) * rx, 2.06 + Math.sin(tau * 2.6) * 0.035, Math.sin(ang) * rz);
      this.tub.toy.rotation.y = Math.atan2(-Math.cos(ang) * rz, -Math.sin(ang) * rx);
      this.tub.toy.rotation.z = Math.sin(tau * 2.2) * 0.06;
      this.tub.chunks.forEach((ch, i) => {
        const a2 = ang * 0.92 + (i / this.tub.chunks.length) * Math.PI * 2;
        const rr = 0.82 + (i % 3) * 0.14;
        ch.position.set(Math.cos(a2) * rx * rr, 2.05 + Math.sin(tau * 2 + i) * 0.02, Math.sin(a2) * rz * rr * 1.25);
        ch.rotation.y = a2 + i;
      });
    }
    // ---- rope ladder (shot 8 climb) + carried furs / cache (shot 6) ----
    this.ladder.visible = id === 8 && tau > CLIMB0 - 0.6;
    if (this.ladder.visible) {
      this.ladder.position.set(...pose.pos);
      this.ladder.rotation.set(pose.pitch, pose.yaw, pose.roll, "YXZ");
    }
    const carryOn = id === 6 && tau >= FURS0;
    this.carried.forEach((bale, i) => {
      const cyc = ((tau - FURS0) * 0.16 + i * 0.23) % 1;
      bale.visible = carryOn && cyc < 0.5;
      if (bale.visible) {
        const p = furCarrier(i, tau);
        bale.position.set(p[0], 1.05 + Math.abs(Math.sin(tau * 3.6 + i)) * 0.08, p[2]);
        bale.rotation.y = i * 0.7;
      }
    });
    this.cache.visible = id === 6 && tau >= FOUND0;

    // ---- blizzard snow ----
    this.snowPts.visible = bliz > 0.02;
    if (this.snowPts.visible) {
      const pos = this.snowPts.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const bx = this.snowBase[i * 3], by = this.snowBase[i * 3 + 1], bz = this.snowBase[i * 3 + 2];
        pos.setXYZ(i,
          -95 + ((bx + 95 + tau * 17) % 190),
          46 - ((46 - by + tau * 7.5) % 46),
          bz + Math.sin(tau * 2.2 + i) * 1.6);
      }
      pos.needsUpdate = true;
      (this.snowPts.material as THREE.PointsMaterial).opacity = 0.92 * bliz;
    }
    void GONE0;

    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, bridgeState(id, t), { pos: cam.position, right });
    snapFx(tau, shipLocal(id, tau, 14, 2, 8), st);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (p.geo !== "swing" && !this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = p.geo === "swing" ? this.swing : this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = p.geo === "swing" ? true : L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    if (!used.includes(this.swing)) this.swing.mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
const swingGeo = (() => { const g = new THREE.PlaneGeometry(700 * SU_SWING, 2300 * SU_SWING); g.translate(0, -(1150 - 20) * SU_SWING, 0); return g; })();
void boxGeo; void clamp01;
