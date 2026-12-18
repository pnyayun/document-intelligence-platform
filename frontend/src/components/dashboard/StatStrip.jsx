/** A row of headline figures in one panel, separated by rules. */
export default function StatStrip({ stats }) {
  return (
    <dl className="card grid grid-cols-2 divide-line lg:grid-cols-4 lg:divide-x [&>div:nth-child(-n+2)]:border-b [&>div:nth-child(-n+2)]:border-line lg:[&>div:nth-child(-n+2)]:border-b-0">
      {stats.map(({ label, value, detail }) => (
        <div key={label} className="px-5 py-5">
          <dt className="text-[13px] text-ink-muted">{label}</dt>
          <dd className="mt-1 font-serif text-[30px] leading-none font-semibold tracking-tight tabular-nums">{value}</dd>
          {detail && <dd className="mt-2 text-[12px] text-ink-faint">{detail}</dd>}
        </div>
      ))}
    </dl>
  )
}
