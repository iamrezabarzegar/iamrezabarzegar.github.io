import { useEffect, useId, useRef, useState } from 'react';

export interface Series {
  points: [number, number][];
  color: string;
  label: string;
  width?: number;
  dash?: string;
  opacity?: number;
  markers?: boolean;
}

interface Props {
  title: string;
  series: Series[];
  xLabel: string;
  yLabel: string;
  xDomain?: [number, number];
  yDomain?: [number, number];
  logY?: boolean;
  invertY?: boolean;
  height?: number;
  hline?: { y: number; label: string; color: string };
  point?: { x: number; y: number; color: string };
  colors: Record<string, string>;
}


function niceTicks(a: number, b: number, n = 5): number[] {
  const span = b - a || 1;
  const raw = span / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(a / step) * step; v <= b + 1e-9 * step; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}

const tickLabel = (v: number) => {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e4 || a < 1e-2) return v.toExponential(0);
  return String(Number(v.toPrecision(3)));
};

function nearest(points: [number, number][], x: number): [number, number] | undefined {
  let best: [number, number] | undefined;
  for (const point of points) {
    if (!best || Math.abs(point[0] - x) < Math.abs(best[0] - x)) best = point;
  }
  return best;
}

export default function LineChart(p: Props) {
  const id = useId();
  const box = useRef<HTMLElement | null>(null);
  const [W, setW] = useState(560);
  const [inspect, setInspect] = useState(false);
  const [sample, setSample] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setW(Math.max(280, Math.round(el.clientWidth))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = Math.round((p.height ?? 260) * (W < 480 ? 0.9 : 1));
  const m = { l: 56, r: 14, t: 16, b: 42 };
  const all = p.series.flatMap((s) => s.points).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && (!p.logY || y > 0));
  const xs = all.map((q) => q[0]);
  const ys = all.map((q) => (p.logY ? Math.log10(q[1]) : q[1]));
  let [x0, x1] = p.xDomain ?? [Math.min(...xs), Math.max(...xs)];
  let [y0, y1] = p.yDomain ? (p.logY ? [Math.log10(p.yDomain[0]), Math.log10(p.yDomain[1])] : p.yDomain) : [Math.min(...ys), Math.max(...ys)];
  if (!Number.isFinite(x0) || !Number.isFinite(x1)) [x0, x1] = [0, 1];
  if (!Number.isFinite(y0) || !Number.isFinite(y1)) [y0, y1] = [0, 1];
  if (y0 === y1) {
    y0 -= 1;
    y1 += 1;
  }
  if (!p.yDomain && !p.logY) {
    const pad = (y1 - y0) * 0.08;
    y0 -= pad;
    y1 += pad;
  }
  if (p.logY && !p.yDomain) {
    y0 = Math.floor(y0);
    y1 = Math.ceil(y1);
  }
  const sx = (x: number) => m.l + ((x - x0) / (x1 - x0 || 1)) * (W - m.l - m.r);
  const syRaw = (y: number) => {
    const v = p.logY ? Math.log10(y) : y;
    const f = (v - y0) / (y1 - y0 || 1);
    return p.invertY ? m.t + f * (H - m.t - m.b) : H - m.b - f * (H - m.t - m.b);
  };
  const xt = niceTicks(x0, x1);
  const yt = p.logY ? Array.from({ length: Math.round(y1 - y0) + 1 }, (_, i) => 10 ** (y0 + i)) : niceTicks(y0, y1);
  const path = (s: Series) => {
    let d = '';
    let pen = false;
    for (const [x, y] of s.points) {
      if (!Number.isFinite(y) || (p.logY && y <= 0)) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${sx(x).toFixed(1)} ${syRaw(y).toFixed(1)}`;
      pen = true;
    }
    return d;
  };
  const c = p.colors;
  const values = inspect ? [...new Set(xs)].sort((a, b) => a - b) : [];
  const index = Math.min(sample, values.length - 1);
  const reference = values[index];
  return (
    <figure className="lab-chart" ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-t`}>
        <title id={`${id}-t`}>{p.title}</title>
        <clipPath id={`${id}-c`}>
          <rect x={m.l} y={m.t} width={W - m.l - m.r} height={H - m.t - m.b} />
        </clipPath>
        {yt.map((v) => (
          <g key={`y${v}`}>
            <line x1={m.l} x2={W - m.r} y1={syRaw(v)} y2={syRaw(v)} stroke={c.border} strokeWidth={1} />
            <text x={m.l - 8} y={syRaw(v) + 4} textAnchor="end" fontSize={12} fill={c.muted} fontFamily="var(--font-mono)">
              {tickLabel(v)}
            </text>
          </g>
        ))}
        {xt.map((v) => (
          <text key={`x${v}`} x={sx(v)} y={H - m.b + 16} textAnchor="middle" fontSize={12} fill={c.muted} fontFamily="var(--font-mono)">
            {tickLabel(v)}
          </text>
        ))}
        <line x1={m.l} x2={W - m.r} y1={H - m.b} y2={H - m.b} stroke={c['border-strong']} />
        <text x={(m.l + W - m.r) / 2} y={H - 6} textAnchor="middle" fontSize={13} fill={c['text-2']}>
          {p.xLabel}
        </text>
        <text x={13} y={(m.t + H - m.b) / 2} textAnchor="middle" fontSize={13} fill={c['text-2']} transform={`rotate(-90 12 ${(m.t + H - m.b) / 2})`}>
          {p.yLabel}
        </text>
        <g clipPath={`url(#${id}-c)`}>
          {p.hline && (
            <g>
              <line x1={m.l} x2={W - m.r} y1={syRaw(p.hline.y)} y2={syRaw(p.hline.y)} stroke={p.hline.color} strokeDasharray="5 4" />
              <text x={W - m.r - 4} y={syRaw(p.hline.y) - 5} textAnchor="end" fontSize={11} fill={p.hline.color}>
                {p.hline.label}
              </text>
            </g>
          )}
          {p.series.map((s) => (
            <g key={s.label}>
              <path d={path(s)} fill="none" stroke={s.color} strokeWidth={s.width ?? 1.8} strokeDasharray={s.dash} strokeOpacity={s.opacity ?? 1} strokeLinejoin="round" />
              {s.markers &&
                s.points.map(([x, y], i) => (Number.isFinite(y) ? <circle key={i} cx={sx(x)} cy={syRaw(y)} r={2.4} fill={s.color} /> : null))}
            </g>
          ))}
          {p.point && <circle cx={sx(p.point.x)} cy={syRaw(p.point.y)} r={5} fill="none" stroke={p.point.color} strokeWidth={2} />}
          {reference !== undefined && (
            <line x1={sx(reference)} x2={sx(reference)} y1={m.t} y2={H - m.b} stroke={c['text-2']} strokeDasharray="3 4" />
          )}
        </g>
      </svg>
      <figcaption className="lab-legend">
        {p.series.map((s) => (
          <span key={s.label}>
            <i style={{ background: s.color, opacity: s.opacity ?? 1 }} aria-hidden="true" />
            {s.label}
          </span>
        ))}
      </figcaption>
      {all.length > 0 && (
        <details className="lab-chart-data" onToggle={(event) => setInspect(event.currentTarget.open)}>
          <summary>Inspect plot data<span className="visually-hidden"> for {p.title}</span></summary>
          {reference !== undefined && (
            <>
              <label>
                <span>Sample by {p.xLabel}</span>
                <input type="range" min={0} max={values.length - 1} value={index} aria-valuetext={tickLabel(reference)} onChange={(event) => setSample(Number(event.target.value))} />
              </label>
              <table aria-label="Nearest recorded point in each series">
                <thead><tr><th scope="col">Series</th><th scope="col">{p.xLabel}</th><th scope="col">{p.yLabel}</th></tr></thead>
                <tbody>
                  {p.series.map((series) => {
                    const match = nearest(series.points.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && (!p.logY || y > 0)), reference);
                    return match && <tr key={series.label}><th scope="row">{series.label}</th><td>{match[0].toPrecision(5)}</td><td>{match[1].toPrecision(5)}</td></tr>;
                  })}
                </tbody>
              </table>
            </>
          )}
        </details>
      )}
    </figure>
  );
}
