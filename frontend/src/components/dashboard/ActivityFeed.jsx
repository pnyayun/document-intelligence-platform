import { FileMinus2, FilePlus2, FolderPlus, LogIn, MessageSquareText, ThumbsDown, ThumbsUp, UserPlus } from 'lucide-react'
import { timeAgo } from '../../lib/format'

function describe(event) {
  const { type, detail } = event
  switch (type) {
    case 'document_uploaded':
      return { icon: FilePlus2, text: <>Uploaded <b className="font-medium text-ink">{detail.filename}</b></> }
    case 'document_deleted':
      return { icon: FileMinus2, text: <>Deleted <b className="font-medium text-ink">{detail.filename}</b></> }
    case 'collection_created':
      return { icon: FolderPlus, text: <>Created the collection <b className="font-medium text-ink">{detail.name}</b></> }
    case 'question_asked':
      return { icon: MessageSquareText, text: <>Asked a question, answered from {detail.sources} passages</> }
    case 'answer_rated':
      return detail.value > 0
        ? { icon: ThumbsUp, text: 'Marked an answer as helpful' }
        : { icon: ThumbsDown, text: 'Marked an answer as not helpful' }
    case 'signed_in':
      return { icon: LogIn, text: detail.method === 'google' ? 'Signed in with Google' : 'Signed in' }
    case 'account_created':
      return { icon: UserPlus, text: 'Created your account' }
    default:
      return { icon: MessageSquareText, text: type }
  }
}

export default function ActivityFeed({ events }) {
  if (events.length === 0) return <p className="text-ink-muted">Nothing yet.</p>
  return (
    <ol className="space-y-4">
      {events.map((event) => {
        const { icon: Icon, text } = describe(event)
        return (
          <li key={event.id} className="flex gap-3">
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-panel text-ink-muted">
              <Icon size={14} aria-hidden />
            </span>
            <div className="min-w-0 text-[13px] leading-snug">
              <p className="text-ink-muted">{text}</p>
              <p className="mt-0.5 text-[12px] text-ink-faint">{timeAgo(event.created_at)}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
