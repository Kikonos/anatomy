// Fig: a desk model of a four-engined double-deck airliner (A380-800 proportions) on a display stand.
// Scrub through a flight: slats, flaps, spoilers, gear and reversers move as they would.
// node build.mjs [--light] [--audit]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../kit/iso-kit.mjs";
import * as G from "../../kit/lathe.mjs";
import * as A from "../../kit/audit.mjs";
import { kitScript } from "../../scripts/inline-kit.mjs";
import * as W from "./geom.mjs";
import { loftOf, lfSvg } from "./loft.mjs";
import * as M from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";
const WIDTH = 720;
const HEIGHT = 500;
const AZIMUTH = 50;
const ELEVATION = 26;

const { ZF, FUS_B: R0 } = W;
const PLATE = { x: -70, y: -48, w: 150, d: 96, r: 8 };
const PLATE_H = 12, FOOT_H = 5;

// ---- fit ---------------------------------------------------------------------------
const tips = [1, -1].map((side) => W.wingPoint(side, W.TIP_Y, 0, "m"));
const FIN_TOP = ZF + 86;
const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [W.NOSE_X, 0, ZF], [W.NOSE_X, 0, ZF - R0], [W.TAIL_X - 14, 0, FIN_TOP], [W.TAIL_X, 0, ZF + 15], ...tips, ...tips.map((p) => [p[0] - 20, p[1], p[2]]), [W.engineAt(128.5).front, 128.5, W.engineAt(128.5).z - W.NAC_R]],
  WIDTH,
  HEIGHT,
  { pad: 26, azimuth: AZIMUTH, elevation: ELEVATION },
);
const V = G.viewOf(P);
const L = G.lightOf(P);
const KS = G.scaleOf(P);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const Dots = (points, style) => k.dotsSvg(points, style);
const path3 = (points, closed = false) => k.pathOf(points.map(at), closed);
const FX = (y = 0, z = ZF) => G.frameOf([0, y, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
const FZ = (x, y) => G.frameOf([x, y, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0]);

// ---- recorder ----------------------------------------------------------------------
const R = A.recorder(P);
const put = (name, ref, svg, shapes = [], { bias = 0, attrs } = {}) => {
  const item = R.put({ name, at: ref, bias, svg, shapes, piece: "ac" });
  item.ref = ref;
  if (attrs) item.attrs = attrs;
  return item;
};
const centroid = (sections) => {
  const all = sections.flat();
  return all.reduce((acc, p) => [acc[0] + p[0] / all.length, acc[1] + p[1] / all.length, acc[2] + p[2] / all.length], [0, 0, 0]);
};
const AXES = {
  x: { a: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], i: 0, ui: 1, vi: 2 },
  y: { a: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], i: 1, ui: 2, vi: 0 },
  z: { a: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], i: 2, ui: 0, vi: 1 },
};
const ccw = (poly) => {
  const area = poly.reduce((sum, [x, y], i) => { const [x2, y2] = poly[(i + 1) % poly.length]; return sum + x * y2 - x2 * y; }, 0);
  return area < 0 ? [...poly].reverse() : poly;
};
// record a loft as thin prism slices along `axis` (each slice extrudes the section at its middle)
function loftShapes(sections, axis, name, slices = 6, meta = {}) {
  const X = AXES[axis];
  const out = [];
  for (let k2 = 0; k2 + 1 < sections.length; k2++) {
    const A0 = sections[k2], B0 = sections[k2 + 1];
    const s0 = A0[0][X.i], s1 = B0[0][X.i];
    for (let i = 0; i < slices; i++) {
      const t = (i + 0.5) / slices;
      const poly = A0.map((p, j) => [p[X.ui] + (B0[j][X.ui] - p[X.ui]) * t, p[X.vi] + (B0[j][X.vi] - p[X.vi]) * t]);
      const lo = s0 + ((s1 - s0) * i) / slices, hi = s0 + ((s1 - s0) * (i + 1)) / slices;
      out.push(R.solid(A.prism({ o: [0, 0, 0], a: X.a, u: X.u, v: X.v }, ccw(poly), lo, hi, { name: i ? `${name}~${k2}.${i}` : name, ...meta })));
    }
  }
  return out;
}
function loft(name, sections, axis, { tone = "hi", crease = "faint", sharp = [], inner = "", extra = "", bias = 0, slices = 6, meta = {}, attrs } = {}) {
  const svg = lfSvg(loftOf(sections, P, V, L, { sharp }), { tone, crease, inner }) + extra;
  return put(name, centroid(sections), svg, loftShapes(sections, axis, name, slices, meta), { bias, attrs });
}
function slab(name, plan, z, h, { tone = "mid", steps = 3, bevel = 0.5, crease, inner = "", extra = "", bias = 0 } = {}) {
  return put(name, [plan.x + plan.w / 2, plan.y + plan.d / 2, z + h / 2], S(k.slabOf(plan, z, h, P, steps, bevel), { tone, crease, inner }) + extra, [R.solid(A.slab(plan, z, h, { name }, steps))], { bias });
}
function turned(name, F, profile, { tone = "hi", crease, inner = "", extra = "", lathe = {}, bias = 0, attrs } = {}) {
  const mid = (profile[0][0] + profile[profile.length - 1][0]) / 2;
  return put(name, G.pointOf(F, mid, 0, 0), S(G.solidOf(profile, F, P, lathe), { tone, crease, inner }) + extra, [R.solid(A.solid(F, profile, { name }))], { bias, attrs });
}
const byDepth = (points) => [...points].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));

