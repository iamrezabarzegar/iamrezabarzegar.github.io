/**
 * NACA 4-digit sections, generated from the published thickness and camber formulas
 * (Abbott and von Doenhoff, Theory of Wing Sections, 1959). The loop runs
 * counter-clockwise: trailing edge, upper surface, leading edge, lower surface.
 * Ported from Airfoil-PINN (src/lib/airfoils.ts), MIT License, Reza Barzegar.
 */

export type Point = [number, number];

/** Trailing edge left open by about 0.0021c, as originally published. */
export const NACA_TE_OPEN = -0.1015;

export interface Naca4 {
  m: number;
  p: number;
  t: number;
}

export function parseNaca4(code: string): Naca4 {
  const digits = code.replace(/\D/g, '').padStart(4, '0').slice(-4);
  return { m: Number(digits[0]) / 100, p: Number(digits[1]) / 10, t: Number(digits.slice(2)) / 100 };
}

export function nacaName(n: Naca4): string {
  return `NACA ${Math.round(n.m * 100)}${Math.round(n.p * 10)}${String(Math.round(n.t * 100)).padStart(2, '0')}`;
}

export function thickness(x: number, t: number, a4 = NACA_TE_OPEN): number {
  return 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 + a4 * x ** 4);
}

export function camber(x: number, m: number, p: number): number {
  if (m === 0 || p === 0) return 0;
  return x < p ? (m / (p * p)) * (2 * p * x - x * x) : (m / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * x - x * x);
}

export function camberSlope(x: number, m: number, p: number): number {
  if (m === 0 || p === 0) return 0;
  return x < p ? ((2 * m) / (p * p)) * (p - x) : ((2 * m) / ((1 - p) * (1 - p))) * (p - x);
}

export function generateNaca4({ m, p, t }: Naca4, n = 140): Point[] {
  const upper: Point[] = [];
  const lower: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const x = 0.5 * (1 - Math.cos((i / n) * Math.PI));
    const yt = thickness(x, t);
    const yc = camber(x, m, p);
    const th = Math.atan(camberSlope(x, m, p));
    upper.push([x - yt * Math.sin(th), yc + yt * Math.cos(th)]);
    lower.push([x + yt * Math.sin(th), yc - yt * Math.cos(th)]);
  }
  return [...upper].reverse().concat(lower.slice(1));
}

/** Thin-airfoil zero-lift angle in radians: alpha_L0 = -(1/pi) * integral of dyc/dx (cos th - 1) dth. */
export function thinAirfoilZeroLift({ m, p }: Naca4, n = 20000): number {
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const th = ((i + 0.5) / n) * Math.PI;
    const x = 0.5 * (1 - Math.cos(th));
    sum += camberSlope(x, m, p) * (Math.cos(th) - 1);
  }
  return -(sum * (Math.PI / n)) / Math.PI;
}
