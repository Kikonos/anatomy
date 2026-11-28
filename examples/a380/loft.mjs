// Convex lofts: a solid through a run of parallel, convex, planar sections with matching vertices
// (a wing panel between two airfoil sections, a flap, a pylon, an oblique tail-cone frustum, a wheel).
// Shaded like the kit: each face takes one of four side tones (or the top tone) from its facing,
// the fill and outline are the hull of the projected vertices. Used by the build and, inlined, by the page.
import { iso, pathOf } from "../../kit/iso-kit.mjs";

const LF_BANDS = [0, 0.2, 0.42, 0.62];
const lfBand = (score) => {
  let t = 0;
  while (t < LF_BANDS.length && score >= LF_BANDS[t]) t++;
  return t;
};
const lfDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lfSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const lfCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lfUnit = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export function lfHull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [];
  const hi = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop();
    hi.push(q);
  }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}

// sections: [[p0, p1, ...], ...], each p = [x, y, z]; `sharp`: vertex indices whose run along the loft is a crease
// returns kit SolidPaths: { fill, outline, crease, top, shades[4] }
export function loftOf(sections, P, V, L, { sharp = [], caps = true } = {}) {
  const n = sections[0].length;
  const centre = [0, 0, 0];
  let count = 0;
  for (const s of sections) for (const p of s) { centre[0] += p[0]; centre[1] += p[1]; centre[2] += p[2]; count++; }
  centre[0] /= count; centre[1] /= count; centre[2] /= count;
  const flat = sections.map((s) => s.map((p) => iso(p, P)));
  const buckets = [[], [], [], [], []];
  const creases = [];
  const faceSeen = [];
  const outward = (normal, at) => (lfDot(normal, lfSub(at, centre)) < 0 ? [-normal[0], -normal[1], -normal[2]] : normal);
  for (let k = 0; k + 1 < sections.length; k++) {
    const A = sections[k], B = sections[k + 1];
    const seen = [];
    for (let j = 0; j < n; j++) {
      const j2 = (j + 1) % n;
      const a = A[j], b = A[j2], c = B[j2], d = B[j];
      let normal = lfCross(lfSub(c, a), lfSub(d, b));
      if (Math.hypot(...normal) < 1e-9) { seen.push(false); continue; }
      normal = lfUnit(normal);
      const mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
      normal = outward(normal, mid);
      const visible = lfDot(normal, V) > 1e-6;
      seen.push(visible);
      if (visible) buckets[lfBand(lfDot(normal, L))].push(pathOf([flat[k][j], flat[k][j2], flat[k + 1][j2], flat[k + 1][j]], true));
    }
    faceSeen.push(seen);
    for (const j of sharp) {
      const prev = (j - 1 + n) % n;
      if (seen[j] && seen[prev]) creases.push(pathOf([flat[k][j], flat[k + 1][j]]));
    }
  }
  if (caps) {
    [0, sections.length - 1].forEach((k, end) => {
      const s = sections[k];
      let normal = lfUnit(lfCross(lfSub(s[1], s[0]), lfSub(s[2], s[0])));
      const c = s.reduce((acc, p) => [acc[0] + p[0] / n, acc[1] + p[1] / n, acc[2] + p[2] / n], [0, 0, 0]);
      normal = outward(normal, c);
      if (lfDot(normal, V) <= 1e-6) return;
      buckets[lfBand(lfDot(normal, L))].push(pathOf(flat[k], true));
      const near = faceSeen[end ? faceSeen.length - 1 : 0];
      for (let j = 0; j < n; j++) if (near[j]) creases.push(pathOf([flat[k][j], flat[k][(j + 1) % n]]));
    });
  }
  const hull = pathOf(lfHull(flat.flat()), true);
  return { fill: hull, outline: hull, crease: creases.join(""), top: buckets[4].join(""), shades: buckets.slice(0, 4).map((list) => list.join("")) };
}

// the same markup as the kit's solidSvg, for the page
export function lfSvg(paths, { tone = "hi", crease = "faint", lit = false, inner = "" } = {}) {
  let out = `<g class="iso-solid"${lit ? " data-lit" : ""}><path class="iso-fill" d="${paths.fill}"/>`;
  paths.shades.forEach((d, i) => { if (d) out += `<path class="iso-shade" data-shade="${i}" d="${d}"/>`; });
  out += `<path class="iso-top" d="${paths.top}"/>`;
  if (crease !== "none" && paths.crease) out += `<path class="iso-line iso-crease" data-tone="${crease}" d="${paths.crease}"/>`;
  return out + inner + `<path class="iso-line iso-edge" data-tone="${tone}" d="${paths.outline}"/></g>`;
}

// rotate p about the axis through o along unit u by angle a (Rodrigues)
export function lfTurn(p, o, u, a) {
  const v = lfSub(p, o);
  const c = Math.cos(a), s = Math.sin(a);
  const d = lfDot(u, v);
  const x = lfCross(u, v);
  return [o[0] + v[0] * c + x[0] * s + u[0] * d * (1 - c), o[1] + v[1] * c + x[1] * s + u[1] * d * (1 - c), o[2] + v[2] * c + x[2] * s + u[2] * d * (1 - c)];
}

// a ring of n points round centre c in the plane spanned by unit vectors e1, e2
export const lfRing = (c, r, e1, e2, n = 20, phase = 0) =>
  Array.from({ length: n }, (_, i) => {
    const t = phase + (i / n) * Math.PI * 2;
    return [c[0] + r * (Math.cos(t) * e1[0] + Math.sin(t) * e2[0]), c[1] + r * (Math.cos(t) * e1[1] + Math.sin(t) * e2[1]), c[2] + r * (Math.cos(t) * e1[2] + Math.sin(t) * e2[2])];
  });
