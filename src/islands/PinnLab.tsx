import { useEffect, useMemo, useRef, useState } from 'react';
import { exact, residualError } from '../lib/pinn';
import LineChart from './LineChart';
import { Readout, Segmented, Slider, fmt, useTheme } from './ui';

interface Progress {
  epoch: number;
  loss: number;
  residual: number;
  ic: number;
  rmse: number;
  max: number;
  curve: Float64Array;
  resid: Float64Array;
  ts: Float64Array;
  done: boolean;
}

export default function PinnLab() {
  const colors = useTheme();
  const [optimizer, setOptimizer] = useState<'adam' | 'sgd'>('adam');
  const [width, setWidth] = useState('20');
  const [points, setPoints] = useState('50');
  const [ic, setIc] = useState('1');
  const [seed, setSeed] = useState(0);
  const [state, setState] = useState<'idle' | 'running' | 'paused' | 'done'>('idle');
  const [last, setLast] = useState<Progress | null>(null);
  const [hist, setHist] = useState<{ e: number; loss: number; res: number; rmse: number }[]>([]);
  const [lam, setLam] = useState(2);
  const worker = useRef<Worker | null>(null);
  const epochs = optimizer === 'adam' ? 3000 : 3000;

  useEffect(() => {
    const w = new Worker(new URL('../workers/pinn.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    w.onmessage = (e: MessageEvent<Progress & { type: string }>) => {
      const d = e.data;
      setLast(d);
      setHist((h) => (d.epoch === 0 ? [{ e: 0, loss: d.loss, res: d.residual, rmse: d.rmse }] : [...h, { e: d.epoch, loss: d.loss, res: d.residual, rmse: d.rmse }]));
      if (d.done) setState('done');
    };
    return () => w.terminate();
  }, []);

  const start = () => {
    setHist([]);
    setState('running');
    worker.current?.postMessage({ type: 'start', width: Number(width), points: Number(points), icWeight: Number(ic), seed, optimizer, lr: 0.01, epochs });
  };
  const pause = () => {
    worker.current?.postMessage({ type: 'pause' });
    setState('paused');
  };
  const resume = () => {
    worker.current?.postMessage({ type: 'resume' });
    setState('running');
  };

  const plateau = 0.5 + 1 / (2 * Number(points));
  const busy = state === 'running' || state === 'paused';
  const xs = useMemo(() => Array.from({ length: 101 }, (_, i) => i / 100), []);
  const amp = useMemo(() => {
    const om = 8 * Math.PI;
    const d = 1e-3;
    const pts: [number, number][] = xs.map((t) => [t, Math.abs(residualError(lam, om, d, t))]);
    return { pts, end: Math.abs(residualError(lam, om, d, 1)), rms: d / Math.SQRT2 };
  }, [lam, xs]);

  return (
    <div className="lab-app pinn-lab">
      <div className="lab-panel lab-controls">
        <h2>Network and training</h2>
        <Segmented label="Optimizer" value={optimizer} disabled={busy} onChange={setOptimizer} options={[{ value: 'adam', label: 'Adam' }, { value: 'sgd', label: 'SGD' }]} />
        <Segmented label="Hidden width (2 layers, tanh)" value={width} disabled={busy} onChange={setWidth} options={['10', '20', '40'].map((v) => ({ value: v, label: v }))} />
        <Segmented label="Collocation points" value={points} disabled={busy} onChange={setPoints} options={['10', '25', '50'].map((v) => ({ value: v, label: v }))} />
        <Segmented label="Initial-condition weight" value={ic} disabled={busy} onChange={setIc} options={['0.1', '1', '10'].map((v) => ({ value: v, label: v }))} />
        <Slider label="Random seed" value={seed} min={0} max={9} step={1} onChange={setSeed} disabled={busy} />
        <div className="lab-actions">
          {state === 'running' ? (
            <button type="button" className="btn" onClick={pause}>Pause</button>
          ) : state === 'paused' ? (
            <button type="button" className="btn btn--primary" onClick={resume}>Resume</button>
          ) : (
            <button type="button" className="btn btn--primary" onClick={start}>{state === 'done' ? 'Train again' : 'Train'}</button>
          )}
          {busy && (
            <button type="button" className="btn" onClick={() => { worker.current?.postMessage({ type: 'pause' }); setState('idle'); setHist([]); setLast(null); }}>
              Reset
            </button>
          )}
        </div>
        {state !== 'idle' && (
          <p className="lab-status" role="status">
            Epoch {last?.epoch ?? 0} of {epochs}{state === 'done' ? ', finished' : ''}.
          </p>
        )}
      </div>

      <div className="pinn-results">
        <section className="lab-panel" aria-labelledby="pinn-solution">
          <h2 id="pinn-solution">Solution and error</h2>
          <dl className="lab-readouts" style={{ marginTop: '0.75rem' }}>
            <Readout label="Total loss" value={last ? fmt(last.loss) : '·'} />
            <Readout label="Residual (mean square)" value={last ? fmt(last.residual) : '·'} />
            <Readout label="Initial condition error²" value={last ? fmt(last.ic) : '·'} />
            <Readout label="RMSE against exact" value={last ? fmt(last.rmse) : '·'} note="never used in training" />
            <Readout label="Largest error" value={last ? fmt(last.max) : '·'} />
          </dl>
          <div className="lab-grid-2" style={{ marginTop: '1rem' }}>
            <LineChart
              title="Exact solution and network prediction"
              colors={colors}
              xLabel="t"
              yLabel="u(t)"
              xDomain={[0, 1]}
              yDomain={[0.78, 1.22]}
              series={[
                { label: 'exact: 1 + sin(2πt)/(2π)', color: colors.muted, width: 5, opacity: 0.5, points: xs.map((t) => [t, exact(t)]) },
                ...(last ? [{ label: 'network', color: colors.accent, dash: '6 4', points: xs.map((t, i) => [t, last.curve[i]] as [number, number]) }] : []),
              ]}
            />
            <LineChart
              title="Training history"
              colors={colors}
              logY
              xLabel="epoch"
              yLabel="value"
              xDomain={[0, epochs]}
              yDomain={[1e-6, 10]}
              hline={{ y: plateau, label: `constant guess u = 1: ${plateau.toFixed(2)}`, color: colors.warm }}
              series={[
                { label: 'total loss', color: colors.accent, points: hist.map((h) => [h.e, h.loss]) },
                { label: 'true RMSE', color: colors['accent-2'], points: hist.map((h) => [h.e, h.rmse]) },
              ]}
            />
          </div>
          <p className="lab-status">
            The loss uses only the equation at the collocation points and the initial condition. The exact solution enters only the RMSE, after the fact.
          </p>
        </section>

        <section className="lab-panel" aria-labelledby="pinn-residual">
          <h2 id="pinn-residual">Why a small residual is not a small error</h2>
          <div className="lab-grid-2" style={{ marginTop: '0.75rem', alignItems: 'start' }}>
            <div className="prose">
              <p>
                Take <code>u' = λu + q(t)</code> with exact initial data, and an approximation whose residual is a small wiggle,
                r(t) = δ sin(ωt) with δ = 10⁻³. The error then obeys e' = λe + r, so how much the residual is amplified depends on λ:
                decaying problems forgive it, growing ones multiply it.
              </p>
              <Slider label="Growth rate λ" value={lam} min={-4} max={4} step={0.5} onChange={setLam} format={(v) => v.toFixed(1)} />
              <dl className="lab-readouts" style={{ marginTop: '0.75rem' }}>
                <Readout label="Residual RMS" value={fmt(amp.rms)} />
                <Readout label="Error at t = 1" value={fmt(amp.end)} />
                <Readout label="Error / residual" value={fmt(amp.end / amp.rms, 2)} />
              </dl>
            </div>
            <LineChart
              title="Error produced by a fixed small residual"
              colors={colors}
              logY
              xLabel="t"
              yLabel="|e(t)|"
              xDomain={[0, 1]}
              yDomain={[1e-6, 1e-2]}
              series={[{ label: `|e(t)| for λ = ${lam}, closed form`, color: colors.accent, points: amp.pts.slice(1) }]}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
