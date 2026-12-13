import { makeSection, rotate, surface, traceStreamline, liftCoefficient, velocity, type Pt } from './joukowski';

/** The section drawn in the hero: thickness from the circle offset, camber from its lift. */
export const SECTION = makeSection(-0.1, 0.08, 1);
export const VIEW = { x0: -3.3, x1: 4.7, y0: -2.35, y1: 2.35 };
export const DEG = Math.PI / 180;
/** Inclination of the chord line (leading edge to trailing edge) in the circle-derived frame. */
export const DELTA = Math.atan2(SECTION.te[1] - SECTION.le[1], SECTION.te[0] - SECTION.le[0]);
export const C4: Pt = [
  SECTION.le[0] + 0.25 * (SECTION.te[0] - SECTION.le[0]),
  SECTION.le[1] + 0.25 * (SECTION.te[1] - SECTION.le[1]),
];

export interface FlowLine {
  pts: Pt[];
  t: number[];
  /** Travel time at which the line enters the view; timelines are released there. */
  tRel: number;
  /** +1 if the line passes above the section, -1 if below. */
  side: number;
}

export interface Flow {
  alphaDeg: number;
  /** Free-stream angle in the section frame. */
  alphaFs: number;
  body: Pt[];
  lines: FlowLine[];
  cl: number;
  zeroLiftDeg: number;
  spacing: number;
}

/** Nondimensional speed and Bernoulli pressure in the horizontal free-stream frame. */
export function sampleFlow(alphaFs: number, x: number, y: number) {
  const [u, v] = rotate([x, y], alphaFs, C4);
  const field = velocity(SECTION, alphaFs, u, v);
  if (!field) return null;
  const speed = Math.hypot(...field);
  return { speed, pressure: 1 - speed * speed };
}

/**
 * Streamlines for incidence alphaDeg measured from the chord. The section is pitched in a
 * horizontal free stream, which is the same flow seen from a different frame.
 */
export function computeFlow(alphaDeg: number, nLines: number, h = 0.025): Flow {
  const aFs = alphaDeg * DEG + DELTA;
  const toWorld = (p: Pt) => rotate(p, -aFs, C4);
  const body = surface(SECTION, 220).map(toWorld);
  const yTop = 2.95;
  const yBot = -2.95;
  const spacing = (yTop - yBot) / (nLines - 1);
  // Mid-chord point in the world frame, used to tell which side of the section a line passes.
  const mid = toWorld([0.5 * (SECTION.le[0] + SECTION.te[0]), 0.5 * (SECTION.le[1] + SECTION.te[1])]);
  const lines: FlowLine[] = [];
  for (let i = 0; i < nLines; i++) {
    // Offset by a quarter spacing so no seed sits exactly on the stagnation streamline.
    const yw = yBot + (i + 0.25) * spacing;
    const seed = rotate([-6.5, yw], aFs, C4);
    const sl = traceStreamline(SECTION, aFs, seed[0], seed[1], { h, xEnd: 6.8, maxSteps: 900 });
    const pts = sl.pts.map(toWorld);
    let k = pts.findIndex((p) => p[0] >= VIEW.x0 - 0.15);
    if (k < 0) k = 0;
    let side = 1;
    let best = Infinity;
    for (const p of pts) {
      const d = Math.abs(p[0] - mid[0]);
      if (d < best) {
        best = d;
        side = p[1] > mid[1] ? 1 : -1;
      }
    }
    lines.push({ pts, t: sl.t, tRel: sl.t[k], side });
  }
  return {
    alphaDeg,
    alphaFs: aFs,
    body,
    lines,
    cl: liftCoefficient(SECTION, aFs),
    zeroLiftDeg: (-SECTION.beta - DELTA) / DEG,
    spacing,
  };
}

/** Position on a line at travel time t, by linear interpolation; null past the end. */
export function positionAt(line: FlowLine, t: number): Pt | null {
  const ts = line.t;
  if (t < ts[0] || t > ts[ts.length - 1]) return null;
  let lo = 0;
  let hi = ts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ts[mid] <= t) lo = mid;
    else hi = mid;
  }
  const f = (t - ts[lo]) / (ts[hi] - ts[lo] || 1);
  const a = line.pts[lo];
  const b = line.pts[hi];
  return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])];
}

export const pathOf = (pts: Pt[], close = false) =>
  'M' + pts.map((p) => `${p[0].toFixed(3)} ${(-p[1]).toFixed(3)}`).join('L') + (close ? 'Z' : '');