// ---- base plate and stand ------------------------------------------------------------
const halo = `<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`;
for (const [x, y] of byDepth(k.corners(PLATE, 20))) {
  const name = R.nameFor("stand.foot");
  put(name, [x, y, -PLATE_H - 2], S(k.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }) + S(k.cylinder(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }), [
    R.solid(A.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.6, { name: name + ".pad" })),
    R.solid(A.cylinder(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, { name })),
  ]);
}
{
  const screws = k.corners(PLATE, 9);
  const extra = Ln(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }) + Ln(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }) + Dots(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 });
  put("stand.plate", [5, 0, -PLATE_H / 2], S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: "mid" }) + extra, [R.solid(A.slab(PLATE, -PLATE_H, PLATE_H, { name: "stand.plate" }, 8))], { bias: -0.5 });
  const strip = { x: PLATE.x + 12, y: PLATE.y + PLATE.d - 13, w: 92, d: 7, r: 1 };
  const t = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 4, 5, strip.y + 0.8, 0.6, [2, 3.6], P);
  slab("ruler", strip, 0, 0.6, { tone: "lo", crease: "none", bevel: 0, extra: Ln(t.minor, { tone: "lo" }) + Ln(t.major, { tone: "mid" }) + Dots([at([strip.x + 2, strip.y + 3.5, 0.6]), at([strip.x + strip.w - 2, strip.y + 3.5, 0.6])], { size: 0.45 }) });
  const label = { x: PLATE.x + 12, y: PLATE.y + 12, w: 30, d: 14, r: 1.2 };
  const rules = [[4, 22], [4, 17], [4, 25]].map(([a, b], i) => Ln(k.lineOnTop([label.x + a, label.y + 4 + i * 3], [label.x + b, label.y + 4 + i * 3], 0.8, P), { tone: "lo", free: true })).join("");
  slab("label", label, 0, 0.8, { tone: "lo", bevel: 0, steps: 4, extra: Ln(k.planOutline(k.insetPlan(label, 1.6), 0.8, P, 4), { tone: "faint" }) + rules + Dots([at([label.x + 2.6, label.y + 2.6, 0.8]), at([label.x + label.w - 2.6, label.y + label.d - 2.6, 0.8])], { size: 0.42 }) });
}
// flight selector: a knurled knob with one tick per phase
const KNOB = [52, 24], KNOB_R = 11, KNOB_Z = 6;
const KNOB_FROM = -0.8 * Math.PI, KNOB_SPAN = 1.6 * Math.PI;
{
  const [x, y] = KNOB;
  put("knob.base", [x, y, 1], S(k.cylinder(x, y, 15, 0, 2, P, 48, 0.5), { tone: "lo" }) + Ln(k.radialTicks(x, y, 14.6, 20, 2, 2, [1.2, 2.6], P, KNOB_FROM, KNOB_SPAN).major, { tone: "mid" }) + Ln(k.radialTicks(x, y, 14.6, 20, 2, 2, [1.2, 2.6], P, KNOB_FROM, KNOB_SPAN).minor, { tone: "lo" }), [R.solid(A.cylinder(x, y, 15, 0, 2, { name: "knob.base" }))]);
  put("knob", [x, y, KNOB_Z / 2 + 1], S(k.cylinder(x, y, KNOB_R, 2, KNOB_Z, P, 56, 0.6), { tone: "hi", crease: "lo", inner: Ln(k.knurl(x, y, KNOB_R, 2.4, 2 + KNOB_Z - 0.4, 60, P, 0.3), { tone: "lo" }) }) + Ln(k.ring(x, y, KNOB_R - 2, 2 + KNOB_Z, P, 48), { tone: "faint" }), [R.solid(A.cylinder(x, y, KNOB_R, 2, KNOB_Z, { name: "knob" }))]);
}
const COLUMN = [5, 0];
const CRADLE_Z = W.FAIRING_Z0;
{
  const [x, y] = COLUMN;
  turned("stand.collar", FZ(x, y), [[0, 9], [3, 9]], { tone: "mid", extra: Dots(G.dotsOf(FZ(x, y), 3, 7.4, 8, P, { all: true }), { size: 0.45 }) });
  turned("stand.column", FZ(x, y), [[3, 4.2], [CRADLE_Z - 6, 3.2]], { tone: "mid", crease: "none", inner: Ln(G.arcOf(FZ(x, y), 18, 4.2 - (15 / (CRADLE_Z - 9)) * 1, P, { slope: -1 / (CRADLE_Z - 9) }), { tone: "faint" }) });
  turned("stand.head", FZ(x, y), [[CRADLE_Z - 6, 5.4], [CRADLE_Z - 3, 5.4]], { tone: "mid" });
  slab("stand.saddle", { x: x - 9, y: -7, w: 18, d: 14, r: 1.5 }, CRADLE_Z - 3, 3, { tone: "mid", steps: 3, bevel: 0.4, extra: Dots([at([x - 6.5, 4.5, CRADLE_Z]), at([x + 6.5, 4.5, CRADLE_Z])], { size: 0.45 }) });
}

