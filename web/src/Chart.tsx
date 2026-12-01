// Hand-rolled SVG line chart: the mystery series, optionally one guess overlaid.
// Y is % change from the first day (never prices). Hover shows a crosshair + values.
import { useState, type PointerEvent } from 'react'
import { formatDate, formatPct } from './format'

interface Line {
  label: string
  values: number[]
}

interface Props {
  dates: string[]
  mystery: Line
  overlay?: Line
}

const W = 640
const H = 300
const PAD = { top: 16, right: 64, bottom: 28, left: 48 }
const plotW = W - PAD.left - PAD.right
const plotH = H - PAD.top - PAD.bottom

export function Chart({ dates, mystery, overlay }: Props) {
  const [hover, setHover] = useState<number | null>(null)
  const n = dates.length

  const all = [...mystery.values, ...(overlay?.values ?? []), 0]
  const [yMin, yMax] = padRange(Math.min(...all), Math.max(...all))
  const x = (i: number) => PAD.left + (i / (n - 1)) * plotW
  const y = (v: number) => PAD.top + ((yMax - v) / (yMax - yMin)) * plotH
  const path = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('')

  const yTicks = niceTicks(yMin, yMax, 5)
  const xTicks = monthTicks(dates)

  function onMove(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const svgX = ((e.clientX - rect.left) / rect.width) * W
    const i = Math.round(((svgX - PAD.left) / plotW) * (n - 1))
    setHover(Math.max(0, Math.min(n - 1, i)))
  }

  const lines = overlay ? [mystery, overlay] : [mystery]

  return (
    <figure className="chart">
      {overlay && (
        <figcaption className="legend">
          <span><i className="swatch s1" />{mystery.label}</span>
          <span><i className="swatch s2" />{overlay.label}</span>
        </figcaption>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Price change of the mystery stock from ${dates[0]} to ${dates[n - 1]}`}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {yTicks.map((t) => (
          <g key={t}>
            <line className={t === 0 ? 'zero' : 'grid'} x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
            <text className="tick" x={PAD.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">
              {formatPct(t, 0)}
            </text>
          </g>
        ))}
        {xTicks.map(({ i, label }) => (
          <text key={i} className="tick" x={x(i)} y={H - 8} textAnchor="middle">
            {label}
          </text>
        ))}

        {lines.map((line, k) => (
          <g key={line.label}>
            <path className={`line s${k + 1}`} d={path(line.values)} />
            <text className="direct-label" x={x(n - 1) + 8} y={y(line.values[n - 1])} dominantBaseline="middle">
              {formatPct(line.values[n - 1], 0)}
            </text>
          </g>
        ))}

        {hover !== null && (
          <g className="hover">
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} />
            {lines.map((line, k) => (
              <circle key={line.label} className={`dot s${k + 1}`} cx={x(hover)} cy={y(line.values[hover])} r={4} />
            ))}
          </g>
        )}
        {/* full-height transparent target so hover works anywhere, not just on the line */}
        <rect x={PAD.left} y={PAD.top} width={plotW} height={plotH} fill="transparent" />
      </svg>
      {hover !== null && (
        <div className="tooltip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <div className="tooltip-date">{formatDate(dates[hover])}</div>
          {lines.map((line, k) => (
            <div key={line.label}>
              <i className={`swatch s${k + 1}`} />
              {line.label} <b>{formatPct(line.values[hover], 1)}</b>
            </div>
          ))}
        </div>
      )}
    </figure>
  )
}

function padRange(lo: number, hi: number): [number, number] {
  const pad = (hi - lo) * 0.08 || 1
  return [lo - pad, hi + pad]
}

/** Round-number tick values (e.g. -50, 0, 50, 100) spanning [lo, hi]. */
function niceTicks(lo: number, hi: number, count: number): number[] {
  const raw = (hi - lo) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const ticks: number[] = []
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(Math.round(t * 100) / 100)
  return ticks
}

/** Label the first plotted day of each month; thin out so labels don't collide. */
function monthTicks(dates: string[]): { i: number; label: string }[] {
  const firsts: { i: number; label: string }[] = []
  dates.forEach((d, i) => {
    if (i === 0 || d.slice(0, 7) !== dates[i - 1].slice(0, 7)) {
      firsts.push({ i, label: new Date(d + 'T00:00').toLocaleString('en-US', { month: 'short' }) })
    }
  })
  const every = Math.ceil(firsts.length / 7)
  return firsts.filter((_, k) => k % every === 0)
}
