import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, MessageSquare, Search } from 'lucide-react'
import { getDocument } from '../api/documents'
import Notice from '../components/Notice'
import Spinner from '../components/Spinner'
import { useResource } from '../hooks/useResource'
import { formatBytes, formatDate, groupBy, plural } from '../lib/format'

function Highlighted({ text, needle }) {
  if (!needle) return text
  const parts = text.split(new RegExp(`(${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'))
  return parts.map((part, i) => (i % 2 ? <mark key={i} className="rounded-sm bg-mark px-0.5 text-ink">{part}</mark> : part))
}

/** Reads a document passage by passage. `?chunk=<id>` scrolls to and highlights a cited passage. */
export default function DocumentPage() {
  const { documentId } = useParams()
  const [searchParams] = useSearchParams()
  const focusId = searchParams.get('chunk')
  const load = useCallback(() => getDocument(documentId), [documentId])
  const { data: doc, error, loading } = useResource(load, 'This document could not be opened.')
  const [query, setQuery] = useState('')
  const focusRef = useRef(null)

  useEffect(() => {
    if (doc && focusId) focusRef.current?.scrollIntoView({ block: 'center' })
  }, [doc, focusId])

  const needle = query.trim()
  const chunks = useMemo(() => doc?.chunks ?? [], [doc])
  const matches = needle ? chunks.filter((c) => c.text.toLowerCase().includes(needle.toLowerCase())).length : 0
  const pages = groupBy(chunks, (chunk) => chunk.page ?? 0)

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 px-6 py-3">
          <Link to="/library" className="icon-btn" title="Back to library">
            <ArrowLeft size={17} aria-hidden /><span className="sr-only">Back to library</span>
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[15px] font-semibold">{doc?.filename ?? 'Document'}</h1>
            {doc && (
              <p className="text-[12px] text-ink-muted">
                {doc.page_count ? `${plural(doc.page_count, 'page')}, ` : ''}
                {plural(chunks.length, 'passage')}, {formatBytes(doc.size_bytes)}, added {formatDate(doc.uploaded_at)}
              </p>
            )}
          </div>
          <div className="relative w-full sm:w-56">
            <Search size={14} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint" />
            <label htmlFor="doc-search" className="sr-only">Find in document</label>
            <input
              id="doc-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find in document"
              className="field w-full pl-9"
            />
          </div>
          <Link to={`/chat?document=${documentId}`} className="btn btn-primary">
            <MessageSquare size={15} aria-hidden /> Chat about this
          </Link>
        </div>
        {needle && (
          <p className="mx-auto max-w-4xl px-6 pb-2 text-[12px] text-ink-muted" aria-live="polite">
            {matches ? `Found in ${plural(matches, 'passage')}` : 'No matches'}
          </p>
        )}
      </header>

      <div className="mx-auto max-w-3xl px-6 py-8">
        {loading && <Spinner label="Opening document" />}
        {error && <Notice>{error}</Notice>}

        {pages.map(([page, items]) => (
          <section key={page} className="mb-8">
            {page > 0 && (
              <div className="mb-3 flex items-center gap-3 text-[12px] text-ink-faint">
                <span>Page {page}</span>
                <span className="h-px flex-1 bg-line" />
              </div>
            )}
            <div className="space-y-1">
              {items.map((chunk) => {
                const focused = chunk.id === focusId
                return (
                  <p
                    key={chunk.id}
                    id={`chunk-${chunk.id}`}
                    ref={focused ? focusRef : undefined}
                    className={`rounded-lg px-4 py-3 font-serif text-[16px] leading-[1.75] whitespace-pre-line ${
                      focused ? 'border-l-4 border-gold bg-gold-soft' : ''
                    }`}
                  >
                    {focused && <span className="mb-1 block font-sans text-[12px] font-semibold text-gold-ink">Cited passage</span>}
                    <Highlighted text={chunk.text} needle={needle} />
                  </p>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
