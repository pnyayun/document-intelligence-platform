import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import AnswerText from '../ask/AnswerText'
import SourceList from '../ask/SourceList'
import Spinner from '../Spinner'
import { formatTime } from '../../lib/format'

export default function HistoryItem({ query, scopeName, onDelete }) {
  const [open, setOpen] = useState(false)
  const [activeSource, setActiveSource] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const panelId = `history-${query.id}`

  const remove = async () => {
    setDeleting(true)
    if (!(await onDelete())) setDeleting(false)
  }

  return (
    <li className="group">
      <div className="flex items-center gap-2 pr-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-3 py-2.5 text-left hover:bg-panel/60"
        >
          <ChevronRight size={14} aria-hidden className={`shrink-0 text-ink-faint transition-transform ${open ? 'rotate-90' : ''}`} />
          <span className="min-w-0 flex-1 truncate font-medium">{query.question}</span>
          <span className="hidden max-w-48 truncate text-[12px] text-ink-faint sm:inline">{scopeName}</span>
          <span className="w-16 shrink-0 text-right text-[12px] text-ink-faint tabular-nums">{formatTime(query.created_at)}</span>
        </button>
        {deleting ? (
          <Spinner />
        ) : (
          <button
            type="button"
            onClick={remove}
            className="btn btn-quiet opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
          >
            Delete
          </button>
        )}
      </div>

      {open && (
        <div id={panelId} className="grid gap-6 border-t border-line bg-panel/40 px-9 py-5 lg:grid-cols-[1fr_320px]">
          <AnswerText
            text={query.answer}
            sourceCount={query.sources.length}
            activeSource={activeSource}
            onCite={setActiveSource}
          />
          {query.sources.length > 0 && (
            <div>
              <h3 className="px-3 text-[12px] font-semibold text-ink-muted">Sources</h3>
              <SourceList sources={query.sources} activeSource={activeSource} onSelect={setActiveSource} />
            </div>
          )}
        </div>
      )}
    </li>
  )
}
