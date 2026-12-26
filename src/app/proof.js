// Fills the evidence panel from eval/results.json, so it always shows what the committed run produced.
const COLOURS = { van: '#b3261e', car: '#a87400', motorcycle: '#1f5f7a' };
const LABELS = { van: 'Microbus', car: 'Car', motorcycle: 'Motorcycle' };
const RULES = [['length', 'Rule using length only'], ['model', 'Bump Lab'], ['mean', 'Always guess the average'], ['height', 'Rule using height only']];
let drawn = false;

export async function drawProof() {
  if (drawn) return;
  const { test2 } = await (await fetch(new URL('../../eval/results.json', import.meta.url))).json();
  drawn = true;
  document.getElementById('mae').textContent = `${test2.mae.model.maeKmh} km/h`;
  document.getElementById('rules').innerHTML = RULES.map(([k, name]) => `<tr class="${k === 'model' ? 'us' : ''}"><td>${name}</td><td>${test2.mae[k].maeKmh.toFixed(1)}</td></tr>`).join('');
  const X = v => 44 + (v / 45) * 360, Y = v => 296 - (v / 45) * 280;
  let s = '';
  for (let v = 0; v <= 40; v += 10) s += `<path class="grid" d="M${X(v)} 16V296M44 ${Y(v)}H404"/><text x="${X(v)}" y="312" text-anchor="middle">${v}</text><text x="36" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  s += `<path class="axis" d="M44 16V296H404" fill="none"/><path class="same" d="M${X(0)} ${Y(0)}L${X(45)} ${Y(45)}"/><text x="404" y="332" text-anchor="end">Measured speed, km/h</text><text x="50" y="26">Predicted speed, km/h</text>`;
  for (const r of test2.rows) s += `<circle cx="${X(r.measured)}" cy="${Y(r.model)}" r="5" fill="${COLOURS[r.vehicle]}" fill-opacity=".8"><title>${LABELS[r.vehicle]}, ${r.lengthM} m × ${r.heightM * 100} cm: measured ${r.measured}, predicted ${r.model} km/h</title></circle>`;
  Object.keys(LABELS).forEach((k, i) => { s += `<circle cx="292" cy="${236 + i * 18}" r="5" fill="${COLOURS[k]}"/><text x="303" y="${240 + i * 18}">${LABELS[k]}</text>`; });
  document.getElementById('chart').innerHTML = s;
}
