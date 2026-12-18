import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { listDocuments } from '../api/documents'
import { askQuestion } from '../api/queries'
import PageHeader from '../components/PageHeader'
import Composer from '../components/ask/Composer'
import Exchange from '../components/ask/Exchange'
import ScopeSelect from '../components/ask/ScopeSelect'
import SourceList from '../components/ask/SourceList'
import { useResource } from '../hooks/useResource'

function Intro({ libraryEmpty }) {
  if (libraryEmpty) {
    return (
      <div className="pt-16">
        <h2 className="text-[17px] font-semibold">Your library is empty</h2>
        <p className="mt-1 max-w-md text-ink-muted">
          Add documents to the library first. Questions are answered only from what you upload.
        </p>
        <Link to="/library" className="btn btn-primary mt-4">Open library</Link>
      </div>
    )
  }
  return (
    <div className="pt-16">
      <h2 className="text-[17px] font-semibold">Ask a question about your documents</h2>
      <p className="mt-1 max-w-md text-ink-muted">
        Answers are written only from passages in your library. Each numbered reference opens the passage it
        came from, so you can check it.
      </p>
    </div>
  )
}

export default function AskPage() {
  const documents = useResource(listDocuments)
  const [searchParams, setSearchParams] = useSearchParams()
  const [exchanges, setExchanges] = useState([])
  const [selection, setSelection] = useState({ exchangeId: null, source: null })
  const bottomRef = useRef(null)

  const docs = documents.data ?? []
  const requestedScope = searchParams.get('document') ?? ''
  const scope = docs.some((doc) => doc.id === requestedScope) ? requestedScope : ''
  const pending = exchanges.some((exchange) => exchange.status === 'pending')

  const selected = exchanges.find((exchange) => exchange.id === selection.exchangeId)
  const sources = selected?.status === 'done' ? selected.sources : []

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [exchanges.length])

  const setScope = (id) => setSearchParams(id ? { document: id } : {}, { replace: true })

  const update = (id, changes) =>
    setExchanges((list) => list.map((exchange) => (exchange.id === id ? { ...exchange, ...changes } : exchange)))

  const ask = async (question) => {
    const id = crypto.randomUUID()
    const scopeName = docs.find((doc) => doc.id === scope)?.filename
    setExchanges((list) => [...list, { id, question, scopeName, status: 'pending', sources: [] }])
    setSelection({ exchangeId: id, source: null })
    try {
      const result = await askQuestion({ question, documentId: scope })
      update(id, { status: 'done', answer: result.answer, sources: result.sources })
    } catch (error) {
      update(id, { status: 'error', error: errorMessage(error, 'The question could not be answered. Try again.') })
    }
  }

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Ask"
        actions={docs.length > 0 && <ScopeSelect documents={docs} value={scope} onChange={setScope} />}
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto max-w-[680px] space-y-10 px-6 py-8">
              {documents.error && <p className="text-danger">{documents.error}</p>}
              {exchanges.length === 0 && !documents.loading && !documents.error && (
                <Intro libraryEmpty={docs.length === 0} />
              )}
              {exchanges.map((exchange) => (
                <Exchange
                  key={exchange.id}
                  exchange={exchange}
                  selected={exchange.id === selection.exchangeId}
                  activeSource={selection.source}
                  onCite={(source) => setSelection({ exchangeId: exchange.id, source })}
                  onSelect={() => setSelection({ exchangeId: exchange.id, source: null })}
                />
              ))}
              <div ref={bottomRef} />
            </div>
          </div>

          <div className="border-t border-line px-6 py-4">
            <div className="mx-auto max-w-[680px]">
              <Composer
                onSubmit={ask}
                disabled={pending || docs.length === 0}
                placeholder={docs.length === 0 ? 'Upload a document to start asking' : 'Ask a question'}
              />
              <p className="mt-1.5 text-[12px] text-ink-faint">Enter to send, Shift+Enter for a new line</p>
            </div>
          </div>
        </section>

        <aside
          aria-label="Sources"
          className="max-h-[40vh] shrink-0 overflow-y-auto border-t border-line bg-panel px-3 py-4 lg:max-h-none lg:w-[380px] lg:border-t-0 lg:border-l"
        >
          <h2 className="px-3 text-[13px] font-semibold">Sources</h2>
          {sources.length > 0 ? (
            <div className="mt-2">
              <SourceList
                sources={sources}
                activeSource={selection.source}
                onSelect={(source) => setSelection((current) => ({ ...current, source }))}
              />
            </div>
          ) : (
            <p className="mt-1 px-3 text-[13px] text-ink-muted">
              The passages behind an answer are listed here.
            </p>
          )}
        </aside>
      </div>
    </div>
  )
}
