// Fig: a bench model of a 2 MW upwind wind turbine with its nacelle cut away.
// node build.mjs [--light] [--audit]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../kit/iso-kit.mjs";
import * as G from "../../kit/lathe.mjs";
import * as A from "../../kit/audit.mjs";
import { kitScript } from "../../scripts/inline-kit.mjs";
import * as M from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";

const WIDTH = 600;
const HEIGHT = 520;
const AZIMUTH = 52;

// ---- world layout (units ≈ px, z up) -------------------------------------------------
const PLATE = { x: -40, y: -60, w: 150, d: 120, r: 8 };
const PLATE_H = 12;
const FOOT_H = 5;

const ZA = 150; // drivetrain and rotor axis height
const NZ0 = ZA - 24; // nacelle floor underside
const TT = NZ0 - 5; // tower top (yaw bearing below the floor)
const NZ1 = NZ0 + 46; // nacelle wall tops
const FLOOR_TOP = NZ0 + 3;
const BED_TOP = ZA - 15;

const HX = -68; // rotor plane (blade pitch axes)
const BLADE_R = 115; // tip radius
const HUB_R = 13;

const DIAL = [66, 30];
const DIAL_R = 17;
const DIAL_Z = 9;
const DIAL_TOP = DIAL_Z + 7;
const DIAL_FROM = -0.75 * Math.PI;
const DIAL_SPAN = 1.5 * Math.PI;

const ANEMO = [66, -17];
const ANEMO_TOP = NZ1 + 2.5 + 9.5 + 18;

const rotorRim = Array.from({ length: 48 }, (_, i) => {
  const t = (i / 48) * Math.PI * 2;
  return [HX, Math.sin(t) * (BLADE_R + 1), ZA + Math.cos(t) * (BLADE_R + 1)];
});
const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), ...rotorRim, [HX - 30, 0, ZA], ...k.boxCorners({ x: -56, y: -24, w: 130, d: 48, r: 4 }, NZ0, NZ1 + 2.5), [ANEMO[0], ANEMO[1], ANEMO_TOP + 2]],
  WIDTH,
  HEIGHT,
  { pad: 34, azimuth: AZIMUTH },
);
const V = G.viewOf(P);
const L = G.lightOf(P);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const Dots = (points, style) => k.dotsSvg(points, style);
const path3 = (points, closed = false) => k.pathOf(points.map(at), closed);

const FX = G.frameOf([0, 0, ZA], [1, 0, 0], [0, 1, 0], [0, 0, 1]); // s = x along the drivetrain
const FZ = (cx, cy) => G.frameOf([cx, cy, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0]); // s = z

// ---- recorder helpers --------------------------------------------------------------
const R = A.recorder(P);
function put(name, ref, svg, shapes = [], { bias = 0 } = {}) {
  return R.put({ name, at: ref, bias, svg, shapes, piece: "wt" });
}
const centreOf = (plan, z, h) => [plan.x + plan.w / 2, plan.y + plan.d / 2, z + h / 2];
function slab(name, plan, z, h, { tone = "mid", steps = 3, bevel = 0.5, crease, inner = "", extra = "", lit = false, bias = 0 } = {}) {
  const svg = S(k.slabOf(plan, z, h, P, steps, bevel), { tone, crease, inner, lit }) + extra;
  return put(name, centreOf(plan, z, h), svg, [R.solid(A.slab(plan, z, h, { name }, steps))], { bias });
}
function cyl(name, cx, cy, r, z, h, { tone = "mid", steps = 28, bevel = 0, crease, inner = "", extra = "", bias = 0 } = {}) {
  const svg = S(k.cylinder(cx, cy, r, z, h, P, steps, bevel), { tone, crease, inner }) + extra;
  return put(name, [cx, cy, z + h / 2], svg, [R.solid(A.cylinder(cx, cy, r, z, h, { name }))], { bias });
}
function turned(name, F, profile, { tone = "hi", crease, inner = "", extra = "", lathe = {}, bias = 0, record = {} } = {}) {
  const svg = S(G.solidOf(profile, F, P, lathe), { tone, crease, inner }) + extra;
  const mid = (profile[0][0] + profile[profile.length - 1][0]) / 2;
  return put(name, G.pointOf(F, mid, 0, 0), svg, [R.solid(A.solid(F, profile, { name, ...record }))], { bias });
}
const byDepth = (points) => [...points].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));

