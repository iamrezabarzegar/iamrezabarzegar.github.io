/**
 * A Hess–Smith panel method for incompressible, inviscid flow over a section.
 *
 * Constant-strength source panels carry the thickness, one shared vortex
 * strength carries the circulation, and the Kutta condition at the trailing
 * edge closes the system. Everything the diagram draws — surface pressure,
 * stagnation point, streamlines, lift — comes out of this solve rather than
 * being drawn to look plausible.
 *
 * Reference for the singularity elements: Katz & Plotkin, "Low-Speed
 * Aerodynamics", 2nd ed., §10.2 (constant-strength source and vortex).
 *
 * Ported from Airfoil-PINN (src/lib/aero.ts), MIT License, Reza Barzegar.
 */

import type { Point } from './naca';

export interface PanelGeometry {
  /** Panel midpoints. */
  cx: number[];
  cy: number[];
  /** Panel lengths. */
  s: number[];
  /** Panel inclination. */
  sin: number[];
  cos: number[];
  /** Node coordinates, clockwise, closed. */
  nx: number[];
  ny: number[];
  count: number;
}

export interface PanelSolution {
  geometry: PanelGeometry;
  /** Source strength per panel. */
  sigma: number[];
  /** Shared vortex strength. */
  gamma: number;
  /** Surface tangential velocity, normalised by the free stream. */
  vt: number[];
  /** Surface pressure coefficient. */
  cp: number[];
  /** Section lift coefficient from Kutta–Joukowski. */
  cl: number;
  /** Free-stream incidence used for the solve, in radians. */
  alpha: number;
}

const TWO_PI = Math.PI * 2;

/**
 * Resample a closed loop onto `count` panels using cosine spacing in arc
 * length, so the leading edge keeps its resolution without paying for the
 * full point set in an O(n³) solve.
 */
export function resampleLoop(loop: readonly Point[], count: number): Point[] {
  // Cumulative arc length around the loop.
  const cum: number[] = [0];
  for (let i = 1; i < loop.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1]));
  }
  const total = cum[cum.length - 1];

  const out: Point[] = [];
  for (let i = 0; i <= count; i++) {
    // Cosine spacing clusters samples at both ends of the loop, which is the
    // trailing edge, and at the midpoint, which is the leading edge.
    const target = (total * (1 - Math.cos((i / count) * Math.PI))) / 2;

    let k = 1;
    while (k < cum.length - 1 && cum[k] < target) k++;
    const span = cum[k] - cum[k - 1] || 1;
    const f = (target - cum[k - 1]) / span;
    out.push([
      loop[k - 1][0] + f * (loop[k][0] - loop[k - 1][0]),
      loop[k - 1][1] + f * (loop[k][1] - loop[k - 1][1]),
    ]);
  }
  return out;
}

function buildGeometry(loop: readonly Point[]): PanelGeometry {
  // The influence formulae below assume clockwise nodes, which is what makes
  // (-sinθ, cosθ) the outward normal. Our loops run counter-clockwise.
  const nodes = [...loop].reverse();

  const count = nodes.length - 1;
  const cx = new Array<number>(count);
  const cy = new Array<number>(count);
  const s = new Array<number>(count);
  const sin = new Array<number>(count);
  const cos = new Array<number>(count);

  for (let i = 0; i < count; i++) {
    const dx = nodes[i + 1][0] - nodes[i][0];
    const dy = nodes[i + 1][1] - nodes[i][1];
    const len = Math.hypot(dx, dy);
    cx[i] = 0.5 * (nodes[i][0] + nodes[i + 1][0]);
    cy[i] = 0.5 * (nodes[i][1] + nodes[i + 1][1]);
    s[i] = len;
    cos[i] = len === 0 ? 1 : dx / len;
    sin[i] = len === 0 ? 0 : dy / len;
  }

  return {
    cx,
    cy,
    s,
    sin,
    cos,
    nx: nodes.map((p) => p[0]),
    ny: nodes.map((p) => p[1]),
    count,
  };
}

/**
 * Velocity at (px, py) induced by unit-strength source and vortex distributions
 * on panel j, returned in global coordinates.
 */
