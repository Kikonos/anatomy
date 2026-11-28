// A380-800 at 1:… in world units of U per metre. Wing, high-lift devices and gear geometry,
// shared by the build and (inlined) by the page. Pure: no kit imports.
export const U = 5; // world units per metre
export const ZF = 80; // fuselage axis height above the base plate
export const FUS_A = 17.85; // fuselage half-width (7.14 m)
export const FUS_B = 21; // fuselage half-height (8.41 m)
export const FUS_R = FUS_B;
// fuselage stations: [x, centre rise, half-width, half-height], nose to tail
export const STATIONS = [
  [182.6, 1.2, 1.2, 2],
  [181, 1.6, 4.2, 6.5],
  [178.5, 1.8, 8, 11],
  [174, 1.6, 11.6, 15.2],
  [168, 1.2, 14.6, 18.3],
  [160, 0.6, 16.8, 20.2],
  [150, 0, 17.85, 21],
  [120, 0, 17.85, 21],
  [90, 0, 17.85, 21],
  [60, 0, 17.85, 21],
  [30, 0, 17.85, 21],
  [0, 0, 17.85, 21],
  [-30, 0, 17.85, 21],
  [-60, 0, 17.85, 21],
  [-95, 0, 17.85, 21],
  [-115, 2.6, 15.6, 18.4],
  [-135, 5.6, 12.4, 14.6],
  [-155, 8.6, 8.3, 9.8],
  [-172, 11, 4.6, 5.4],
  [-182, 12.4, 2.4, 2.8],
];
export function stationAt(x) {
  for (let i = 0; i + 1 < STATIONS.length; i++) {
    const [x0, c0, a0, b0] = STATIONS[i], [x1, c1, a1, b1] = STATIONS[i + 1];
    if (x <= x0 && x >= x1) { const t = (x0 - x) / (x0 - x1 || 1); return [c0 + (c1 - c0) * t, a0 + (a1 - a0) * t, b0 + (b1 - b0) * t]; }
  }
  return [0, FUS_A, FUS_B];
}
export const NOSE_X = 182; // 72.7 m overall
export const TAIL_X = -182;

// ---- wing -------------------------------------------------------------------------
export const ROOT_Y = 18.5; // the wing roots on the belly fairing's side face
export const KINK_Y = 75;
export const TIP_Y = 199.5; // 79.8 m span
export const ROOT_LE = 45;
export const SWEEP = Math.tan((36 * Math.PI) / 180); // leading-edge sweep
export const DIHEDRAL = Math.tan((5.6 * Math.PI) / 180);
export const ROOT_Z = ZF - 27; // wing mid-plane at the root, on the belly fairing
export const FAIRING = { x: -45, y: -ROOT_Y, w: 100, d: 2 * ROOT_Y, r: 6 };
export const FAIRING_Z0 = ZF - FUS_B - 12, FAIRING_Z1 = ZF - FUS_B;
const ROOT_CHORD = 88.5, KINK_CHORD = 55, TIP_CHORD = 20;
const ROOT_T = 10, KINK_T = 6, TIP_T = 2.4;
const lerp = (a, b, t) => a + (b - a) * t;

export const leX = (y) => ROOT_LE - (y - ROOT_Y) * SWEEP;
export function chordAt(y) {
  return y <= KINK_Y ? lerp(ROOT_CHORD, KINK_CHORD, (y - ROOT_Y) / (KINK_Y - ROOT_Y)) : lerp(KINK_CHORD, TIP_CHORD, (y - KINK_Y) / (TIP_Y - KINK_Y));
}
export function thickAt(y) {
  return y <= KINK_Y ? lerp(ROOT_T, KINK_T, (y - ROOT_Y) / (KINK_Y - ROOT_Y)) : lerp(KINK_T, TIP_T, (y - KINK_Y) / (TIP_Y - KINK_Y));
}
export const zMid = (y) => ROOT_Z + (y - ROOT_Y) * DIHEDRAL;
// thickness shares of the upper and lower surface at chord fraction c
const FU = [[0, 0], [0.03, 0.3], [0.12, 0.55], [0.4, 0.64], [0.58, 0.58], [0.76, 0.44], [0.88, 0.26], [1, 0.05]];
const FL = [[0, 0], [0.03, 0.22], [0.12, 0.35], [0.4, 0.36], [0.58, 0.31], [0.76, 0.2], [0.88, 0.1], [1, 0]];
const table = (T, c) => {
  for (let i = 1; i < T.length; i++) if (c <= T[i][0]) return lerp(T[i - 1][1], T[i][1], (c - T[i - 1][0]) / (T[i][0] - T[i - 1][0]));
  return T[T.length - 1][1];
};
// a point on the wing surface: side ±1, span y (absolute), chord fraction c, surface "u" or "l"
export function wingPoint(side, y, c, surface) {
  const x = leX(y) - c * chordAt(y);
  const t = thickAt(y);
  const z = surface === "u" ? zMid(y) + t * table(FU, c) : surface === "l" ? zMid(y) - t * table(FL, c) : zMid(y);
  return [x, side * y, z];
}
const section = (side, y, list) => list.map(([c, s]) => wingPoint(side, y, c, s));
export const BOX = [[0.12, "u"], [0.4, "u"], [0.58, "u"], [0.76, "u"], [0.76, "l"], [0.4, "l"], [0.12, "l"]];
export const NOSE = [[0, "m"], [0.03, "u"], [0.12, "u"], [0.12, "l"], [0.03, "l"]];
export const TAIL = [[0.76, "u"], [0.88, "u"], [1, "u"], [1, "l"], [0.88, "l"], [0.76, "l"]];
export const boxSections = (side, y0, y1) => [section(side, y0, BOX), section(side, y1, BOX)];
export const noseSections = (side, y0, y1) => [section(side, y0, NOSE), section(side, y1, NOSE)];
export const tailSections = (side, y0, y1) => [section(side, y0, TAIL), section(side, y1, TAIL)];

