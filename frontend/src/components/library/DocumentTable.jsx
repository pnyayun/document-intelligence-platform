import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageSquare, Trash2 } from 'lucide-react'
import Spinner from '../Spinner'
import { fileExtension, formatBytes, formatDate } from '../../lib/format'

function DeleteControl({ filename, onDelete }) {
  const [state, setState] = useState('idle')

  if (state === 'deleting') return <Spinner />
  if (state === 'confirm') {
    return (
      <span className="inline-flex gap-1">
        <button
          type="button"
          className="btn btn-sm btn-danger"
          onClick={async () => {
            setState('deleting')
            const ok = await onDelete()
            if (!ok) setState('idle')
          }}
        >
          Delete
        </button>
        <button type="button" className="btn btn-sm btn-quiet" onClick={() => setState('idle')}>
          Cancel
        </button>
      </span>
    )
  }
  return (
    <button type="button" className="icon-btn" title="Delete" onClick={() => setState('confirm')}>
      <Trash2 size={15} aria-hidden />
      <span className="sr-only">Delete {filename}</span>
    </button>
  )
}

function FileBadge({ filename }) {
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-[10px] font-bold text-accent uppercase">
      {fileExtension(filename).slice(0, 4) || 'file'}
    </span>
  )
}

export default function DocumentTable({ documents, collections, onMove, onDelete }) {
  return (
    <div className="card relative overflow-x-auto p-0">
      <table className="w-full text-left text-[13px]">
        <thead className="border-b border-line text-[12px] text-ink-muted">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">Name</th>
            <th scope="col" className="px-3 py-2.5 font-medium">Collection</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">Pages</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">Size</th>
            <th scope="col" className="px-3 py-2.5 font-medium">Added</th>
            <th scope="col" className="px-3 py-2.5"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {documents.map((doc) => (
            <tr key={doc.id} className="hover:bg-panel/60">
              <td className="w-2/5 max-w-0 min-w-56 px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <FileBadge filename={doc.filename} />
                  <div className="min-w-0">
                    <Link to={`/library/${doc.id}`} className="block truncate font-medium text-ink hover:text-accent" title={doc.filename}>
                      {doc.filename}
                    </Link>
                    <span className="text-[12px] text-ink-faint">{doc.chunk_count ?? 0} passages</span>
                  </div>
                </div>
              </td>
              <td className="px-3 py-2.5">
                <label className="sr-only" htmlFor={`move-${doc.id}`}>Collection for {doc.filename}</label>
                <select
                  id={`move-${doc.id}`}
                  value={doc.collection_id ?? ''}
                  onChange={(event) => onMove(doc.id, event.target.value || null)}
                  className="max-w-40 cursor-pointer truncate rounded-md border border-transparent bg-transparent px-1.5 py-1 text-ink-muted hover:border-line focus:border-accent"
                >
                  <option value="">Unfiled</option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </td>
              <td className="px-3 py-2.5 text-right text-ink-muted tabular-nums">{doc.page_count ?? '–'}</td>
              <td className="px-3 py-2.5 text-right whitespace-nowrap text-ink-muted tabular-nums">{formatBytes(doc.size_bytes)}</td>
              <td className="px-3 py-2.5 whitespace-nowrap text-ink-muted">{formatDate(doc.uploaded_at)}</td>
              <td className="px-3 py-2">
                <div className="flex items-center justify-end gap-1">
                  <Link to={`/chat?document=${doc.id}`} className="btn btn-sm btn-secondary">
                    <MessageSquare size={13} aria-hidden /> Chat
                  </Link>
                  <DeleteControl filename={doc.filename} onDelete={() => onDelete(doc.id)} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
