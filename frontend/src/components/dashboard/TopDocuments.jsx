import { Link } from 'react-router-dom'
import { plural } from '../../lib/format'

export default function TopDocuments({ documents }) {
  if (documents.length === 0) {
    return <p className="text-ink-muted">Documents cited in your answers will be ranked here.</p>
  }
  const most = documents[0].citations
  return (
    <ol className="space-y-4">
      {documents.map((doc) => (
        <li key={doc.id}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <Link to={`/library/${doc.id}`} className="min-w-0 truncate font-medium text-ink hover:text-accent">
              {doc.filename}
            </Link>
            <span className="shrink-0 text-ink-faint tabular-nums">{plural(doc.citations, 'citation')}</span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-panel">
            <div className="h-full rounded-full bg-gold" style={{ width: `${(doc.citations / most) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  )
}
