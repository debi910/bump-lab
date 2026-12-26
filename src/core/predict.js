import { makeHump, wheelPathTable } from './hump.js';
import { simulate } from './ride.js';
import { VEHICLES } from './vehicles.js';

// Peak model jolt each group of drivers accepts, fitted on 8 real humps by eval/run.mjs.
// The van limit comes from microbus drivers. These are model values, not measured g.
export const LIMITS_G = { van: 0.38, car: 0.25, motorcycle: 0.58 };

// The range of the 24 measured humps the speeds were checked on.
export const DATA_RANGE = { length: [0.5, 4.9], height: [0.08, 0.12] };

const within = (v, [lo, hi]) => v >= lo - 1e-6 && v <= hi + 1e-6;
export const inData = h => within(h.length, DATA_RANGE.length) && within(h.height, DATA_RANGE.height);

const MIN_KMH = 3, MAX_KMH = 60, STEP = 0.5;

// Lowest speed at which the jolt reaches the limit, or null when the hump is unlike any we have data for.
export function predictSpeed(id, hump) {
  if (!inData(hump)) return { kmh: null, reason: 'outside-data' };
  const v = VEHICLES[id], limit = LIMITS_G[id];
  const road = makeHump(hump), path = wheelPathTable(road, v.wheelRadius, hump.length);
  let last = null;
  for (let s = MIN_KMH; s <= MAX_KMH; s += STEP) {
    const g = simulate(v, road, hump.length, s, { path }).peakG;
    if (g >= limit) return { kmh: last === null ? s : s - STEP + (STEP * (limit - last)) / (g - last) };
    last = g;
  }
  return { kmh: MAX_KMH };
}

// Peak jolt at a given speed as a multiple of what that vehicle's drivers accept.
export function joltAt(id, hump, kmh) {
  const v = VEHICLES[id];
  return simulate(v, makeHump(hump), hump.length, kmh).peakG / LIMITS_G[id];
}

// Litres of petrol to get back to the approach speed after slowing for the hump.
// 17% of fuel energy reaching the wheels is the middle of the 14-20% city range at https://fueleconomy.gov/Feg/atv.shtml
export function fuelLost(massKg, approachKmh, crossingKmh, { efficiency = 0.17, joulesPerLitre = 31.8e6 } = {}) {
  const v0 = approachKmh / 3.6, v1 = Math.min(crossingKmh, approachKmh) / 3.6;
  return (massKg * (v0 * v0 - v1 * v1)) / 2 / (efficiency * joulesPerLitre);
}
