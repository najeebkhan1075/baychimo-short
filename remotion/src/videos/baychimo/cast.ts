// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so townsfolk in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, KID, PARENT, parka, CAPTAIN, traveller, fxPuff, fxShadow, fxContact, fxSplash,
  Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, PARK, HUT, SHOTS, V3, smooth, clamp01, BridgeState, shipLocal, sledPose, furCarrier,
  WALK0, FREE0, GRABBED0, PLANE0, BLIZZARD0, GONE0, LUCKILY0, UNLUCKY0, FOUND0, FURS0,
  TUB0, CLIMB0, INUIT0, NOBODY0,
} from "./story";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const vOf = (i: number) => (i * 7 + (i >> 2)) % 4;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const SWAPS: Record<number, number[]> = { 3: [WALK0], 4: [FREE0, GRABBED0, PLANE0], 5: [BLIZZARD0, GONE0], 6: [LUCKILY0, UNLUCKY0, FOUND0, FURS0], 7: [TUB0], 8: [CLIMB0], 9: [INUIT0, NOBODY0] };
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- cast by shot ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };

const whoOf = (i: number, o: Outfit, okey: string): Who => ({ i, o, okey });
const crewWho = (i: number) => whoOf(i, parka(i), `parka${i % 8}`);
const stand = (cam: CamInfo, t: number, out: Stage, who: Who, x: number, y: number, z: number,
  expr: Expr, scale = 1, mode: FrontOpts["mode"] = "stand", phase = 0, wave?: number) => {
  out.places.push(person(cam, who, x, y, z, { side: false, mirror: false },
    { mode, expr, blink: lidAt(t, who.i + 40), look: 0, phase, wave }, {}, scale));
  blob(out, x, y, z, scale);
};
const crew = (cam: CamInfo, t: number, out: Stage, i: number, x: number, y: number, z: number,
  expr: Expr, scale = 1, mode: FrontOpts["mode"] = "stand", phase = 0) =>
  stand(cam, t, out, crewWho(i), x, y, z, expr, scale, mode, phase);
/** walking figure: side view when crossing the lens, front when coming at it */
const walk = (cam: CamInfo, t: number, out: Stage, who: Who, x: number, y: number, z: number,
  dx: number, dz: number, expr: Expr, phase: number, scale = 1) => {
  const v = viewOf(cam, x, z, dx, dz);
  out.places.push(person(cam, who, x, y, z, v,
    { mode: "march", expr, blink: lidAt(t, who.i + 40), look: 0, phase },
    { mode: "march", expr, blink: lidAt(t, who.i + 40), phase, stride: Math.max(0.35, v.fs) }, scale));
  blob(out, x, y, z, scale);
};
const deckCrew = (cam: CamInfo, t: number, out: Stage, id: number, tau: number, expr: Expr, n = 6) => {
  const spots: [number, number][] = [[-20, 2.5], [-13, -3], [16, 3], [23, -2.5], [11, -3.4], [-26, -2], [28, 2]];
  for (let i = 0; i < n; i++) {
    const [lx, lz] = spots[i % spots.length];
    const p = shipLocal(id, tau, lx, 6.15, lz);
    crew(cam, t, out, i, p[0], p[1], p[2], i % 3 ? expr : "grin", 1.45);
  }
  const cap = shipLocal(id, tau, 9.5, 6.15, 3.8); // captain on deck by the bridge
  stand(cam, t, out, whoOf(90, CAPTAIN, "captain"), cap[0], cap[1], cap[2], expr, 1.5);
};
const hutMen = (cam: CamInfo, t: number, out: Stage, expr: Expr, n = 15, captainExpr?: Expr) => {
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 5), col = i % 5;
    const x = HUT[0] + 6.5 + col * 2.1 + (row % 2) * 0.9, z = HUT[2] + 3.5 - row * 2.3;
    if (i === 7) stand(cam, t, out, whoOf(90, CAPTAIN, "captain"), x, 0, z, captainExpr ?? expr, 1.2);
    else crew(cam, t, out, i, x, 0, z, i % 4 === 3 && expr === "grin" ? "smile" : expr, 1.15);
  }
};

/** everything with a face in shot `id` at time t. Shots 1 and 10 are empty:
 * the ghost ship sails with nobody on board. */
