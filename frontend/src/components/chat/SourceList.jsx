import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'

export default function SourceList({ sources, activeSource, onSelect }) {
  const refs = useRef(new Map())

  useEffect(() => {
    refs.current.get(activeSource)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [activeSource])

  return (
    <ol className="space-y-2">
      {sources.map((source, index) => {
        const number = source.number ?? index + 1
        const active = number === activeSource
        return (
          <li key={number} ref={(node) => refs.current.set(number, node)}>
            <div className={`rounded-xl border transition-colors ${active ? 'border-gold bg-surface shadow-card' : 'border-transparent hover:bg-surface/70'}`}>
              <button type="button" onClick={() => onSelect?.(number)} className="w-full cursor-pointer px-3.5 pt-3 pb-3 text-left">
                <span className="flex items-baseline gap-2 text-[12px]">
                  <span className={`inline-flex size-5 shrink-0 items-center justify-center rounded text-[11px] font-semibold ${active ? 'bg-gold text-[#0e2a22]' : 'bg-gold-soft text-gold-ink'}`}>
                    {number}
                  </span>
                  <span className="min-w-0 truncate font-medium text-ink">{source.document_name || 'Unknown document'}</span>
                  {source.page && <span className="shrink-0 text-ink-faint">p. {source.page}</span>}
                </span>
                <span className={`mt-2 block font-serif text-[14px] leading-[1.6] ${active ? 'text-ink' : 'line-clamp-3 text-ink-muted'}`}>
                  {active ? <mark className="bg-mark text-ink [box-decoration-break:clone]">{source.text}</mark> : source.text}
                </span>
              </button>
              {active && source.document_id && (
                <Link
                  to={`/library/${source.document_id}${source.chunk_id ? `?chunk=${source.chunk_id}` : ''}`}
                  className="flex items-center gap-1 border-t border-line px-3.5 py-2 text-[12px] font-medium text-accent hover:underline"
                >
                  Open in document <ArrowUpRight size={13} aria-hidden />
                </Link>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