// ---- fuselage: elliptical stations lofted nose to tail ---------------------------------------
const NSEC = 56;
const ellipseAt = (x, c, a, b) => Array.from({ length: NSEC }, (_, i) => { const t = (i / NSEC) * Math.PI * 2; return [x, Math.cos(t) * a, ZF + c + Math.sin(t) * b]; });
const skinSide = (x, z) => { const [c, a, b] = W.stationAt(x); const h = (z - ZF - c) / b; return a * Math.sqrt(Math.max(0, 1 - h * h)); };
const skinTop = (x, y) => { const [c, a, b] = W.stationAt(x); const h = y / a; return ZF + c + b * Math.sqrt(Math.max(0, 1 - h * h)); };
// windows and doors on the near (+y) side
const onSkin = (x, z) => [x, skinSide(x, z) + 0.05, z];
const MAIN_Z = ZF - 5, UPPER_Z = ZF + 9.5;
const DOORS = { main: [[133, 138.4], [93, 98.4], [36, 41.4], [-24, -18.6], [-78, -72.6]], upper: [[124, 128.6], [64, 68.6], [-52, -47.4]] };
function doorPath([x0, x1], zc, h) {
  const pts = [];
  for (let i = 0; i <= 6; i++) pts.push(onSkin(x0 + ((x1 - x0) * i) / 6, zc - h / 2));
  for (let i = 0; i <= 6; i++) pts.push(onSkin(x1, zc - h / 2 + (h * i) / 6));
  for (let i = 0; i <= 6; i++) pts.push(onSkin(x1 - ((x1 - x0) * i) / 6, zc + h / 2));
  for (let i = 0; i <= 6; i++) pts.push(onSkin(x0, zc + h / 2 - (h * i) / 6));
  return path3(pts, true);
}
const windowsIn = (s0, s1, z, doors) => {
  const out = [];
  for (let x = Math.ceil((s1 + 1.4) / 2.6) * 2.6; x < Math.min(s0 - 1.2, 146); x += 2.6) {
    if (x < -86) continue;
    if (doors.some(([a, b]) => x > a - 1.8 && x < b + 1.8)) continue;
    out.push(at(onSkin(x, z)));
  }
  return out;
};
const ST = W.STATIONS;
const silhouette = [[], []];
for (const [x, c, a, b] of ST) {
  // where the ellipse's normal is square to the view: cos t·Vy/a + sin t·Vz/b = 0
  const t0 = Math.atan2(-V[1] * b, V[2] * a);
  [t0, t0 + Math.PI].forEach((t, side) => silhouette[side].push([x, Math.cos(t) * a, ZF + c + Math.sin(t) * b]));
}
for (let i = 0; i + 1 < ST.length; i++) {
  const [x0, c0, a0, b0] = ST[i], [x1, c1, a1, b1] = ST[i + 1];
  const sections = [ellipseAt(x0, c0, a0, b0), ellipseAt(x1, c1, a1, b1)];
  const inside = (list) => list.filter(([a, b]) => a >= x1 && b <= x0);
  const doorLines = inside(DOORS.main).map((d) => doorPath(d, MAIN_Z - 1.4, 9)).join("") + inside(DOORS.upper).map((d) => doorPath(d, UPPER_Z - 1, 7.4)).join("");
  let extra = Ln(doorLines, { tone: "lo" }) + Dots([...windowsIn(x0, x1, MAIN_Z, DOORS.main), ...windowsIn(x0, x1, UPPER_Z, DOORS.upper)], { size: 0.5, tone: "mid" });
  if (x1 === 160) {
    // flight deck windscreen between the decks, a closed strip on the skin
    const zs = [ZF + 2, ZF + 5.4];
    const pts = [];
    for (let j = 0; j <= 8; j++) pts.push(onSkin(162 + (j / 8) * 7, zs[0] + (j / 8) * 0.4));
    for (let j = 0; j <= 8; j++) pts.push(onSkin(169 - (j / 8) * 7, zs[1] - ((8 - j) / 8) * 0.4));
    extra += Ln(path3(pts, true), { tone: "mid" }) + Ln(path3([onSkin(164.6, zs[0] + 0.15), onSkin(164.6, zs[1] - 0.15)]) + path3([onSkin(167, zs[0] + 0.3), onSkin(167, zs[1] - 0.3)]), { tone: "lo" });
  }
  const seam = i > 0 && i + 1 < ST.length ? "" : "";
  loft(`fuselage.${i}`, sections, "x", { tone: "faint", crease: "none", extra: seam + extra, slices: 3, attrs: ` data-quiet=""` });
}
put(
  "fuselage.sides",
  [60, 0, ZF],
  Ln(path3(silhouette[0]) + path3(silhouette[1]), { tone: "hi" }),
  silhouette.map((points) => R.solid(A.tube(points, 0.4 / KS, { name: "fuselage.sides" }))),
  { bias: 0.2 },
);
put("apu", [W.TAIL_X - 1, 0, ZF + 12.4], S(G.disc(W.TAIL_X - 1.2, W.TAIL_X, 1.6, FX(0, ZF + 12.4), P), { tone: "mid" }), [R.solid(A.disc(FX(0, ZF + 12.4), W.TAIL_X - 1.2, W.TAIL_X, 1.6, { name: "apu" }))]);

