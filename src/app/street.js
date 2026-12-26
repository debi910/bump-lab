// The night street, built as a cutaway slab so the bump's side profile faces the viewer.
import * as pc from '../../vendor/playcanvas.min.mjs';
import { makeHump } from '../core/hump.js';

export const NEAR = 2.75; // z of the cut face
const X0 = -18, X1 = 30, MID = (X0 + X1) / 2, SPAN = X1 - X0;

function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

export function buildStreet(kit, root) {
  const r = rng(11);
  const speckle = (name, base, lo, hi, n) => kit.paint(name, 512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { const c = lo + r() * (hi - lo); g.fillStyle = `rgba(${c},${c},${c * 0.96},${0.25 + r() * 0.5})`; g.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5); }
  }, { repeat: true });
  const asphalt = speckle('asphalt', '#34373b', 28, 105, 9000), concrete = speckle('concrete', '#8d8778', 90, 170, 5000);

  // Road surface and its cut face
  const road = kit.mesh([X0, 0, NEAR, X1, 0, NEAR, X1, 0, -NEAR, X0, 0, -NEAR], [0, 1, 2, 0, 2, 3], [0, 0, SPAN / 2.5, 0, SPAN / 2.5, 2.2, 0, 2.2]);
  kit.add(root, road, kit.mat('#ffffff', { map: asphalt, gloss: 0.46 }), [0, 0, 0], [0, 0, 0], { cast: false });
  const cut = kit.paint('cut', 1024, 512, (g, w, h) => {
    const layer = (y0, y1, base, stones, lo, hi, size) => {
      g.fillStyle = base; g.fillRect(0, y0, w, y1 - y0);
      for (let i = 0; i < stones; i++) { const c = lo + r() * (hi - lo), s = size * (0.4 + r()); g.fillStyle = `rgb(${c},${c * 0.93},${c * 0.82})`; g.beginPath(); g.ellipse(r() * w, y0 + s + r() * Math.max(1, y1 - y0 - 2 * s), s, s * 0.7, r() * 3, 0, 7); g.fill(); }
    };
    layer(0, 46, '#212327', 500, 34, 74, 3); layer(46, 170, '#4b443a', 900, 74, 142, 9); layer(170, h, '#33271d', 420, 44, 78, 5);
    const f = g.createLinearGradient(0, 170, 0, h); f.addColorStop(0, 'rgba(9,13,20,0)'); f.addColorStop(1, 'rgba(9,13,20,1)'); g.fillStyle = f; g.fillRect(0, 170, w, h - 170);
  }, { repeat: true });
  const face = kit.mesh([X0, -1.5, NEAR, X1, -1.5, NEAR, X1, 0, NEAR, X0, 0, NEAR], [0, 1, 2, 0, 2, 3], [0, 0, SPAN / 3, 0, SPAN / 3, 1, 0, 1]);
  kit.add(root, face, kit.mat('#ffffff', { map: cut, gloss: 0.1, glow: 0.22 }), [0, 0, 0], [0, 0, 0], { cast: false });

  // Painted kerb and footpath
  const kerbs = [kit.mat('#d8b11a', { gloss: 0.3 }), kit.mat('#17181a', { gloss: 0.3 })];
  for (let i = 0; i < SPAN / 0.8; i++) kit.box(root, kerbs[i % 2], [0.79, 0.2, 0.18], [X0 + 0.4 + i * 0.8, 0.08, -NEAR - 0.09]);
  kit.box(root, kit.mat('#ffffff', { map: concrete, gloss: 0.2, tile: [16, 1] }), [SPAN, 0.18, 2.4], [MID, 0.08, -NEAR - 1.38], [0, 0, 0], { cast: false });
  kit.box(root, kit.mat('#1b1c20'), [SPAN, 0.1, 14], [MID, 0, -NEAR - 9], [0, 0, 0], { cast: false });

  shops(kit, root, r);

  // Lamps
  const steel = kit.mat('#5d666b', { gloss: 0.5, metal: 0.5 }), bulb = kit.mat('#ffd9a0', { glow: 4 });
  [[-7.5, false], [3.6, true], [14.5, false]].forEach(([x, shadows]) => {
    kit.cyl(root, steel, 0.055, 5.6, [x, 2.8, -NEAR - 0.6]);
    kit.limb(root, steel, 0.035, [x, 5.55, -NEAR - 0.6], [x, 5.9, -NEAR + 1.1]);
    kit.box(root, steel, [0.26, 0.08, 0.6], [x, 5.9, -NEAR + 1.35]);
    kit.box(root, bulb, [0.2, 0.03, 0.5], [x, 5.85, -NEAR + 1.35], [0, 0, 0], { cast: false });
    kit.halo(root, '#ffb95e', 2.4, [x, 5.8, -NEAR + 1.4], 0.55);
    kit.light(root, 'spot', '#ffb566', shadows ? 6.5 : 5, [x, 5.75, -NEAR + 1.4], { range: 15, cone: [38, 68], shadows, rot: [-10, 0, 0] });
  });
  wires(kit, root);
  warningSign(kit, root, -6);
  teaStall(kit, root, -3.2);
  tree(kit, root, 9.4, r);
  dog(kit, root, 6.6);

  // Far roofs against the sky
  const far = kit.mat('#10151f', { gloss: 0 });
  for (let i = 0; i < 22; i++) { const h = 6 + r() * 7; kit.box(root, far, [2.5 + r() * 3, h, 2], [X0 - 6 + i * 2.8, h / 2, -20 - r() * 5], [0, 0, 0], { cast: false, receive: false }); }
}

