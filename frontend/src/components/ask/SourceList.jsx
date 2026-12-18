import { useEffect, useRef } from 'react'

// Older history entries stored a 100-character preview instead of the full passage.
const normalise = (source, index) => ({
  number: source.number ?? index + 1,
  documentName: source.document_name,
  page: source.page,
  text: source.text ?? source.text_preview ?? '',
})

export default function SourceList({ sources, activeSource, onSelect }) {
  const refs = useRef(new Map())

  useEffect(() => {
    refs.current.get(activeSource)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [activeSource])

  return (
    <ol className="space-y-px">
      {sources.map(normalise).map(({ number, documentName, page, text }) => {
        const active = number === activeSource
        return (
          <li key={number} ref={(node) => refs.current.set(number, node)}>
            <button
              type="button"
              onClick={() => onSelect?.(number)}
              className={`w-full cursor-pointer rounded px-3 py-3 text-left transition-colors ${active ? 'bg-canvas ring-1 ring-line-strong' : 'hover:bg-canvas/60'}`}
            >
              <span className="flex items-baseline gap-2 text-[12px]">
                <span className={`font-semibold ${active ? 'text-accent' : 'text-ink-muted'}`}>{number}</span>
                <span className="min-w-0 truncate font-medium text-ink">{documentName || 'Unknown document'}</span>
                {page && <span className="shrink-0 text-ink-faint">p. {page}</span>}
              </span>
              <span className={`mt-1.5 block font-serif text-[14px] leading-[1.6] ${active ? 'text-ink' : 'line-clamp-4 text-ink-muted'}`}>
                {active ? <mark className="bg-mark text-ink [box-decoration-break:clone]">{text}</mark> : text}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
