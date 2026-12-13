import { useEffect, useMemo, useRef, useState } from 'react';
import { zeroContour } from '../lib/geometry';
import LineChart from './LineChart';
import { Readout, Segmented, Slider, fmt, useReducedMotion, useTheme } from './ui';

const N = 128;
const FRAMES = 120;
const T_END = 0.8;

interface Frame {
  k: number;
  t: number;
  steps: number;
  energy: number;
  drift: number;
  monotone: boolean;
  neck: number;
  length: number;
  phi: Uint8Array;
}

function Field({ frame, label, colors }: { frame: Frame | undefined; label: string; colors: Record<string, string> }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !frame) return;
    const S = 512;
    cv.width = S;
    cv.height = S;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const off = document.createElement('canvas');
    off.width = N;
    off.height = N;
    const octx = off.getContext('2d')!;
    const img = octx.createImageData(N, N);
    const hex = (h: string, fb: number[]) => {
      const m = h.replace('#', '');
      return m.length === 6 ? [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16)) : fb;
    };
    const liq = hex(colors.blue, [84, 125, 183]);
    const gas = hex(colors['bg-2'], [12, 19, 29]);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const v = frame.phi[j * N + i] / 255;
        const k = 4 * ((N - 1 - j) * N + i);
        for (let c = 0; c < 3; c++) img.data[k + c] = gas[c] + v * (liq[c] - gas[c]);
        img.data[k + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, 0, 0, S, S);
    const f = new Float32Array(N * N);
    for (let i = 0; i < f.length; i++) f[i] = frame.phi[i] / 127.5 - 1;
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [a, b, c, d] of zeroContour(f, N)) {
      ctx.moveTo(a * S, (1 - b) * S);
      ctx.lineTo(c * S, (1 - d) * S);
    }
    ctx.stroke();
  }, [frame, colors]);
  return (
    <figure style={{ margin: 0 }}>
      <div className="lab-canvas" style={{ aspectRatio: '1 / 1' }}>
        <canvas ref={ref} role="img" aria-label={`${label}: phase field with the interface (phi = 0) outlined${frame ? `, time ${frame.t.toFixed(3)}` : ''}`} />
      </div>
      <figcaption className="lab-status" style={{ marginTop: '0.4rem' }}>{label}</figcaption>
    </figure>
  );
}

