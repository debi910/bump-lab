// The three vehicles. Each is built around its centre of mass, using the same wheelbase and wheel
// size as the ride model, so the simulated movement can be applied to it directly.
import * as pc from '../../vendor/playcanvas.min.mjs';
import { VEHICLES } from '../core/vehicles.js';

const PIVOT = 0.65; // height the body pitches about
const DEG = 180 / Math.PI;

function chassis(kit, id, half, wheelWidth) {
  const v = VEHICLES[id], root = new pc.Entity(id), body = new pc.Entity(), shell = new pc.Entity(), wheels = [];
  root.addChild(body); body.addChild(shell); shell.setLocalPosition(0, -PIVOT, 0);
  const tyre = kit.mat('#16181b', { gloss: 0.25 }), rim = kit.mat('#aeb4b8', { gloss: 0.7, metal: 0.6 }), hub = kit.mat('#3a3e42', { gloss: 0.5 });
  const axle = x => {
    const e = new pc.Entity(); root.addChild(e); e.setLocalPosition(x, v.wheelRadius, 0);
    for (const z of half ? [half, -half] : [0]) {
      const w = new pc.Entity(); e.addChild(w); w.setLocalPosition(0, 0, z); wheels.push(w);
      if (half) {
        kit.cyl(w, tyre, v.wheelRadius, wheelWidth, [0, 0, 0], [90, 0, 0], { sides: 32 });
        kit.cyl(w, rim, v.wheelRadius * 0.62, wheelWidth + 0.02, [0, 0, 0], [90, 0, 0]);
        for (let k = 0; k < 5; k++) kit.box(w, hub, [v.wheelRadius * 0.16, v.wheelRadius * 0.95, wheelWidth + 0.03], [0, 0, 0], [0, 0, k * 36]);
      } else {
        kit.torus(w, tyre, v.wheelRadius - 0.045, 0.045, [0, 0, 0], [90, 0, 0]);
        kit.torus(w, rim, v.wheelRadius - 0.085, 0.014, [0, 0, 0], [90, 0, 0]);
        kit.cyl(w, rim, 0.05, 0.1, [0, 0, 0], [90, 0, 0]);
        for (let k = 0; k < 4; k++) kit.box(w, rim, [0.012, (v.wheelRadius - 0.09) * 2, 0.012], [0, 0, 0], [0, 0, k * 45]);
      }
    }
    return e;
  };
  const front = axle(v.a), rear = axle(-v.b);
  return {
    id, root, body, shell, wheels, front, rear, rider: null, upright: [],
    // s: a sample from simulate(); x: position of the front axle
    pose(s, x) {
      root.setLocalPosition(x - v.a, 0, root.getLocalPosition().z);
      body.setLocalPosition(0, PIVOT + s.body, 0);
      body.setLocalEulerAngles(0, 0, s.pitch * DEG);
      front.setLocalPosition(v.a, v.wheelRadius + s.front, 0);
      rear.setLocalPosition(-v.b, v.wheelRadius + s.rear, 0);
      for (const w of wheels) w.setLocalEulerAngles(0, 0, (-x / v.wheelRadius) * DEG);
      if (this.rider) this.rider.setLocalPosition(0, s.rider, 0);
      for (const e of this.upright) e.setLocalEulerAngles(0, 0, -s.pitch * DEG);
    },
  };
}

function headlights(kit, shell, x, y, zs, reach = 13) {
  const lamp = kit.mat('#fff3d0', { glow: 3 });
  for (const z of zs) { kit.box(shell, lamp, [0.05, 0.13, 0.2], [x, y, z], [0, 0, 0], { cast: false }); kit.halo(shell, '#ffe2a8', 0.9, [x + 0.08, y, z], 0.5); }
  kit.light(shell, 'spot', '#ffe6b8', 5, [x + 0.1, y, 0], { range: reach, cone: [12, 34], rot: [0, 0, 82] });
}