// ---- base plate on feet, ruler, label plate ---------------------------------------------
const halo = `<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`;
for (const [x, y] of byDepth(k.corners(PLATE, 22))) {
  const name = R.nameFor("stand.foot");
  put(
    name,
    [x, y, -PLATE_H - FOOT_H / 2],
    S(k.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }) + S(k.cylinder(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }),
    [R.solid(A.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.6, { name: name + ".pad" })), R.solid(A.cylinder(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, { name }))],
  );
}
{
  const screws = k.corners(PLATE, 10);
  const extra =
    Ln(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }) +
    Ln(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }) +
    Dots(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 });
  put("stand.plate", centreOf(PLATE, -PLATE_H, PLATE_H), S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: "mid" }) + extra, [R.solid(A.slab(PLATE, -PLATE_H, PLATE_H, { name: "stand.plate" }, 8))], { bias: -0.5 });
}
{
  const strip = { x: -32, y: PLATE.y + PLATE.d - 13, w: 128, d: 7, r: 1 };
  const t = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 4, 5, strip.y + 0.8, 0.6, [2, 3.6], P);
  slab("ruler", strip, 0, 0.6, { tone: "lo", crease: "none", bevel: 0, extra: Ln(t.minor, { tone: "lo" }) + Ln(t.major, { tone: "mid" }) + Dots([at([strip.x + 2, strip.y + 3.5, 0.6]), at([strip.x + strip.w - 2, strip.y + 3.5, 0.6])], { size: 0.45 }) });
  const label = { x: -33, y: 22, w: 26, d: 14, r: 1.2 };
  const rules = [
    [label.x + 4, label.x + 20],
    [label.x + 4, label.x + 16],
    [label.x + 4, label.x + 22],
  ]
    .map(([a, b], i) => Ln(k.lineOnTop([a, label.y + 4 + i * 3], [b, label.y + 4 + i * 3], 0.8, P), { tone: "lo", free: true }))
    .join("");
  slab("label", label, 0, 0.8, { tone: "lo", bevel: 0, steps: 4, extra: Ln(k.planOutline(k.insetPlan(label, 1.6), 0.8, P, 4), { tone: "faint" }) + rules + Dots([at([label.x + 2.6, label.y + 2.6, 0.8]), at([label.x + label.w - 2.6, label.y + label.d - 2.6, 0.8])], { size: 0.42 }) });
}

// ---- control cabinet on the plate ---------------------------------------------------
{
  const cab = { x: 28, y: -52, w: 26, d: 14, r: 1.2 };
  const H = 30;
  const face = cab.y + cab.d; // +y face, toward the viewer
  const door = [
    [cab.x + 2.5, face, 3],
    [cab.x + cab.w - 2.5, face, 3],
    [cab.x + cab.w - 2.5, face, H - 3],
    [cab.x + 2.5, face, H - 3],
  ];
  const vents = [0, 1, 2, 3]
    .map((i) => {
      const z = H - 9 - i * 2.4;
      return path3([[cab.x + 7, face, z], [cab.x + cab.w - 7, face, z], [cab.x + cab.w - 7, face, z + 1], [cab.x + 7, face, z + 1]], true);
    })
    .join("");
  const side = cab.x + cab.w; // +x face
  const plate = path3([[side, cab.y + 3, 18], [side, cab.y + cab.d - 3, 18], [side, cab.y + cab.d - 3, 24], [side, cab.y + 3, 24]], true);
  const extra =
    Ln(path3(door, true), { tone: "lo" }) +
    Ln(vents, { tone: "faint" }) +
    Ln(plate, { tone: "faint" }) +
    Dots([at([cab.x + cab.w - 4.5, face, 14]), at([cab.x + cab.w - 4.5, face, 16])], { size: 0.6, tone: "hi" }) +
    Dots([at([cab.x + 3.6, face, 5]), at([cab.x + 3.6, face, H - 5]), at([side, cab.y + 4.4, 19.4]), at([side, cab.y + cab.d - 4.4, 22.6])], { size: 0.42 });
  slab("cabinet", cab, 0, H, { tone: "mid", steps: 3, bevel: 0.6, inner: Ln(k.sideSeam(cab, H - 1.6, P, 3), { tone: "faint" }), extra });
}

// ---- power meter dial on the plate ------------------------------------------------------
{
  const [x, y] = DIAL;
  cyl("dial.pad", x, y, 9, 0, 2, { tone: "lo", steps: 36 });
  cyl("dial.post", x, y, 3.2, 2, DIAL_Z - 2, { tone: "mid", crease: "none", inner: Ln(k.sideArc(x, y, 3.2, 5, P, 16), { tone: "faint" }) });
  const ticks = k.radialTicks(x, y, DIAL_R - 3, 20, 5, DIAL_TOP, [1.3, 2.8], P, DIAL_FROM, DIAL_SPAN);
  const extra =
    Ln(k.knurl(x, y, DIAL_R, DIAL_TOP - 3, DIAL_TOP, 84, P, 0.3), { tone: "lo" }) +
    Ln(k.ring(x, y, DIAL_R - 2, DIAL_TOP, P, 72), { tone: "lo" }) +
    Ln(ticks.minor, { tone: "lo" }) +
    Ln(ticks.major, { tone: "mid" }) +
    Ln(k.ring(x, y, 1.6, DIAL_TOP, P, 16), { tone: "mid" }) +
    k.faceTextSvg(k.topMatrix([x, y + 8], DIAL_TOP, P, "x"), "MW", { size: 2.6, tone: "lo", anchor: "middle" });
  cyl("dial", x, y, DIAL_R, DIAL_Z, DIAL_TOP - DIAL_Z, { tone: "hi", crease: "lo", steps: 72, bevel: 0.8, inner: Ln(k.sideArc(x, y, DIAL_R, DIAL_TOP - 3, P, 48), { tone: "faint" }), extra });
}