export default function DropletLab() {
  const colors = useTheme();
  const reduce = useReducedMotion();
  const [r1, setR1] = useState(0.15);
  const [r2, setR2] = useState(0.11);
  const [gap, setGap] = useState(-0.01);
  const [eps, setEps] = useState(0.012);
  const [accuracy, setAccuracy] = useState<'fast' | 'fine'>('fast');
  const [compare, setCompare] = useState(false);
  const [runs, setRuns] = useState<Frame[][]>([[], []]);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(true);
  const [active, setActive] = useState({ r1, r2, gap, eps, accuracy, compare });
  const plots = useRef<HTMLDivElement | null>(null);
  const workers = useRef<Worker[]>([]);
  const runId = useRef(0);

  useEffect(() => {
    const ws = [0, 1].map(() => new Worker(new URL('../workers/droplets.worker.ts', import.meta.url), { type: 'module' }));
    ws.forEach((w, r) => {
      w.onmessage = (e: MessageEvent<Frame & { id: number }>) => {
        if (e.data.id !== runId.current) return;
        setRuns((prev) => {
          const next = prev.map((x) => x.slice());
          next[r][e.data.k] = e.data;
          return next;
        });
      };
    });
    workers.current = ws;
    return () => ws.forEach((w) => w.terminate());
  }, []);

  const start = () => {
    runId.current += 1;
    setActive({ r1, r2, gap, eps, accuracy, compare });
    setRuns([[], []]);
    setIdx(0);
    setPlaying(!reduce);
    const base = { type: 'run', id: runId.current, n: N, r1, r2, gap, dtMax: accuracy === 'fast' ? 1e-3 : 2.5e-4, tEnd: T_END, frames: FRAMES };
    workers.current[0]?.postMessage({ ...base, eps });
    if (compare) workers.current[1]?.postMessage({ ...base, eps: eps * 1.5 });
    else workers.current[1]?.postMessage({ type: 'stop' });
  };

  useEffect(() => {
    start();
    // Run once on mount with the default parameters.
  }, []);

  const a = runs[0];
  const b = runs[1];
  const ready = a.filter(Boolean).length;
  useEffect(() => {
    const node = plots.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!playing || !visible) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      if (idx + 1 < ready) setIdx(idx + 1);
      else if (ready > FRAMES) setPlaying(false);
    }, 60);
    return () => window.clearInterval(id);
  }, [playing, visible, idx, ready]);

  const fa = a[Math.min(idx, ready - 1)];
  const fb = b[Math.min(idx, b.filter(Boolean).length - 1)];
  const series = useMemo(() => {
    const pts = (r: Frame[], key: 'energy' | 'neck') => r.filter(Boolean).map((f) => [f.t, f[key]] as [number, number]);
    return { ea: pts(a, 'energy'), eb: pts(b, 'energy'), na: pts(a, 'neck'), nb: pts(b, 'neck') };
  }, [a, b]);
  const diameter = 2 * Math.hypot(active.r1, active.r2);
  const paramsChanged = r1 !== active.r1 || r2 !== active.r2 || gap !== active.gap || eps !== active.eps || accuracy !== active.accuracy || compare !== active.compare;

  return (
    <div className="lab-app">
      <div className="lab-panel lab-controls">
        <h2>Initial drops and model</h2>
        <Slider label="Left drop radius" value={r1} min={0.08} max={0.18} step={0.01} onChange={setR1} format={(v) => v.toFixed(2)} />
        <Slider label="Right drop radius" value={r2} min={0.06} max={0.18} step={0.01} onChange={setR2} format={(v) => v.toFixed(2)} />
        <Slider label="Gap between surfaces" value={gap} min={-0.03} max={0.04} step={0.005} onChange={setGap} format={(v) => (v < 0 ? `${v.toFixed(3)} (overlap)` : v.toFixed(3))} />
        <Slider label="Interface width ε" value={eps} min={0.009} max={0.016} step={0.001} onChange={setEps} format={(v) => v.toFixed(3)} />
        <details className="lab-advanced">
          <summary>Comparison and time step</summary>
          <div>
            <Segmented label="Largest time step" value={accuracy} onChange={setAccuracy} options={[{ value: 'fast', label: 'Δt ≤ 10⁻³' }, { value: 'fine', label: 'Δt ≤ 2.5 × 10⁻⁴' }]} />
            <Segmented label="Compare" value={compare ? 'on' : 'off'} onChange={(v) => setCompare(v === 'on')} options={[{ value: 'off', label: 'One run' }, { value: 'on', label: 'Also 1.5 ε' }]} />
          </div>
        </details>
        <div className="lab-actions">
          <button type="button" className="btn btn--primary" onClick={start}>Run</button>
          <button type="button" className="btn" onClick={() => {
            if (idx >= FRAMES) setIdx(0);
            setPlaying((p) => !p);
          }} disabled={ready < 2}>
            {playing ? 'Pause' : 'Play'}
          </button>
        </div>
        <p className="lab-status" role="status">{paramsChanged ? 'Run the model to apply the new settings.' : ready <= FRAMES ? 'Computing phase-field frames…' : `Done: ${a[FRAMES]?.steps ?? 0} steps to t = ${T_END}.`}</p>
      </div>

      <div className="lab-panel" ref={plots}>
        <h2>Interface and free energy</h2>
        <div className="lab-grid-2">
          <Field frame={fa} colors={colors} label={`ε = ${active.eps.toFixed(3)}`} />
          {active.compare && <Field frame={fb} colors={colors} label={`ε = ${(active.eps * 1.5).toFixed(4)}`} />}
        </div>
        <div className="lab-slider" style={{ marginTop: '1rem' }}>
          <div className="lab-slider-top">
            <label htmlFor="drop-scrub">Time</label>
            <output htmlFor="drop-scrub" className="num">{fa ? `t = ${fa.t.toFixed(4)}` : '·'}</output>
          </div>
          <input id="drop-scrub" type="range" min={0} max={Math.max(0, ready - 1)} step={1} value={Math.min(idx, Math.max(0, ready - 1))} onChange={(e) => { setPlaying(false); setIdx(Number(e.target.value)); }} aria-valuetext={fa ? `time ${fa.t.toFixed(4)}` : 'no frame yet'} />
        </div>
        <dl className="lab-readouts" style={{ marginTop: '1rem' }}>
          <Readout label="Free energy" value={fa ? fmt(fa.energy, 5) : '·'} note={fa ? (fa.monotone ? 'never rose so far' : 'rose at some step') : undefined} />
          <Readout label="Largest mass drift" value={fa ? fmt(fa.drift) : '·'} note="mean of φ, round-off level" />
          <Readout label="Neck width" value={fa ? fa.neck.toFixed(3) : '·'} />
          <Readout label="Length along the axis" value={fa ? fa.length.toFixed(3) : '·'} note={`one circle of equal area: ${diameter.toFixed(3)}`} />
        </dl>
        <div className="lab-grid-2" style={{ marginTop: '1rem' }}>
          <LineChart
            title="Free energy against time"
            colors={colors}
            xLabel="t"
            yLabel="free energy"
            xDomain={[0, T_END]}
            series={[
              { label: `ε = ${active.eps.toFixed(3)}`, color: colors.accent, points: series.ea },
              ...(active.compare ? [{ label: `ε = ${(active.eps * 1.5).toFixed(4)}`, color: colors.warm, dash: '6 4', points: series.eb }] : []),
            ]}
          />
          <LineChart
            title="Neck width against time"
            colors={colors}
            xLabel="t"
            yLabel="neck width"
            xDomain={[0, T_END]}
            series={[
              { label: `ε = ${active.eps.toFixed(3)}`, color: colors.accent, points: series.na },
              ...(active.compare ? [{ label: `ε = ${(active.eps * 1.5).toFixed(4)}`, color: colors.warm, dash: '6 4', points: series.nb }] : []),
            ]}
          />
        </div>
      </div>
    </div>
  );
}
