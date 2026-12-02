/*
  The length of an SVG path from its `d`, in its own units: what the browser's getTotalLength() gives, computed in JS
  so the drawn logo (components/brand/DrawnLogo.tsx) traces the same way on iOS, Android and the web. Curves and arcs
  are measured by sampling; the result is within a fraction of a percent, which is all a dash animation needs.
*/

type Pt = { x: number; y: number };

const STEPS = 24;
const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);

function sampled(at: (t: number) => Pt) {
  let total = 0;
  let prev = at(0);
  for (let i = 1; i <= STEPS; i++) {
    const p = at(i / STEPS);
    total += dist(prev, p);
    prev = p;
  }
  return total;
}

const cubic = (p0: Pt, p1: Pt, p2: Pt, p3: Pt) =>
  sampled((t) => {
    const u = 1 - t;
    return {
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    };
  });

const quad = (p0: Pt, p1: Pt, p2: Pt) =>
  sampled((t) => {
    const u = 1 - t;
    return { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y };
  });

/** An elliptical arc (SVG endpoint form → centre form, SVG spec F.6.5), measured along its angle. */
function arc(p0: Pt, rx: number, ry: number, rotDeg: number, large: boolean, sweep: boolean, p1: Pt) {
  if (rx === 0 || ry === 0) return dist(p0, p1);
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const phi = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (p0.x - p1.x) / 2;
  const dy = (p0.y - p1.y) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cx1 = (k * rx * y1) / ry;
  const cy1 = (-k * ry * x1) / rx;
  const angle = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  const theta = angle(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let delta = angle((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  if (sweep && delta < 0) delta += 2 * Math.PI;
  const cx = cos * cx1 - sin * cy1 + (p0.x + p1.x) / 2;
  const cy = sin * cx1 + cos * cy1 + (p0.y + p1.y) / 2;
  return sampled((t) => {
    const a = theta + delta * t;
    const ex = rx * Math.cos(a);
    const ey = ry * Math.sin(a);
    return { x: cos * ex - sin * ey + cx, y: sin * ex + cos * ey + cy };
  });
}

/** The path's total length (every subpath, closing segments included). */
export function svgPathLength(d: string): number {
  let i = 0;
  const n = d.length;
  const skip = () => {
    while (i < n && /[\s,]/.test(d[i])) i++;
  };
  const isNumberStart = () => {
    skip();
    return i < n && /[-+.\d]/.test(d[i]);
  };
  const num = () => {
    skip();
    const m = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/.exec(d.slice(i));
    if (!m) throw new Error(`svg path: number expected at ${i}`);
    i += m[0].length;
    return Number(m[0]);
  };
  // Arc flags are one character each and may touch the next number ("a4 4 0 011 1").
  const flag = () => {
    skip();
    const c = d[i++];
    return c === '1';
  };

  let total = 0;
  let cur: Pt = { x: 0, y: 0 };
  let start: Pt = { x: 0, y: 0 };
  let lastCtrl: Pt | null = null;
  let lastCmd = '';
  let cmd = '';

  while (i < n) {
    skip();
    if (i >= n) break;
    if (/[a-zA-Z]/.test(d[i])) cmd = d[i++];
    else if (!cmd) throw new Error('svg path: command expected');
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const at = (x: number, y: number): Pt => (rel ? { x: cur.x + x, y: cur.y + y } : { x, y });

    switch (C) {
      case 'M': {
        cur = at(num(), num());
        start = cur;
        lastCtrl = null;
        // Further pairs after a moveto are linetos.
        cmd = rel ? 'l' : 'L';
        break;
      }
      case 'L': {
        const p = at(num(), num());
        total += dist(cur, p);
        cur = p;
        lastCtrl = null;
        break;
      }
      case 'H': {
        const x = num();
        const p = { x: rel ? cur.x + x : x, y: cur.y };
        total += dist(cur, p);
        cur = p;
        lastCtrl = null;
        break;
      }
      case 'V': {
        const y = num();
        const p = { x: cur.x, y: rel ? cur.y + y : y };
        total += dist(cur, p);
        cur = p;
        lastCtrl = null;
        break;
      }
      case 'C': {
        const c1 = at(num(), num());
        const c2 = at(num(), num());
        const p = at(num(), num());
        total += cubic(cur, c1, c2, p);
        lastCtrl = c2;
        cur = p;
        break;
      }
      case 'S': {
        const c1: Pt = lastCtrl && /[CS]/i.test(lastCmd) ? { x: 2 * cur.x - lastCtrl.x, y: 2 * cur.y - lastCtrl.y } : cur;
        const c2 = at(num(), num());
        const p = at(num(), num());
        total += cubic(cur, c1, c2, p);
        lastCtrl = c2;
        cur = p;
        break;
      }
      case 'Q': {
        const c = at(num(), num());
        const p = at(num(), num());
        total += quad(cur, c, p);
        lastCtrl = c;
        cur = p;
        break;
      }
      case 'T': {
        const c: Pt = lastCtrl && /[QT]/i.test(lastCmd) ? { x: 2 * cur.x - lastCtrl.x, y: 2 * cur.y - lastCtrl.y } : cur;
        const p = at(num(), num());
        total += quad(cur, c, p);
        lastCtrl = c;
        cur = p;
        break;
      }
      case 'A': {
        const rx = num();
        const ry = num();
        const rot = num();
        const large = flag();
        const sweep = flag();
        const p = at(num(), num());
        total += arc(cur, rx, ry, rot, large, sweep, p);
        cur = p;
        lastCtrl = null;
        break;
      }
      case 'Z': {
        total += dist(cur, start);
        cur = start;
        lastCtrl = null;
        lastCmd = cmd;
        continue;
      }
      default:
        throw new Error(`svg path: unknown command ${cmd}`);
    }
    lastCmd = cmd;
    // The same command repeats while numbers follow.
    if (!isNumberStart() && i < n && !/[a-zA-Z]/.test(d[i])) break;
  }
  return total;
}
