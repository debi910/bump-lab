// Runs the two committed tests in plan.json and writes results.json. Usage: npm run eval
import { readFileSync, writeFileSync } from 'node:fs';
import { makeHump, wheelPathTable } from '../src/core/hump.js';
import { simulate } from '../src/core/ride.js';
import { VEHICLES } from '../src/core/vehicles.js';

const at = p => new URL(p, import.meta.url);
const csv = p => {
  const [head, ...rows] = readFileSync(at(`../${p}`), 'utf8').trim().split('\n').map(l => l.split(','));
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, isNaN(r[i]) ? r[i] : Number(r[i])])));
};
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const round = (v, d = 3) => Number(v.toFixed(d));
function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Least squares through the normal equations.
function fitLine(X, y) {
  const n = X[0].length;
  const M = Array.from({ length: n }, (_, i) => [...Array.from({ length: n }, (_, j) => X.reduce((s, r) => s + r[i] * r[j], 0)), X.reduce((s, r, k) => s + r[i] * y[k], 0)]);
  for (let i = 0; i < n; i++) {
    const p = M.slice(i).reduce((b, _, k) => (Math.abs(M[i + k][i]) > Math.abs(M[b][i]) ? i + k : b), i);
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}

const plan = JSON.parse(readFileSync(at('./plan.json')));

// Test 1
const p1 = plan.test1_jolt;
const jolts = csv(p1.data).map(r => {
  const road = makeHump({ shape: 'circular', length: r.length_m, height: r.height_m, flat: r.flat_m });
  return { profile: r.profile, car: r.car, speedKmh: r.speed_kmh, measuredG: r.peak_g, modelG: round(simulate(VEHICLES.car, road, r.length_m, r.speed_kmh).peakG) };
});
const mae1 = mean(jolts.map(r => Math.abs(r.modelG - r.measuredG)));

// Test 2
const p2 = plan.test2_speed;
const humps = csv(p2.data);
const order = humps.map((_, i) => i);
const rnd = mulberry32(p2.split.seed);
for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
const cal = order.slice(0, p2.split.calibrationHumps), held = order.slice(p2.split.calibrationHumps);
const speeds = Array.from({ length: 115 }, (_, i) => 3 + i * 0.5);
const speedAt = (curve, limit) => {
  const i = curve.findIndex(g => g >= limit);
  if (i < 0) return speeds.at(-1);
  if (i === 0) return speeds[0];
  return speeds[i - 1] + (0.5 * (limit - curve[i - 1])) / (curve[i] - curve[i - 1]);
};
const limits = {}, rows = [];
for (const [col, id] of Object.entries(p2.vehicles)) {
  const curves = humps.map(h => {
    const road = makeHump({ shape: p2.humpShape, length: h.length_m, height: h.height_m });
    const path = wheelPathTable(road, VEHICLES[id].wheelRadius, h.length_m);
    return speeds.map(s => simulate(VEHICLES[id], road, h.length_m, s, { path }).peakG);
  });
  let best = { mae: Infinity };
  for (let k = 5; k <= 300; k++) {
    const mae = mean(cal.map(i => Math.abs(speedAt(curves[i], k / 100) - humps[i][col])));
    if (mae < best.mae) best = { limit: k / 100, mae };
  }
  limits[id] = { limitG: best.limit, calibrationMaeKmh: round(best.mae, 2) };
  const rules = Object.entries(p2.baselines).map(([name, cols]) => {
    const features = h => [1, ...cols.map(c => h[c])];
    const b = fitLine(cal.map(i => features(humps[i])), cal.map(i => humps[i][col]));
    return [name, h => features(h).reduce((s, v, k) => s + v * b[k], 0)];
  });
  for (const i of held) {
    const h = humps[i];
    rows.push({ hump: i + 1, vehicle: id, lengthM: h.length_m, heightM: h.height_m, measured: h[col], model: round(speedAt(curves[i], best.limit), 2),
      ...Object.fromEntries(rules.map(([n, f]) => [n, round(f(h), 2)])) });
  }
}
const names = ['model', ...Object.keys(p2.baselines)];
const maeOf = (rs, n) => mean(rs.map(r => Math.abs(r[n] - r.measured)));
const boot = mulberry32(7), draws = Object.fromEntries(names.map(n => [n, []])), gain = [];
const byHump = held.map(i => rows.filter(r => r.hump === i + 1));
for (let b = 0; b < 10000; b++) {
  const pick = byHump.flatMap(() => byHump[Math.floor(boot() * byHump.length)]);
  for (const n of names) draws[n].push(maeOf(pick, n));
  gain.push(draws[p2.baselineToBeat].at(-1) - draws.model.at(-1));
}
const ci = a => { const s = [...a].sort((x, y) => x - y); return [round(s[249], 2), round(s[9749], 2)]; };
const mae = Object.fromEntries(names.map(n => [n, { maeKmh: round(maeOf(rows, n), 2), ci95: ci(draws[n]) }]));
const byVehicle = Object.fromEntries(Object.values(p2.vehicles).map(v => [v, Object.fromEntries(names.map(n => [n, round(maeOf(rows.filter(r => r.vehicle === v), n), 2)]))]));

const result = {
  test1: { maeG: round(mae1), passBar: p1.passBar, pass: mae1 <= p1.passBar, rows: jolts },
  test2: { pass: mae.model.maeKmh <= p2.passBarKmh && mae.model.maeKmh < mae[p2.baselineToBeat].maeKmh,
    limits, mae, improvementOverHeightCi95: ci(gain), byVehicle, calibrationHumps: cal.map(i => i + 1), rows },
};
writeFileSync(at('./results.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ ...result, test2: { ...result.test2, rows: undefined } }, null, 1));
