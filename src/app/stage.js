// Runs the 3D scene: camera, the crossing playback and the before/after split view.
import * as pc from '../../vendor/playcanvas.min.mjs';
import { simulate } from '../core/ride.js';
import { makeHump } from '../core/hump.js';
import { VEHICLES } from '../core/vehicles.js';
import { LIMITS_G } from '../core/predict.js';
import { Kit, hex } from './kit.js';
import { buildStreet, buildBump } from './street.js';
import { buildVehicle } from './fleet.js';

const LEAD = 9, ROLL_OUT = 1.8; // metres driven before the bump, and while stopping after it
const SLOW = 0.3;
const LANE = 0.35;
const REST = { body: 0, pitch: 0, front: 0, rear: 0, rider: 0, riderG: 0 };
const FOV = 26;
const NEAR_Z = 0.8; // depth of the plane the camera frames

export function createStage(canvas) {
  const app = new pc.Application(canvas, { graphicsDeviceOptions: { antialias: true, powerPreference: 'high-performance' } });
  app.setCanvasFillMode(pc.FILLMODE_NONE);
  app.setCanvasResolution(pc.RESOLUTION_AUTO);
  app.scene.ambientLight = hex('#26324a');
  app.scene.fog.type = pc.FOG_LINEAR; app.scene.fog.color = hex('#0c1220'); app.scene.fog.start = 16; app.scene.fog.end = 46;

  // One layer per rig, so each half of the split view sees only its own bump and vehicle.
  const rigLayers = ['mine', 'before'].map(name => { const l = new pc.Layer({ name }); app.scene.layers.insert(l, 1); return l; });
  const world = [pc.LAYERID_WORLD, pc.LAYERID_SKYBOX, pc.LAYERID_IMMEDIATE, pc.LAYERID_UI];

  const kit = new Kit(app);
  const moon = new pc.Entity();
  moon.addComponent('light', { type: 'directional', color: hex('#9db2de'), intensity: 0.95 });
  moon.setLocalEulerAngles(38, 14, 0);
  app.root.addChild(moon);
  // The street never moves, so its many small parts are merged into a few draw calls.
  const street = new pc.Entity('street'), merged = app.batcher.addGroup('street', false, 60);
  app.root.addChild(street);
  buildStreet(kit, street);
  street.find(n => n.render && !kit.halos.includes(n)).forEach(n => { n.render.batchGroupId = merged.id; });

  const cameras = rigLayers.map((layer, i) => {
    const e = new pc.Entity();
    e.addComponent('camera', { clearColor: hex('#0c1220'), fov: FOV, nearClip: 0.2, farClip: 70, layers: [...world, layer.id], toneMapping: pc.TONEMAP_ACES2, gammaCorrection: pc.GAMMA_SRGB, priority: i });
    e.enabled = i === 0;
    app.root.addChild(e);
    return e;
  });

  const rigs = rigLayers.map(layer => {
    const root = new pc.Entity(); app.root.addChild(root);
    const bump = buildBump(kit, root);
    return { root, bump, layer, vehicles: {}, hump: null, run: null };
  });
  const tag = (entity, layer) => {
    entity.find(n => n.render).forEach(n => { n.render.layers = [layer.id]; });
    entity.find(n => n.light).forEach(n => { n.light.layers = [pc.LAYERID_WORLD, layer.id]; });
  };
  app.root.find(n => n.light).forEach(n => { n.light.layers = [pc.LAYERID_WORLD, ...rigLayers.map(l => l.id)]; });

  function vehicleOf(rig, id) {
    if (!rig.vehicles[id]) {
      const v = buildVehicle(kit, id);
      rig.root.addChild(v.root);
      v.root.setLocalPosition(0, 0, LANE);
      tag(v.root, rig.layer);
      rig.vehicles[id] = v;
    }
    for (const [k, v] of Object.entries(rig.vehicles)) v.root.enabled = k === id;
    return rig.vehicles[id];
  }

  function setHump(hump, rig = rigs[0]) {
    rig.hump = { ...hump };
    rig.bump.set(hump);
    tag(rig.bump.root, rig.layer);
  }

  function prepare(rig, id, kmh) {
    const v = VEHICLES[id], speed = kmh / 3.6;
    const { trace, peakG } = simulate(v, makeHump(rig.hump), rig.hump.length, kmh, { record: true });
    rig.run = { id, speed, trace, dt: trace[1].t, ratio: peakG / LIMITS_G[id], model: vehicleOf(rig, id), x: -LEAD, peak: 0,
      slowFrom: -1.2, slowTo: rig.hump.length + v.a + v.b + 0.8, end: rig.hump.length + v.a + v.b + 0.8 + ROLL_OUT };
    pose(rig, 0);
  }

  function sample(run) {
    const i = (run.x - run.trace[0].x) / (run.speed * run.dt);
    if (i < 0) return REST;
    return run.trace[Math.floor(i)] ?? REST;
  }

  function pose(rig) {
    const run = rig.run, s = sample(run);
    run.model.pose(s, run.x);
    run.now = Math.abs(s.riderG) / LIMITS_G[run.id];
    run.peak = Math.max(run.peak, run.now);
  }

  let playing = false, split = false, clock = 0, done = null, onFrame = () => {}, inset = { left: 0, right: 0, top: 0, bottom: 0 };
  const look = new pc.Vec3(1, 0.9, 0);
  let distance = 11, quality = 1, frames = 0, spent = 0, slowRuns = 0;

  // Draw fewer pixels on machines that cannot keep up.
  function watchSpeed(dt) {
    if (dt > 0.5) { frames = spent = slowRuns = 0; return; } // the tab was in the background
    spent += dt;
    if (++frames < 20) return;
    slowRuns = spent / frames > 1 / 28 ? slowRuns + 1 : 0;
    if (slowRuns === 2 && quality > 0.5) { quality -= 0.25; slowRuns = 0; layout(); }
    frames = spent = 0;
  }

  function play(id, kmh, { before = null } = {}) {
    split = !!before;
    cameras[1].enabled = split;
    rigs[1].root.enabled = split;
    if (split) { setHump(before, rigs[1]); prepare(rigs[1], id, kmh); }
    prepare(rigs[0], id, kmh);
    layout();
    playing = true;
    return new Promise(res => { done = res; });
  }

  // The canvas and the part of it the interface leaves free, in pixels from the top left.
  function area() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const free = { x: inset.left, y: inset.top, w: w - inset.left - inset.right, h: h - inset.top - inset.bottom };
    return { w, h, free };
  }

  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    app.graphicsDevice.maxPixelRatio = Math.min(window.devicePixelRatio, w < 700 ? 1.75 : 2) * quality;
    app.resizeCanvas(w, h);
    // Split view: the first bump on top, the player's below.
    cameras[0].camera.rect = split ? new pc.Vec4(0, 0, 1, 0.5) : new pc.Vec4(0, 0, 1, 1);
    cameras[1].camera.rect = new pc.Vec4(0, 0.5, 1, 0.5);
  }

  function aim(dt) {
    const run = rigs[0].run, hump = rigs[0].hump;
    const { w, h, free } = area();
    const tan = Math.tan((FOV * Math.PI) / 360);
    const viewH = split ? h / 2 : h, freeH = split ? h / 2 : free.h, freeW = split ? w : free.w;
    // Fit about 7 m of road across and 3.1 m of height into the uncovered part of the screen.
    const across = Math.max(split ? 7.5 : 6.6, hump.length + 2.4), tall = split ? 3 : 3.5;
    const metresPerPixel = Math.max(across / freeW, tall / freeH);
    const wantDistance = (metresPerPixel * viewH) / 2 / tan;
    const x0 = hump.length / 2;
    let x = x0;
    if (run) {
      const v = VEHICLES[run.id], centre = run.x - (v.a + v.b) / 2;
      x = Math.max(centre, -2.4);
      // Once past, keep part of the bump in view beside the vehicle.
      if (centre > x0) x = x0 + (centre - x0) * 0.65;
    }
    const ease = 1 - Math.exp(-dt * 3.2);
    distance += (wantDistance - distance) * ease;
    look.x += (x - look.x) * ease;
    const midX = split ? 0 : (free.x + free.w / 2 - w / 2) * metresPerPixel, midY = split ? 0 : (h / 2 - (free.y + free.h / 2)) * metresPerPixel;
    const centreY = 1.12;
    for (const c of cameras) {
      const px = look.x - midX, py = centreY - midY;
      c.setPosition(px, py + distance * 0.13, NEAR_Z + distance);
      c.lookAt(px, py, NEAR_Z);
    }
  }
  app.on('update', dt => {
    watchSpeed(dt);
    dt = Math.min(dt, 0.1);
    clock += dt;
    let slow = false;
    if (playing) {
      const active = split ? rigs : [rigs[0]];
      for (const rig of active) {
        const run = rig.run;
        slow = run.x > run.slowFrom && run.x < run.slowTo;
        // Slow motion over the bump, then a gentle stop in view.
        const target = slow ? SLOW : run.x < run.slowFrom ? 1 : Math.sqrt(Math.max(0, run.end - run.x) / ROLL_OUT) * 0.7 + 0.02;
        run.rate = (run.rate ?? 1) + (target - (run.rate ?? 1)) * (1 - Math.exp(-dt * 9));
        run.x = Math.min(run.end, run.x + run.speed * dt * run.rate);
        pose(rig);
      }
      if (done && active.every(r => r.run.x >= r.run.slowTo)) { const d = done; done = null; d(); }
      if (active.every(r => r.run.x >= r.run.end)) playing = false;
    }
    for (const rig of rigs) for (const v of Object.values(rig.vehicles)) if (v.root.enabled) v.tick?.(clock);
    aim(dt);
    for (const halo of kit.halos) if (halo.enabled) halo.setEulerAngles(90 - 7.4, 0, 0);
    onFrame({ playing, split, slow, runs: rigs.map(r => r.run) });
  });

  new ResizeObserver(layout).observe(canvas);
  app.start();
  layout();

  return {
    app, setHump, play,
    ratios: () => rigs.map(r => r.run?.ratio),
    stopSplit() { split = false; cameras[1].enabled = false; rigs[1].root.enabled = false; layout(); },
    setInset(i) { inset = i; },
    set onFrame(f) { onFrame = f; },
  };
}