function influence(
  g: PanelGeometry,
  j: number,
  px: number,
  py: number,
  onPanel: boolean,
): { su: number; sv: number; vu: number; vv: number } {
  const dx = px - g.nx[j];
  const dy = py - g.ny[j];

  // Rotate into the panel frame.
  const localX = dx * g.cos[j] + dy * g.sin[j];
  const localY = -dx * g.sin[j] + dy * g.cos[j];

  let logTerm: number;
  let dTheta: number;

  if (onPanel) {
    // Limit taken from the outward side of the sheet.
    logTerm = 0;
    dTheta = Math.PI;
  } else {
    const r1 = Math.hypot(localX, localY);
    const r2 = Math.hypot(localX - g.s[j], localY);
    logTerm = Math.log(r1 / r2);
    dTheta = Math.atan2(localY, localX - g.s[j]) - Math.atan2(localY, localX);
  }

  // Source in panel frame; the vortex is the same field rotated by 90°.
  const su = logTerm / TWO_PI;
  const sv = dTheta / TWO_PI;
  const vu = sv;
  const vv = -su;

  return {
    su: su * g.cos[j] - sv * g.sin[j],
    sv: su * g.sin[j] + sv * g.cos[j],
    vu: vu * g.cos[j] - vv * g.sin[j],
    vv: vu * g.sin[j] + vv * g.cos[j],
  };
}

/** Gaussian elimination with partial pivoting on an augmented matrix. */
function solveLinearSystem(a: number[][], n: number): number[] {
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
    }
    if (pivot !== col) {
      const swap = a[col];
      a[col] = a[pivot];
      a[pivot] = swap;
    }

    const diag = a[col][col];
    if (Math.abs(diag) < 1e-14) continue;

    for (let row = col + 1; row < n; row++) {
      const factor = a[row][col] / diag;
      if (factor === 0) continue;
      for (let k = col; k <= n; k++) a[row][k] -= factor * a[col][k];
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = a[row][n];
    for (let k = row + 1; k < n; k++) sum -= a[row][k] * x[k];
    x[row] = Math.abs(a[row][row]) < 1e-14 ? 0 : sum / a[row][row];
  }
  return x;
}

/** Solve the section at a given incidence. Free-stream speed is 1. */
export function solvePanels(loop: readonly Point[], alpha = 0): PanelSolution {
  const g = buildGeometry(loop);
  const n = g.count;

  const uInf = Math.cos(alpha);
  const vInf = Math.sin(alpha);

  // n flow-tangency rows plus one Kutta row; last column is the RHS.
  const a: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(n + 2).fill(0));

  for (let i = 0; i < n; i++) {
    const nxi = -g.sin[i];
    const nyi = g.cos[i];
    let vortexColumn = 0;

    for (let j = 0; j < n; j++) {
      const inf = influence(g, j, g.cx[i], g.cy[i], i === j);
      a[i][j] = inf.su * nxi + inf.sv * nyi;
      vortexColumn += inf.vu * nxi + inf.vv * nyi;
    }

    a[i][n] = vortexColumn;
    a[i][n + 1] = -(uInf * nxi + vInf * nyi);
  }

  // Kutta: tangential speeds at the two trailing-edge panels cancel.
  const first = 0;
  const last = n - 1;
  let kuttaVortex = 0;
  for (let j = 0; j < n; j++) {
    const infFirst = influence(g, j, g.cx[first], g.cy[first], j === first);
    const infLast = influence(g, j, g.cx[last], g.cy[last], j === last);
    a[n][j] =
      infFirst.su * g.cos[first] +
      infFirst.sv * g.sin[first] +
      infLast.su * g.cos[last] +
      infLast.sv * g.sin[last];
    kuttaVortex +=
      infFirst.vu * g.cos[first] +
      infFirst.vv * g.sin[first] +
      infLast.vu * g.cos[last] +
      infLast.vv * g.sin[last];
  }
  a[n][n] = kuttaVortex;
  a[n][n + 1] = -(
    uInf * g.cos[first] +
    vInf * g.sin[first] +
    uInf * g.cos[last] +
    vInf * g.sin[last]
  );

  const solution = solveLinearSystem(a, n + 1);
  const sigma = solution.slice(0, n);
  const gamma = solution[n];

  const vt = new Array<number>(n).fill(0);
  const cp = new Array<number>(n).fill(0);

  for (let i = 0; i < n; i++) {
    let u = uInf;
    let v = vInf;
    for (let j = 0; j < n; j++) {
      const inf = influence(g, j, g.cx[i], g.cy[i], i === j);
      u += sigma[j] * inf.su + gamma * inf.vu;
      v += sigma[j] * inf.sv + gamma * inf.vv;
    }
    vt[i] = u * g.cos[i] + v * g.sin[i];
    cp[i] = 1 - vt[i] * vt[i];
  }

  const circulation = gamma * g.s.reduce((sum, len) => sum + len, 0);

  return { geometry: g, sigma, gamma, vt, cp, cl: 2 * circulation, alpha };
}

