/**
 * Exact potential flow around a Joukowski section.
 *
 * A circle of radius a centred at zeta0 = (cx, cy) passes through zeta = b and is
 * mapped to the section by z = zeta + b^2 / zeta. The complex potential in the
 * circle plane, for a unit free stream at incidence alpha, is
 *
 *   W(zeta) = (zeta - zeta0) e^{-i alpha} + a^2 e^{i alpha} / (zeta - zeta0)
 *             + (i Gamma / 2 pi) ln(zeta - zeta0),
 *
 * and the Kutta condition at the trailing edge fixes Gamma = 4 pi a sin(alpha + beta).
 * Everything here is inviscid and irrotational: no boundary layer, no wake, no stall.
 */

export type Pt = [number, number];

export interface JoukowskiSection {
  b: number;
  cx: number;
  cy: number;
  /** Circle radius. */
  a: number;
  /** Angle of the trailing edge seen from the circle centre; the zero-lift angle is -beta. */
  beta: number;
  chord: number;
  le: Pt;
  te: Pt;
}

/** Map a circle-plane point to the physical plane. */
export function toPhysical(b: number, zr: number, zi: number): Pt {
  const d = zr * zr + zi * zi;
  const k = (b * b) / d;
  return [zr + k * zr, zi - k * zi];
}

export function makeSection(cx = -0.1, cy = 0.08, b = 1): JoukowskiSection {
  const a = Math.hypot(b - cx, cy);
  const beta = Math.atan2(cy, b - cx);
  const te: Pt = [2 * b, 0];
  let le: Pt = te;
  let best = 0;
  const n = 4000;
  for (let i = 0; i < n; i++) {
    const th = -beta + (2 * Math.PI * i) / n;
    const p = toPhysical(b, cx + a * Math.cos(th), cy + a * Math.sin(th));
    const d = Math.hypot(p[0] - te[0], p[1] - te[1]);
    if (d > best) {
      best = d;
      le = p;
    }
  }
  return { b, cx, cy, a, beta, chord: best, le, te };
}

/** Closed surface loop, counter-clockwise from the trailing edge (upper surface first). */
export function surface(s: JoukowskiSection, n = 240): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const th = -s.beta + (2 * Math.PI * i) / n;
    pts.push(toPhysical(s.b, s.cx + s.a * Math.cos(th), s.cy + s.a * Math.sin(th)));
  }
  pts[n] = [pts[0][0], pts[0][1]];
  return pts;
}

export function circulation(s: JoukowskiSection, alpha: number): number {
  return 4 * Math.PI * s.a * Math.sin(alpha + s.beta);
}

/** Exact lift coefficient on the section's own chord (Kutta–Joukowski). */
export function liftCoefficient(s: JoukowskiSection, alpha: number): number {
  return (2 * circulation(s, alpha)) / s.chord;
}

/**
 * Circle-plane preimage of a physical point. Returns null inside the section.
 * Of the two roots of zeta^2 - z zeta + b^2 = 0, the exterior one lies outside the circle.
 */
export function preimage(s: JoukowskiSection, x: number, y: number): Pt | null {
  const b2 = 4 * s.b * s.b;
  const re = x * x - y * y - b2;
  const im = 2 * x * y;
  const r = Math.hypot(re, im);
  let sr = Math.sqrt(Math.max(0, (r + re) / 2));
  let si = Math.sqrt(Math.max(0, (r - re) / 2));
  if (im < 0) si = -si;
  const z1r = (x + sr) / 2;
  const z1i = (y + si) / 2;
  const z2r = (x - sr) / 2;
  const z2i = (y - si) / 2;
  const d1 = Math.hypot(z1r - s.cx, z1i - s.cy);
  const d2 = Math.hypot(z2r - s.cx, z2i - s.cy);
  if (d1 >= d2) {
    if (d1 < s.a) return null;
    return [z1r, z1i];
  }
  if (d2 < s.a) return null;
  sr = z2r;
  si = z2i;
  return [sr, si];
}

