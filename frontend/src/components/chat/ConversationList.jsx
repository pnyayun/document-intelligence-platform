import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { groupBy } from '../../lib/format'

function bucket(iso) {
  const days = (Date.now() - new Date(iso).getTime()) / 86_400_000
  if (days < 1) return 'Today'
  if (days < 7) return 'Previous 7 days'
  if (days < 30) return 'Previous 30 days'
  return 'Older'
}

function Row({ chat, onRename, onDelete }) {
  const [mode, setMode] = useState('view')
  const [title, setTitle] = useState(chat.title)

  if (mode === 'edit') {
    const save = () => {
      if (title.trim() && title.trim() !== chat.title) onRename(chat.id, title.trim())
      setMode('view')
    }
    return (
      <form className="flex items-center gap-1 px-1 py-1" onSubmit={(e) => { e.preventDefault(); save() }}>
        <label className="sr-only" htmlFor={`title-${chat.id}`}>Chat title</label>
        <input
          id={`title-${chat.id}`}
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setMode('view')}
          className="field h-8 min-w-0 flex-1 px-2 text-[13px]"
        />
        <button type="submit" className="icon-btn"><Check size={15} aria-hidden /><span className="sr-only">Save</span></button>
      </form>
    )
  }

  if (mode === 'confirm') {
    return (
      <div className="flex items-center gap-1 rounded-lg bg-danger-soft px-2 py-1.5 text-[13px]">
        <span className="flex-1 truncate text-danger">Delete this chat?</span>
        <button type="button" className="btn btn-danger btn-sm h-7" onClick={() => onDelete(chat.id)}>Delete</button>
        <button type="button" className="icon-btn size-7" onClick={() => setMode('view')}><X size={14} aria-hidden /><span className="sr-only">Cancel</span></button>
      </div>
    )
  }

  return (
    <div className="group relative">
      <NavLink
        to={`/chat/${chat.id}`}
        className={({ isActive }) =>
          `block truncate rounded-lg py-2 pr-16 pl-3 text-[13px] ${isActive ? 'bg-accent-soft font-medium text-ink' : 'text-ink-muted hover:bg-panel hover:text-ink'}`
        }
      >
        {chat.title}
      </NavLink>
      <div className="absolute top-1/2 right-1 flex -translate-y-1/2 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
        <button type="button" className="icon-btn size-7" onClick={() => setMode('edit')}>
          <Pencil size={13} aria-hidden /><span className="sr-only">Rename</span>
        </button>
        <button type="button" className="icon-btn size-7 hover:text-danger" onClick={() => setMode('confirm')}>
          <Trash2 size={13} aria-hidden /><span className="sr-only">Delete</span>
        </button>
      </div>
    </div>
  )
}

export default function ConversationList({ conversations, onNew, onRename, onDelete }) {
  return (
    <div className="flex h-full flex-col">
      <div className="p-3">
        <button type="button" onClick={onNew} className="btn btn-primary w-full">
          <Plus size={16} aria-hidden /> New chat
        </button>
      </div>
      <nav aria-label="Chats" className="relative flex-1 overflow-y-auto px-3 pb-4">
        {conversations.length === 0 && <p className="px-3 py-2 text-[13px] text-ink-faint">No chats yet.</p>}
        {groupBy(conversations, (chat) => bucket(chat.updated_at)).map(([label, chats]) => (
          <section key={label} className="mt-3">
            <h3 className="px-3 pb-1 text-[12px] font-medium text-ink-faint">{label}</h3>
            <ul className="space-y-0.5">
              {chats.map((chat) => (
                <li key={chat.id}>
                  <Row chat={chat} onRename={onRename} onDelete={onDelete} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
    </div>
  )
}
