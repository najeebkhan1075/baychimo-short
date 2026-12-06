// Baychimo timeline. Boundaries timed to voice/sentences.json sentence starts
// (235 words, 67.809 s, 21 sentences). TOTAL 2034 f at 30 fps.
// Geography: sea / pack-ice plane y=0, ship (~68 m steel cargo steamer) near
// the origin, coast town houses z~70, wooden hut (-35, 35), giant-bathtub
// analogy at PARK (90, 0, 78). Ship pose is a pure function of shot id + tau.
export const FPS = 30;
export const TOTAL = 2034;
export const D0 = 0.0;
export const UP = 0;
export const PARK: V3 = [90, D0, 78];
export const HUT: V3 = [-35, D0, 35];
export const TOWN_Z = 70;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// anchors (sentences.json sentence starts, seconds)
export const SETTING0 = 3.752, TRAPPED0 = 9.608, WALK0 = 14.097;
export const FREE0 = 16.427, GRABBED0 = 19.231, PLANE0 = 21.036;
export const BLIZZARD0 = 25.024, GONE0 = 28.091, LUCKILY0 = 30.185, UNLUCKY0 = 32.121;
export const FOUND0 = 34.636, FURS0 = 37.808, WHY0 = 40.928, TUB0 = 42.522;
export const DECADES0 = 49.931, CLIMB0 = 52.972, INUIT0 = 56.54, NOBODY0 = 60.949;
export const CALLBACK0 = 62.543, END0 = 67.809;

// ---------------- ship pose: pure function of shot id + tau ----------------
export type ShipPose = {
  pos: V3; yaw: number; roll: number; pitch: number;
  smoke: number;      // 0..1 funnel smoke (only while crewed, shots 2-4)
  iceClose: number;   // 0 open water .. 1 packed tight in ice
  visible: boolean; wake: number;
};
export const shipPose = (id: number, tau: number): ShipPose => {
  const rock = (a: number, p: number) => a * Math.sin(tau * p);
  switch (id) {
    case 1: // hook: ghost ship alone in pack ice, slow drift/turn, no crew
      return { pos: [tau * 0.35, 0, -2], yaw: 0.38 + tau * 0.008, roll: rock(0.012, 0.7), pitch: rock(0.006, 0.55), smoke: 0, iceClose: 1, visible: true, wake: 0 };
    case 2: { // setting: sailing east along the Arctic coast, fully crewed
      const u = clamp01((tau - SETTING0) / 5.856);
      return { pos: [-18 + 30 * u, 0.12 * Math.sin(tau * 1.3), -8], yaw: -0.05, roll: rock(0.02, 1.1), pitch: rock(0.01, 0.9), smoke: 1, iceClose: 0.12, visible: true, wake: 1 };
    }
    case 3: { // trapped: floes close around the hull; crew leaves over the ice
      const c = 0.25 + 0.75 * smooth((tau - TRAPPED0) / 3.2);
      return { pos: [2, 0, -4], yaw: 0.2, roll: rock(0.014, 0.8) * (1.2 - c), pitch: rock(0.006, 0.6), smoke: tau < WALK0 ? 0.9 : 0.35, iceClose: c, visible: true, wake: 0 };
    }
    case 4: { // broken free briefly, grabbed again, plane leaves, hut watch
      const free = smooth((tau - FREE0) / 2.6);
      const grab = smooth((tau - GRABBED0) / 1.7);
      const ice = Math.min(1, lerp(0.95, 0.08, free) + 0.92 * grab);
      return {
        pos: [2 + 13 * free, 0.1 * Math.sin(tau * 1.2) * (1 - grab), -4 - 2 * free],
        yaw: 0.2 - 0.16 * free + 0.1 * grab, roll: rock(0.018, 1.0) * (1 - 0.7 * grab), pitch: rock(0.008, 0.8),
        smoke: tau < PLANE0 ? 1 : 0.45, iceClose: ice,
        visible: true, wake: free * (1 - grab),
      };
    }
    case 5: // blizzard: still there in the whiteout, gone when it clears
      return { pos: [15, 0, -6], yaw: 0.14, roll: rock(0.01, 0.7), pitch: 0, smoke: 0, iceClose: 1, visible: tau < GONE0, wake: 0 };
    case 6: // relief/shock at the hut (ship absent), then found far south in ice
      return { pos: [-4, 0, -18], yaw: -0.3 + 0.01 * Math.sin(tau * 0.4), roll: rock(0.01, 0.65), pitch: rock(0.005, 0.5), smoke: 0, iceClose: 1, visible: tau >= FOUND0, wake: 0 };
    case 7: // bathtub analogy: the real ship is not in this place
      return { pos: [0, 0, -200], yaw: 0, roll: 0, pitch: 0, smoke: 0, iceClose: 1, visible: false, wake: 0 };
    case 8: { // decades of sightings; closing ice drives the climbers off
      const c = 0.5 + 0.5 * smooth((tau - CLIMB0 - 1.6) / 2.0);
      return { pos: [4, 0, -8], yaw: 0.46, roll: rock(0.012, 0.7), pitch: rock(0.006, 0.55), smoke: 0, iceClose: c, visible: true, wake: 0 };
    }
    case 9: // 1969: frozen in, seen from far off
      return { pos: [-8, 0, -24], yaw: 0.16, roll: rock(0.008, 0.6), pitch: 0, smoke: 0, iceClose: 1, visible: true, wake: 0 };
    default: // 10 callback: alone drifting in ice at sunset, no people
      return { pos: [-3 + (tau - CALLBACK0) * 0.8, 0, -6], yaw: 0.42 + (tau - CALLBACK0) * 0.006, roll: rock(0.014, 0.65), pitch: rock(0.007, 0.5), smoke: 0, iceClose: 0.88, visible: true, wake: 0 };
  }
};
/** ship-local point (x along hull, bow +x; y up from waterline; z to port) -> world */
export const shipLocal = (id: number, tau: number, x: number, y: number, z: number): V3 => {
  const p = shipPose(id, tau), c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  return [p.pos[0] + x * c + z * s, p.pos[1] + y, p.pos[2] - x * s + z * c];
};
/** blizzard strength 0..1 (shot 5 whiteout, clears at GONE0) */
export const blizzardAt = (tau: number) => smooth((tau - BLIZZARD0) / 1.1) * (1 - smooth((tau - GONE0 + 0.25) / 0.9));

