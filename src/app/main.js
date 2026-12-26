import { checkCode } from '../core/code.js';
import { VEHICLES } from '../core/vehicles.js';
import { inData, fuelLost } from '../core/predict.js';
import { createSection, RANGE } from './section.js';
import { drawProof } from './proof.js';
import { createJoltTrace } from './jolt.js';

// Average hump measured on Bhubaneswar's main roads, and the IRC 99 table 3.1 hump for 30 km/h.
const FIRST = { shape: 'circular', length: 1.88, height: 0.08 };
const CODE_30 = { shape: 'circular', length: 4, height: 0.1 };
const PATROL = 20;   // km/h, ambulance test speed
const TOP_SPEED = 35; // km/h, the most the street wants
const APPROACH = 40; // km/h, assumed traffic speed before the bump, for the fuel estimate

const $ = id => document.getElementById(id);
const same = (a, b) => a.shape === b.shape && Math.abs(a.length - b.length) < 1e-6 && Math.abs(a.height - b.height) < 1e-6;
const size = h => `${h.length.toFixed(2)} m × ${(h.height * 100).toFixed(1).replace('.0', '')} cm`;

let hump = readLink() ?? { ...FIRST }, facts = null, stage = null, current = 'van', asked = 0, ticket = 0;

const traces = { one: createJoltTrace($('jolt')), mine: createJoltTrace($('jolt-mine')), before: createJoltTrace($('jolt-before')) };

const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
const waiting = [];
worker.onmessage = ({ data }) => {
  if (data.id !== asked) return;
  facts = data;
  showFacts();
  waiting.splice(0).forEach(f => f());
};
function work() { facts = null; job('gentle', '', '…'); job('slow', '', '…'); worker.postMessage({ id: ++asked, hump, patrolKmh: PATROL }); }
const ready = () => (facts ? Promise.resolve() : new Promise(r => waiting.push(r)));

const section = createSection($('section'), {
  reference: CODE_30,
  onInput(h) { ticket++; hump = h; say('', size(h), 'Let go to test it.'); showHump(); stage?.setHump(hump); work(); },
  onDone() { send('van'); },
});

function job(id, state, text) { const li = $(`job-${id}`); li.className = state; li.querySelector('em').textContent = text; }
const allDone = () => ['gentle', 'slow', 'legal'].every(j => $(`job-${j}`).className === 'ok');

function showHump() {
  section.set(hump);
  document.querySelectorAll('[data-shape]').forEach(b => b.setAttribute('aria-checked', b.dataset.shape === hump.shape));
  const code = checkCode(hump), failed = code.checks.find(c => !c.ok);
  job('legal', code.pass ? 'ok' : 'bad', code.pass ? `${Math.round(code.designSpeed)} km/h hump` : { height: 'Too high', length: 'Too short', shape: 'Not a code shape' }[failed.id]);
  $('compare').disabled = same(hump, FIRST);
  history.replaceState(null, '', same(hump, FIRST) ? location.pathname : `#l=${hump.length.toFixed(2)}&h=${(hump.height * 100).toFixed(1)}&s=${hump.shape === 'circular' ? 'r' : 's'}`);
}

function showFacts() {
  const { jolt, speeds } = facts;
  if (!inData(hump)) {
    job('gentle', 'unsure', 'Not sure'); job('slow', 'unsure', 'Not sure');
    $('speed-motorcycle').textContent = $('speed-car').textContent = 'not sure';
    $('fuel').textContent = '';
    return;
  }
  job('gentle', jolt <= 1 ? 'ok' : 'bad', `${jolt.toFixed(1)}× limit`);
  const fastest = Math.max(speeds.motorcycle, speeds.car);
  job('slow', fastest <= TOP_SPEED ? 'ok' : 'bad', `Up to ${Math.round(fastest)} km/h`);
  for (const id of ['motorcycle', 'car']) $(`speed-${id}`).textContent = `at ${Math.round(speeds[id])} km/h`;
  const car = VEHICLES.car, mass = car.sprungMass + car.unsprungFront + car.unsprungRear;
  const litres = fuelLost(mass, APPROACH, speeds.car) * 1000;
  $('fuel').textContent = litres > 0 ? `Estimate: ${litres.toFixed(1)} L of petrol per 1,000 cars to get back to ${APPROACH} km/h.` : `Cars do not slow below ${APPROACH} km/h here.`;
}

function say(state, main, sub = '') { $('verdict').className = state; $('verdict-main').textContent = main; $('verdict-sub').textContent = sub; }

const NAMES = { van: 'Ambulance', motorcycle: 'Motorcycle', car: 'Car' };
async function send(id) {
  if (!stage) return;
  const mine = ++ticket;
  await ready();
  if (mine !== ticket) return;
  document.body.classList.remove('split'); $('split-labels').hidden = true;
  current = id;
  document.querySelectorAll('.send').forEach(b => b.setAttribute('aria-current', b.dataset.id === id));
  const known = inData(hump), kmh = id === 'van' ? PATROL : facts.speeds[id] ?? PATROL;
  say('', `${NAMES[id]} at ${Math.round(kmh)} km/h`);
  await stage.play(id, kmh);
  if (mine !== ticket) return;
  judge(id, kmh, known);
}

