// The bump editor: a side view you drag. Height is drawn larger than life, because a real bump is very flat.
import { makeHump } from '../core/hump.js';

export const RANGE = { length: [0.5, 7], height: [0.03, 0.2] };
const STRETCH = 5;
const NS = 'http://www.w3.org/2000/svg';
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const snap = (v, step) => Math.round(v / step) * step;

export function createSection(svg, { onInput, onDone, reference }) {
  const el = (name, attrs, parent = svg) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.append(e); return e; };
  const ground = el('path', { class: 'sec-ground' }), code = el('path', { class: 'sec-code' }), codeText = el('text', { class: 'sec-code-text' });
  const bump = el('path', { class: 'sec-bump' }), dimL = el('path', { class: 'sec-dim' }), textL = el('text', { class: 'sec-num', 'text-anchor': 'middle' }), textH = el('text', { class: 'sec-num' });
  codeText.textContent = 'Road code shape for 30 km/h';
  const handle = (key, label, cls) => {
    const g = el('g', { class: `handle ${cls}`, tabindex: 0, role: 'slider', 'aria-label': label, 'aria-valuemin': RANGE[key][0] * (key === 'height' ? 100 : 1), 'aria-valuemax': RANGE[key][1] * (key === 'height' ? 100 : 1) });
    el('circle', { r: 26, class: 'hit' }, g); el('circle', { r: 11, class: 'knob' }, g);
    el('path', { class: 'arrows', d: key === 'height' ? 'M-4 -3.5 0 -7 4 -3.5M-4 3.5 0 7 4 3.5' : 'M-3.5 -4 -7 0 -3.5 4M3.5 -4 7 0 3.5 4' }, g);
    return g;
  };
  const left = handle('length', 'Bump length in metres', 'h-left'), right = handle('length', 'Bump length in metres', 'h-right'), top = handle('height', 'Bump height in centimetres', 'h-top');
  left.setAttribute('tabindex', -1); left.setAttribute('aria-hidden', 'true');
  let hump = null, g = null;

  function draw() {
    const w = svg.clientWidth, h = svg.clientHeight;
    if (!w || !hump) return;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const scale = Math.min((w - 56) / RANGE.length[1], (h - 62) / (RANGE.height[1] * STRETCH));
    g = { w, h, scale, cx: w / 2, base: h - 36 };
    const line = s => { const f = makeHump(s); return Array.from({ length: 61 }, (_, i) => { const x = (s.length * i) / 60; return `${(g.cx + (x - s.length / 2) * scale).toFixed(1)} ${(g.base - f(x) * STRETCH * scale).toFixed(1)}`; }).join('L'); };
    ground.setAttribute('d', `M0 ${g.base}H${w}`);
    bump.setAttribute('d', `M${line(hump)}Z`);
    code.setAttribute('d', `M${line(reference)}`);
    codeText.setAttribute('x', g.cx + reference.length / 2 * scale + 10); codeText.setAttribute('y', g.base - 9);
    codeText.style.display = w - (g.cx + reference.length / 2 * scale + 10) > 165 && hump.length < 4.6 ? '' : 'none';
    const x0 = g.cx - hump.length / 2 * scale, x1 = g.cx + hump.length / 2 * scale, y = g.base - hump.height * STRETCH * scale;
    dimL.setAttribute('d', `M${x0} ${g.base + 15}v8M${x1} ${g.base + 15}v8M${x0} ${g.base + 19}H${x1}`);
    textL.setAttribute('x', g.cx); textL.setAttribute('y', g.base + 24); textL.textContent = `${hump.length.toFixed(2)} m long`;
    textH.setAttribute('x', g.cx + 20); textH.setAttribute('y', y - 12); textH.textContent = `${(hump.height * 100).toFixed(1).replace('.0', '')} cm high`;
    left.setAttribute('transform', `translate(${x0} ${g.base})`); right.setAttribute('transform', `translate(${x1} ${g.base})`); top.setAttribute('transform', `translate(${g.cx} ${y})`);
    right.setAttribute('aria-valuenow', hump.length.toFixed(2)); right.setAttribute('aria-valuetext', `${hump.length.toFixed(2)} metres`);
    top.setAttribute('aria-valuenow', (hump.height * 100).toFixed(1)); top.setAttribute('aria-valuetext', `${(hump.height * 100).toFixed(1)} centimetres`);
  }

  function change(next) {
    const length = clamp(snap(next.length ?? hump.length, 0.05), RANGE.length), height = clamp(snap(next.height ?? hump.height, 0.005), RANGE.height);
    if (Math.abs(length - hump.length) < 1e-6 && Math.abs(height - hump.height) < 1e-6) return false;
    onInput({ ...hump, length: 'length' in next ? length : hump.length, height: 'height' in next ? height : hump.height });
    return true;
  }

  for (const [node, key] of [[left, 'length'], [right, 'length'], [top, 'height']]) {
    let start = null;
    node.addEventListener('pointerdown', e => { e.preventDefault(); node.setPointerCapture(e.pointerId); start = { x: e.clientX, y: e.clientY, hump, moved: false }; node.classList.add('active'); svg.classList.add('used'); });
    node.addEventListener('pointermove', e => {
      if (!start) return;
      const moved = key === 'height' ? change({ height: start.hump.height + (start.y - e.clientY) / g.scale / STRETCH })
        : change({ length: start.hump.length + (2 * (node === left ? start.x - e.clientX : e.clientX - start.x)) / g.scale });
      if (moved) start.moved = true;
    });
    const end = () => { if (!start) return; const { moved } = start; start = null; node.classList.remove('active'); if (moved) onDone(); };
    node.addEventListener('pointerup', end); node.addEventListener('pointercancel', end);
    let timer;
    node.addEventListener('keydown', e => {
      const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!dir) return;
      e.preventDefault(); svg.classList.add('used');
      if (change(key === 'height' ? { height: hump.height + dir * 0.005 } : { length: hump.length + dir * 0.05 })) { clearTimeout(timer); timer = setTimeout(onDone, 700); }
    });
  }
  new ResizeObserver(draw).observe(svg);
  return { set(h) { hump = h; draw(); } };
}