// ---- tower ------------------------------------------------------------------------
const TOWER = [[4, 13], [TT - 3, 8.8]];
const towerSlope = (TOWER[1][1] - TOWER[0][1]) / (TOWER[1][0] - TOWER[0][0]);
const towerR = (z) => TOWER[0][1] + towerSlope * (z - TOWER[0][0]);
{
  const F = FZ(0, 0);
  turned("tower.flange", F, [[0, 18], [4, 18]], { tone: "mid", extra: Dots(G.dotsOf(F, 4, 15.6, 16, P, { all: true }), { size: 0.5 }) + Ln(G.circleOf(F, 4, 13.6, P), { tone: "faint" }) });
  const seams = [46, 88].map((z) => G.arcOf(F, z, towerR(z), P, { slope: towerSlope })).join("");
  const door = (() => {
    // a closed door outline on the tower skin, facing the viewer
    const face = Math.atan2(V[1], V[0]);
    const pts = [];
    const z0 = 8, z1 = 30, half = 0.36;
    for (let i = 0; i <= 8; i++) pts.push(G.pointOf(F, z0, towerR(z0) + 0.05, face - half + (2 * half * i) / 8));
    for (let i = 0; i <= 8; i++) pts.push(G.pointOf(F, z1, towerR(z1) + 0.05, face + half - (2 * half * i) / 8));
    return path3(pts, true);
  })();
  turned("tower", F, TOWER, { tone: "mid", crease: "none", inner: Ln(seams, { tone: "faint" }) + Ln(door, { tone: "lo" }), extra: "" });
  turned("tower.top", F, [[TT - 3, 10.6], [TT, 10.6]], { tone: "mid", extra: Dots(G.dotsOf(F, TT, 9.8, 14, P, { all: true }), { size: 0.4 }) });
  const teeth = G.ribsOf(F, TT + 0.6, NZ0 - 0.6, 14, 96, P, { fade: [0.04, 0.4] });
  turned("yaw", F, [[TT, 14], [NZ0, 14]], { tone: "mid", inner: Ln(G.arcOf(F, TT + 0.6, 14, P) + G.arcOf(F, NZ0 - 0.6, 14, P), { tone: "faint" }) + k.fadedSvg(teeth, { tone: "lo" }) });
}

// ---- nacelle shell ----------------------------------------------------------------
const SHELL = { x: -56, y: -24, w: 130, d: 48, r: 4 };
slab("nacelle.floor", SHELL, NZ0, 3, { tone: "lo", steps: 6, bevel: 0.8, inner: "" });
slab("nacelle.back", { x: -56, y: -24, w: 130, d: 2.5, r: 0.8 }, FLOOR_TOP, NZ1 - FLOOR_TOP, { tone: "mid", steps: 2, bevel: 0.4 });
for (const x of [-30, -4, 12, 48]) slab(R.nameFor("nacelle.rib"), { x, y: -21.5, w: 2, d: 1.6, r: 0.3 }, FLOOR_TOP, NZ1 - FLOOR_TOP, { tone: "mid", steps: 2, bevel: 0 });
slab(
  "nacelle.nose",
  { x: -56, y: -21.5, w: 2.5, d: 45.5, r: 0.6 },
  FLOOR_TOP,
  NZ1 - FLOOR_TOP,
  { tone: "mid", steps: 2, bevel: 0.4, extra: Ln(G.circleOf(FX, -53.5, 7.4, P), { tone: "faint" }) + Dots(G.dotsOf(FX, -53.5, 9, 8, P, { all: true }), { size: 0.4 }) },
);
slab("nacelle.roof", { x: -56, y: -24, w: 130, d: 14, r: 1 }, NZ1, 2.5, { tone: "mid", steps: 2, bevel: 0.5, extra: Dots([-46, -20, 6, 32].map((x) => at([x, -12, NZ1 + 2.5])), { size: 0.4 }) });
slab("nacelle.tail", { x: 71.5, y: -21.5, w: 2.5, d: 21.5, r: 0.4 }, FLOOR_TOP, NZ1 - FLOOR_TOP, { tone: "mid", steps: 2, bevel: 0.4 });
slab("nacelle.sill", { x: -53.5, y: 21.5, w: 125, d: 2.5, r: 0.6 }, FLOOR_TOP, 10, { tone: "mid", steps: 2, bevel: 0.4, extra: Dots([-44, -14, 16, 46].map((x) => at([x, 22.75, FLOOR_TOP + 10])), { size: 0.4 }) });

// cooler and met mast on the roof
{
  const cool = { x: 48, y: -23, w: 24, d: 12, r: 1 };
  const z0 = NZ1 + 2.5, h = 9.5;
  const fins = [];
  for (let x = cool.x + 2; x <= cool.x + cool.w - 2 + 1e-6; x += 2) fins.push(k.segment([x, cool.y + cool.d, z0], [x, cool.y + cool.d, z0 + h], P));
  for (let y = cool.y + 2; y <= cool.y + cool.d - 2 + 1e-6; y += 2) fins.push(k.segment([cool.x + cool.w, y, z0], [cool.x + cool.w, y, z0 + h], P));
  slab("cooler", cool, z0, h, { tone: "mid", steps: 2, bevel: 0.5, extra: Ln(fins.join(""), { tone: "faint" }) });
  cyl("mast", ANEMO[0], ANEMO[1], 0.9, z0 + h, ANEMO_TOP - z0 - h, { tone: "mid", steps: 14, crease: "none" });
  const vx = 54;
  cyl("vane.mast", vx, ANEMO[1], 0.9, z0 + h, 11, { tone: "mid", steps: 14, crease: "none" });
  slab("vane", { x: vx + 0.9, y: ANEMO[1] - 0.4, w: 8, d: 0.8, r: 0.2 }, z0 + h + 7, 5, { tone: "hi", steps: 2, bevel: 0 });
  cyl("vane.weight", vx - 3.2, ANEMO[1], 1.5, z0 + h + 9, 2, { tone: "mid", steps: 16 });
  slab("vane.arm", { x: vx - 1.7, y: ANEMO[1] - 0.4, w: 0.8, d: 0.8, r: 0.2 }, z0 + h + 9.4, 1.2, { tone: "mid", steps: 2, bevel: 0 });
}

