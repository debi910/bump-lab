// Draws the jolt felt on board as the vehicle crosses, against the comfort limit.
import { LIMITS_G } from '../core/predict.js';

const W = 320, H = 92, TOP = 2.6; // TOP: multiples of the limit that fit above the centre line

export function createJoltTrace(el) {
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect class="band" width="${W}"/><path class="limit"/><path class="wave"/><circle class="pen" r="4"/></svg><span></span>`;
  const [band, limit, wave, pen] = ['.band', '.limit', '.wave', '.pen'].map(s => el.querySelector(s));
  const mid = H / 2, y = v => mid - (Math.max(-TOP, Math.min(TOP, v)) / TOP) * (mid - 4);
  band.setAttribute('y', y(1)); band.setAttribute('height', y(-1) - y(1));
  limit.setAttribute('d', `M0 ${y(1)}H${W}M0 ${y(-1)}H${W}`);
  let shown = null, points = [];
  return {
    show(run) {
      if (run !== shown) {
        shown = run;
        const span = run.end - run.slowFrom, every = Math.max(1, Math.floor(run.trace.length / 700));
        // Keep the largest value in each step, so no peak is lost.
        points = [];
        for (let i = 0; i < run.trace.length; i += every) {
          const s = run.trace.slice(i, i + every).reduce((a, b) => (Math.abs(b.riderG) > Math.abs(a.riderG) ? b : a));
          points.push([((s.x - run.slowFrom) / span) * W, y(s.riderG / LIMITS_G[run.id]), Math.abs(s.riderG) / LIMITS_G[run.id]]);
        }
        points = points.filter(p => p[0] <= W);
        el.querySelector('span').textContent = `Jolt on the ${{ van: 'patient', motorcycle: 'rider', car: 'driver' }[run.id]}, with the comfort limit`;
      }
      const now = ((run.x - run.slowFrom) / (run.end - run.slowFrom)) * W, seen = points.filter(p => p[0] <= now);
      wave.setAttribute('d', `M0 ${mid}${seen.map(p => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('')}`);
      const last = seen.at(-1) ?? [0, mid, 0];
      pen.setAttribute('cx', last[0]); pen.setAttribute('cy', last[1]);
      el.classList.toggle('over', seen.some(p => p[2] > 1.02));
    },
  };
}