// belly fairing under the wing box
slab("fairing", W.FAIRING, W.FAIRING_Z0, W.FAIRING_Z1 - W.FAIRING_Z0, { tone: "hi", steps: 8, bevel: 0.8, inner: Ln(k.sideSeam(W.FAIRING, W.FAIRING_Z0 + 3, P, 8), { tone: "faint" }) });

// ---- fin and tailplane: roots conform to the tail cone ------------------------------------
{
  const RX0 = -110, RX1 = -168, TX0 = -166, TX1 = -194, TOP = FIN_TOP;
  const finSection = (x0, x1, z, t, root) => {
    const pts = [[x0, 0], [x0 - 0.15 * (x0 - x1), t * 0.42], [x0 - 0.5 * (x0 - x1), t * 0.5], [x1, t * 0.08], [x1, -t * 0.08], [x0 - 0.5 * (x0 - x1), -t * 0.5], [x0 - 0.15 * (x0 - x1), -t * 0.42]];
    return pts.map(([x, y]) => {
      if (!root) return [x, y, z];
      return [x, y, skinTop(x, y) - 0.2];
    });
  };
  const fin = [finSection(RX0, RX1, 0, 3.6, true), finSection(TX0, TX1, TOP, 1.5, false)];
  const rudder = (f) => [RX0 + (RX1 - RX0) * f, TX0 + (TX1 - TX0) * f];
  const seam = [0.7].map((f) => { const [a, b] = rudder(f); return path3([[a, 1.1, skinTop(a, 1.1)], [b, 0.4, TOP]]); }).join("");
  loft("fin", fin, "z", { tone: "hi", sharp: [3, 4], inner: Ln(seam, { tone: "faint" }), slices: 8, meta: { seated: true } });
  // horizontal tailplane, both sides
  for (const side of [1, -1]) {
    const rootY = 5.5, tipY = 76, LE0 = -118, TE0 = -162, LE1 = -172.6, TE1 = -188.6, z0 = ZF + 6.5, dih = Math.tan((3 * Math.PI) / 180);
    const sec = (y, x0, x1, t, root) => [[x0, 0], [x0 - 0.15 * (x0 - x1), t * 0.45], [x0 - 0.55 * (x0 - x1), t * 0.5], [x1, t * 0.06], [x1, -t * 0.06], [x0 - 0.55 * (x0 - x1), -t * 0.5], [x0 - 0.15 * (x0 - x1), -t * 0.42]].map(([x, dz]) => {
      const z = z0 + (y - rootY) * dih + dz;
      if (!root) return [x, side * y, z];
      return [x, side * (skinSide(x, z) - 0.2), z];
    });
    const secs = [sec(rootY, LE0, TE0, 4.2, true), sec(tipY, LE1, TE1, 1.6, false)];
    const f = 0.72;
    const ya = 16, yb = tipY;
    const xa = (y) => { const t = (y - rootY) / (tipY - rootY); return [LE0 + (LE1 - LE0) * t, TE0 + (TE1 - TE0) * t]; };
    const seamPts = [ya, yb].map((y) => { const [x0, x1] = xa(y); return [x0 - f * (x0 - x1), side * y, z0 + (y - rootY) * dih + 0.02]; });
    loft(side > 0 ? "htp.near" : "htp.far", secs, "y", { tone: "hi", sharp: [3, 4], inner: Ln(path3(seamPts), { tone: "faint", free: "start" }), slices: 6, meta: { seated: true } });
  }
}

