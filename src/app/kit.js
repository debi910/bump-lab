// Small building kit: materials, simple solids and extruded side profiles.
import * as pc from '../../vendor/playcanvas.min.mjs';

export const hex = h => new pc.Color().fromString(h);

export class Kit {
  constructor(app) {
    this.app = app;
    this.device = app.graphicsDevice;
    this.mats = new Map();
    this.meshes = new Map();
  }

  mat(color, { gloss = 0.35, metal = 0, glow = 0, map = null, opacity = 1, twoSided = false, additive = false, tile = null } = {}) {
    const key = [color, gloss, metal, glow, map?.name ?? '', opacity, twoSided, additive, tile].join('|');
    if (this.mats.has(key)) return this.mats.get(key);
    const m = new pc.StandardMaterial();
    m.useMetalness = true;
    m.metalness = metal;
    m.gloss = gloss;
    m.diffuse = hex(color);
    if (map) { m.diffuseMap = map; if (tile) m.diffuseMapTiling = new pc.Vec2(...tile); }
    if (glow) { m.emissive = hex(color); m.emissiveIntensity = glow; if (map) { m.emissiveMap = map; if (tile) m.emissiveMapTiling = new pc.Vec2(...tile); } }
    if (opacity < 1) { m.opacity = opacity; m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; }
    if (additive) {
      m.useLighting = false; m.useFog = false; m.blendType = pc.BLEND_ADDITIVEALPHA; m.depthWrite = false;
      m.opacityMap = map; m.opacityMapChannel = 'a'; m.opacity = opacity;
    }
    if (twoSided) m.cull = pc.CULLFACE_NONE;
    m.update();
    this.mats.set(key, m);
    return m;
  }