export type Light = "day" | "golden";
export type Crowd = "crew" | "hut" | "analogy" | "hunters" | "travellers" | "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 113, light: "golden", crowd: "none", tau: (t) => t },
  { id: 2, a: 113, b: 288, light: "day", crowd: "crew", tau: (t) => t },
  { id: 3, a: 288, b: 493, light: "day", crowd: "crew", tau: (t) => t },
  { id: 4, a: 493, b: 751, light: "day", crowd: "hut", tau: (t) => t },
  { id: 5, a: 751, b: 906, light: "golden", crowd: "hut", tau: (t) => t },
  { id: 6, a: 906, b: 1228, light: "day", crowd: "hut", tau: (t) => t },
  { id: 7, a: 1228, b: 1498, light: "golden", crowd: "analogy", tau: (t) => t },
  { id: 8, a: 1498, b: 1696, light: "day", crowd: "hunters", tau: (t) => t },
  { id: 9, a: 1696, b: 1876, light: "day", crowd: "travellers", tau: (t) => t },
  { id: 10, a: 1876, b: TOTAL, light: "golden", crowd: "none", tau: (t) => t },
];
export const XFADE: Record<number, number> = { 2: 8, 7: 8, 8: 8, 10: 8 };
export const FLASH_AT = 113;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
export type BridgeState = ShipPose & { sunk: boolean };
export const bridgeState = (id: number, t: number): BridgeState => ({ ...shipPose(id, SHOTS[id - 1].tau(t)), sunk: false });

// camera grammar unchanged: smootherstep glides 18-40 f, creeping holds,
// rolls ~4 deg, impact kick when the ice grabs her again.
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });

// 1 hook: alone in pack ice at sunset, slow push (ship fills the width)
const S1a = (f: number) => dolly([64, 22, 54], [-2, 9, -2], pushK(f, 0, 0.0024), { fov: 50 });
const S1b = (f: number) => dolly([52, 16, 48], [-4, 9, -2], pushK(f, 58, 0.0018), { fov: 48, roll: -0.04 });
// 2 setting: from over the sea, ship sailing with the coast town behind her
const S2a = (f: number) => dolly([-72, 34, -92], [0, 6, 14], pushK(f, 113, 0.0016), { fov: 50 });
const S2b = (f: number) => dolly([-44, 20, -64], [4, 7, 4], pushK(f, 215, 0.002, 0.0035, 28), { fov: 48, roll: 0.035 });
// 3 trapped (ice closing, from the shore side) then CUT to the walk to Barrow
const S3a = (f: number) => dolly([58, 24, 54], [0, 8, -4], pushK(f, 288, 0.0018), { fov: 50 });
const S3b = (f: number) => dolly([52, 16, -36], [2, 3, 40], pushK(f, 423, 0.0022), { fov: 48, roll: -0.035 });
// 4 free in open water, then CUT to hut + plane with the ship beyond
const S4a = (f: number) => dolly([66, 22, 56], [6, 8, -4], pushK(f, 493, 0.0017), { fov: 50 });
const S4b = (f: number) => dolly([-62, 14, 66], [-12, 7, 16], pushK(f, 631, 0.0018), { fov: 50, roll: 0.035 });
// 5 blizzard from the hut toward the ship, then CUT closer: empty ice, shocked men
const S5a = (f: number) => dolly([-56, 12, 60], [8, 8, -2], pushK(f, 751, 0.0018), { fov: 50 });
const S5b = (f: number) => dolly([-54, 7.5, 56], [-26, 4, 28], pushK(f, 843, 0.0022, 0.004, 26), { fov: 48, roll: -0.04 });
// 6 hut relief/shock close, then CUT to the ship found south, furs carried off
const S6a = (f: number) => dolly([-46, 5.5, 52], [-33, 2.2, 34], pushK(f, 906, 0.002), { fov: 44 });
const S6b = (f: number) => dolly([46, 20, 52], [-4, 8, -14], pushK(f, 1039, 0.0018), { fov: 50, roll: 0.035 });
// 7 bathtub analogy at PARK: giant tub, toy boat circling, kid + parent beside
const S7a = (f: number) => dolly([PARK[0] - 2.5, 5.4, PARK[2] - 14.5], [PARK[0], 1.7, PARK[2]], pushK(f, 1228, 0.0012), { fov: 50 });
const S7b = (f: number) => dolly([PARK[0] + 5.5, 5.6, PARK[2] - 14], [PARK[0], 1.7, PARK[2]], pushK(f, 1400, 0.0015), { fov: 50, roll: -0.03 });
// 8 dogsled hunters approach, then CUT to the ladder climb as ice closes
const S8a = (f: number) => dolly([-30, 18, 62], [2, 8, -6], pushK(f, 1498, 0.0018), { fov: 50 });
const S8b = (f: number) => dolly([38, 11, 34], [10, 7, -4], pushK(f, 1589, 0.002), { fov: 48, roll: 0.04 });
// 9 travellers distant on the ice, ship frozen beyond; slow push, empty horizon
const S9a = (f: number) => dolly([42, 14, 54], [-8, 4, -14], pushK(f, 1696, 0.0018), { fov: 50 });
const S9b = (f: number) => dolly([34, 10, 46], [-10, 7, -18], pushK(f, 1828, 0.002), { fov: 48, roll: -0.035 });
// 10 callback: ship alone at sunset, slow pull-back (dolly factor > 1)
const S10a = (f: number) => dolly([58, 19, 52], [-2, 9, -6], Math.exp(0.0016 * Math.max(0, f - 1876)), { fov: 50 });
const S10b = (f: number) => dolly([66, 24, 58], [-2, 9, -6], Math.exp(0.0013 * Math.max(0, f - 1960)), { fov: 50, roll: 0.03 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 58, dur: 28, s: S1b }],
  2: [{ f: 113, s: S2a }, { f: 215, dur: 30, s: S2b }],
  3: [{ f: 288, s: S3a }, { f: 423, cut: true, s: S3b }],
  4: [{ f: 493, s: S4a }, { f: 631, cut: true, s: S4b }],
  5: [{ f: 751, s: S5a }, { f: 843, cut: true, s: S5b }],
  6: [{ f: 906, s: S6a }, { f: 1039, cut: true, s: S6b }],
  7: [{ f: 1228, s: S7a }, { f: 1400, dur: 30, s: S7b }],
  8: [{ f: 1498, s: S8a }, { f: 1589, cut: true, s: S8b }],
  9: [{ f: 1696, s: S9a }, { f: 1828, dur: 26, s: S9b }],
  10: [{ f: 1876, s: S10a }, { f: 1960, dur: 28, s: S10b }],
};
const KICKS: [number, number][] = [[GRABBED0, 0.8]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(SHOTS[id - 1].tau(T(f)));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 113, cInf: 0 },
  { f: 288, cInf: 0 },
  { f: 423, cInf: 10, focus: () => [2, 2, 30] },
  { f: 493, cInf: 0 },
  { f: 631, cInf: 0 },
  { f: 751, cInf: 0 },
  { f: 843, cInf: 10, focus: () => [-33, 2, 34] },
  { f: 906, cInf: 10, focus: () => [-33, 2, 34] },
  { f: 1039, cInf: 0 },
  { f: 1228, cInf: 7, focus: () => [PARK[0], 2, PARK[2]] },
  { f: 1498, cInf: 0 },
  { f: 1589, cInf: 10, focus: (f) => shipLocal(8, f / FPS, 6, 5, 6) },
  { f: 1696, cInf: 0 },
  { f: 1876, cInf: 0 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];

/** dogsled path (shot 8): hunters drive in from the shore toward the ship, then stop */
export const sledPose = (tau: number): { pos: V3; yaw: number; speed: number } => {
  const u = smooth((tau - DECADES0) / 2.6);
  const x = -40 + 30 * u, z = 44 - 24 * u;
  return { pos: [x, 0, z], yaw: Math.atan2(24, 30), speed: u > 0 && u < 1 ? 1 : 0 };
};
/** fur carriers (shot 6, after FURS0): men shuttle bales from the hull to a cache on the ice */
export const furCarrier = (i: number, tau: number): V3 => {
  const cyc = ((tau - FURS0) * 0.16 + i * 0.23) % 1;
  const tri = cyc < 0.5 ? cyc * 2 : 2 - cyc * 2; // out loaded, back empty
  const a = shipLocal(6, tau, 10 - i * 3, 0, 9), b: V3 = [16 + i * 2.5, 0, 14];
  return [a[0] + (b[0] - a[0]) * tri, 0, a[2] + (b[2] - a[2]) * tri];
};