// ---- drivetrain ------------------------------------------------------------------
slab("bedplate", { x: -50, y: -16, w: 118, d: 32, r: 2 }, FLOOR_TOP, BED_TOP - FLOOR_TOP, { tone: "lo", steps: 3, bevel: 0.6 });
// main shaft: outside the nose wall, then inside up to the bearing, then on to the shrink disc
const shaft = (name, x0, x1, r = 4.5) => turned(name, FX, [[x0, r], [x1, r]], { tone: "hi", crease: "none" });
shaft("shaft.out", -60, -56);
shaft("shaft.in", -53.5, -46);
slab("bearing.pedestal", { x: -47, y: -9, w: 14, d: 18, r: 1 }, BED_TOP, 5, { tone: "mid", steps: 2, bevel: 0.4, extra: Dots([at([-45, 7, BED_TOP + 5]), at([-35, 7, BED_TOP + 5])], { size: 0.45 }) });
put(
  "bearing",
  [-40, 0, ZA],
  S(G.ringBand(-46, -34, 4.5, 10, FX, P), { tone: "mid" }) + Dots(G.dotsOf(FX, -34, 7.6, 8, P, { all: true }), { size: 0.45 }) + Ln(G.circleOf(FX, -34, 5.6, P), { tone: "faint" }),
  [R.solid(A.ring(FX, -46, -34, 4.5, 10, { name: "bearing" }))],
);
shaft("shaft.mid", -34, -28);
put("shrink", [-26, 0, ZA], S(G.disc(-28, -24, 8.5, FX, P), { tone: "hi" }) + `<g data-part="shrink-bolts"></g>`, [R.solid(A.disc(FX, -28, -24, 8.5, { name: "shrink" }))]);
{
  const profile = [[-24, 6.5], [-22, 6.5], [-22, 15], [-12, 15], [-12, 13.5], [3, 13.5], [3, 11], [8, 11], [8, 6], [10, 6]];
  const ribs = G.ribsOf(FX, -12, 3, 13.5, 44, P, { fade: [0.04, 0.4] });
  turned("gearbox", FX, profile, {
    tone: "hi",
    crease: "lo",
    inner: k.fadedSvg(ribs, { tone: "faint" }) + Ln(G.arcOf(FX, -17, 15, P), { tone: "faint" }),
    extra: Dots(G.dotsOf(FX, -12, 14.25, 18, P, { all: true }), { size: 0.4 }) + Dots(G.dotsOf(FX, 8, 8.6, 8, P, { all: true }), { size: 0.4 }) + Ln(G.circleOf(FX, -22, 9, P), { tone: "faint" }),
  });
  for (const [name, y] of [["arm.back", -22], ["arm.front", 15]]) {
    slab(name, { x: -20, y, w: 6, d: 7, r: 1 }, BED_TOP, ZA + 3 - BED_TOP, { tone: "mid", steps: 2, bevel: 0.4 });
    cyl(name + ".mount", -17, y + 3.5, 2.4, ZA + 3, 3, { tone: "lo", steps: 18 });
    cyl(name + ".cap", -17, y + 3.5, 1.4, ZA + 6, 0.8, { tone: "mid", steps: 14 });
  }
}
shaft("hss.in", 10, 14, 2.2);
put("brake", [14.8, 0, ZA], S(G.disc(14, 15.6, 9, FX, P), { tone: "hi" }) + Ln(G.circleOf(FX, 15.6, 6.6, P), { tone: "faint" }) + Dots(G.dotsOf(FX, 15.6, 4, 6, P, { all: true }), { size: 0.4 }), [R.solid(A.disc(FX, 14, 15.6, 9, { name: "brake" }))]);
slab("caliper.bracket", { x: 15.6, y: 6, w: 3.4, d: 5, r: 0.4 }, BED_TOP, ZA - 3 - BED_TOP, { tone: "mid", steps: 2, bevel: 0 });
{
  const item = slab("caliper", { x: 15.6, y: 6, w: 3.4, d: 5, r: 0.6 }, ZA - 3, 6, { tone: "hi", steps: 2, bevel: 0.3 });
  item.attrs = ` data-part="caliper"`;
}
shaft("hss.out", 15.6, 30, 2.2);
turned("coupling", FX, [[30, 6.5], [32, 6.5], [32, 3.5], [36, 3.5], [36, 6.5], [38, 6.5]], { tone: "mid", extra: Dots(G.dotsOf(FX, 32, 5, 6, P, { all: true }), { size: 0.4 }) });
{
  const profile = [[38, 8], [40, 11.5], [40, 13], [62, 13], [62, 11.5], [64, 9], [66, 9], [66, 5]];
  const ribs = G.ribsOf(FX, 42, 60, 13, 48, P, { fade: [0.04, 0.4], seams: true });
  turned("generator", FX, profile, { tone: "hi", crease: "lo", inner: k.fadedSvg(ribs, { tone: "faint" }), extra: Dots(G.dotsOf(FX, 66, 7, 8, P, { all: true }), { size: 0.4 }) });
  for (const x of [42, 55]) slab(R.nameFor("generator.foot"), { x, y: -10, w: 5, d: 20, r: 0.6 }, BED_TOP, 2, { tone: "mid", steps: 2, bevel: 0 });
  slab("generator.box", { x: 47, y: -6, w: 10, d: 12, r: 1 }, ZA + 13, 6, { tone: "mid", steps: 2, bevel: 0.4, extra: Dots([at([48.6, 4.4, ZA + 19]), at([55.4, -4.4, ZA + 19])], { size: 0.4 }) });
  turned("encoder", FX, [[66, 3.4], [69, 3.4]], { tone: "mid" });
}
// yaw drives standing on the bedplate
for (const x of [12, 26]) {
  const y = 12;
  cyl(R.nameFor("yaw.gear"), x, y, 3.2, BED_TOP, 4, { tone: "mid", steps: 20 });
  cyl(R.nameFor("yaw.motor"), x, y, 2.6, BED_TOP + 4, 8, { tone: "mid", steps: 20, crease: "none", inner: Ln(k.sideArc(x, y, 2.6, BED_TOP + 7, P, 12), { tone: "faint" }) });
  cyl(R.nameFor("yaw.cap"), x, y, 2.9, BED_TOP + 12, 1, { tone: "lo", steps: 20 });
}
// pitch and control cabinet on the back wall
{
  const cab = { x: 22, y: -21.5, w: 16, d: 6, r: 0.6 };
  const z0 = FLOOR_TOP, h = 35;
  const face = cab.y + cab.d;
  const door = path3([[cab.x + 1.6, face, z0 + 2], [cab.x + cab.w - 1.6, face, z0 + 2], [cab.x + cab.w - 1.6, face, z0 + h - 2], [cab.x + 1.6, face, z0 + h - 2]], true);
  const slot = path3([[cab.x + 4, face, z0 + h - 8], [cab.x + cab.w - 4, face, z0 + h - 8], [cab.x + cab.w - 4, face, z0 + h - 6.8], [cab.x + 4, face, z0 + h - 6.8]], true);
  slab("panel", cab, z0, h, { tone: "mid", steps: 2, bevel: 0.4, extra: Ln(door, { tone: "lo" }) + Ln(slot, { tone: "faint" }) + Dots([at([cab.x + cab.w - 3.2, face, z0 + 18])], { size: 0.5, tone: "hi" }) });
}