function ambulance(kit) {
  const c = chassis(kit, 'van', 0.8, 0.24), s = c.shell;
  const white = kit.mat('#eef0ec', { gloss: 0.6 }), red = kit.mat('#c8261d', { gloss: 0.6 }), glass = kit.mat('#0d1a22', { gloss: 0.92, metal: 0.2 });
  const inside = kit.mat('#cfe3dc', { gloss: 0.3 }), dark = kit.mat('#22272b'), steel = kit.mat('#b9c0c4', { gloss: 0.7, metal: 0.7 });
  // Cab
  kit.extrude(s, white, [[1.0, 0.42], [2.42, 0.42], [2.54, 0.62], [2.5, 1.06], [1.98, 1.28], [1.36, 2.32], [1.0, 2.46]], y => 0.95 - Math.max(0, y - 1.2) * 0.07);
  kit.extrude(s, glass, [[1.97, 1.34], [2.01, 1.345], [1.45, 2.27], [1.4, 2.27]], y => 0.86 - Math.max(0, y - 1.2) * 0.07);
  for (const z of [0.93, -0.93]) kit.extrude(s, glass, [[1.12, 1.36], [1.82, 1.36], [1.35, 2.12], [1.12, 2.12]], 0.012, [0, 0, z]);
  kit.extrude(s, dark, [[2.38, 0.36], [2.6, 0.42], [2.6, 0.6], [2.38, 0.62]], 0.92);
  // Patient compartment, open on the near side so the stretcher shows
  kit.box(s, inside, [3.6, 2.0, 0.05], [-0.8, 1.42, -0.9]);
  kit.box(s, white, [3.62, 2.06, 0.03], [-0.8, 1.43, -0.94]);
  kit.box(s, dark, [3.6, 0.1, 1.86], [-0.8, 0.5, 0]);
  kit.box(s, white, [3.68, 0.1, 1.94], [-0.8, 2.46, 0], [0, 0, 0], { round: 0.045 });
  kit.box(s, white, [3.6, 0.56, 0.05], [-0.8, 0.72, 0.93]);
  kit.box(s, white, [3.6, 0.22, 0.05], [-0.8, 2.32, 0.93]);
  kit.box(s, white, [0.14, 1.9, 1.9], [-2.56, 1.44, 0]);
  kit.box(s, white, [0.1, 1.5, 0.05], [0.95, 1.6, 0.93]);
  kit.box(s, inside, [0.05, 1.9, 1.84], [0.98, 1.45, 0]);
  const sign = kit.paint('ambulance', 1024, 160, (g, w, h) => {
    g.fillStyle = '#c8261d'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '700 116px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.letterSpacing = '22px'; g.fillText('AMBULANCE', w / 2, h / 2 + 6);
  });
  s.addChild(plate(kit, sign, 3.56, 0.4, [-0.8, 0.74, 0.96]));
  kit.box(s, red, [1.3, 0.1, 0.02], [1.7, 0.92, 0.955]);
  // Stretcher, patient, attendant, drip
  const blanket = kit.mat('#3f8f86', { gloss: 0.15 }), skin = kit.mat('#8d5a3b', { gloss: 0.3 }), pillow = kit.mat('#f4f1e6', { gloss: 0.15 });
  kit.box(s, steel, [1.95, 0.05, 0.58], [-0.55, 1.02, 0.3]);
  for (const x of [-1.35, 0.25]) kit.limb(s, steel, 0.02, [x, 0.55, 0.3], [x + 0.2, 1.0, 0.3]);
  kit.box(s, pillow, [1.9, 0.1, 0.56], [-0.55, 1.1, 0.3], [0, 0, 0], { round: 0.04 });
  kit.ball(s, blanket, 0.24, [-0.62, 1.2, 0.3], [2.9, 0.62, 1.0]);
  kit.ball(s, blanket, 0.1, [0.02, 1.27, 0.3], [0.9, 1.0, 1.5]);
  kit.box(s, pillow, [0.32, 0.1, 0.42], [-1.4, 1.19, 0.3], [0, 0, 8], { round: 0.045 });
  kit.ball(s, skin, 0.115, [-1.36, 1.33, 0.3]);
  kit.ball(s, dark, 0.112, [-1.4, 1.355, 0.3]);
  const shirt = kit.mat('#d8e4e8', { gloss: 0.2 });
  kit.box(s, dark, [0.45, 0.45, 0.4], [-2.05, 0.78, -0.4], [0, 0, 0], { round: 0.03 });
  kit.limb(s, shirt, 0.17, [-2.08, 1.2, -0.4], [-2.02, 1.58, -0.4]);
  kit.ball(s, skin, 0.115, [-2.0, 1.9, -0.4]); kit.ball(s, dark, 0.118, [-2.03, 1.93, -0.4]);
  kit.limb(s, shirt, 0.055, [-1.95, 1.6, -0.22], [-1.62, 1.42, -0.02]); kit.limb(s, skin, 0.045, [-1.62, 1.42, -0.02], [-1.42, 1.38, 0.14]);
  const drip = new pc.Entity(); s.addChild(drip); drip.setLocalPosition(-0.35, 2.38, 0.3); c.upright.push(drip);
  kit.cyl(drip, steel, 0.008, 0.2, [0, -0.1, 0]);
  kit.box(drip, kit.mat('#d9f0f4', { gloss: 0.8, glow: 0.25 }), [0.15, 0.26, 0.06], [0, -0.33, 0], [0, 0, 0], { round: 0.028 });
  kit.cyl(drip, pillow, 0.006, 0.6, [0, -0.75, 0]);
  kit.box(s, kit.mat('#f7fbf4', { glow: 1.6 }), [1.6, 0.03, 0.2], [-0.9, 2.39, -0.2], [0, 0, 0], { cast: false });
  kit.light(s, 'omni', '#e8fff4', 2.2, [-0.8, 2.15, 0.5], { range: 3.2 });
  // Beacons
  kit.box(s, dark, [0.26, 0.05, 1.2], [0.75, 2.53, 0]);
  const lamps = [['#ff2a1a', 0.36], ['#2f6bff', -0.36]].map(([col, z]) => {
    kit.box(s, kit.mat(col, { glow: 2, gloss: 0.8 }), [0.2, 0.11, 0.42], [0.75, 2.6, z], [0, 0, 0], { round: 0.04, cast: false });
    return { halo: kit.halo(s, col, 2.2, [0.75, 2.62, z], 0.85), light: kit.light(s, 'omni', col, 4, [0.75, 2.95, z], { range: 8 }) };
  });
  c.tick = t => lamps.forEach((l, i) => { const on = Math.sin(t * 9 + i * Math.PI) > 0; l.halo.enabled = on; l.light.light.intensity = on ? 2.4 : 0; });
  headlights(kit, s, 2.56, 0.82, [0.66, -0.66]);
  return c;
}