// ---- wings: box, fixed edges, ailerons -------------------------------------------------
for (const side of [1, -1]) {
  const tag = side > 0 ? "near" : "far";
  const spar = (c, y0, y1) => path3([W.wingPoint(side, y0, c, "u"), W.wingPoint(side, y1, c, "u")]);
  loft(`wing.in.${tag}`, W.boxSections(side, W.ROOT_Y, W.KINK_Y), "y", { tone: "hi", sharp: [3, 4], inner: Ln(spar(0.4, W.ROOT_Y, W.KINK_Y), { tone: "faint" }), slices: 8 });
  loft(`wing.out.${tag}`, W.boxSections(side, W.KINK_Y, W.TIP_Y), "y", { tone: "hi", sharp: [3, 4], inner: Ln(spar(0.4, W.KINK_Y, W.TIP_Y), { tone: "faint" }), slices: 12 });
  W.LE_FIXED.forEach(([y0, y1], i) => loft(`le.${tag}.${i}`, W.noseSections(side, y0, y1), "y", { tone: "hi", slices: 2 }));
  W.TE_FIXED.forEach(([y0, y1], i) => loft(`te.${tag}.${i}`, W.tailSections(side, y0, y1), "y", { tone: "hi", sharp: [2, 3], slices: 1 }));
  W.AILERONS.forEach(([y0, y1], i) => loft(`aileron.${tag}.${i}`, W.tailSections(side, y0, y1), "y", { tone: "hi", sharp: [2, 3], slices: 3 }));
  // wingtip fence: a thin plate up and down at the tip
  const tipLE = W.wingPoint(side, W.TIP_Y, 0, "m");
  const ch = 20;
  const fence = (y) => [[tipLE[0] + 2, side * y, tipLE[2] - 6], [tipLE[0] - ch, side * y, tipLE[2] - 4], [tipLE[0] - ch - 4, side * y, tipLE[2] + 9], [tipLE[0] - 8, side * y, tipLE[2] + 9]];
  loft(`fence.${tag}`, [fence(W.TIP_Y), fence(W.TIP_Y + 0.8)], "y", { tone: "hi", slices: 1 });
}

