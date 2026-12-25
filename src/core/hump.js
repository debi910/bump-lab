// Hump cross-sections. x runs along the road from the hump's leading edge; all lengths in metres.

export function makeHump({ shape, length, height, flat = 0 }) {
  const ends = length - flat; // length of the two ramps put together
  const rise = u => { // u: position along the ends, 0..ends
    if (shape === 'sinusoidal') return (height / 2) * (1 - Math.cos((2 * Math.PI * u) / ends));
    if (shape === 'trapezoidal') return height * Math.min(1, (2 * Math.min(u, ends - u)) / ends);
    if (shape === 'circular') {
      const R = (ends * ends / 4 + height * height) / (2 * height);
      const d = u - ends / 2;
      return Math.sqrt(R * R - d * d) - (R - height);
    }
    throw new Error(`Unknown hump shape: ${shape}`);
  };
  return x => {
    if (x <= 0 || x >= length) return 0;
    if (x < ends / 2) return rise(x);
    if (x <= ends / 2 + flat) return height;
    return rise(x - flat);
  };
}

// Height of the bottom of a rigid wheel rolling over the road. A wheel cannot follow detail
// smaller than itself, which matters for short bumps.
export function wheelPath(road, radius, samples = 120) {
  if (!radius) return road;
  return x => {
    let top = road(x);
    for (let i = -samples; i <= samples; i++) {
      const d = (radius * i) / samples;
      top = Math.max(top, road(x + d) + Math.sqrt(radius * radius - d * d) - radius);
    }
    return top;
  };
}

// The same path sampled every millimetre, for running many speeds over one hump quickly.
export function wheelPathTable(road, radius, roadLength) {
  const step = 0.001;
  const path = wheelPath(road, radius);
  const n = Math.ceil((roadLength + 2 * radius) / step) + 1;
  const table = Float64Array.from({ length: n + 1 }, (_, i) => path(-radius + i * step));
  return x => {
    const p = (x + radius) / step;
    if (p <= 0 || p >= n) return 0;
    const i = Math.floor(p);
    return table[i] + (p - i) * (table[i + 1] - table[i]);
  };
}