function plate(kit, map, w, h, pos) {
  const m = kit.mesh([-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], [0, 1, 2, 0, 2, 3], [0, 0, 1, 0, 1, 1, 0, 1]);
  const holder = new pc.Entity();
  kit.add(holder, m, kit.mat('#ffffff', { map, gloss: 0.5, glow: 0.12 }), pos, [0, 0, 0], { cast: false });
  return holder;
}

function hatchback(kit) {
  const c = chassis(kit, 'car', 0.7, 0.2), s = c.shell;
  const paint = kit.mat('#d9a514', { gloss: 0.82, metal: 0.15 }), glass = kit.mat('#0c161c', { gloss: 0.95, metal: 0.3 }), dark = kit.mat('#1b1e21');
  kit.extrude(s, paint, [[-1.95, 0.3], [1.82, 0.3], [1.93, 0.5], [1.86, 0.76], [1.02, 0.93], [-1.7, 0.99], [-1.98, 0.86], [-2.02, 0.5]], y => 0.8 - Math.max(0, 0.45 - y) * 0.2);
  for (const x of [1.2, -1.4]) kit.cyl(s, dark, 0.37, 1.605, [x, 0.33, 0], [90, 0, 0]);
  kit.extrude(s, glass, [[-1.72, 0.96], [1.04, 0.91], [0.42, 1.4], [-1.18, 1.44]], y => 0.77 - (y - 0.9) * 0.28);
  kit.extrude(s, paint, [[-1.3, 1.4], [0.46, 1.36], [0.3, 1.48], [-0.4, 1.53], [-1.14, 1.5]], y => 0.655 - (y - 1.36) * 0.4);
  for (const [a, b] of [[[-0.42, 0.93], [-0.4, 1.42]], [[0.98, 0.92], [0.4, 1.39]], [[-1.66, 0.97], [-1.16, 1.42]]])
    for (const z of [1, -1]) kit.limb(s, paint, 0.028, [...a, z * 0.765], [...b, z * 0.635]);
  kit.extrude(s, dark, [[1.8, 0.27], [1.97, 0.32], [1.96, 0.46], [1.8, 0.46]], 0.78);
  kit.box(s, kit.mat('#ff2f1f', { glow: 1.8 }), [0.05, 0.16, 1.5], [-2.0, 0.78, 0], [0, 0, 0], { cast: false });
  kit.box(s, dark, [0.14, 0.02, 0.01], [-0.15, 0.8, 0.805]);
  headlights(kit, s, 1.89, 0.68, [0.6, -0.6]);
  return c;
}