// high-lift devices and spoilers (spans in absolute y)
export const SLATS = [[ROOT_Y, 42], [42, 70], [84, 104], [104, 122], [135, 153], [153, 172], [172, 196]];
export const FLAPS = [[ROOT_Y, 47], [47, 74], [77, 104], [104, 130]];
export const AILERONS = [[133, 156], [156, 177], [177, 196]];
export const SPOILERS = [[22, 36], [36, 50], [50, 64], [64, 74], [78, 91], [91, 104], [104, 117], [117, 130]];
// fixed leading- and trailing-edge pieces in the gaps
export const LE_FIXED = [[70, 84], [122, 135], [196, TIP_Y]];
export const TE_FIXED = [[74, 77], [130, 133], [196, TIP_Y]];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function turn(p, o, u, a) {
  const v = sub(p, o), c = Math.cos(a), s = Math.sin(a), d = dot(u, v), x = cross(u, v);
  return [o[0] + v[0] * c + x[0] * s + u[0] * d * (1 - c), o[1] + v[1] * c + x[1] * s + u[1] * d * (1 - c), o[2] + v[2] * c + x[2] * s + u[2] * d * (1 - c)];
}
// rotate every point of the sections about the hinge line a→b, by `deg`, the sign chosen so `probe` moves along `want`
function hinge(sections, a, b, deg, probe, want, shift = [0, 0, 0]) {
  const u = unit(sub(b, a));
  const rad = (deg * Math.PI) / 180;
  const sign = dot(sub(turn(probe, a, u, 0.1), probe), want) >= 0 ? 1 : -1;
  return sections.map((s) => s.map((p) => add(turn(p, a, u, sign * rad), shift)));
}
const down = [0, 0, -1], up = [0, 0, 1];
// a slat: droops about its rear upper edge and runs forward on its track
export function slatAt(side, [y0, y1], deg) {
  const base = noseSections(side, y0, y1);
  if (deg <= 0) return base;
  const a = wingPoint(side, y0, 0.12, "u"), b = wingPoint(side, y1, 0.12, "u");
  const reach = 0.035 * chordAt((y0 + y1) / 2) * (deg / 23);
  return hinge(base, a, b, deg, wingPoint(side, (y0 + y1) / 2, 0, "m"), down, [reach, 0, -reach * 0.35]);
}
// a Fowler flap: runs aft on its track and turns down about its leading edge
export function flapAt(side, [y0, y1], deg) {
  const base = tailSections(side, y0, y1);
  if (deg <= 0) return base;
  const a = wingPoint(side, y0, 0.76, "u"), b = wingPoint(side, y1, 0.76, "u");
  const reach = 0.22 * chordAt((y0 + y1) / 2) * Math.min(1, deg / 26);
  return hinge(base, a, b, deg, wingPoint(side, (y0 + y1) / 2, 1, "u"), down, [-reach, 0, -reach * 0.22]);
}
// a spoiler panel lying on the wing box, hinged at its leading edge
export function spoilerAt(side, [y0, y1], deg) {
  const lift = 0.7;
  const s = (y) => {
    const a = wingPoint(side, y, 0.58, "u"), b = wingPoint(side, y, 0.76, "u");
    return [a, b, add(b, [0, 0, lift]), add(a, [0, 0, lift])];
  };
  const base = [s(y0 + 0.6), s(y1 - 0.6)];
  if (deg <= 0) return base;
  const a = wingPoint(side, y0 + 0.6, 0.58, "u"), b = wingPoint(side, y1 - 0.6, 0.58, "u");
  return hinge(base, a, b, deg, wingPoint(side, (y0 + y1) / 2, 0.76, "u"), up);
}

// ---- engines ------------------------------------------------------------------------
export const ENGINE_Y = [77, 128.5]; // 15.4 m and 25.7 m out
export const NAC_R = 8.8; // nacelle radius (fan 2.95 m)
export const NAC_LEN = 37;
export function engineAt(y) {
  const lower = wingPoint(1, y, 0.12, "l")[2];
  const z = lower - 3.2 - NAC_R;
  const front = leX(y) + 22;
  return { y, z, front, rear: front - NAC_LEN };
}