// ---- engines and pylons ----------------------------------------------------------------
const ENGINES = [];
for (const side of [1, -1]) {
  W.ENGINE_Y.forEach((ey, index) => {
    const e = W.engineAt(ey);
    const y = side * ey;
    const F = FX(y, e.z);
    const r = e.rear, f = e.front;
    const tag = `${side > 0 ? "near" : "far"}.${index}`;
    const inboard = index === 0;
    // pylon: from the nacelle top to the wing's lower surface
    const lowAt = (x) => {
      const c = (W.leX(ey) - x) / W.chordAt(ey);
      return W.wingPoint(1, ey, Math.min(0.9, Math.max(0, c)), "l")[2] - 0.3;
    };
    const top = e.z + W.NAC_R - 0.15;
    const px0 = f - 9, px1 = r + 3, tf = W.leX(ey) - 0.5, tr = W.leX(ey) - 0.62 * W.chordAt(ey);
    const pylon = (yy) => [[px0, yy, top], [px1, yy, top], [tr, yy, lowAt(tr)], [tf, yy, lowAt(tf) - 0.6]];
    loft(`pylon.${tag}`, [pylon(y - 1.4), pylon(y + 1.4)], "y", { tone: "hi", slices: 2 });
    // nacelle: plug, core cowl, fan cowl, inlet face
    const voidD = k.pathOf(Array.from({ length: 48 }, (_, i) => { const t = (i / 48) * Math.PI * 2; return at([f + 0.02, y + Math.cos(t) * 7.2, e.z + Math.sin(t) * 7.2]); }), true);
    const inlet = `<path class="a3-void" d="${voidD}"/>` + Ln(G.circleOf(F, f, 7.7, P), { tone: "faint" }) + `<g data-fan="${tag}"></g>`;
    const SPLIT = r + 15.2;
    if (!inboard) {
      const profile = [[r - 9, 0.7], [r, 4.6], [r, 6.1], [r + 7, 7.1], [r + 7, 8], [SPLIT, 8.75], [r + 15, W.NAC_R], [f - 6, W.NAC_R], [f, 8.2]].filter((q, i, list) => !(i === 6 && q[0] <= list[5][0]));
      turned(`nacelle.${tag}`, F, profile, { tone: "hi", crease: "lo", inner: Ln(G.arcOf(F, SPLIT, 8.75, P), { tone: "faint" }), extra: inlet });
    } else {
      // inboard engines carry thrust reversers: a translating sleeve slides aft over the cascades
      turned(`core.${tag}`, F, [[r - 9, 0.7], [r, 4.6], [r, 6.1], [r + 7, 7.1]], { tone: "hi", crease: "lo" });
      const ribs = G.ribsOf(F, r + 11.3, SPLIT - 0.1, 7.6, 40, P, { fade: [0.04, 0.4] });
      put(`cascade.${tag}`, [r + 13, y, e.z], S(G.disc(r + 11.2, SPLIT, 7.6, F, P), { tone: "mid" }) + k.fadedSvg(ribs, { tone: "lo" }), [R.solid(A.disc(F, r + 11.2, SPLIT, 7.6, { name: `cascade.${tag}` }))]);
      const sleeve = [[r + 7, 7.6], [r + 7, 8], [SPLIT, 8.75], [SPLIT, 7.6]];
      put(`sleeve.${tag}`, [r + 11, y, e.z], S(G.lathe(sleeve, F, P), { tone: "hi", crease: "lo" }), [R.solid(A.lathe(F, sleeve, { name: `sleeve.${tag}` }))], { attrs: ` data-sleeve="${tag}"` });
      turned(`nacelle.${tag}`, F, [[SPLIT, 8.75], [SPLIT + 4, W.NAC_R], [f - 6, W.NAC_R], [f, 8.2]], { tone: "hi", crease: "lo", extra: inlet });
    }
    ENGINES.push({ tag, side, y, z: e.z, front: f, rear: r, inboard });
  });
}

