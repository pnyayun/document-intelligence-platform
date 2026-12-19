import { useId, useState } from 'react'
import { useElementWidth } from '../../hooks/useElementWidth'
import { formatShortDate } from '../../lib/format'

const MARGIN = { top: 8, right: 4, bottom: 24, left: 30 }
const GAP = 2 // surface gap between stacked segments

function niceMax(value) {
  if (value <= 4) return 4
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 2.5, 5, 10].find((n) => n * magnitude >= value / 4) * magnitude
  return Math.ceil(value / step) * step
}

// A bar whose data end (the top) is rounded and whose base sits square on the axis.
function topRoundedBar(x, y, width, height, radius) {
  const r = Math.min(radius, height, width / 2)
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`
}

function Legend({ series }) {
  return (
    <ul className="flex flex-wrap gap-4 text-[12px] text-ink-muted">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
          {s.label}
        </li>
      ))}
    </ul>
  )
}

/**
 * Daily bar chart. With two series the bars are stacked. `days` are ISO dates;
 * each series has `values` aligned with them.
 */
export default function BarChart({ days, series, height = 220, label }) {
  const [containerRef, width] = useElementWidth()
  const [hover, setHover] = useState(null)
  const tableId = useId()

  const totals = days.map((_, i) => series.reduce((sum, s) => sum + s.values[i], 0))
  const max = niceMax(Math.max(...totals, 0))
  const plotWidth = Math.max(width - MARGIN.left - MARGIN.right, 0)
  const plotHeight = height - MARGIN.top - MARGIN.bottom
  const band = days.length ? plotWidth / days.length : 0
  const barWidth = Math.max(Math.min(band * 0.62, 18), 2)
  const y = (value) => MARGIN.top + plotHeight - (value / max) * plotHeight
  const ticks = [0, max / 2, max]
  const labelEvery = Math.ceil(days.length / 6)

  return (
    <div>
      {series.length > 1 && (
        <div className="mb-3">
          <Legend series={series} />
        </div>
      )}
      <div ref={containerRef} className="relative" style={{ height }} onMouseLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={label} aria-describedby={tableId}>
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke="var(--line)" />
                <text x={MARGIN.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className="fill-ink-faint text-[11px]">
                  {tick}
                </text>
              </g>
            ))}

            {days.map((day, i) => {
              const x = MARGIN.left + i * band + (band - barWidth) / 2
              let base = 0
              const visible = series.filter((s) => s.values[i] > 0)
              return (
                <g key={day} opacity={hover === null || hover === i ? 1 : 0.45}>
                  {visible.map((s, j) => {
                    const top = y(base + s.values[i])
                    const bottom = y(base) - (j > 0 ? GAP : 0)
                    base += s.values[i]
                    const isTop = j === visible.length - 1
                    const barHeight = Math.max(bottom - top, 1)
                    return isTop ? (
                      <path key={s.key} d={topRoundedBar(x, top, barWidth, barHeight, 4)} fill={s.color} />
                    ) : (
                      <rect key={s.key} x={x} y={top} width={barWidth} height={barHeight} fill={s.color} />
                    )
                  })}
                  {i % labelEvery === 0 && (
                    <text x={x + barWidth / 2} y={height - 6} textAnchor="middle" className="fill-ink-faint text-[11px]">
                      {formatShortDate(day)}
                    </text>
                  )}
                  {/* Hit target taller and wider than the bar itself. */}
                  <rect
                    x={MARGIN.left + i * band}
                    y={MARGIN.top}
                    width={band}
                    height={plotHeight}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                  />
                </g>
              )
            })}
          </svg>
        )}

        {hover !== null && (
          <div
            className="card pointer-events-none absolute z-10 min-w-36 px-3 py-2 text-[12px]"
            style={{
              left: Math.min(MARGIN.left + hover * band + band / 2 + 10, width - 150),
              top: 4,
            }}
          >
            <p className="font-medium text-ink">{formatShortDate(days[hover])}</p>
            {series.map((s) => (
              <p key={s.key} className="mt-1 flex items-center gap-2 text-ink-muted">
                <span className="size-2 rounded-sm" style={{ background: s.color }} aria-hidden />
                <span className="flex-1">{s.label}</span>
                <span className="font-medium text-ink tabular-nums">{s.values[hover]}</span>
              </p>
            ))}
          </div>
        )}
      </div>

      <details className="mt-3 text-[12px] text-ink-muted">
        <summary className="cursor-pointer select-none hover:text-ink">View as table</summary>
        <div className="relative mt-2 max-h-56 overflow-y-auto">
          <table id={tableId} className="w-full text-left tabular-nums">
            <thead>
              <tr className="text-ink-faint">
                <th className="py-1 font-medium">Date</th>
                {series.map((s) => (
                  <th key={s.key} className="py-1 text-right font-medium">{s.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.map((day, i) => (
                <tr key={day} className="border-t border-line">
                  <td className="py-1">{formatShortDate(day)}</td>
                  {series.map((s) => (
                    <td key={s.key} className="py-1 text-right text-ink">{s.values[i]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