// ---- landing gear: 22 wheels -------------------------------------------------------------
export const GROUND = ZF - 53; // where the tyres would meet the ground
const wingGearPivot = () => {
  const y = 30, x = -25;
  const c = (leX(y) - x) / chordAt(y);
  return wingPoint(1, y, c, "l")[2];
};
// axis: the hinge axis; swing: the direction the lower end moves as it retracts
export const GEARS = [
  { name: "nose", x: 130, y: 0, pivot: ZF - 8, wheelR: 3.2, wheelW: 2, track: 2.6, axles: [0], hinge: [0, 1, 0], swing: [1, 0, 0] },
  { name: "body.near", x: -52, y: 7, pivot: ZF - 10, wheelR: 3.5, wheelW: 2.4, track: 3.1, axles: [-9, 0, 9], hinge: [0, 1, 0], swing: [-1, 0, 0] },
  { name: "body.far", x: -52, y: -7, pivot: ZF - 10, wheelR: 3.5, wheelW: 2.4, track: 3.1, axles: [-9, 0, 9], hinge: [0, 1, 0], swing: [-1, 0, 0] },
  { name: "wing.near", x: -25, y: 30, pivot: wingGearPivot(), wheelR: 3.5, wheelW: 2.4, track: 3.1, axles: [-6, 6], hinge: [1, 0, 0], swing: [0, -1, 0] },
  { name: "wing.far", x: -25, y: -30, pivot: wingGearPivot(), wheelR: 3.5, wheelW: 2.4, track: 3.1, axles: [-6, 6], hinge: [1, 0, 0], swing: [0, 1, 0] },
].map((g) => ({ ...g, len: g.pivot - GROUND - g.wheelR }));

const gRing = (c, r, e1, e2, n) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return [c[0] + r * (Math.cos(t) * e1[0] + Math.sin(t) * e2[0]), c[1] + r * (Math.cos(t) * e1[1] + Math.sin(t) * e2[1]), c[2] + r * (Math.cos(t) * e1[2] + Math.sin(t) * e2[2])]; });
// the parts of one gear leg, extended (down = 1) or retracted (down = 0): [{ kind, sections, centre, hub? }]
export function gearParts(g, down) {
  const top = [g.x, g.y, g.pivot];
  const angle = (1 - down) * (Math.PI / 2);
  const u = g.hinge;
  // sign so the lower end swings along g.swing
  const probe = turn([g.x, g.y, g.pivot - 10], top, u, 0.1);
  const sign = dot(sub(probe, [g.x, g.y, g.pivot - 10]), g.swing) >= 0 ? 1 : -1;
  const T = (p) => turn(p, top, u, sign * angle);
  const parts = [];
  const axleZ = g.pivot - g.len;
  const bogie = g.axles.length > 1;
  const legEnd = bogie ? axleZ + 1.4 : axleZ;
  const X = [1, 0, 0], Y = [0, 1, 0];
  const tube = (z0, z1, r, n = 14) => [gRing([g.x, g.y, z0], r, X, Y, n), gRing([g.x, g.y, z1], r, X, Y, n)];
  parts.push({ kind: "leg", sections: tube(g.pivot - 0.2, g.pivot - g.len * 0.55, bogie ? 1.7 : 1.3) });
  parts.push({ kind: "piston", sections: tube(g.pivot - g.len * 0.55, legEnd, bogie ? 1.15 : 0.9) });
  if (bogie) {
    const x0 = g.x + g.axles[0] - 1.4, x1 = g.x + g.axles[g.axles.length - 1] + 1.4;
    const box = (x) => [[x, g.y - 0.9, axleZ - 0.8], [x, g.y + 0.9, axleZ - 0.8], [x, g.y + 0.9, axleZ + 1.4], [x, g.y - 0.9, axleZ + 1.4]];
    parts.push({ kind: "beam", sections: [box(x0), box(x1)] });
  }
  for (const ax of g.axles) {
    const cx = g.x + ax;
    const XZ = [[1, 0, 0], [0, 0, 1]];
    parts.push({ kind: "axle", sections: [gRing([cx, g.y - g.track - g.wheelW / 2, axleZ], 0.7, ...XZ, 10), gRing([cx, g.y + g.track + g.wheelW / 2, axleZ], 0.7, ...XZ, 10)] });
    for (const s of [-1, 1]) {
      const wy = g.y + s * g.track;
      const a = gRing([cx, wy - g.wheelW / 2, axleZ], g.wheelR, ...XZ, 22), b = gRing([cx, wy + g.wheelW / 2, axleZ], g.wheelR, ...XZ, 22);
      const face = s > 0 ? wy + g.wheelW / 2 + 0.02 : wy - g.wheelW / 2 - 0.02;
      parts.push({ kind: "wheel", sections: [a, b], hub: gRing([cx, face, axleZ], g.wheelR * 0.55, ...XZ, 18), side: s });
    }
  }
  return parts.map((p) => {
    const sections = p.sections.map((sec) => sec.map(T));
    const all = sections.flat();
    const centre = all.reduce((acc, q) => [acc[0] + q[0] / all.length, acc[1] + q[1] / all.length, acc[2] + q[2] / all.length], [0, 0, 0]);
    return { ...p, sections, hub: p.hub && p.hub.map(T), centre };
  });
}