  // Texture painted on a 2D canvas.
  paint(name, w, h, draw, { repeat = false } = {}) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new pc.Texture(this.device, { name, width: w, height: h, format: pc.PIXELFORMAT_SRGBA8, mipmaps: true, anisotropy: 8, flipY: true,
      addressU: repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE, addressV: repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE });
    t.setSource(c);
    return t;
  }

  geometry(key, make) {
    if (!this.meshes.has(key)) this.meshes.set(key, pc.Mesh.fromGeometry(this.device, make()));
    return this.meshes.get(key);
  }

  add(parent, mesh, material, pos = [0, 0, 0], rot = [0, 0, 0], { cast = true, receive = true } = {}) {
    const e = new pc.Entity();
    e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, material)], castShadows: cast, receiveShadows: receive });
    e.setLocalPosition(...pos);
    e.setLocalEulerAngles(...rot);
    parent.addChild(e);
    return e;
  }

  box(parent, material, [w, h, d], pos, rot, opts = {}) {
    const r = opts.round ?? 0;
    const mesh = this.geometry(`box${[w, h, d, r]}`, () => (r
      ? new pc.RoundedBoxGeometry({ halfExtents: new pc.Vec3(w / 2, h / 2, d / 2), radius: r, radiusSegments: 4 })
      : new pc.BoxGeometry({ halfExtents: new pc.Vec3(w / 2, h / 2, d / 2) })));
    return this.add(parent, mesh, material, pos, rot, opts);
  }

  // Cylinder along its local y axis; use rot [90, 0, 0] for a wheel.
  cyl(parent, material, radius, height, pos, rot, opts = {}) {
    const n = opts.sides ?? 24;
    return this.add(parent, this.geometry(`cyl${[radius, height, n]}`, () => new pc.CylinderGeometry({ radius, height, capSegments: n })), material, pos, rot, opts);
  }

  cone(parent, material, base, peak, height, pos, rot, opts) {
    return this.add(parent, this.geometry(`cone${[base, peak, height]}`, () => new pc.ConeGeometry({ baseRadius: base, peakRadius: peak, height, capSegments: 24 })), material, pos, rot, opts);
  }

  ball(parent, material, radius, pos, scale = [1, 1, 1], opts) {
    const e = this.add(parent, this.geometry(`ball${radius}`, () => new pc.SphereGeometry({ radius, latitudeBands: 18, longitudeBands: 18 })), material, pos, [0, 0, 0], opts);
    e.setLocalScale(...scale);
    return e;
  }

  torus(parent, material, ring, tube, pos, rot, opts) {
    return this.add(parent, this.geometry(`torus${[ring, tube]}`, () => new pc.TorusGeometry({ ringRadius: ring, tubeRadius: tube, segments: 32, sides: 12 })), material, pos, rot, opts);
  }

  // Rounded limb between two points.
  limb(parent, material, radius, a, b, opts) {
    const d = new pc.Vec3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
    const e = this.add(parent, this.geometry(`limb${[radius, len.toFixed(4)]}`, () => new pc.CapsuleGeometry({ radius, height: len + 2 * radius, sides: 14 })), material,
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [0, 0, 0], opts);
    e.setLocalRotation(new pc.Quat().setFromDirections(pc.Vec3.UP, d.normalize()));
    return e;
  }

  // Solid from a side profile (points in x, y, anticlockwise), `half` metres to each side of z = 0.
  // `half` may be a function of y, which gives bodies a natural inward lean.
  extrude(parent, material, points, half, pos, opts = {}) {
    const width = typeof half === 'function' ? half : () => half;
    const positions = [], indices = [];
    const quad = (a, b, c, d) => { const i = positions.length / 3; positions.push(...a, ...b, ...c, ...d); indices.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length], wp = width(p[1]), wq = width(q[1]);
      quad([...p, wp], [...p, -wp], [...q, -wq], [...q, wq]);
    });
    const tris = earclip(points);
    for (const side of [1, -1]) {
      const base = positions.length / 3;
      for (const p of points) positions.push(...p, side * width(p[1]));
      for (const [a, b, c] of tris) indices.push(...(side > 0 ? [base + a, base + b, base + c] : [base + a, base + c, base + b]));
    }
    return this.add(parent, this.mesh(positions, indices), material, pos, [0, 0, 0], opts);
  }

  mesh(positions, indices, uvs) {
    const m = new pc.Mesh(this.device);
    m.setPositions(positions);
    m.setNormals(pc.calculateNormals(positions, indices));
    m.setUvs(0, uvs ?? positions.flatMap((_, i) => (i % 3 === 0 ? [positions[i], positions[i + 1]] : [])));
    m.setIndices(indices);
    m.update();
    return m;
  }

  light(parent, type, color, intensity, pos, { range = 10, cone = [30, 45], shadows = false, rot = [0, 0, 0] } = {}) {
    const e = new pc.Entity();
    e.addComponent('light', { type, color: hex(color), intensity, range, innerConeAngle: cone[0], outerConeAngle: cone[1],
      castShadows: shadows, shadowResolution: 1024, shadowBias: 0.2, normalOffsetBias: 0.06, falloffMode: pc.LIGHTFALLOFF_LINEAR });
    e.setLocalPosition(...pos);
    e.setLocalEulerAngles(...rot);
    parent.addChild(e);
    return e;
  }

  // Soft glow that always faces the camera; the scene turns it each frame.
  halo(parent, color, size, pos, opacity = 0.6) {
    this.glowMap ??= this.paint('glow', 128, 128, (g, w) => {
      const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, w);
    });
    const e = this.add(parent, this.geometry('halo', () => new pc.PlaneGeometry({ halfExtents: new pc.Vec2(0.5, 0.5) })),
      this.mat(color, { map: this.glowMap, glow: 1, opacity, additive: true }), pos, [90, 0, 0], { cast: false, receive: false });
    e.setLocalScale(size, size, size);
    (this.halos ??= []).push(e);
    return e;
  }
}

function earclip(pts) {
  const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const left = pts.map((_, i) => i), out = [];
  while (left.length > 3) {
    const n = left.length;
    const i = left.findIndex((_, k) => {
      const [a, b, c] = [left[(k + n - 1) % n], left[k], left[(k + 1) % n]].map(j => pts[j]);
      if (area(a, b, c) <= 1e-12) return false;
      return !left.some(j => { const p = pts[j]; return p !== a && p !== b && p !== c && area(a, b, p) > 0 && area(b, c, p) > 0 && area(c, a, p) > 0; });
    });
    if (i < 0) { left.splice(1, 1); continue; } // points in a straight line
    out.push([left[(i + n - 1) % n], left[i], left[(i + 1) % n]]);
    left.splice(i, 1);
  }
  return [...out, left];
}
