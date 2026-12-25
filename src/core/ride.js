import { wheelPath } from './hump.js';

const G = 9.81;

// Half-vehicle ride model: body heave and pitch, two axles, and an optional rider on a sprung seat.
// Displacements are measured from rest. Tyres push but never pull, so wheels can leave the road.
export function simulate(v, road, roadLength, speedKmh, { dt = 0.0005, record = false, path = wheelPath(road, v.wheelRadius) } = {}) {
  const speed = speedKmh / 3.6;
  const wheelbase = v.a + v.b;
  const rider = v.rider;
  const carried = v.sprungMass + (rider ? rider.mass : 0);
  const restFront = (carried * v.b / wheelbase + v.unsprungFront) * G;
  const restRear = (carried * v.a / wheelbase + v.unsprungRear) * G;
  const start = v.wheelRadius + 0.05;
  const half = dt / 2;
  const steps = Math.ceil(((roadLength + 2 * start + wheelbase) / speed + 1.5) / dt);

  // Road height at every half step for each axle. The road is flat outside 0..roadLength.
  const heights = offset => Float64Array.from({ length: 2 * steps + 3 }, (_, i) => {
    const x = -start + speed * i * half - offset;
    return x < -v.wheelRadius || x > roadLength + v.wheelRadius ? 0 : path(x);
  });
  const roadFront = heights(0), roadRear = heights(wheelbase);

  // s = [body, pitch, front axle, rear axle, rider, then the five matching velocities]
  const s = new Float64Array(10);
  const out = { body: 0, rider: 0, front: 0, rear: 0 };
  const slope = (y, i, d) => {
    const zf = roadFront[i], zr = roadRear[i];
    const vf = (roadFront[i + 1] - (i ? roadFront[i - 1] : zf)) / (i ? dt : half);
    const vr = (roadRear[i + 1] - (i ? roadRear[i - 1] : zr)) / (i ? dt : half);
    // Positive pitch lifts the front.
    const susFront = v.springFront * (y[2] - y[0] - v.a * y[1]) + v.damperFront * (y[7] - y[5] - v.a * y[6]);
    const susRear = v.springRear * (y[3] - y[0] + v.b * y[1]) + v.damperRear * (y[8] - y[5] + v.b * y[6]);
    const tyre = (z, zv, u, uv, k, rest) => Math.max(-rest, k * (z - u) + v.tyreDamper * (zv - uv));
    const tf = tyre(zf, vf, y[2], y[7], v.tyreFront, restFront);
    const tr = tyre(zr, vr, y[3], y[8], v.tyreRear, restRear);
    const seat = rider ? rider.spring * (y[0] - y[4]) + rider.damper * (y[5] - y[9]) : 0;
    for (let k = 0; k < 5; k++) d[k] = y[k + 5];
    d[5] = (susFront + susRear - seat) / v.sprungMass;
    d[6] = (v.a * susFront - v.b * susRear) / v.pitchInertia;
    d[7] = (tf - susFront) / v.unsprungFront;
    d[8] = (tr - susRear) / v.unsprungRear;
    d[9] = rider ? seat / rider.mass : 0;
    out.body = d[5]; out.rider = rider ? d[9] : d[5];
    out.front = tf + restFront; out.rear = tr + restRear;
  };

  const k1 = new Float64Array(10), k2 = new Float64Array(10), k3 = new Float64Array(10), k4 = new Float64Array(10), y = new Float64Array(10);
  const shift = (k, h) => { for (let j = 0; j < 10; j++) y[j] = s[j] + h * k[j]; return y; };
  let peak = 0, airborne = false;
  const trace = record ? [] : undefined;
  for (let n = 0; n < steps; n++) {
    const i = 2 * n;
    slope(s, i, k1);
    peak = Math.max(peak, Math.abs(out.rider));
    if (out.front <= 0 || out.rear <= 0) airborne = true;
    if (record) trace.push({ t: n * dt, x: -start + speed * n * dt, body: s[0], pitch: s[1], front: s[2], rear: s[3], rider: s[4],
      bodyG: out.body / G, riderG: out.rider / G, contactFront: out.front, contactRear: out.rear });
    slope(shift(k1, half), i + 1, k2);
    slope(shift(k2, half), i + 1, k3);
    slope(shift(k3, dt), i + 2, k4);
    for (let j = 0; j < 10; j++) s[j] += (dt / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]);
  }
  return { peakG: peak / G, airborne, trace };
}
