import { useEffect, useMemo, useRef, useState } from 'react';
import { integrateLoads, resampleLoop, solvePanels, surfaceCp } from '../lib/aero';
import { generateNaca4, nacaName, thinAirfoilZeroLift, type Point } from '../lib/naca';
import { liftCoefficient, makeSection, surface } from '../lib/joukowski';
import { diverging, gradientStops, pressureColor, viridis } from '../lib/colormap';
import LineChart from './LineChart';
import { Readout, Segmented, Slider, fmt, useTheme } from './ui';

const DEG = Math.PI / 180;
const BOUNDS = { x0: -0.55, x1: 1.55, y0: -0.52, y1: 0.52 };
const GRID = { w: 210, h: 104 };
const PRESETS = ['0012', '2412', '4412', '6409'];
const ALPHAS = Array.from({ length: 21 }, (_, i) => -6 + i);
const COUNTS = [40, 60, 90, 130, 200, 300];

type Shape = 'naca' | 'joukowski';
type View = 'speed' | 'cp';

interface FieldMsg {
  kind: 'field';
  token: number;
  width: number;
  height: number;
  bounds: typeof BOUNDS;
  speed: Float32Array;
  cp: Float32Array;
  body: Point[];
  lines: Point[][];
  ms: number;
}

function joukowskiLoop(cx: number, cy: number): { loop: Point[]; s: ReturnType<typeof makeSection> } {
  const s = makeSection(cx, cy, 1);
  const loop = surface(s, 1600).map(([x, y]) => [(x - s.le[0]) / s.chord, (y - s.le[1]) / s.chord] as Point);
  return { loop, s };
}

