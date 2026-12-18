import { Check, CircleAlert } from 'lucide-react'
import Spinner from '../Spinner'
import { formatBytes } from '../../lib/format'

function Status({ item }) {
  if (item.status === 'done') return <Check size={15} className="text-accent" aria-label="Uploaded" />
  if (item.status === 'error') return <CircleAlert size={15} className="text-danger" aria-label="Failed" />
  return <Spinner />
}

function detail(item) {
  if (item.status === 'error') return item.error
  if (item.status === 'queued') return 'Waiting'
  if (item.status === 'done') return 'Added to library'
  return item.progress < 1 ? `Uploading ${Math.round(item.progress * 100)}%` : 'Reading and indexing'
}

export default function UploadQueue({ items, onClear }) {
  if (items.length === 0) return null
  const finished = items.some((item) => item.status === 'done' || item.status === 'error')

  return (
    <section aria-label="Uploads" className="rounded border border-line">
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 px-3 py-2">
            <Status item={item} />
            <span className="min-w-0 flex-1 truncate font-medium">{item.name}</span>
            <span className={`text-[12px] ${item.status === 'error' ? 'text-danger' : 'text-ink-muted'}`}>
              {detail(item)}
            </span>
            <span className="w-14 text-right text-[12px] text-ink-faint">{formatBytes(item.size)}</span>
          </li>
        ))}
      </ul>
      {finished && (
        <div className="border-t border-line px-1 py-1">
          <button type="button" onClick={onClear} className="btn btn-quiet">
            Clear finished
          </button>
        </div>
      )}
    </section>
  )
}
