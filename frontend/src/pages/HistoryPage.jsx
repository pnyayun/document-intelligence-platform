import { useState } from 'react'
import { Link } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { listDocuments } from '../api/documents'
import { deleteQuery, listQueries } from '../api/queries'
import Notice from '../components/Notice'
import PageHeader from '../components/PageHeader'
import Spinner from '../components/Spinner'
import HistoryItem from '../components/history/HistoryItem'
import { useResource } from '../hooks/useResource'
import { dayLabel, groupBy, plural } from '../lib/format'

export default function HistoryPage() {
  const queries = useResource(listQueries)
  const documents = useResource(listDocuments)
  const [error, setError] = useState(null)

  const names = new Map((documents.data ?? []).map((doc) => [doc.id, doc.filename]))
  const list = queries.data ?? []

  const handleDelete = async (id) => {
    try {
      await deleteQuery(id)
      queries.setData((items) => items.filter((item) => item.id !== id))
      return true
    } catch (err) {
      setError(errorMessage(err, 'The question could not be deleted. Try again.'))
      return false
    }
  }

  return (
    <div>
      <PageHeader title="History" description={queries.data && plural(list.length, 'question')} />

      <div className="mx-auto max-w-5xl space-y-6 px-6 py-6">
        {error && <Notice onDismiss={() => setError(null)}>{error}</Notice>}
        {queries.loading && <Spinner label="Loading history" />}
        {queries.error && <Notice>{queries.error}</Notice>}

        {queries.data && list.length === 0 && (
          <div className="py-10">
            <p className="font-medium">No questions yet</p>
            <p className="mt-1 text-ink-muted">Questions you ask are saved here with their answers and sources.</p>
            <Link to="/" className="btn btn-primary mt-4">Ask a question</Link>
          </div>
        )}

        {groupBy(list, (query) => dayLabel(query.created_at)).map(([day, items]) => (
          <section key={day} aria-label={day}>
            <h2 className="mb-1.5 text-[12px] font-semibold text-ink-muted">{day}</h2>
            <ul className="divide-y divide-line rounded border border-line">
              {items.map((query) => (
                <HistoryItem
                  key={query.id}
                  query={query}
                  scopeName={query.document_id ? names.get(query.document_id) : 'All documents'}
                  onDelete={() => handleDelete(query.id)}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