// ---- settle and assemble ------------------------------------------------------------------
A.settle(R, P);
R.items.sort((a, b) => a.key - b.key);
{
  // one silhouette line for the whole fuselage, drawn right after the last skin band
  const sides = R.items.findIndex((item) => item.name === "fuselage.sides");
  const [item] = R.items.splice(sides, 1);
  const lastSkin = R.items.reduce((best, it, i) => (/^fuselage\.\d+$/.test(it.name) ? i : best), -1);
  R.items.splice(lastSkin + 1, 0, item);
}
const names = R.items.map((item) => item.name);
const first = (re) => names.findIndex((n) => re.test(n));
const lastOf = (re) => names.reduce((best, n, i) => (re.test(n) ? i : best), -1);
const before = new Map(), after = new Map();
const addSlot = (map, index, svg) => map.set(index, (map.get(index) ?? "") + svg);
addSlot(before, first(/^wing\.(in|out)\.far$/), `<g data-part="gear-far"></g>`);
addSlot(before, first(/^fairing$/), `<g data-part="gear"></g>`);
for (const tag of ["near", "far"]) {
  addSlot(before, first(new RegExp(`^wing\\.(in|out)\\.${tag}$`)), `<g data-part="flaps-${tag}"></g>`);
  let leadAt = lastOf(new RegExp(`^(wing\\.(in|out)|le|te|aileron)\\.${tag}`));
  if (tag === "far") {
    // the far wing's root runs behind the fuselage: its slats and spoilers go before the skin that covers it
    const cover = R.items.findIndex((item) => /^fuselage\.\d+$/.test(item.name) && item.ref[0] < 75 && item.ref[0] > -120);
    if (cover >= 0 && cover <= leadAt) leadAt = cover - 1;
  }
  addSlot(after, leadAt, `<g data-part="lead-${tag}"></g>`);
}
const groups = R.items.map((item, i) => `${before.get(i) ?? ""}<g class="it" data-name="${item.name}"${item.attrs ?? ""}>${item.svg}</g>${after.get(i) ?? ""}`);

const pointerAt = (f) => {
  const a = KNOB_FROM + f * KNOB_SPAN;
  const [x, y] = KNOB;
  return k.lineOnTop([x + Math.sin(a) * 2, y - Math.cos(a) * 2], [x + Math.sin(a) * (KNOB_R - 1.2), y - Math.cos(a) * (KNOB_R - 1.2)], 2 + KNOB_Z + 0.2, P);
};

const LABEL =
  "A desk model of a four-engined double-deck airliner with A380-800 proportions, on a display stand over a base plate with a flight selector knob. Scrubbing through a flight moves the slats and flaps through their configurations, raises the spoilers on landing, spins the fans and turns the knob.";
const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label: LABEL,
  body: [halo, ...groups, `<path data-part="pointer" class="iso-line" data-tone="lit" data-free="" d="${pointerAt(0)}" style="stroke-width:1.1"/>`],
});

// ---- live page ------------------------------------------------------------------------
const strip = (file) => readFileSync(join(HERE, file), "utf8").replace(/^import .*$/gm, "").replace(/^export /gm, "");
const live = `
${strip("loft.mjs")}
${strip("geom.mjs")}
${strip("model.mjs")}
const P = ${JSON.stringify(P)};
const V = ${JSON.stringify(V)}, LT = ${JSON.stringify(L)};
const ENGINES = ${JSON.stringify(ENGINES)};
const SLEEVE_TRAVEL = 4;
const KNOB = ${JSON.stringify(KNOB)}, KNOB_R = ${KNOB_R}, KNOB_Z = ${KNOB_Z}, KNOB_FROM = ${KNOB_FROM}, KNOB_SPAN = ${KNOB_SPAN};
${readFileSync(join(HERE, "live.js"), "utf8")}
`;

const css = `
.a3-void { fill: var(--anatomy-shade-0); stroke: none; }
.iso[data-theme="light"] .a3-void { fill: #c9c9c6; }
[data-quiet] > .iso-solid > .iso-edge { stroke: none; }
`;
const body = `<style>${css}</style>` + k.plateHtml({
  fig: "Fig 1",
  title: "Double-deck airliner",
  hint: "Move across it to fly",
  readout: "At the gate · 0 ft · 0 kt · CONF 0 · N1 0%",
  keys: [
    { mark: "lit", label: "Selector pointer: where in the flight the model is" },
    { mark: "raised", label: "Slats, flaps and spoilers: the wing changes shape for each phase" },
  ],
  caption:
    "A desk model with A380-800 proportions: 72.7 m long, 79.8 m span, four engines and a full-length upper deck. Scrub through a typical flight. For takeoff the slats droop and the flaps run out to CONF 1+F; they retract in the climb, and the wing flies clean in the cruise at about 488 kt (Mach 0.85 at FL370). On approach they step through CONF 1, 2, 3 and FULL; on touchdown the spoilers rise. Deflections and speeds are typical values, not one airline's procedure.",
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Airliner: arrow keys move through the flight" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">${svg}</div>`,
});
const out = theme === "light" ? "a380-light.html" : "a380.html";
writeFileSync(join(HERE, out), k.pageHtml({ title: "Double-deck airliner", theme, body, script: kitScript() + live, width: 760 }));
console.log("wrote", out, `${R.items.length} items`, `scale ${KS.toFixed(3)}`);
A.auditOrExit(R, P, {});