function motorcycle(kit) {
  const c = chassis(kit, 'motorcycle', 0, 0.1), s = c.shell;
  const red = kit.mat('#b3261e', { gloss: 0.85, metal: 0.2 }), dark = kit.mat('#1a1c1f', { gloss: 0.4 }), steel = kit.mat('#9ea5a9', { gloss: 0.8, metal: 0.8 });
  for (const z of [0.07, -0.07]) { kit.limb(s, steel, 0.02, [0.7, 0.3, z], [0.46, 0.92, z]); kit.limb(s, dark, 0.018, [-0.75, 0.3, z], [-0.15, 0.36, z]); kit.limb(s, steel, 0.024, [-0.66, 0.34, z], [-0.5, 0.72, z]); }
  kit.box(s, steel, [0.34, 0.34, 0.24], [0.02, 0.42, 0], [0, 0, 0], { round: 0.06 });
  kit.limb(s, dark, 0.03, [0.44, 0.86, 0], [0.1, 0.32, 0]);
  kit.limb(s, steel, 0.035, [0.05, 0.26, 0.13], [-0.85, 0.34, 0.15]);
  kit.extrude(s, red, [[-0.12, 0.7], [0.3, 0.68], [0.42, 0.8], [0.36, 0.93], [0.1, 0.96], [-0.12, 0.84]], y => 0.14 - Math.abs(y - 0.82) * 0.35);
  kit.extrude(s, dark, [[-0.82, 0.78], [-0.1, 0.72], [-0.08, 0.83], [-0.8, 0.88]], 0.12);
  kit.extrude(s, red, [[-0.95, 0.76], [-0.45, 0.62], [-0.4, 0.75], [-0.9, 0.84]], 0.08);
  kit.limb(s, dark, 0.016, [0.4, 1.02, 0.34], [0.46, 0.96, 0]); kit.limb(s, dark, 0.016, [0.4, 1.02, -0.34], [0.46, 0.96, 0]);
  kit.cyl(s, dark, 0.1, 0.1, [0.56, 0.86, 0], [0, 0, 90]);
  kit.box(s, kit.mat('#ff2f1f', { glow: 2 }), [0.03, 0.06, 0.14], [-0.96, 0.8, 0], [0, 0, 0], { cast: false });
  headlights(kit, s, 0.61, 0.86, [0]);
  // Rider moves on the seat, so sits outside the body. Hands and feet follow the rider.
  const r = c.rider = new pc.Entity(); c.root.addChild(r);
  const shirt = kit.mat('#e8e2d2', { gloss: 0.2 }), jeans = kit.mat('#2d4262', { gloss: 0.2 }), skin = kit.mat('#8d5a3b'), helmet = kit.mat('#f2c400', { gloss: 0.85 });
  kit.limb(r, shirt, 0.15, [-0.28, 1.02, 0], [-0.14, 1.36, 0]);
  kit.ball(r, helmet, 0.155, [-0.06, 1.68, 0], [1.05, 1, 0.95]); kit.ball(r, kit.mat('#0b1116', { gloss: 0.95 }), 0.13, [0.0, 1.67, 0], [0.95, 0.7, 1.02]);
  for (const z of [1, -1]) {
    kit.limb(r, shirt, 0.05, [-0.12, 1.4, z * 0.18], [0.12, 1.16, z * 0.27]); kit.limb(r, skin, 0.038, [0.12, 1.16, z * 0.27], [0.38, 1.05, z * 0.3]);
    kit.limb(r, jeans, 0.075, [-0.28, 0.94, z * 0.12], [0.12, 0.8, z * 0.2]); kit.limb(r, jeans, 0.058, [0.12, 0.8, z * 0.2], [-0.02, 0.4, z * 0.2]);
    kit.box(r, dark, [0.24, 0.08, 0.09], [0.04, 0.33, z * 0.2], [0, 0, 0], { round: 0.03 });
  }
  return c;
}

export const buildVehicle = (kit, id) => ({ van: ambulance, car: hatchback, motorcycle })[id](kit);
