// Circular speed hump rules from IRC 99-2018, "Guidelines for Traffic Calming Measures", clause 3.1.1.1 and table 3.1.
// https://law.resource.org/pub/in/bis/irc/irc.gov.in.099.2018.pdf

export const CODE = {
  maxHeight: 0.1, // "may cause damage to vehicles" above a 10 cm rise
  minLength: 3.0,
  // [design speed km/h, radius m]
  radii: [[20, 11], [25, 15], [30, 20], [35, 31], [40, 53], [45, 80], [50, 113]],
};

export const radiusOf = ({ length, height }) => (length * length / 4 + height * height) / (2 * height);

// Lets a dragged hump that reads "10 cm" or "3.00 m" count as exactly that.
const SLACK = 0.0005;

export function checkCode(hump) {
  const radius = radiusOf(hump);
  const checks = [
    { id: 'height', ok: hump.height <= CODE.maxHeight + SLACK, text: 'No higher than 10 cm' },
    { id: 'length', ok: hump.length >= CODE.minLength - SLACK, text: 'At least 3 m long' },
    { id: 'shape', ok: hump.shape === 'circular', text: 'Round top, as in the code' },
  ];
  return { pass: checks.every(c => c.ok), checks, radius, designSpeed: speedForRadius(radius) };
}

function speedForRadius(radius) {
  const t = CODE.radii;
  if (radius <= t[0][1]) return t[0][0];
  for (let i = 1; i < t.length; i++) {
    const [v0, r0] = t[i - 1], [v1, r1] = t[i];
    if (radius <= r1) return v0 + ((v1 - v0) * (radius - r0)) / (r1 - r0);
  }
  return t.at(-1)[0];
}
