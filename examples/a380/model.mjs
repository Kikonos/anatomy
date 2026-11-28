// A typical A380 flight, as a function of progress f in [0, 1]. Values are representative,
// not from one airline's procedures. Pure: shared by the build and the page.

// Flap configurations: slat and flap deflection in degrees (approximate A380 values).
export const CONFS = {
  "0": [0, 0],
  "1": [20, 0],
  "1+F": [20, 8],
  "2": [20, 17],
  "3": [23, 26],
  FULL: [23, 33],
};

// [start of phase, name]
export const PHASES = [
  [0.0, "At the gate"],
  [0.06, "Taxi out"],
  [0.14, "Takeoff roll"],
  [0.24, "Initial climb"],
  [0.34, "Climb"],
  [0.5, "Cruise"],
  [0.64, "Descent"],
  [0.8, "Approach"],
  [0.92, "Landing roll"],
  [0.97, "Taxi in"],
];

// piecewise-linear tracks: [f, value]
const ALT = [[0, 0], [0.24, 0], [0.34, 8000], [0.5, 37000], [0.64, 37000], [0.8, 3000], [0.92, 0], [1, 0]]; // ft
const KT = [[0, 0], [0.06, 0], [0.08, 14], [0.13, 14], [0.14, 0], [0.24, 158], [0.34, 250], [0.5, 488], [0.64, 488], [0.78, 250], [0.86, 180], [0.9, 140], [0.92, 138], [0.965, 25], [0.97, 14], [0.995, 8], [1, 0]]; // true airspeed / ground speed
const N1 = [[0, 0], [0.03, 0], [0.06, 21], [0.13, 24], [0.15, 92], [0.24, 92], [0.34, 88], [0.5, 88], [0.52, 82], [0.64, 82], [0.66, 31], [0.8, 31], [0.82, 48], [0.92, 48], [0.925, 30], [0.935, 72], [0.955, 72], [0.965, 24], [1, 21]]; // %
const GEAR = [[0, 1], [0.25, 1], [0.29, 0], [0.85, 0], [0.87, 1], [1, 1]]; // 1 = down and locked
const SPOILER = [[0, 0], [0.92, 0], [0.925, 50], [0.965, 50], [0.975, 0], [1, 0]]; // ground spoilers, degrees
const REVERSE = [[0, 0], [0.925, 0], [0.932, 1], [0.958, 1], [0.966, 0], [1, 0]]; // inboard reversers deployed share
// flap lever by phase: [f, conf]
const LEVER = [[0, "0"], [0.1, "1+F"], [0.3, "1"], [0.34, "0"], [0.8, "1"], [0.83, "2"], [0.87, "3"], [0.89, "FULL"], [0.975, "0"]];

const track = (T, f) => {
  if (f <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (f <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * ((f - T[i - 1][0]) / (T[i][0] - T[i - 1][0] || 1));
  return T[T.length - 1][1];
};
const stepOf = (T, f) => {
  let v = T[0][1];
  for (const [at, x] of T) if (f >= at) v = x;
  return v;
};

export function flightAt(f) {
  const conf = stepOf(LEVER, f);
  const [slat, flap] = CONFS[conf];
  return {
    phase: stepOf(PHASES.map(([a, n]) => [a, n]), f),
    alt: track(ALT, f),
    kt: track(KT, f),
    n1: track(N1, f),
    gear: track(GEAR, f),
    spoiler: track(SPOILER, f),
    reverse: track(REVERSE, f),
    conf,
    slat,
    flap,
  };
}