// ---- rotor: static hub pieces (live blades go between them) ------------------------------
const SPIN = 22;
const spinR = (s) => (s <= 0 ? HUB_R : HUB_R * Math.sqrt(Math.max(0, 1 - (s / SPIN) ** 2)));
const spinSlope = (s) => (s <= 0 ? 0 : (-HUB_R * (s / (SPIN * SPIN))) / Math.sqrt(Math.max(1e-6, 1 - (s / SPIN) ** 2)));
const FN = G.frameOf([-74, 0, ZA], [-1, 0, 0], [0, 1, 0], [0, 0, 1]);
const noseProfile = [[-6, HUB_R], [0, HUB_R, 1], ...Array.from({ length: 24 }, (_, i) => {
  const s = ((i + 1) / 24) * (SPIN - 0.15);
  return [s, spinR(s), 1];
})];
const noseSvg = S(G.solidOf(noseProfile, FN, P, { smooth: { slope: spinSlope } }), { tone: "hi", inner: Ln(G.arcOf(FN, 0, HUB_R, P), { tone: "faint" }) });
const rearSvg = S(G.solidOf([[-68, HUB_R], [-62, HUB_R], [-62, 7], [-60, 7]], FX, P), { tone: "hi" }) + `<g data-part="hub-bolts"></g>`;

// ---- settle and assemble -----------------------------------------------------------
A.settle(R, P);
R.items.sort((a, b) => a.key - b.key);
const groups = R.items.map((item) => `<g class="it" data-name="${item.name}"${item.attrs ?? ""}>${item.svg}</g>`);

const needleAt = (f) => {
  const a = DIAL_FROM + f * DIAL_SPAN;
  const [x, y] = DIAL;
  return k.lineOnTop([x - Math.sin(a) * 3.4, y + Math.cos(a) * 3.4], [x + Math.sin(a) * (DIAL_R - 4.4), y - Math.cos(a) * (DIAL_R - 4.4)], DIAL_TOP + 0.2, P);
};

const LABEL =
  "A bench model of a three-bladed upwind wind turbine on a tower. The nacelle is cut away to show the main shaft in its bearing, the shrink disc, a planetary gearbox held by two torque arms, the brake disc and caliper, the coupling and the generator, with yaw drives, a control panel, a cooler and a wind mast. A power meter dial and a control cabinet stand on the base plate. The wind speed sets how fast the rotor turns, how far the blades pitch and how much power the needle shows.";

const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label: LABEL,
  body: [
    `<g data-part="rotor">${noseSvg}<g data-part="far"></g>${rearSvg}<g data-part="near"></g></g>`,
    halo,
    ...groups,
    `<g data-part="anemo"></g>`,
    `<path data-part="needle" class="iso-line" data-tone="lit" data-free="" d="${needleAt(0.5)}" style="stroke-width:1.1"/>`,
  ],
});

