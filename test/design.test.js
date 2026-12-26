import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkCode, radiusOf } from '../src/core/code.js';
import { LIMITS_G, inData, predictSpeed, joltAt, fuelLost } from '../src/core/predict.js';

const results = JSON.parse(readFileSync(new URL('../eval/results.json', import.meta.url)));
const BHUBANESWAR = { shape: 'circular', length: 1.88, height: 0.08 };
const CODE_30 = { shape: 'circular', length: 4, height: 0.1 };
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `got ${a}, want ${b} +/- ${tol}`);

test('every 10 cm hump in IRC 99 table 3.1 gives back its own radius and design speed', () => {
  for (const [speed, radius, chord] of [[20, 11, 3], [25, 15, 3.5], [30, 20, 4], [35, 31, 5], [40, 53, 6.5], [45, 80, 8], [50, 113, 9.5]]) {
    const hump = { shape: 'circular', length: chord, height: 0.1 };
    near(radiusOf(hump), radius, 0.6);
    near(checkCode(hump).designSpeed, speed, 0.6);
  }
});
test('average Bhubaneswar hump fails the code on length', () => {
  const r = checkCode(BHUBANESWAR);
  assert.equal(r.pass, false); assert.equal(r.checks.find(c => c.id === 'length').ok, false);
});
test('the code hump for 30 km/h passes', () => assert.equal(checkCode(CODE_30).pass, true));
test('a hump above 10 cm fails on height', () => {
  const r = checkCode({ ...CODE_30, height: 0.11 });
  assert.equal(r.pass, false); assert.equal(r.checks.find(c => c.id === 'height').ok, false);
});
test('a smooth-ended hump is not judged as a code shape', () => {
  assert.equal(checkCode({ ...CODE_30, shape: 'sinusoidal' }).checks.find(c => c.id === 'shape').ok, false);
});
test('comfort limits in the app are the ones the evaluation fitted', () => {
  for (const [id, r] of Object.entries(results.test2.limits)) assert.equal(LIMITS_G[id], r.limitG);
});
test('the app gives the same speed as the evaluation for every held-out hump', () => {
  assert.equal(results.test2.rows.length, 48);
  for (const r of results.test2.rows) {
    near(predictSpeed(r.vehicle, { shape: 'sinusoidal', length: r.lengthM, height: r.heightM }).kmh, r.model, 0.006);
  }
});
test('declines to predict outside the measured humps', () => {
  assert.equal(inData({ length: 0.5, height: 0.08 }), true); assert.equal(inData({ length: 4.9, height: 0.12 }), true);
  for (const h of [{ length: 0.4, height: 0.1 }, { length: 5.5, height: 0.1 }, { length: 3, height: 0.07 }, { length: 3, height: 0.15 }]) {
    const p = predictSpeed('car', { shape: 'circular', ...h });
    assert.equal(p.kmh, null); assert.equal(p.reason, 'outside-data');
  }
});
test('stretching the Bhubaneswar hump to the code shape cuts the ambulance jolt by more than half at 20 km/h', () => {
  const before = joltAt('van', BHUBANESWAR, 20), after = joltAt('van', CODE_30, 20);
  assert.ok(before > 1.9 && after < 1, `${before} ${after}`); assert.ok(after / before < 0.5);
});
test('fuel to win back speed is the kinetic energy lost over energy per litre at the wheels', () => {
  // 1320 kg from 10 m/s to 5 m/s loses 49.5 kJ
  near(fuelLost(1320, 36, 18, { efficiency: 0.2, joulesPerLitre: 33e6 }), 49500 / 6.6e6, 1e-9);
  assert.equal(fuelLost(1320, 30, 40), 0);
});