function shops(kit, root, r) {
  const z = -NEAR - 2.6;
  const shutter = kit.paint('shutter', 64, 256, (g, w, h) => { for (let y = 0; y < h; y += 16) { const f = g.createLinearGradient(0, y, 0, y + 16); f.addColorStop(0, '#fff'); f.addColorStop(0.55, '#b9b9b9'); f.addColorStop(1, '#666'); g.fillStyle = f; g.fillRect(0, y, w, 16); } }, { repeat: true });
  const units = [
    ['#7d8f7c', '#4d6a78', 'LAXMI STORES', '#1f4e3d', '#f4e6bc', 0], ['#a8785a', '#8c5a34', 'CYCLE REPAIR', '#8a1f16', '#ffe9c7', 1],
    ['#6d7c93', '#51606d', 'MEDICAL HALL', '#0f5c4c', '#eafff4', 2], ['#b09a68', '#6d4b38', 'TAILOR', '#23385e', '#f7e7b5', 0],
    ['#8a6a74', '#4f5a4c', 'BOOK DEPOT', '#7a2a12', '#ffe7bf', 1], ['#74857f', '#5c5148', 'SWEETS', '#6a1230', '#ffe0ec', 2],
    ['#9c8468', '#47586a', 'MOBILE REPAIR', '#123c66', '#dff1ff', 0], ['#74806a', '#69503c', 'TYRE WORKS', '#3b2b12', '#ffe28a', 1],
    ['#8b7360', '#4d6a78', 'HARDWARE', '#20443a', '#eaf7d8', 2], ['#6d7c93', '#6d4b38', 'STATIONERY', '#5a1c1c', '#fff0d0', 0],
  ];
  units.forEach(([wall, metal, name, board, ink, look], i) => {
    const x = X0 + 2.4 + i * 4.8, h = 5.2 + (i % 3) * 0.9;
    kit.box(root, kit.mat(wall, { gloss: 0.12 }), [4.7, h, 1], [x, h / 2, z - 0.5]);
    kit.box(root, kit.mat('#2a2622'), [4.76, 0.16, 1.3], [x, 3.05, z - 0.35]);
    if (look === 2) { // open and lit
      kit.box(root, kit.mat('#ffd08a', { glow: 0.55 }), [3.7, 2.1, 0.06], [x, 1.2, z + 0.01], [0, 0, 0], { cast: false });
      const shelf = kit.mat('#5b3d26');
      for (let k = 0; k < 4; k++) { kit.box(root, shelf, [3.7, 0.05, 0.16], [x, 0.5 + k * 0.5, z + 0.1]); for (let n = 0; n < 12; n++) kit.box(root, kit.mat(['#a33b2b', '#2f6f73', '#e0b23b', '#e9e2cf'][Math.floor(r() * 4)]), [0.2, 0.2 + r() * 0.16, 0.1], [x - 1.7 + n * 0.31, 0.66 + k * 0.5, z + 0.12], [0, 0, 0], { cast: false }); }
    } else kit.box(root, kit.mat(metal, { map: shutter, tile: [1, 1], gloss: 0.45, metal: 0.2 }), [3.7, 2.35, 0.08], [x, 1.3, z + 0.02]);
    const sign = kit.paint(`sign${i}`, 512, 80, (g, w, hh) => { g.fillStyle = board; g.fillRect(0, 0, w, hh); g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(7, 7, w - 14, hh - 14); g.fillStyle = ink; g.font = '700 50px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '5px'; g.fillText(name, w / 2, hh / 2 + 3); });
    const m = kit.mesh([-2, -0.31, 0, 2, -0.31, 0, 2, 0.31, 0, -2, 0.31, 0], [0, 1, 2, 0, 2, 3], [0, 0, 1, 0, 1, 1, 0, 1]);
    kit.add(root, m, kit.mat('#ffffff', { map: sign, glow: look === 2 ? 0.55 : 0.18, gloss: 0.3 }), [x, 2.78, z + 0.1], [0, 0, 0], { cast: false });
    for (const dx of [-1.1, 1.1]) {
      const lit = r() > 0.55;
      kit.box(root, lit ? kit.mat('#ffc873', { glow: 0.9 }) : kit.mat('#141b24', { gloss: 0.8 }), [0.95, 1.15, 0.04], [x + dx, 4.15, z + 0.01], [0, 0, 0], { cast: false });
      for (let k = -1; k <= 1; k++) kit.box(root, kit.mat('#26221f'), [0.03, 1.15, 0.03], [x + dx + k * 0.3, 4.15, z + 0.05], [0, 0, 0], { cast: false });
    }
  });
  kit.light(root, 'omni', '#ffd9a0', 2.6, [X0 + 2.4 + 2 * 4.8, 1.8, z + 1.2], { range: 5 });
  kit.light(root, 'omni', '#ffd9a0', 2.6, [X0 + 2.4 + 5 * 4.8, 1.8, z + 1.2], { range: 5 });
}

function wires(kit, root) {
  const m = kit.mat('#0a0c10'), z = -NEAR - 0.6;
  for (let w = 0; w < 3; w++) for (const [a, b] of [[-18.5, -7.5], [-7.5, 3.6], [3.6, 14.5], [14.5, 25.5]]) {
    const at = t => [a + (b - a) * t, 5.35 - w * 0.22 - Math.sin(Math.PI * t) * (0.35 + w * 0.12), z];
    for (let k = 0; k < 7; k++) kit.limb(root, m, 0.012, at(k / 7), at((k + 1) / 7), { cast: false });
  }
}

function warningSign(kit, root, x) {
  const map = kit.paint('warn', 256, 256, (g, w) => {
    g.clearRect(0, 0, w, w); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(w / 2, 26); g.lineTo(w - 22, w - 38); g.lineTo(22, w - 38); g.closePath(); g.fillStyle = '#f6f3ea'; g.strokeStyle = '#c8261d'; g.lineWidth = 26; g.stroke(); g.fill();
    g.fillStyle = '#17181a'; g.beginPath(); g.moveTo(68, 186); g.quadraticCurveTo(128, 122, 188, 186); g.fill();
  });
  const m = kit.mat('#ffffff', { map, glow: 0.35 }).clone(); m.opacityMap = map; m.opacityMapChannel = 'a'; m.alphaTest = 0.5; m.update();
  kit.cyl(root, kit.mat('#8f979b', { metal: 0.5 }), 0.03, 2.3, [x, 1.2, -NEAR - 0.45]);
  kit.add(root, kit.mesh([-0.45, -0.45, 0, 0.45, -0.45, 0, 0.45, 0.45, 0, -0.45, 0.45, 0], [0, 1, 2, 0, 2, 3], [0, 0, 1, 0, 1, 1, 0, 1]), m, [x, 2.35, -NEAR - 0.41]);
}

function teaStall(kit, root, x) {
  const e = new pc.Entity(); root.addChild(e); e.setLocalPosition(x, 0.17, -NEAR - 1.35);
  const wood = kit.mat('#6d4526', { gloss: 0.25 }), blue = kit.mat('#1f6d86', { gloss: 0.4 }), steel = kit.mat('#c6ccd0', { gloss: 0.8, metal: 0.8 }), dark = kit.mat('#17181a');
  kit.box(e, blue, [1.7, 0.75, 0.75], [0, 0.55, 0], [0, 0, 0], { round: 0.03 }); kit.box(e, wood, [1.85, 0.05, 0.9], [0, 0.95, 0]);
  for (const dx of [-0.6, 0.6]) kit.cyl(e, dark, 0.2, 0.06, [dx, 0.2, 0.4], [90, 0, 0]);
  for (const dx of [-0.85, 0.85]) for (const dz of [-0.38, 0.38]) kit.cyl(e, wood, 0.025, 1.25, [dx, 1.55, dz]);
  kit.extrude(e, kit.mat('#b8402c', { gloss: 0.2 }), [[-1.1, 2.12], [1.1, 2.12], [1.0, 2.2], [0, 2.42], [-1.0, 2.2]], 0.62);
  kit.cyl(e, steel, 0.17, 0.24, [-0.4, 1.1, 0]); kit.cone(e, steel, 0.17, 0.04, 0.1, [-0.4, 1.27, 0]);
  for (let k = 0; k < 5; k++) kit.cyl(e, kit.mat('#c98a4b', { gloss: 0.9, glow: 0.3 }), 0.035, 0.09, [0.1 + k * 0.13, 1.02, 0.2]);
  kit.ball(e, kit.mat('#fff0c8', { glow: 5 }), 0.05, [0, 1.95, 0.2], [1, 1, 1], { cast: false }); kit.halo(e, '#ffcf87', 1.1, [0, 1.95, 0.25], 0.8);
  kit.light(e, 'omni', '#ffc677', 3.5, [0, 1.85, 0.4], { range: 4.5 });
  const kurta = kit.mat('#d9d2be', { gloss: 0.15 }), skin = kit.mat('#7d4e33');
  kit.limb(e, kurta, 0.17, [0.15, 1.0, -0.6], [0.15, 1.42, -0.6]); kit.ball(e, skin, 0.12, [0.15, 1.74, -0.58]); kit.ball(e, dark, 0.122, [0.14, 1.77, -0.61]);
}

function tree(kit, root, x, r) {
  const bark = kit.mat('#4a3a2c', { gloss: 0.1 }), z = -NEAR - 1.1;
  kit.cone(root, bark, 0.2, 0.12, 2.6, [x, 1.3, z]);
  const greens = ['#2b4a2a', '#35582f', '#24402a'].map(c => kit.mat(c, { gloss: 0.1 }));
  for (let i = 0; i < 16; i++) { const a = r() * 6.3, d = r() * 1.2; kit.ball(root, greens[i % 3], 0.6, [x + Math.cos(a) * d, 3.1 + r() * 1.5, z + Math.sin(a) * d * 0.7], [0.8 + r() * 0.6, 0.7 + r() * 0.4, 0.8 + r() * 0.5]); }
}

function dog(kit, root, x) {
  const c = kit.mat('#a5764a', { gloss: 0.15 }), y = 0.27, z = -NEAR - 0.8;
  kit.limb(root, c, 0.11, [x, y, z], [x + 0.32, y, z + 0.05]); kit.ball(root, c, 0.09, [x + 0.5, y + 0.02, z + 0.14], [1.25, 0.9, 0.95]);
  kit.limb(root, c, 0.03, [x - 0.08, y - 0.05, z], [x - 0.2, y - 0.07, z + 0.2]); kit.limb(root, c, 0.032, [x + 0.3, y - 0.08, z + 0.1], [x + 0.5, y - 0.09, z + 0.26]);
}

// The bump itself. Its mesh is rebuilt from the same profile the ride model uses.
export function buildBump(kit, root) {
  const N = 72, HALF = NEAR;
  const paint = kit.paint('stripes', 512, 512, (g, w) => {
    const n = 4;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? '#1d1e20' : '#f2b90f'; g.fillRect((i * w) / n, (j * w) / n, w / n, w / n); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(20,20,20,${Math.random() * 0.22})`; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); }
  }, { repeat: true });
  const top = new pc.Mesh(kit.device), side = new pc.Mesh(kit.device);
  const holder = new pc.Entity('bump'); root.addChild(holder);
  let entities = [];
  return {
    root: holder,
    set(hump) {
      const h = makeHump(hump), pos = [], idx = [], uv = [], face = [], faceIdx = [];
      for (let i = 0; i <= N; i++) {
        const x = (hump.length * i) / N, y = h(x) + 0.003;
        pos.push(x, y, HALF, x, y, -HALF); uv.push(i / N, 0, i / N, 2.2);
        face.push(x, y, HALF + 0.004, x, -0.001, HALF + 0.004);
        if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 3, k, k + 3, k + 1); faceIdx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
      }
      top.setPositions(pos); top.setNormals(pc.calculateNormals(pos, idx)); top.setUvs(0, uv); top.setIndices(idx); top.update();
      side.setPositions(face); side.setNormals(pc.calculateNormals(face, faceIdx)); side.setIndices(faceIdx); side.update();
      if (!entities.length) entities = [kit.add(holder, top, kit.mat('#ffffff', { map: paint, gloss: 0.42 }), [0, 0, 0], [0, 0, 0], { cast: false }),
        kit.add(holder, side, kit.mat('#ffce1f', { glow: 0.9 }), [0, 0, 0], [0, 0, 0], { cast: false })];
    },
  };
}
