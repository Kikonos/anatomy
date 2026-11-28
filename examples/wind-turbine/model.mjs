// The full-size turbine the bench model stands for: a 2.0 MW, 90 m rotor, upwind, three blades,
// variable speed and pitch regulated. Pure functions, shared by the build and the page.

export const RHO = 1.225; // air, kg/m³
export const ROTOR_R = 45; // m
export const AREA = Math.PI * ROTOR_R * ROTOR_R; // swept area, m²
export const CP = 0.44; // power coefficient held below rated (variable speed keeps the tip-speed ratio near its best)
export const TSR = 8; // tip-speed ratio the controller tracks
export const RATED = 2.0e6; // W
export const CUT_IN = 4; // m/s
export const CUT_OUT = 25; // m/s, stop
export const RESTART = 20; // m/s, wind must fall below this before it starts again
export const RPM_MIN = 9; // rotor rpm range while generating
export const RPM_MAX = 14.9;
export const GEAR = 113; // gearbox ratio, rotor to generator
export const PITCH_RATE = 1.5; // degrees of pitch per m/s above rated, a linear approximation of the pitch schedule
export const PITCH_SPEED = 7; // degrees per second the pitch drives can turn the blades
export const FEATHER = 88; // degrees, blades turned edge-on into the wind

// Power in the wind across the swept area, and what the rotor takes from it.
export const windPower = (v) => 0.5 * RHO * AREA * v * v * v;
export const RATED_WIND = Math.cbrt(RATED / (0.5 * RHO * AREA * CP)); // ≈ 10.5 m/s

// The steady operating point at wind speed v; `running` is the cut-out state (hysteresis between 20 and 25 m/s).
export function operating(v, running = true) {
  if (!running || v >= CUT_OUT) return { state: "stopped", rpm: 0, pitch: FEATHER, power: 0, cp: 0 };
  if (v < CUT_IN) {
    // below cut-in the generator is off line and the rotor idles in the light wind
    return { state: "idle", rpm: Math.max(0, (RPM_MIN * v) / CUT_IN) * 0.6, pitch: 0, power: 0, cp: 0 };
  }
  const tracked = ((TSR * v) / ROTOR_R) * (60 / (2 * Math.PI));
  const rpm = Math.min(RPM_MAX, Math.max(RPM_MIN, tracked));
  if (v <= RATED_WIND) return { state: "partial", rpm, pitch: 0, power: windPower(v) * CP, cp: CP };
  // above rated the blades pitch to spill what the generator cannot take
  return { state: "rated", rpm, pitch: Math.min(FEATHER, (v - RATED_WIND) * PITCH_RATE), power: RATED, cp: RATED / windPower(v) };
}

// Cut-out with hysteresis: stop at 25 m/s, start again only once the wind has fallen below 20.
export const nextRunning = (running, v) => (running ? v < CUT_OUT : v < RESTART);
