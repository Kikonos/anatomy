// Live part of the airliner page. Inlined after the kit, loft.mjs, geom.mjs and model.mjs.
const stage = document.querySelector(".iso-stage");
const svgEl = stage.querySelector("svg");
const part = (name) => svgEl.querySelector('[data-part="' + name + '"]');
const groupsOf = { near: { flaps: part("flaps-near"), lead: part("lead-near") }, far: { flaps: part("flaps-far"), lead: part("lead-far") } };
const pointer = part("pointer");
const gearNear = part("gear"), gearFar = part("gear-far");
const sleeves = [...svgEl.querySelectorAll("[data-sleeve]")];
function gearSvg(g, down) {
  const parts = gearParts(g, down).sort((a, b) => dot3v(a.centre) - dot3v(b.centre));
  return parts.map((p) => {
    const tone = p.kind === "wheel" ? "mid" : p.kind === "piston" ? "hi" : "hi";
    const hub = p.hub && dot3v([0, p.side, 0]) > 0 ? '<path class="iso-line" data-tone="lo" d="' + pathOf(p.hub.map((q) => iso(q, P)), true) + '"/>' : "";
    return lfSvg(loftOf(p.sections, P, V, LT, { sharp: p.kind === "beam" ? [0, 1, 2, 3] : [] }), { tone, crease: "faint", inner: hub });
  }).join("");
}
const dot3v = (a) => a[0] * V[0] + a[1] * V[1] + a[2] * V[2];
function drawGear(down) {
  gearFar.innerHTML = GEARS.filter((g) => g.y < 0).map((g) => gearSvg(g, down)).join("");
  gearNear.innerHTML = GEARS.filter((g) => g.y >= 0).sort((a, b) => dot3v([a.x, a.y, 0]) - dot3v([b.x, b.y, 0])).map((g) => gearSvg(g, down)).join("");
}
const fans = ENGINES.map((e) => ({ e, el: svgEl.querySelector('[data-fan="' + e.tag + '"]'), angle: (e.y * 0.37) % 6.28 }));
const readout = document.querySelector("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const clampTo = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const solidOf = (sections, tone, crease) => lfSvg(loftOf(sections, P, V, LT, { sharp: [2, 3] }), { tone, crease });
function drawWing(tag, side, slat, flap, spoiler) {
  const g = groupsOf[tag];
  // flaps sorted far to near (aft and inboard first)
  g.flaps.innerHTML = FLAPS.map((span) => solidOf(flapAt(side, span, flap), "hi", "faint")).join("");
  g.lead.innerHTML = SLATS.map((span) => solidOf(slatAt(side, span, slat), "hi", "faint")).join("") + SPOILERS.map((span) => solidOf(spoilerAt(side, span, spoiler), "hi", "faint")).join("");
}
function drawFan(fan) {
  const { e } = fan;
  let d = "";
  for (let i = 0; i < 20; i++) {
    const t = fan.angle + (i / 20) * Math.PI * 2;
    const p0 = iso([e.front + 0.04, e.y + Math.cos(t) * 2.6, e.z + Math.sin(t) * 2.6], P);
    const p1 = iso([e.front + 0.04, e.y + Math.cos(t + 0.18) * 7.1, e.z + Math.sin(t + 0.18) * 7.1], P);
    d += pathOf([p0, p1]);
  }
  const hub = Array.from({ length: 28 }, (_, i) => { const t = (i / 28) * Math.PI * 2; return iso([e.front + 0.05, e.y + Math.cos(t) * 2.6, e.z + Math.sin(t) * 2.6], P); });
  const mark = [iso([e.front + 0.06, e.y + Math.cos(fan.angle) * 0.6, e.z + Math.sin(fan.angle) * 0.6], P), iso([e.front + 0.06, e.y + Math.cos(fan.angle + 1.4) * 2.2, e.z + Math.sin(fan.angle + 1.4) * 2.2], P)];
  fan.el.innerHTML = '<path class="iso-line" data-tone="lo" d="' + d + '"/><path class="iso-fill" d="' + pathOf(hub, true) + '"/><path class="iso-line" data-tone="mid" d="' + pathOf(hub, true) + '"/><path class="iso-line" data-tone="lo" data-free="" d="' + pathOf(mark) + '"/>';
}
const pointerAt = (f) => {
  const a = KNOB_FROM + f * KNOB_SPAN;
  const [x, y] = KNOB;
  return lineOnTop([x + Math.sin(a) * 2, y - Math.cos(a) * 2], [x + Math.sin(a) * (KNOB_R - 1.2), y - Math.cos(a) * (KNOB_R - 1.2)], 2 + KNOB_Z + 0.2, P);
};

// state: the control surfaces follow the selected flight point at their own rates
const TOUR_SECONDS = 70;
let gear = 1, reverse = 0, drawnGear = -1, drawnReverse = -1;
let target = 0, f = 0, slat = 0, flap = 0, spoiler = 0, n1 = 0, touring = !still.matches, tourAt = 0;
let frame = 0, last = 0, visible = false, idle = 0, drawn = "";
const approach = (value, want, rate, dt) => value + clampTo(want - value, -rate * dt, rate * dt);
function text(s) {
  const alt = s.alt < 100 ? "0 ft" : s.alt >= 18000 ? "FL" + Math.round(s.alt / 100) : Math.round(s.alt / 10) * 10 + " ft";
  return s.phase + " · " + alt + " · " + Math.round(s.kt) + " kt · CONF " + s.conf + " · N1 " + Math.round(n1) + "%";
}
function draw(s) {
  const key = slat.toFixed(2) + "/" + flap.toFixed(2) + "/" + spoiler.toFixed(2);
  if (key !== drawn) {
    drawWing("near", 1, slat, flap, spoiler);
    drawWing("far", -1, slat, flap, spoiler);
    drawn = key;
  }
  if (gear !== drawnGear) { drawGear(gear); drawnGear = gear; }
  if (reverse !== drawnReverse) {
    const [dx, dy] = iso([-SLEEVE_TRAVEL * reverse, 0, 0], P), [ox, oy] = iso([0, 0, 0], P);
    for (const el of sleeves) el.setAttribute("transform", "translate(" + (dx - ox).toFixed(2) + " " + (dy - oy).toFixed(2) + ")");
    drawnReverse = reverse;
  }
  for (const fan of fans) drawFan(fan);
  pointer.setAttribute("d", pointerAt(f));
  const t = text(s);
  if (readout.textContent !== t) readout.textContent = t;
  stage.setAttribute("aria-valuenow", String(Math.round(f * 100)));
  stage.setAttribute("aria-valuetext", t);
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
  last = now;
  const calm = still.matches;
  if (touring) { tourAt += dt; target = (tourAt / TOUR_SECONDS) % 1; }
  f = calm || touring ? target : f + (target - f) * (1 - Math.exp(-dt / 0.35));
  if (Math.abs(target - f) < 1e-4) f = target;
  const s = flightAt(f);
  slat = calm ? s.slat : approach(slat, s.slat, 9, dt);
  flap = calm ? s.flap : approach(flap, s.flap, 9, dt);
  spoiler = calm ? s.spoiler : approach(spoiler, s.spoiler, 60, dt);
  gear = calm ? s.gear : approach(gear, s.gear, 0.12, dt);
  reverse = calm ? s.reverse : approach(reverse, s.reverse, 0.8, dt);
  n1 = calm ? s.n1 : n1 + (s.n1 - n1) * (1 - Math.exp(-dt / 0.8));
  if (!calm) for (const fan of fans) fan.angle += (n1 / 100) * 1.6 * Math.PI * 2 * dt;
  draw(s);
  const settled = !touring && f === target && slat === s.slat && flap === s.flap && spoiler === s.spoiler && gear === s.gear && reverse === s.reverse && (calm || n1 < 0.5);
  frame = visible && !settled ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
const steer = (v) => {
  touring = false;
  target = clampTo(v, 0, 1);
  clearTimeout(idle);
  idle = setTimeout(() => { touring = !still.matches; tourAt = target * TOUR_SECONDS; run(); }, 6000);
  run();
};
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
stage.addEventListener("pointermove", (event) => {
  const box = svgEl.getBoundingClientRect();
  steer(clampTo(((event.clientX - box.left) / box.width - 0.08) / 0.84, 0, 1));
});
stage.addEventListener("keydown", (event) => {
  const starts = PHASES.map(([a]) => a);
  const here = starts.reduce((best, a, i) => (target >= a - 1e-6 ? i : best), 0);
  let to = null;
  if (event.key === "ArrowRight" || event.key === "ArrowUp") to = starts[Math.min(starts.length - 1, here + 1)] + 0.005;
  if (event.key === "ArrowLeft" || event.key === "ArrowDown") to = starts[Math.max(0, here - 1)] + 0.005;
  if (event.key === "Home") to = 0;
  if (event.key === "End") to = 1;
  if (to === null) return;
  event.preventDefault();
  steer(to);
});
{
  const s = flightAt(0);
  draw(s);
}
window.__flight = { set: (v) => steer(v), state: () => ({ f, slat, flap, spoiler, n1, gear, reverse }) };