function judge(id, kmh, known) {
  document.body.classList.add('invite');
  if (!known) return say('unsure', 'Not sure about this one', 'It is outside the humps we have data for: 0.5 to 4.9 m long and 8 to 12 cm high.');
  if (id !== 'van') {
    return say(kmh <= TOP_SPEED ? 'ok' : 'bad', `${id === 'car' ? 'Car drivers' : 'Motorcycle riders'} cross at about ${Math.round(kmh)} km/h`,
      kmh <= TOP_SPEED ? 'That is within the 35 km/h this street wants.' : 'Too gentle to slow them to 35 km/h. Make it higher or shorter.');
  }
  const jolt = facts.jolt, times = `${jolt.toFixed(1)}×`;
  if (allDone()) return say('ok', 'Bump fixed', 'Gentle on the patient, slow for traffic and within the road code. Now compare it with the first bump.');
  if (jolt > 1) return say('bad', `The patient takes ${times} the comfort limit`, same(hump, FIRST) ? 'This is the average speed breaker measured in Bhubaneswar. Drag it longer.' : hump.height > 0.1 ? 'Too high for an ambulance at 20 km/h. Lower it.' : 'Still harsh at 20 km/h. Try a longer bump.');
  say('ok', `Gentle on the patient, at ${times} the limit`, $('job-legal').className !== 'ok' ? 'But it does not meet the road code yet.' : 'But motorcycles or cars can go too fast. Make it a little higher.');
}

async function compare() {
  const mine = ++ticket;
  await ready();
  if (mine !== ticket) return;
  document.body.classList.add('split'); $('split-labels').hidden = false;
  const label = (el, name, h, ratio) => { el.textContent = `${name}, ${size(h)}${ratio === undefined ? '' : inData(h) ? `: ${ratio.toFixed(1)}× the limit` : ': not sure'}`; };
  label($('label-before'), 'First bump', FIRST); label($('label-mine'), 'Your bump', hump);
  await stage.play('van', PATROL, { before: FIRST });
  if (mine !== ticket) return;
  const [now, then] = stage.ratios();
  label($('label-before'), 'First bump', FIRST, then); label($('label-mine'), 'Your bump', hump, now);
}
function closeSplit() { ticket++; stage.stopSplit(); document.body.classList.remove('split'); $('split-labels').hidden = true; judge('van', PATROL, inData(hump)); }

function readLink() {
  const p = new URLSearchParams(location.hash.slice(1)), length = Number(p.get('l')), height = Number(p.get('h')) / 100;
  if (!(length >= RANGE.length[0] && length <= RANGE.length[1] && height >= RANGE.height[0] && height <= RANGE.height[1])) return null;
  return { shape: p.get('s') === 's' ? 'sinusoidal' : 'circular', length, height };
}

document.querySelectorAll('.send').forEach(b => b.addEventListener('click', () => send(b.dataset.id)));
document.querySelectorAll('[data-shape]').forEach(b => b.addEventListener('click', () => { hump = { ...hump, shape: b.dataset.shape }; showHump(); stage?.setHump(hump); work(); send('van'); }));
$('reset').addEventListener('click', () => { hump = { ...FIRST }; showHump(); stage?.setHump(hump); work(); send('van'); });
$('compare').addEventListener('click', compare);
$('close-split').addEventListener('click', closeSplit);
$('open-proof').addEventListener('click', () => { drawProof(); $('proof').showModal(); });
$('proof').addEventListener('click', e => { if (e.target === $('proof') || e.target.closest('.close')) $('proof').close(); });
$('share').addEventListener('click', async () => {
  const text = `My speed breaker: ${size(hump)}. Can you make a better one?`;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: 'Bump Lab', text, url: location.href });
    await navigator.clipboard.writeText(location.href);
    $('share').textContent = 'Link copied'; setTimeout(() => { $('share').textContent = 'Share'; }, 1800);
  } catch (e) { if (e.name !== 'AbortError') window.prompt('Copy this link', location.href); }
});

showHump();
work();

// The page is usable before the 3D engine has arrived.
try {
  await Promise.all(['700 20px "Barlow Condensed"'].map(f => document.fonts.load(f)));
  const { createStage } = await import('./stage.js');
  stage = createStage($('scene'));
  const fit = () => {
    const wide = innerWidth > 820, jobs = $('jobs').getBoundingClientRect();
    $('jolt').style.top = wide ? `${jobs.bottom + 8}px` : '';
    stage.setInset({ left: wide ? jobs.right : 0, right: 0, top: wide ? 150 : 120, bottom: $('bench').offsetHeight + (wide ? 0 : jobs.height) });
  };
  fit(); addEventListener('resize', fit);
  stage.onFrame = ({ playing, split, slow, runs }) => {
    $('slowmo').hidden = !slow || split;
    if (!playing) return;
    if (split) { traces.mine.show(runs[0]); traces.before.show(runs[1]); } else { $('jolt').hidden = false; traces.one.show(runs[0]); }
  };
  stage.setHump(hump);
  document.body.classList.remove('loading');
  send('van');
} catch (e) {
  console.error(e);
  document.body.classList.remove('loading');
  say('unsure', 'The 3D view could not start', 'This browser may not support WebGL. The checks below still work.');
}
