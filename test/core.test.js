import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHump, wheelPath, wheelPathTable } from '../src/core/hump.js';
import { simulate } from '../src/core/ride.js';
import { VEHICLES } from '../src/core/vehicles.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} got ${a}, want ${b} +/- ${tol}`);

test('circular hump peaks at its height and is zero at and beyond the ends', () => {
  const h = makeHump({ shape: 'circular', length: 3, height: 0.1 });
  near(h(1.5), 0.1, 1e-9); near(h(0), 0, 1e-9); near(h(3), 0, 1e-9); assert.equal(h(-1), 0); assert.equal(h(4), 0);
});
test('circular hump with IRC 20 km/h size has the 11 m radius the code lists', () => {
  const h = makeHump({ shape: 'circular', length: 3, height: 0.1 });
  const R = 11.3, y = 0.1 - (R - Math.sqrt(R * R - 0.75 * 0.75));
  near(h(0.75), y, 1e-3);
});
test('sinusoidal hump is half height at a quarter of its length', () => {
  near(makeHump({ shape: 'sinusoidal', length: 4, height: 0.1 })(1), 0.05, 1e-9);
});
test('flat section keeps full height between the two curved ends', () => {
  const h = makeHump({ shape: 'circular', length: 6.7, height: 0.1, flat: 3 });
  near(h(1.85), 0.1, 1e-9); near(h(3.3), 0.1, 1e-9); near(h(4.85), 0.1, 1e-9); near(h(6.7), 0, 1e-9);
});
test('trapezoid ramps are straight', () => {
  const h = makeHump({ shape: 'trapezoidal', length: 5, height: 0.1, flat: 3 });
  near(h(0.5), 0.05, 1e-9); near(h(2.5), 0.1, 1e-9);
});
test('wheel starts to rise before its centre reaches a vertical kerb, and never sits below the road', () => {
  const kerb = x => (x >= 0 ? 0.1 : 0);
  const p = wheelPath(kerb, 0.3);
  near(p(-0.1), 0.1 + Math.sqrt(0.09 - 0.01) - 0.3, 2e-3); assert.equal(p(-0.31), 0); near(p(1), 0.1, 1e-9);
});
test('flat road gives no jolt', () => {
  for (const v of Object.values(VEHICLES)) assert.equal(simulate(v, () => 0, 0, 30).peakG, 0);
});
test('small-bump response scales linearly with height', () => {
  // A point follower: a real wheel's rounded path is not proportional to hump height.
  const point = { ...VEHICLES.car, wheelRadius: 0 };
  const g = H => simulate(point, makeHump({ shape: 'sinusoidal', length: 4, height: H }), 4, 20).peakG;
  near(g(0.02) / g(0.01), 2, 1e-6);
});
test('steady response to a wavy road matches the exact frequency response', () => {
  // Symmetric car, wavelength = wheelbase: both axles move together, so it reduces to a two-mass model.
  const v = { sprungMass: 1000, pitchInertia: 2000, a: 1.25, b: 1.25, wheelRadius: 0, unsprungFront: 50, unsprungRear: 50,
    springFront: 25000, springRear: 25000, damperFront: 1500, damperRear: 1500, tyreFront: 200000, tyreRear: 200000, tyreDamper: 0 };
  const L = 2.5, speed = 18, A = 0.002, w = 2 * Math.PI * (speed / 3.6) / L;
  const r = simulate(v, x => A * Math.sin(2 * Math.PI * x / L), 100, speed, { record: true });
  const late = r.trace.filter(s => s.t > 12 && s.t < 18), got = Math.max(...late.map(s => Math.abs(s.bodyG)));
  // Solve [ -w2 ms + iwc + k , -(iwc+k) ; -(iwc+k), -w2 mu + iwc + k + kt ] z = [0, kt A]
  const ms = 500, mu = 50, k = 25000, c = 1500, kt = 200000;
  const mul = (p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]], abs = p => Math.hypot(...p);
  const s = [k, w * c], a = [k - w * w * ms, w * c], d = [k + kt - w * w * mu, w * c], ad = mul(a, d), ss = mul(s, s);
  const z = kt * A * abs(s) / abs([ad[0] - ss[0], ad[1] - ss[1]]);
  near(got / (w * w * z / 9.81), 1, 0.01, 'ratio');
});
test('answer does not depend on the time step', () => {
  const h = makeHump({ shape: 'circular', length: 1.88, height: 0.08 });
  for (const v of Object.values(VEHICLES)) {
    const a = simulate(v, h, 1.88, 25, { dt: 0.0005 }).peakG, b = simulate(v, h, 1.88, 25, { dt: 0.00025 }).peakG;
    near(a / b, 1, 0.01, v.name);
  }
});
test('tyre can leave the road but never pulls down on the vehicle', () => {
  const r = simulate(VEHICLES.motorcycle, makeHump({ shape: 'circular', length: 0.5, height: 0.12 }), 0.5, 50, { record: true });
  assert.ok(r.trace.every(s => s.contactFront >= 0 && s.contactRear >= 0)); assert.ok(r.airborne);
});
test('the wheel path table gives the same jolt as working the path out exactly', () => {
  const v = VEHICLES.motorcycle, road = makeHump({ shape: 'sinusoidal', length: 0.5, height: 0.12 });
  const path = wheelPathTable(road, v.wheelRadius, 0.5);
  for (const s of [5, 20, 45]) near(simulate(v, road, 0.5, s, { path }).peakG / simulate(v, road, 0.5, s).peakG, 1, 0.002);
});