export const stage = (id: number, t: number, b: BridgeState, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1], tau = s.tau(t);
  LNAME = s.light;
  findSun(cam, SUN);
  // drifting mist over the ice in every exterior shot (no frozen spans)
  if (id !== 7) for (let i = 0; i < 5; i++) {
    const u = (tau * 0.05 + i * 0.21) % 1;
    out.fx.push({ key: `mist${q(u, 30)}`, cw: 600, ch: 600, draw: (p) => fxPuff(p, q(u, 30)),
      x: -34 + i * 17 + u * 14, y: 2.4 + u * 2.5, z: -26 + (i % 3) * 16, w: 13 + u * 7, h: 5 + u * 3, soft: true });
  }
  if (id === 2) {
    deckCrew(cam, t, out, id, tau, "smile");
    // trading post shore party with crates and fur bales
    for (let i = 0; i < 5; i++) crew(cam, t, out, 20 + i, -16 + i * 7.5, 0, 56 + (i % 2) * 3, i % 2 ? "grin" : "smile", 1.35);
    walk(cam, t, out, crewWho(26), -6 + Math.sin(tau * 0.5) * 6, 0, 50, Math.cos(tau * 0.5), 0, "smile", (t * 1.7) % 1, 1.35);
  }
  if (id === 3) {
    if (tau < WALK0) {
      deckCrew(cam, t, out, id, tau, tau > 12 ? "nervous" : "smile");
      for (let i = 0; i < 3; i++) { const p = shipLocal(id, tau, -8 + i * 9, 0, 9.5); crew(cam, t, out, 30 + i, p[0], 0, p[2], "nervous", 1.4); }
    } else {
      // the crew walks half a mile over the ice toward the Barrow houses
      const u = clamp01((tau - WALK0) / 2.33);
      for (let i = 0; i < 9; i++) {
        const uu = clamp01(u * 1.25 - i * 0.035);
        const x = 16 - i * 1.8 + uu * 4, z = 6 + uu * 46;
        walk(cam, t, out, i === 0 ? whoOf(90, CAPTAIN, "captain") : crewWho(i), x, 0, z, 0.1, 1, "nervous", (t * 1.9 + i * 0.31) % 1, 1.35);
      }
      deckCrew(cam, t, out, id, tau, "nervous", 2);
    }
  }
  if (id === 4) {
    if (tau < PLANE0) {
      deckCrew(cam, t, out, id, tau, tau < GRABBED0 ? "grin" : "shock");
      for (let i = 0; i < 4; i++) crew(cam, t, out, 30 + i, -2 + i * 6, 0, 16, tau < GRABBED0 ? "grin" : "nervous", 1.4);
    } else {
      hutMen(cam, t, out, "nervous", 15, "stern");
      if (tau < 22.6) for (let i = 0; i < 4; i++) // men boarding the aircraft
        walk(cam, t, out, crewWho(40 + i), -24 + i * 2.4 + (tau - PLANE0) * 2.2, 0, 27 - i * 1.4, 1, -0.3, "nervous", (t * 1.9 + i * 0.4) % 1, 1.3);
    }
  }
  if (id === 5) {
    if (tau < GONE0) hutMen(cam, t, out, "nervous", 12, "stern");
    else hutMen(cam, t, out, "shock", 15, "shock");
  }
  if (id === 6) {
    if (tau < FOUND0) {
      const expr: Expr = tau < UNLUCKY0 ? "relief" : "shock";
      hutMen(cam, t, out, expr, 15, tau < UNLUCKY0 ? "relief" : "nervous");
    } else if (tau < FURS0) {
      for (let i = 0; i < 6; i++) { const p = shipLocal(id, tau, -14 + i * 6, 0, 10); crew(cam, t, out, i, p[0], 0, p[2], "shock", 1.4); }
      const cap = shipLocal(id, tau, 2, 0, 13);
      stand(cam, t, out, whoOf(90, CAPTAIN, "captain"), cap[0], 0, cap[2], "dazed", 1.45);
    } else {
      // carrying the valuable furs off across the ice (bales drawn by world.ts)
      for (let i = 0; i < 5; i++) {
        const p = furCarrier(i, tau);
        walk(cam, t, out, crewWho(i), p[0], 0, p[2], 0.8, 0.6, "stern", (t * 1.8 + i * 0.37) % 1, 1.4);
      }
      const cap = shipLocal(id, tau, -2, 6.15, 3);
      stand(cam, t, out, whoOf(90, CAPTAIN, "captain"), cap[0], cap[1], cap[2], "stern", 1.5);
      deckCrew(cam, t, out, id, tau, "stern", 3);
    }
  }
  if (id === 7) {
    // kid + parent watching the toy boat circle the frozen bathtub
    const wonder = tau > TUB0;
    stand(cam, t, out, whoOf(78, { ...KID, skin: "#f5c9a0" }, "kid"), PARK[0] - 3.4, 0.36, PARK[2] - 3.9,
      wonder ? "grin" : "smile", 0.82, "stand", 0, wonder ? 0.6 + 0.4 * Math.sin(tau * 3) : undefined);
    stand(cam, t, out, whoOf(77, PARENT, "parent"), PARK[0] + 3.6, 0.36, PARK[2] - 3.7, wonder ? "grin" : "smile", 1.12);
  }
  if (id === 8) {
    if (tau < CLIMB0) {
      const sled = sledPose(tau);
      stand(cam, t, out, whoOf(60, traveller(0), "hunter0"), sled.pos[0] - 2.6, 0, sled.pos[2] + 1.4, "smile", 1.35);
      stand(cam, t, out, whoOf(61, traveller(1), "hunter1"), sled.pos[0] - 4.4, 0, sled.pos[2] - 0.6, "grin", 1.35);
      for (let i = 0; i < 3; i++) crew(cam, t, out, 62 + i, -18 + i * 7, 0, 30 - i * 4, "smile", 1.35);
    } else {
      // sailors climb the rope ladder; closing ice drives them back down
      const up = smooth((tau - CLIMB0) / 1.2), down = smooth((tau - CLIMB0 - 2.2) / 1.2);
      for (let i = 0; i < 3; i++) {
        const hgt = 1 + (up - down) * (4.6 - i * 1.7) + i * 0.4;
        const p = shipLocal(id, tau, 9 - i * 0.8, Math.max(0, hgt), 6.4);
        crew(cam, t, out, 70 + i, p[0], p[1], p[2], down > 0.3 ? "shock" : "nervous", 1.4, "march", (t * 2.2 + i * 0.33) % 1);
      }
      const deck = shipLocal(id, tau, 6, 6.15, 3.5);
      crew(cam, t, out, 73, deck[0], deck[1], deck[2], down > 0.3 ? "shock" : "grin", 1.45);
      for (let i = 0; i < 3; i++) { const p = shipLocal(id, tau, -4 + i * 7, 0, 11 + down * 7); crew(cam, t, out, 74 + i, p[0], 0, p[2], down > 0.3 ? "nervous" : "smile", 1.4); }
    }
  }
  if (id === 9) {
    // Inuit travellers, distant on the ice; then they walk on — nobody since
    const u = clamp01((tau - INUIT0) / 6.0);
    for (let i = 0; i < 4; i++) {
      const x = 14 - i * 4.0 - u * 12, z = 20 - i * 2.0 - u * 4;
      if (i === 0 && tau < NOBODY0) stand(cam, t, out, whoOf(80, traveller(2), "trav2"), x, 0, z, "shock", 1.35, "stand", 0, 0.8);
      else walk(cam, t, out, whoOf(80 + i, traveller(i), `trav${i}`), x, 0, z, -1, -0.25, "neutral", (t * 1.7 + i * 0.29) % 1, 1.35);
    }
  }
  void b;
  return out;
};

// ---------------- one-off effects ----------------
export const snapFx = (tau: number, at: V3, out: Stage) => {
  if (tau >= GRABBED0 && tau < GRABBED0 + 0.9) {
    const u = (tau - GRABBED0) / 0.9;
    out.fx.push({ key: `splash${q(u, 30)}`, cw: 800, ch: 800, draw: (p) => fxSplash(p, q(u, 30)), x: at[0], y: at[1], z: at[2], w: 18, h: 18 });
  }
};
export const quakeDustFx = (_tau: number, _out: Stage) => {};
export { FPS };