export default function AirfoilLab() {
  const colors = useTheme();
  const [shape, setShape] = useState<Shape>('naca');
  const [m, setM] = useState(4);
  const [pp, setP] = useState(4);
  const [t, setT] = useState(12);
  const [jt, setJt] = useState(0.1);
  const [jc, setJc] = useState(0.08);
  const [alpha, setAlpha] = useState(4);
  const [panels, setPanels] = useState('130');
  const [view, setView] = useState<View>('speed');
  const [field, setField] = useState<FieldMsg | null>(null);
  const [polar, setPolar] = useState<{ alphas: number[]; cl: number[] } | null>(null);
  const [conv, setConv] = useState<{ counts: number[]; cl: number[] } | null>(null);
  const worker = useRef<Worker | null>(null);
  const token = useRef(0);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const box = useRef<HTMLDivElement | null>(null);

  const geom = useMemo(() => {
    if (shape === 'naca') {
      const n = { m: m / 100, p: m === 0 ? 0 : pp / 10, t: t / 100 };
      return { points: generateNaca4(n, 160), name: nacaName({ m: n.m, p: m === 0 ? 0 : n.p, t: n.t }), naca: n, jk: null };
    }
    const { loop, s } = joukowskiLoop(-jt, jc);
    return { points: loop, name: 'Joukowski section', naca: null, jk: s };
  }, [shape, m, pp, t, jt, jc]);

  const point = useMemo(() => {
    const t0 = performance.now();
    const loop = resampleLoop(geom.points, Number(panels));
    const sol = solvePanels(loop, alpha * DEG);
    const loads = integrateLoads(sol);
    return { sol, loads, cp: surfaceCp(sol), ms: performance.now() - t0 };
  }, [geom, panels, alpha]);

  const exactCl = geom.jk ? liftCoefficient(geom.jk, alpha * DEG) : null;

  useEffect(() => {
    const w = new Worker(new URL('../workers/airfoil.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    w.onmessage = (e: MessageEvent) => {
      const d = e.data;
      if (d.token !== token.current) return;
      if (d.kind === 'field') setField(d as FieldMsg);
      else if (d.kind === 'polar') setPolar({ alphas: d.alphas, cl: d.cl });
      else setConv({ counts: d.counts, cl: d.cl });
    };
    return () => w.terminate();
  }, []);

  useEffect(() => {
    const w = worker.current;
    if (!w) return;
    const id = window.setTimeout(() => {
      token.current += 1;
      const tk = token.current;
      w.postMessage({ kind: 'field', token: tk, points: geom.points, alphaDeg: alpha, panels: Number(panels), width: GRID.w, height: GRID.h, bounds: BOUNDS });
      w.postMessage({ kind: 'polar', token: tk, points: geom.points, panels: Number(panels), alphas: ALPHAS });
      if (geom.jk) w.postMessage({ kind: 'convergence', token: tk, points: geom.points, alphaRad: alpha * DEG, counts: COUNTS });
    }, 60);
    return () => window.clearTimeout(id);
  }, [geom, alpha, panels]);

  useEffect(() => {
    const cv = canvas.current;
    const el = box.current;
    if (!cv || !el || !field) return;
    const draw = () => {
      const W = el.clientWidth;
      const H = W * ((BOUNDS.y1 - BOUNDS.y0) / (BOUNDS.x1 - BOUNDS.x0));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      cv.style.height = `${H}px`;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const off = document.createElement('canvas');
      off.width = field.width;
      off.height = field.height;
      const octx = off.getContext('2d')!;
      const img = octx.createImageData(field.width, field.height);
      const data = view === 'speed' ? field.speed : field.cp;
      for (let i = 0; i < data.length; i++) {
        const v = data[i];
        if (Number.isNaN(v)) continue;
        const c = view === 'speed' ? viridis(v / 2) : pressureColor(v);
        img.data[4 * i] = c[0];
        img.data[4 * i + 1] = c[1];
        img.data[4 * i + 2] = c[2];
        img.data[4 * i + 3] = 255;
      }
      octx.putImageData(img, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, 0, 0, W, H);
      const px = (x: number) => ((x - BOUNDS.x0) / (BOUNDS.x1 - BOUNDS.x0)) * W;
      const py = (y: number) => ((BOUNDS.y1 - y) / (BOUNDS.y1 - BOUNDS.y0)) * H;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (const l of field.lines) {
        ctx.beginPath();
        l.forEach(([x, y], k) => (k ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y))));
        ctx.stroke();
      }
      ctx.beginPath();
      field.body.forEach(([x, y], k) => (k ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y))));
      ctx.closePath();
      ctx.fillStyle = colors.surface || '#111c29';
      ctx.fill();
      ctx.strokeStyle = colors.text || '#e8eef5';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, [field, view, colors]);

  const zeroLift = useMemo(() => {
    if (!polar) return null;
    for (let i = 0; i < polar.cl.length - 1; i++) {
      const a = polar.cl[i];
      const b = polar.cl[i + 1];
      if (a <= 0 && b > 0) return polar.alphas[i] + (-a / (b - a)) * (polar.alphas[i + 1] - polar.alphas[i]);
    }
    return null;
  }, [polar]);
  const slope = useMemo(() => {
    if (!polar) return null;
    const i0 = polar.alphas.indexOf(0);
    const i4 = polar.alphas.indexOf(4);
    return (polar.cl[i4] - polar.cl[i0]) / (4 * DEG);
  }, [polar]);
  const thin = geom.naca ? thinAirfoilZeroLift(geom.naca) / DEG : null;
  const sol = point.sol;
  const useAbsoluteError = exactCl !== null && Math.abs(exactCl) < 1e-3;
  const err = exactCl === null ? null : useAbsoluteError ? sol.cl - exactCl : (sol.cl - exactCl) / exactCl;

  return (
    <div className="lab-app">
      <div className="lab-panel lab-controls">
        <h2>Section and flow</h2>
        <Segmented
          label="Section"
          value={shape}
          onChange={(v) => setShape(v)}
          options={[
            { value: 'naca', label: 'NACA 4-digit' },
            { value: 'joukowski', label: 'Joukowski (exact)' },
          ]}
        />
        <Slider label="Angle of attack" value={alpha} min={-6} max={14} step={0.5} onChange={setAlpha} format={(v) => `${v.toFixed(1)}°`} />
        <Segmented
          label="Field"
          value={view}
          onChange={setView}
          options={[
            { value: 'speed', label: 'Speed' },
            { value: 'cp', label: 'Pressure' },
          ]}
        />
        <details className="lab-advanced">
          <summary>Geometry and resolution</summary>
          <div>
            {shape === 'naca' ? (
              <>
                <div>
                  <span className="lab-label">Presets</span>
                  <div className="lab-seg" role="group" aria-label="NACA presets">
                    {PRESETS.map((c) => {
                      const on = m === Number(c[0]) && (m === 0 || pp === Number(c[1])) && t === Number(c.slice(2));
                      return (
                        <button key={c} type="button" aria-pressed={on} onClick={() => { setM(Number(c[0])); setP(Number(c[1]) || 4); setT(Number(c.slice(2))); }}>
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <Slider label="Maximum camber" value={m} min={0} max={9} step={1} onChange={setM} format={(v) => `${v}% c`} />
                <Slider label="Camber position" value={pp} min={1} max={9} step={1} onChange={setP} format={(v) => `${v * 10}% c`} disabled={m === 0} />
                <Slider label="Thickness" value={t} min={6} max={24} step={1} onChange={setT} format={(v) => `${v}% c`} />
              </>
            ) : (
              <>
                <Slider label="Thickness offset of the circle" value={jt} min={0.04} max={0.16} step={0.01} onChange={setJt} format={(v) => v.toFixed(2)} />
                <Slider label="Camber offset of the circle" value={jc} min={0} max={0.14} step={0.01} onChange={setJc} format={(v) => v.toFixed(2)} />
              </>
            )}
            <Segmented
              label="Panels"
              value={panels}
              onChange={setPanels}
              options={['60', '90', '130', '200'].map((v) => ({ value: v, label: v }))}
            />
          </div>
        </details>
      </div>

      <div className="lab-panel">
        <h2>{geom.name} at {alpha.toFixed(1)}°</h2>
        <div className="lab-canvas airfoil-field" ref={box}>
          <canvas ref={canvas} role="img" aria-label={`${view === 'speed' ? 'Speed' : 'Pressure coefficient'} field around ${geom.name} at ${alpha} degrees, with streamlines`} />
        </div>
        <div className="lab-colorbar" role="img" aria-label={view === 'speed' ? 'Speed normalized by freestream, clipped at two' : 'Pressure coefficient, clipped from minus 2.4 to plus one'}>
          <span>{view === 'speed' ? '|V|/U∞ 0' : 'Cₚ −2.4'}</span>
          <span style={{ background: `linear-gradient(90deg, ${gradientStops(view === 'speed' ? viridis : diverging)})` }} />
          <span>{view === 'speed' ? '2+' : '+1'}</span>
        </div>
        <dl className="lab-readouts" style={{ marginTop: '1rem' }}>
          <Readout label={<>Lift coefficient C<sub>L</sub>, circulation</>} value={sol.cl.toFixed(4)} />
          <Readout label={<>C<sub>L</sub>, pressure integration</>} value={point.loads.cl.toFixed(4)} />
          <Readout label={<>Moment coefficient C<sub>m</sub>, quarter chord</>} value={point.loads.cm.toFixed(4)} />
          {exactCl !== null ? (
            <>
              <Readout label={<>C<sub>L</sub>, exact</>} value={exactCl.toFixed(4)} />
              <Readout label="Panel error" value={useAbsoluteError ? Math.abs(err ?? 0).toExponential(2) : `${(100 * (err ?? 0)).toFixed(2)}%`} note={useAbsoluteError ? `absolute error near zero lift · ${panels} panels` : `${panels} panels`} />
            </>
          ) : (
            <>
              <Readout label="Zero-lift angle" value={zeroLift !== null ? `${zeroLift.toFixed(2)}°` : '…'} note={thin !== null ? `thin-airfoil theory ${thin.toFixed(2)}°` : undefined} />
              <Readout label="Lift slope, 0° to 4°" value={slope !== null ? `${slope.toFixed(2)} /rad` : '…'} note="2π = 6.28 /rad for a flat plate" />
            </>
          )}
          <Readout label="Solve time" value={`${point.ms.toFixed(1)} ms`} note={field ? `field ${field.ms.toFixed(0)} ms` : undefined} />
        </dl>
        <div className="lab-grid-2" style={{ marginTop: '1.25rem' }}>
          <LineChart
            title={`Surface pressure coefficient on ${geom.name} at ${alpha} degrees`}
            colors={colors}
            invertY
            xLabel="x / c"
            yLabel="Cp (negative up)"
            xDomain={[0, 1]}
            series={[
              { label: 'upper surface', color: colors.accent, points: point.cp.upper.map((q) => [q.x, q.cp]) },
              { label: 'lower surface', color: colors.blue, points: point.cp.lower.map((q) => [q.x, q.cp]) },
            ]}
          />
          {polar ? (
            <LineChart
              title={`Inviscid lift curve of ${geom.name}`}
              colors={colors}
              xLabel="angle of attack (°)"
              yLabel="lift coefficient"
              series={[{ label: 'panel method, inviscid', color: colors.accent, points: polar.alphas.map((a, i) => [a, polar.cl[i]]), markers: true }]}
              point={{ x: alpha, y: sol.cl, color: colors.warm }}
            />
          ) : (
            <p className="lab-status">Computing the lift curve…</p>
          )}
        </div>
        {geom.jk && conv && exactCl !== null && (
          <div style={{ marginTop: '1.25rem' }}>
            <LineChart
              title={useAbsoluteError ? "Absolute lift error near zero lift" : "Relative lift error against the exact Joukowski solution as panels are refined"}
              colors={colors}
              logY
              xLabel="number of panels"
              yLabel={useAbsoluteError ? "|C_L error|" : "|C_L error| / |C_L|"}
              series={[{ label: 'panel method against the exact solution', color: colors['accent-2'], markers: true, points: conv.counts.map((n, i) => [n, Math.abs(conv.cl[i] - exactCl) / (useAbsoluteError ? 1 : Math.abs(exactCl))]) }]}
            />
          </div>
        )}
        <p className="lab-status" aria-live="polite">
          {geom.jk
            ? useAbsoluteError ? `Near zero lift, the absolute coefficient error is ${fmt(Math.abs(err ?? 0))} at ${panels} panels.` : `Exact circulation Γ = 4πa sin(α + β); the panel solution differs by ${fmt(100 * Math.abs(err ?? 0), 2)}% at ${panels} panels.`
            : `Inviscid and incompressible: no viscosity, so no drag, separation or stall appear at any angle.`}
        </p>
      </div>
    </div>
  );
}