/**
 * Velocity (u, v) at a physical point for a unit free stream at incidence alpha.
 * Returns null inside the section.
 */
export function velocity(s: JoukowskiSection, alpha: number, x: number, y: number, gamma?: number): Pt | null {
  const zeta = preimage(s, x, y);
  if (!zeta) return null;
  const g = gamma ?? circulation(s, alpha);
  const dr = zeta[0] - s.cx;
  const di = zeta[1] - s.cy;
  const ca = Math.cos(alpha);
  const sa = Math.sin(alpha);
  // 1 / (zeta - zeta0) and its square
  const dd = dr * dr + di * di;
  const ir = dr / dd;
  const ii = -di / dd;
  const i2r = ir * ir - ii * ii;
  const i2i = 2 * ir * ii;
  const a2 = s.a * s.a;
  // dW/dzeta = e^{-i a} - a^2 e^{i a} (1/d)^2 + i g/(2 pi) (1/d)
  const k = g / (2 * Math.PI);
  const wr = ca - a2 * (ca * i2r - sa * i2i) - k * ii;
  const wi = -sa - a2 * (ca * i2i + sa * i2r) + k * ir;
  // dz/dzeta = 1 - b^2 / zeta^2
  const zr = zeta[0];
  const zi = zeta[1];
  const zz = zr * zr + zi * zi;
  const q = (s.b * s.b) / (zz * zz);
  const mr = 1 - q * (zr * zr - zi * zi);
  const mi = q * 2 * zr * zi;
  const md = mr * mr + mi * mi;
  if (md < 1e-18) return [0, 0];
  // (u - i v) = W' / z'
  const cr = (wr * mr + wi * mi) / md;
  const ci = (wi * mr - wr * mi) / md;
  return [cr, -ci];
}

export interface Streamline {
  pts: Pt[];
  /** Travel time to each point, in units of chord-free length / U. */
  t: number[];
}

/**
 * Trace a streamline with fourth-order Runge–Kutta on the unit tangent field,
 * stepping a fixed arc length h and accumulating travel time ds / |V|.
 */
export function traceStreamline(
  s: JoukowskiSection,
  alpha: number,
  x0: number,
  y0: number,
  opts: { h: number; xEnd: number; maxSteps: number; yLimit?: number },
): Streamline {
  const g = circulation(s, alpha);
  const pts: Pt[] = [[x0, y0]];
  const t: number[] = [0];
  let x = x0;
  let y = y0;
  let time = 0;
  const dir = (px: number, py: number): [number, number, number] | null => {
    const v = velocity(s, alpha, px, py, g);
    if (!v) return null;
    const m = Math.hypot(v[0], v[1]);
    if (m < 1e-9) return null;
    return [v[0] / m, v[1] / m, m];
  };
  const h = opts.h;
  for (let i = 0; i < opts.maxSteps; i++) {
    const k1 = dir(x, y);
    if (!k1) break;
    const k2 = dir(x + 0.5 * h * k1[0], y + 0.5 * h * k1[1]);
    if (!k2) break;
    const k3 = dir(x + 0.5 * h * k2[0], y + 0.5 * h * k2[1]);
    if (!k3) break;
    const k4 = dir(x + h * k3[0], y + h * k3[1]);
    if (!k4) break;
    const nx = x + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    const ny = y + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    // Simpson's rule for the travel time over the step.
    time += (h / 6) * (1 / k1[2] + 4 / k2[2] + 1 / k4[2]);
    x = nx;
    y = ny;
    pts.push([x, y]);
    t.push(time);
    if (x > opts.xEnd || (opts.yLimit !== undefined && Math.abs(y) > opts.yLimit)) break;
  }
  return { pts, t };
}

/** Rotate a point by angle theta about a centre. */
export function rotate(p: Pt, theta: number, c: Pt): Pt {
  const cs = Math.cos(theta);
  const sn = Math.sin(theta);
  const dx = p[0] - c[0];
  const dy = p[1] - c[1];
  return [c[0] + dx * cs - dy * sn, c[1] + dx * sn + dy * cs];
}
