import { useEffect, useId, useState, type ReactNode } from 'react';

export function useTheme(): Record<string, string> {
  const read = () => {
    if (typeof window === 'undefined') return {};
    const cs = getComputedStyle(document.documentElement);
    const keys = ['--text', '--text-2', '--muted', '--accent', '--accent-2', '--blue', '--warm', '--border', '--border-strong', '--bg', '--bg-2', '--surface'];
    return Object.fromEntries(keys.map((k) => [k.slice(2), cs.getPropertyValue(k).trim()]));
  };
  const [c, setC] = useState<Record<string, string>>(read);
  useEffect(() => {
    const on = () => setC(read());
    window.addEventListener('themechange', on);
    return () => window.removeEventListener('themechange', on);
  }, []);
  return c;
}

export function useReducedMotion(): boolean {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    setR(m.matches);
    const on = () => setR(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return r;
}

export function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  disabled?: boolean;
}) {
  const id = useId();
  const f = props.format ?? ((v: number) => String(v));
  return (
    <div className="lab-slider">
      <div className="lab-slider-top">
        <label htmlFor={id}>{props.label}</label>
        <output htmlFor={id} className="num">{f(props.value)}</output>
      </div>
      <input
        id={id}
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        disabled={props.disabled}
        aria-valuetext={f(props.value)}
        onChange={(e) => props.onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function Segmented<T extends string>(props: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="lab-seg-wrap">
      <span className="lab-label">{props.label}</span>
      <div className="lab-seg" role="group" aria-label={props.label}>
        {props.options.map((o) => (
          <button key={o.value} type="button" aria-pressed={props.value === o.value} disabled={props.disabled} onClick={() => props.onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Readout(props: { label: ReactNode; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="lab-readout">
      <dt>{props.label}</dt>
      <dd className="num">{props.value}</dd>
      {props.note && <dd className="lab-note">{props.note}</dd>}
    </div>
  );
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (e: string) => [...String(Number(e))].map((c) => (c === '-' ? '⁻' : SUP[Number(c)])).join('');

export function fmt(v: number, d = 3): string {
  if (!Number.isFinite(v)) return 'n/a';
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-3 || a >= 1e5)) {
    const [m, e] = v.toExponential(2).split('e');
    return `${m} × 10${sup(e)}`;
  }
  return v.toFixed(d);
}
