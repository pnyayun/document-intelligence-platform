import { useState } from 'react'
import { Link } from 'react-router-dom'
import Spinner from '../Spinner'
import { fileExtension, formatDate } from '../../lib/format'

function DeleteControl({ filename, onDelete }) {
  const [state, setState] = useState('idle')

  if (state === 'deleting') return <Spinner />
  if (state === 'confirm') {
    return (
      <span className="inline-flex gap-1">
        <button
          type="button"
          className="btn btn-danger"
          onClick={async () => {
            setState('deleting')
            const ok = await onDelete()
            if (!ok) setState('idle')
          }}
        >
          Delete
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => setState('idle')}>
          Cancel
        </button>
      </span>
    )
  }
  return (
    <button type="button" className="btn btn-quiet" onClick={() => setState('confirm')} aria-label={`Delete ${filename}`}>
      Delete
    </button>
  )
}

export default function DocumentTable({ documents, onDelete }) {
  return (
    <div className="overflow-x-auto rounded border border-line">
      <table className="w-full text-left text-[13px]">
        <thead className="border-b border-line bg-panel text-[12px] text-ink-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">Name</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Pages</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Passages</th>
            <th scope="col" className="px-3 py-2 font-medium">Added</th>
            <th scope="col" className="px-3 py-2"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {documents.map((doc) => (
            <tr key={doc.id} className="hover:bg-panel/60">
              <td className="w-1/2 max-w-0 min-w-48 px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="w-10 shrink-0 rounded-sm border border-line px-1 text-center text-[10px] font-semibold text-ink-muted uppercase">
                    {fileExtension(doc.filename) || 'file'}
                  </span>
                  <span className="truncate font-medium text-ink" title={doc.filename}>{doc.filename}</span>
                </div>
              </td>
              <td className="px-3 py-2 text-right text-ink-muted tabular-nums">{doc.page_count ?? '–'}</td>
              <td className="px-3 py-2 text-right text-ink-muted tabular-nums">{doc.chunk_count ?? '–'}</td>
              <td className="px-3 py-2 whitespace-nowrap text-ink-muted">{formatDate(doc.uploaded_at)}</td>
              <td className="px-2 py-1.5">
                <div className="flex justify-end gap-1">
                  <Link to={`/?document=${doc.id}`} className="btn btn-secondary">Ask</Link>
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