/** Total velocity at a field point, free stream included. */
export function velocityAt(solution: PanelSolution, px: number, py: number): [number, number] {
  const g = solution.geometry;
  let u = Math.cos(solution.alpha);
  let v = Math.sin(solution.alpha);

  for (let j = 0; j < g.count; j++) {
    const inf = influence(g, j, px, py, false);
    u += solution.sigma[j] * inf.su + solution.gamma * inf.vu;
    v += solution.sigma[j] * inf.sv + solution.gamma * inf.vv;
  }
  return [u, v];
}

function isInside(loop: readonly Point[], px: number, py: number): boolean {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, yi] = loop[i];
    const [xj, yj] = loop[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export interface StreamlineOptions {
  seeds: number[];
  startX: number;
  endX: number;
  step: number;
  maxSteps: number;
}

/**
 * Trace streamlines through the solved field with a second-order Runge–Kutta
 * integrator. Run once and cached — the animation only replays the result.
 */
export function traceStreamlines(
  solution: PanelSolution,
  loop: readonly Point[],
  options: StreamlineOptions,
): Point[][] {
  const { seeds, startX, endX, step, maxSteps } = options;
  const lines: Point[][] = [];

  for (const seedY of seeds) {
    const line: Point[] = [];
    let x = startX;
    let y = seedY;

    for (let i = 0; i < maxSteps; i++) {
      line.push([x, y]);
      if (x > endX || Math.abs(y) > 1.2) break;

      const [u1, v1] = velocityAt(solution, x, y);
      const m1 = Math.hypot(u1, v1);
      if (m1 < 1e-4) break;

      // Midpoint step, marching at constant arc length so spacing stays even.
      const mx = x + (step * u1) / m1 / 2;
      const my = y + (step * v1) / m1 / 2;
      if (isInside(loop, mx, my)) break;

      const [u2, v2] = velocityAt(solution, mx, my);
      const m2 = Math.hypot(u2, v2);
      if (m2 < 1e-4) break;

      const nx = x + (step * u2) / m2;
      const ny = y + (step * v2) / m2;
      if (isInside(loop, nx, ny)) break;

      x = nx;
      y = ny;
    }

    if (line.length > 8) lines.push(line);
  }

  return lines;
}

/**
 * Integrate the surface pressure into force and moment coefficients.
 *
 * Cl here comes from pressure integration rather than circulation, so comparing
 * it against `solution.cl` is a useful consistency check on the solve. Cm is
 * taken about the quarter chord, nose-up positive.
 */
export function integrateLoads(solution: PanelSolution): { cl: number; cm: number } {
  const g = solution.geometry;
  let fx = 0;
  let fy = 0;
  let m = 0;

  for (let i = 0; i < g.count; i++) {
    const nx = -g.sin[i];
    const ny = g.cos[i];
    // Pressure acts inward along the surface normal.
    const dfx = -solution.cp[i] * nx * g.s[i];
    const dfy = -solution.cp[i] * ny * g.s[i];
    fx += dfx;
    fy += dfy;
    m += (g.cx[i] - 0.25) * dfy - g.cy[i] * dfx;
  }

  const a = solution.alpha;
  return {
    // Lift is the component normal to the free stream.
    cl: fy * Math.cos(a) - fx * Math.sin(a),
    cm: -m,
  };
}

export interface SurfaceCp {
  /** Upper surface, leading edge to trailing edge. */
  upper: { x: number; cp: number }[];
  /** Lower surface, leading edge to trailing edge. */
  lower: { x: number; cp: number }[];
}

/** Split the solved surface pressure into the two curves a Cp plot needs. */
export function surfaceCp(solution: PanelSolution): SurfaceCp {
  const g = solution.geometry;

  // Nodes run clockwise from the trailing edge, so panels sweep the lower
  // surface first, round the nose, then back along the upper surface.
  let leIdx = 0;
  for (let i = 1; i < g.count; i++) if (g.cx[i] < g.cx[leIdx]) leIdx = i;

  const lower: { x: number; cp: number }[] = [];
  const upper: { x: number; cp: number }[] = [];

  for (let i = 0; i <= leIdx; i++) lower.push({ x: g.cx[i], cp: solution.cp[i] });
  for (let i = leIdx + 1; i < g.count; i++) upper.push({ x: g.cx[i], cp: solution.cp[i] });

  lower.sort((a, b) => a.x - b.x);
  upper.sort((a, b) => a.x - b.x);
  return { upper, lower };
}

export interface FieldGrid {
  width: number;
  height: number;
  /** Domain bounds in chord units. */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Velocity magnitude, normalised by the free stream. NaN inside the body. */
  speed: Float32Array;
  /** Pressure coefficient. NaN inside the body. */
  cp: Float32Array;
  /** Velocity components, for particle advection. */
  u: Float32Array;
  v: Float32Array;
  speedRange: [number, number];
  cpRange: [number, number];
}

/**
 * Sample the solved field onto a regular grid for contouring and for advecting
 * the particle layer. Points inside the section are left as NaN so the renderer
 * can mask them.
 */
export function sampleField(
  solution: PanelSolution,
  loop: readonly Point[],
  width: number,
  height: number,
  bounds: { x0: number; x1: number; y0: number; y1: number },
): FieldGrid {
  const { x0, x1, y0, y1 } = bounds;
  const speed = new Float32Array(width * height);
  const cp = new Float32Array(width * height);
  const u = new Float32Array(width * height);
  const v = new Float32Array(width * height);

  let sMin = Infinity;
  let sMax = -Infinity;
  let cMin = Infinity;
  let cMax = -Infinity;

  for (let j = 0; j < height; j++) {
    // Row 0 is the TOP of the domain, matching ImageData and canvas order.
    // Writing it bottom-up would mirror both the contour and the advection.
    const py = y1 - ((y1 - y0) * j) / (height - 1);
    for (let i = 0; i < width; i++) {
      const px = x0 + ((x1 - x0) * i) / (width - 1);
      const k = j * width + i;

      if (isInside(loop, px, py)) {
        speed[k] = NaN;
        cp[k] = NaN;
        u[k] = 0;
        v[k] = 0;
        continue;
      }

      const [vu, vv] = velocityAt(solution, px, py);
      const mag = Math.hypot(vu, vv);
      u[k] = vu;
      v[k] = vv;
      speed[k] = mag;
      cp[k] = 1 - mag * mag;

      if (mag < sMin) sMin = mag;
      if (mag > sMax) sMax = mag;
      if (cp[k] < cMin) cMin = cp[k];
      if (cp[k] > cMax) cMax = cp[k];
    }
  }

  return {
    width,
    height,
    x0,
    x1,
    y0,
    y1,
    speed,
    cp,
    u,
    v,
    speedRange: [sMin, sMax],
    cpRange: [cMin, cMax],
  };
}

/**
 * Pitch a section nose-up by `alphaDeg` about its quarter chord.
 *
 * Solving the rotated body in a horizontal free stream is equivalent to solving
 * the fixed body in an inclined one, but it puts the result in the frame the
 * field view actually draws — so the masked interior lines up with the
 * silhouette and the flow reads as arriving horizontally.
 */
export function rotateLoop(loop: readonly Point[], alphaDeg: number): Point[] {
  const rad = (-alphaDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return loop.map(([x, y]) => {
    const dx = x - 0.25;
    return [0.25 + dx * cos - y * sin, dx * sin + y * cos] as Point;
  });
}
