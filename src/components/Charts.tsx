"use client";
import { useState } from "react";

const W = 560, H = 240, M = { l: 52, r: 16, t: 20, b: 44 };
const INK = "#f4f2ea", MUTE = "#a1a1a1", GRID = "#282828", GOLD = "#d9bc75";

function ticks(min: number, max: number, n = 4): number[] {
  const step = (max - min) / n;
  return Array.from({ length: n + 1 }, (_, i) => min + i * step);
}

function Tooltip({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  return (
    <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-raised px-2.5 py-1.5 text-sm text-ivory shadow-lg"
      style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, marginTop: -8 }}>
      {children}
    </div>
  );
}

export interface LinePoint { x: number; y: number }

/** Linha única com mira e dica ao passar o cursor. */
export function LineChart({ points, xLabel, yLabel, formatX, formatY, title }: {
  points: LinePoint[]; xLabel: string; yLabel: string; title: string;
  formatX: (v: number) => string; formatY: (v: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  const sx = (v: number) => M.l + ((v - x0) / (x1 - x0 || 1)) * (W - M.l - M.r);
  const sy = (v: number) => H - M.b - ((v - y0) / (y1 - y0 || 1)) * (H - M.t - M.b);
  const path = points.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join("");
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const vx = x0 + (((e.clientX - r.left) / r.width) * W - M.l) / (W - M.l - M.r) * (x1 - x0);
    let best = 0;
    points.forEach((p, i) => { if (Math.abs(p.x - vx) < Math.abs(points[best].x - vx)) best = i; });
    setHover(best);
  };
  const h = hover === null ? null : points[hover];
  return (
    <figure className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-none" role="img" aria-label={title} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        {ticks(y0, y1).map((t) => (
          <g key={t}>
            <line x1={M.l} x2={W - M.r} y1={sy(t)} y2={sy(t)} stroke={GRID} />
            <text x={M.l - 8} y={sy(t) + 4} textAnchor="end" fontSize="15" fill={MUTE}>{formatY(t)}</text>
          </g>
        ))}
        {ticks(x0, x1).map((t) => <text key={t} x={sx(t)} y={H - M.b + 22} textAnchor="middle" fontSize="15" fill={MUTE}>{formatX(t)}</text>)}
        <text x={W - M.r} y={H - 2} textAnchor="end" fontSize="15" fill={MUTE}>{xLabel}</text>
        <text x={M.l} y={13} fontSize="15" fill={MUTE}>{yLabel}</text>
        <path d={path} fill="none" stroke={GOLD} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {h && (
          <>
            <line x1={sx(h.x)} x2={sx(h.x)} y1={M.t} y2={H - M.b} stroke={INK} strokeOpacity=".35" />
            <circle cx={sx(h.x)} cy={sy(h.y)} r="5" fill={GOLD} stroke="#141414" strokeWidth="2" />
          </>
        )}
      </svg>
      {h && <Tooltip x={sx(h.x)} y={sy(h.y)}>{formatX(h.x)}: {formatY(h.y)}</Tooltip>}
    </figure>
  );
}

export interface Bar { label: string; value: number; /** Valor de comparação, desenhado como um traço sobre a barra. */ mark?: number }

/** Barras finas com linha de referência (acaso) rotulada diretamente. */
export function BarChart({ bars, reference, referenceLabel, max, yLabel, format, title, valueName = "valor", markName }: {
  bars: Bar[]; reference?: number; referenceLabel?: string; max: number; yLabel: string; title: string; format: (v: number) => string;
  valueName?: string; markName?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const sy = (v: number) => H - M.b - (v / max) * (H - M.t - M.b);
  const band = (W - M.l - M.r) / bars.length;
  const bw = Math.min(28, band * 0.5);
  return (
    <figure className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={title} onPointerLeave={() => setHover(null)}>
        {ticks(0, max).map((t) => (
          <g key={t}>
            <line x1={M.l} x2={W - M.r} y1={sy(t)} y2={sy(t)} stroke={GRID} />
            <text x={M.l - 8} y={sy(t) + 4} textAnchor="end" fontSize="15" fill={MUTE}>{format(t)}</text>
          </g>
        ))}
        <text x={M.l} y={13} fontSize="15" fill={MUTE}>{yLabel}</text>
        {bars.map((b, i) => {
          const cx = M.l + band * (i + 0.5);
          const top = sy(b.value);
          const hgt = Math.max(1, H - M.b - top);
          const r = Math.min(4, hgt);
          return (
            <g key={b.label} onPointerEnter={() => setHover(i)}>
              <rect x={M.l + band * i} y={M.t} width={band} height={H - M.t - M.b} fill="transparent" />
              <path d={`M${cx - bw / 2},${H - M.b} V${top + r} Q${cx - bw / 2},${top} ${cx - bw / 2 + r},${top} H${cx + bw / 2 - r} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + r} V${H - M.b} Z`}
                fill={GOLD} fillOpacity={hover === null || hover === i ? 1 : 0.55} />
              {b.mark !== undefined && <line x1={cx - bw / 2 - 5} x2={cx + bw / 2 + 5} y1={sy(b.mark)} y2={sy(b.mark)} stroke={INK} strokeWidth="2" />}
              <text x={cx} y={H - M.b + 22} textAnchor="middle" fontSize="15" fill={MUTE}>{b.label}</text>
            </g>
          );
        })}
        {reference !== undefined && (
          <>
            <line x1={M.l} x2={W - M.r} y1={sy(reference)} y2={sy(reference)} stroke={INK} strokeDasharray="4 4" strokeOpacity=".8" />
            <text x={W - M.r} y={sy(reference) - 6} textAnchor="end" fontSize="15" fill={INK}>{referenceLabel}</text>
          </>
        )}
      </svg>
      {markName && (
        <figcaption className="mt-1 flex gap-5 text-sm text-mute">
          <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-gold" aria-hidden="true" />{valueName}</span>
          <span className="flex items-center gap-2"><span className="h-0.5 w-4 bg-ivory" aria-hidden="true" />{markName}</span>
        </figcaption>
      )}
      {hover !== null && (
        <Tooltip x={M.l + band * (hover + 0.5)} y={sy(Math.max(bars[hover].value, bars[hover].mark ?? 0))}>
          {bars[hover].label}: {markName ? `${valueName} ` : ""}{format(bars[hover].value)}
          {bars[hover].mark !== undefined && markName ? `, ${markName} ${format(bars[hover].mark!)}` : ""}
        </Tooltip>
      )}
    </figure>
  );
}