// ---- live page ------------------------------------------------------------------
const modelSource = readFileSync(join(HERE, "model.mjs"), "utf8").replace(/^export /gm, "");
const live = `
${modelSource}
const P = ${JSON.stringify(P)};
const V = ${JSON.stringify(V)}, LT = ${JSON.stringify(L)};
const BANDS = [0, 0.2, 0.42, 0.62];
const HX = ${HX}, ZA = ${ZA}, HUB_R = ${HUB_R}, BLADE_R = ${BLADE_R};
const DIAL = ${JSON.stringify(DIAL)}, DIAL_R = ${DIAL_R}, DIAL_TOP = ${DIAL_TOP}, DIAL_FROM = ${DIAL_FROM}, DIAL_SPAN = ${DIAL_SPAN};
const ANEMO = ${JSON.stringify(ANEMO)}, ANEMO_TOP = ${ANEMO_TOP};
${LIVE_JS()}
`;

function LIVE_JS() {
  return String.raw`
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const band = (score) => { let t = 0; while (t < BANDS.length && score >= BANDS[t]) t++; return t; };
function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
// a convex prism of polygon (u, v) in frame F, extruded along F.a from s0 to s1, shaded like the kit's prismOf
function prism(F, polygon, s0, s1, tone, crease) {
  let ring = polygon;
  const area = ring.reduce((sum, [x, y], i) => { const [x2, y2] = ring[(i + 1) % ring.length]; return sum + x * y2 - x2 * y; }, 0);
  if (area < 0) ring = [...ring].reverse();
  const n = ring.length;
  const W = (s, [x, y]) => add(add(add(F.o, mul(F.a, s)), mul(F.u, x)), mul(F.v, y));
  const low = ring.map((q) => iso(W(s0, q), P));
  const high = ring.map((q) => iso(W(s1, q), P));
  const buckets = [[], [], [], [], []];
  const seen = [];
  for (let j = 0; j < n; j++) {
    const [x0, y0] = ring[j], [x1, y1] = ring[(j + 1) % n];
    let nm = add(mul(F.u, y1 - y0), mul(F.v, -(x1 - x0)));
    const len = Math.hypot(nm[0], nm[1], nm[2]) || 1; nm = mul(nm, 1 / len);
    const vis = dot(nm, V) > 1e-6; seen.push(vis);
    if (vis) buckets[band(dot(nm, LT))].push(pathOf([low[j], low[(j + 1) % n], high[(j + 1) % n], high[j]], true));
  }
  const ends = [[low, mul(F.a, -1)], [high, F.a]];
  const capSeen = ends.map(([, nm]) => dot(nm, V) > 1e-6);
  ends.forEach(([pts, nm], i) => capSeen[i] && buckets[band(dot(nm, LT))].push(pathOf(pts, true)));
  const creases = [];
  for (let j = 0; j < n; j++) {
    const prev = (j - 1 + n) % n;
    const a = [ring[j][0] - ring[prev][0], ring[j][1] - ring[prev][1]], b = [ring[(j + 1) % n][0] - ring[j][0], ring[(j + 1) % n][1] - ring[j][1]];
    const sharp = (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]) || 1) < Math.cos(0.35);
    if (sharp && seen[j] && seen[prev]) creases.push(pathOf([low[j], high[j]]));
    ends.forEach(([pts], i) => capSeen[i] && seen[j] && creases.push(pathOf([pts[j], pts[(j + 1) % n]])));
  }
  const outline = pathOf(hull([...low, ...high]), true);
  let out = '<g class="iso-solid"><path class="iso-fill" d="' + outline + '"/>';
  buckets.slice(0, 4).forEach((list, shade) => { if (list.length) out += '<path class="iso-shade" data-shade="' + shade + '" d="' + list.join("") + '"/>'; });
  out += '<path class="iso-top" d="' + buckets[4].join("") + '"/>';
  if (creases.length) out += '<path class="iso-line iso-crease" data-tone="' + crease + '" d="' + creases.join("") + '"/>';
  return out + '<path class="iso-line iso-edge" data-tone="' + tone + '" d="' + outline + '"/></g>';
}
const circle = (r, count = 24) => Array.from({ length: count }, (_, i) => [r * Math.cos((i / count) * 2 * Math.PI), r * Math.sin((i / count) * 2 * Math.PI)]);
const ROOT = circle(3), BEARING = circle(5.5, 32);
const PLAN = [[21, 2.2], [32, 3.2], [BLADE_R - 1, 0.9], [BLADE_R, 0.2], [BLADE_R, -1.2], [BLADE_R - 3, -1.9], [36, -6.6], [24, -4.4], [21, -2.8]];
const HUB = [HX, 0, ZA];
const N = [1, 0, 0];
// one blade at rotor angle th (0 = up) and pitch be (radians)
function blade(th, be) {
  const d = [0, Math.sin(th), Math.cos(th)];
  const t = [0, Math.cos(th), -Math.sin(th)];
  const c = add(mul(t, Math.cos(be)), mul(N, -Math.sin(be)));
  const m = add(mul(t, Math.sin(be)), mul(N, Math.cos(be)));
  return (
    prism({ o: HUB, a: d, u: t, v: N }, BEARING, Math.sqrt(HUB_R * HUB_R - 5.5 * 5.5) - 0.1, 16, "hi", "lo") +
    prism({ o: HUB, a: d, u: c, v: m }, ROOT, 16, 21, "hi", "faint") +
    prism({ o: HUB, a: m, u: d, v: c }, PLAN, -1.1, 1.1, "hi", "faint")
  );
}
const stage = document.querySelector(".iso-stage");
const svg = stage.querySelector("svg");
const $ = (name) => svg.querySelector('[data-part="' + name + '"]');
const far = $("far"), near = $("near"), needle = $("needle"), anemo = $("anemo"), caliper = $("caliper");
const hubBolts = $("hub-bolts"), shrinkBolts = $("shrink-bolts");
const readout = document.querySelector("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function boltsOn(x, r, count, phase, size) {
  let out = '<g class="iso-dots" data-tone="mid">';
  for (let i = 0; i < count; i++) {
    const a = phase + (i / count) * 2 * Math.PI;
    const p = iso([x, Math.sin(a) * r, ZA + Math.cos(a) * r], P);
    out += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + size + '"/>';
  }
  return out + "</g>";
}
function drawRotor(angle, pitchDeg) {
  const be = (pitchDeg * Math.PI) / 180;
  let back = "", front = "";
  for (let i = 0; i < 3; i++) {
    const th = angle + (i * 2 * Math.PI) / 3;
    const d = [0, Math.sin(th), Math.cos(th)];
    if (dot(d, V) > 0) front += blade(th, be); else back += blade(th, be);
  }
  far.innerHTML = back;
  near.innerHTML = front;
  hubBolts.innerHTML = boltsOn(-62, 10.4, 12, angle, 0.45);
  shrinkBolts.innerHTML = boltsOn(-24, 6.8, 10, angle, 0.4);
}
function drawAnemo(angle) {
  const [x, y] = ANEMO, z = ANEMO_TOP;
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const a = angle + (i * 2 * Math.PI) / 3;
    const end = [x + Math.cos(a) * 5, y + Math.sin(a) * 5, z];
    const cup = [x + Math.cos(a) * 5.6 - Math.sin(a) * 0.9, y + Math.sin(a) * 5.6 + Math.cos(a) * 0.9];
    const depth = Math.cos(a) * V[0] + Math.sin(a) * V[1];
    const svgCup = '<path class="iso-line" data-tone="mid" d="' + pathOf([iso([x, y, z + 0.6], P), iso([end[0], end[1], z + 0.6], P)]) + '"/>' + solid(cylinder(cup[0], cup[1], 1.3, z - 0.6, 2.4, P, 14), "mid");
    parts.push([depth, svgCup]);
  }
  parts.sort((a, b) => a[0] - b[0]);
  const hub = solid(cylinder(x, y, 1.3, z - 1.2, 2.4, P, 16), "mid");
  anemo.innerHTML = parts.filter((p) => p[0] < 0).map((p) => p[1]).join("") + hub + parts.filter((p) => p[0] >= 0).map((p) => p[1]).join("");
}
function solid(paths, tone) {
  let out = '<g class="iso-solid"><path class="iso-fill" d="' + paths.fill + '"/>';
  paths.shades.forEach((d, i) => { if (d) out += '<path class="iso-shade" data-shade="' + i + '" d="' + d + '"/>'; });
  out += '<path class="iso-top" d="' + paths.top + '"/>';
  if (paths.crease) out += '<path class="iso-line iso-crease" data-tone="faint" d="' + paths.crease + '"/>';
  return out + '<path class="iso-line iso-edge" data-tone="' + tone + '" d="' + paths.outline + '"/></g>';
}
const needleAt = (f) => {
  const a = DIAL_FROM + f * DIAL_SPAN;
  const [x, y] = DIAL;
  return lineOnTop([x - Math.sin(a) * 3.4, y + Math.cos(a) * 3.4], [x + Math.sin(a) * (DIAL_R - 4.4), y - Math.cos(a) * (DIAL_R - 4.4)], DIAL_TOP + 0.2, P);
};

// state
const WIND_MAX = 28;
const TOUR = [[3, 3.2], [7, 4.5], [11, 4.5], [17, 4], [26.5, 9], [14, 5], [9, 4]];
let target = 7, wind = 7, running = true;
let rpm = operating(7).rpm, pitch = 0, angle = 0.4, cups = 0, needleF = operating(7).power / RATED;
let touring = !still.matches, tourAt = 0, frame = 0, last = 0, visible = false, idle = 0;
function tourTarget(t) {
  const total = TOUR.reduce((sum, [, d]) => sum + d, 0);
  let left = t % total;
  for (const [v, d] of TOUR) { if (left < d) return v; left -= d; }
  return TOUR[0][0];
}
function stateText(op) {
  const mw = (needleF * RATED) / 1e6;
  const head = wind.toFixed(1) + " m/s · " + rpm.toFixed(1) + " rpm";
  if (op.state === "stopped") return head + " · cut-out, feathered";
  if (op.state === "idle") return head + " · below cut-in";
  return head + " · " + mw.toFixed(2) + " MW · pitch " + pitch.toFixed(0) + "°";
}
function draw(op) {
  drawRotor(angle, pitch);
  drawAnemo(cups);
  needle.setAttribute("d", needleAt(needleF));
  if (op.state === "stopped" && rpm < 3) caliper.setAttribute("data-braking", ""); else caliper.removeAttribute("data-braking");
  const text = stateText(op);
  if (readout.textContent !== text) readout.textContent = text;
  stage.setAttribute("aria-valuenow", String(Math.round(wind)));
  stage.setAttribute("aria-valuetext", text);
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
  last = now;
  const calm = still.matches;
  if (touring) { tourAt += dt; target = tourTarget(tourAt); }
  wind = calm ? target : wind + (target - wind) * (1 - Math.exp(-dt / 1.4));
  if (Math.abs(target - wind) < 0.005) wind = target;
  running = nextRunning(running, wind);
  const op = operating(wind, running);
  // the rotor's inertia: rpm follows over a few seconds; stopping is slower (pitch brake, then the disc)
  const tau = op.state === "stopped" ? 3.2 : 2.4;
  rpm = calm ? op.rpm : rpm + (op.rpm - rpm) * (1 - Math.exp(-dt / tau));
  if (Math.abs(op.rpm - rpm) < 0.01) rpm = op.rpm;
  // pitch drives turn at a limited rate
  const step = PITCH_SPEED * dt;
  pitch = calm ? op.pitch : pitch + clamp(op.pitch - pitch, -step, step);
  // the generator only delivers while the rotor is up to speed
  const share = op.rpm > 0 ? clamp(rpm / op.rpm, 0, 1) : 0;
  const want = (op.power / RATED) * share * share;
  needleF = calm ? want : needleF + (want - needleF) * (1 - Math.exp(-dt / 0.5));
  if (!calm) { angle += (rpm / 60) * 2 * Math.PI * dt; cups += (0.06 + wind * 0.09) * 2 * Math.PI * dt * (wind > 0.2 ? 1 : 0); }
  draw(op);
  const settled = !touring && wind === target && rpm === op.rpm && pitch === op.pitch && Math.abs(needleF - want) < 1e-4 && (calm || rpm === 0) && (calm || wind < 0.2);
  frame = visible && !settled ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
const steer = (v) => {
  touring = false;
  target = clamp(v, 0, WIND_MAX);
  clearTimeout(idle);
  idle = setTimeout(() => { touring = !still.matches; tourAt = 0; run(); }, 5000);
  run();
};
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
stage.addEventListener("pointermove", (event) => {
  const box = svg.getBoundingClientRect();
  const share = clamp(((event.clientX - box.left) / box.width - 0.12) / 0.76, 0, 1);
  steer(Math.round(share * WIND_MAX * 2) / 2);
});
stage.addEventListener("keydown", (event) => {
  let to = null;
  if (event.key === "ArrowRight" || event.key === "ArrowUp") to = Math.round(target) + 1;
  if (event.key === "ArrowLeft" || event.key === "ArrowDown") to = Math.round(target) - 1;
  if (event.key === "Home") to = 0;
  if (event.key === "End") to = WIND_MAX;
  if (to === null) return;
  event.preventDefault();
  steer(to);
});
draw(operating(wind, running));
window.__turbine = { set: (v) => steer(v), state: () => ({ wind, rpm, pitch, needleF, running }) };
`;
}

