import { useState } from 'react'
import { Check, Folder, FolderOpen, Inbox, Layers, Pencil, Plus, Trash2, X } from 'lucide-react'

function NameForm({ initial = '', onSubmit, onCancel, label }) {
  const [name, setName] = useState(initial)
  const [error, setError] = useState(null)
  return (
    <form
      className="px-1 py-1"
      onSubmit={async (event) => {
        event.preventDefault()
        if (!name.trim()) return
        const problem = await onSubmit(name.trim())
        if (problem) setError(problem)
      }}
    >
      <div className="flex items-center gap-1">
        <input
          autoFocus
          aria-label={label}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => event.key === 'Escape' && onCancel()}
          className="field h-8 min-w-0 flex-1 text-[13px]"
          maxLength={80}
        />
        <button type="submit" className="icon-btn" title="Save"><Check size={14} aria-hidden /><span className="sr-only">Save</span></button>
        <button type="button" className="icon-btn" title="Cancel" onClick={onCancel}><X size={14} aria-hidden /><span className="sr-only">Cancel</span></button>
      </div>
      {error && <p className="mt-1 text-[12px] text-danger">{error}</p>}
    </form>
  )
}

function Item({ icon: Icon, label, count, active, onClick, children }) {
  return (
    <li className="group relative">
      <button
        type="button"
        onClick={onClick}
        aria-current={active ? 'true' : undefined}
        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] ${
          active ? 'bg-accent-soft font-semibold text-accent' : 'text-ink-muted hover:bg-panel hover:text-ink'
        }`}
      >
        <Icon size={15} aria-hidden className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <span className="text-[12px] tabular-nums opacity-80 group-hover:opacity-0">{count}</span>
      </button>
      {children}
    </li>
  )
}

/** Library filter: all documents, unfiled ones, or one collection. Collections can be created, renamed and deleted here. */
export default function CollectionList({ collections, counts, selected, onSelect, onCreate, onRename, onDelete }) {
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState(null)
  const [confirming, setConfirming] = useState(null)

  return (
    <nav aria-label="Collections">
      <ul className="space-y-0.5">
        <Item icon={Layers} label="All documents" count={counts.all} active={selected === 'all'} onClick={() => onSelect('all')} />
        <Item icon={Inbox} label="Unfiled" count={counts.none} active={selected === 'none'} onClick={() => onSelect('none')} />
      </ul>

      <div className="mt-5 mb-1 flex items-center justify-between px-2.5">
        <h2 className="text-[12px] font-semibold text-ink-faint">Collections</h2>
        <button type="button" className="icon-btn h-7 w-7" title="New collection" onClick={() => setCreating(true)}>
          <Plus size={14} aria-hidden /><span className="sr-only">New collection</span>
        </button>
      </div>

      <ul className="space-y-0.5">
        {collections.map((c) =>
          editing === c.id ? (
            <li key={c.id}>
              <NameForm
                label="Collection name"
                initial={c.name}
                onCancel={() => setEditing(null)}
                onSubmit={async (name) => {
                  const problem = await onRename(c.id, name)
                  if (!problem) setEditing(null)
                  return problem
                }}
              />
            </li>
          ) : confirming === c.id ? (
            <li key={c.id} className="rounded-lg border border-danger/30 bg-danger-soft px-2.5 py-2 text-[12px]">
              <p className="text-ink">Delete “{c.name}”? Its documents stay in your library, unfiled.</p>
              <div className="mt-2 flex gap-1">
                <button type="button" className="btn btn-sm btn-danger" onClick={() => onDelete(c.id).then(() => setConfirming(null))}>Delete</button>
                <button type="button" className="btn btn-sm btn-quiet" onClick={() => setConfirming(null)}>Cancel</button>
              </div>
            </li>
          ) : (
            <Item
              key={c.id}
              icon={selected === c.id ? FolderOpen : Folder}
              label={c.name}
              count={c.document_count}
              active={selected === c.id}
              onClick={() => onSelect(c.id)}
            >
              <span className="absolute top-1/2 right-1 hidden -translate-y-1/2 group-focus-within:flex group-hover:flex">
                <button type="button" className="icon-btn h-7 w-7" title="Rename" onClick={() => setEditing(c.id)}>
                  <Pencil size={13} aria-hidden /><span className="sr-only">Rename {c.name}</span>
                </button>
                <button type="button" className="icon-btn h-7 w-7" title="Delete" onClick={() => setConfirming(c.id)}>
                  <Trash2 size={13} aria-hidden /><span className="sr-only">Delete {c.name}</span>
                </button>
              </span>
            </Item>
          ),
        )}
        {creating && (
          <li>
            <NameForm
              label="New collection name"
              onCancel={() => setCreating(false)}
              onSubmit={async (name) => {
                const problem = await onCreate(name)
                if (!problem) setCreating(false)
                return problem
              }}
            />
          </li>
        )}
        {collections.length === 0 && !creating && (
          <li className="px-2.5 py-1 text-[12px] text-ink-faint">Group related documents, then chat with a whole collection at once.</li>
        )}
      </ul>
    </nav>
  )
}