const css = `
[data-part="caliper"] .iso-edge { transition: stroke 0.4s; }
[data-part="caliper"][data-braking] .iso-edge { stroke: var(--anatomy-lit); }
[data-part="caliper"][data-braking] .iso-top { fill: var(--anatomy-lit); fill-opacity: 0.35; }
`;

const ratedMW = (M.RATED / 1e6).toFixed(1);
const body = `<style>${css}</style>` + k.plateHtml({
  fig: "Fig 1",
  title: "Wind turbine",
  hint: "Move across it to set the wind",
  readout: "7.0 m/s · 9.6 rpm · 0.42 MW · pitch 0°",
  keys: [
    { mark: "lit", label: "Power needle: what the generator delivers, 0 to 2 MW" },
    { mark: "raised", label: "Rotor, main shaft, gearbox and generator: the drivetrain" },
  ],
  caption: `A bench model of a ${ratedMW} MW turbine with a 90 m rotor. Below ${M.CUT_IN} m/s it idles; above that it takes ${(M.CP * 100).toFixed(0)}% of the wind's power, which grows with the cube of the wind speed, until it reaches rated power at ${M.RATED_WIND.toFixed(1)} m/s. Past rated the blades pitch, about ${M.PITCH_RATE}° per m/s, to hold ${ratedMW} MW; at ${M.CUT_OUT} m/s they feather and the rotor stops until the wind falls below ${M.RESTART}. The rotor turns at the true ${M.RPM_MIN}–${M.RPM_MAX} rpm, and the gearbox steps that up ${M.GEAR} times for the generator.`,
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Wind turbine: arrow keys change the wind speed" aria-valuemin="0" aria-valuemax="28" aria-valuenow="7">${svg}</div>`,
});

const out = theme === "light" ? "wind-turbine-light.html" : "wind-turbine.html";
writeFileSync(join(HERE, out), k.pageHtml({ title: "Wind turbine", theme, body, script: kitScript() + live }));
console.log("wrote", out, `${R.items.length} items`, `scale ${G.scaleOf(P).toFixed(3)}`, `rated wind ${M.RATED_WIND.toFixed(2)} m/s`);
A.auditOrExit(R, P, {});
