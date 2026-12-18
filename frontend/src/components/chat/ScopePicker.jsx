import { ChevronDown, Library } from 'lucide-react'

/** Chooses what a new chat searches: everything, one collection or one document. */
export default function ScopePicker({ library, value, onChange, disabled }) {
  return (
    <div className="relative">
      <Library size={14} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint" />
      <label htmlFor="scope" className="sr-only">Search in</label>
      <select
        id="scope"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="field h-9 max-w-72 cursor-pointer appearance-none truncate pr-8 pl-8 text-[13px] disabled:cursor-default disabled:opacity-80"
      >
        <option value="">All documents</option>
        {library.collections.length > 0 && (
          <optgroup label="Collections">
            {library.collections.map((c) => (
              <option key={c.id} value={`collection:${c.id}`}>{c.name}</option>
            ))}
          </optgroup>
        )}
        {library.documents.length > 0 && (
          <optgroup label="Documents">
            {library.documents.map((d) => (
              <option key={d.id} value={`document:${d.id}`}>{d.filename}</option>
            ))}
          </optgroup>
        )}
      </select>
      <ChevronDown size={14} aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-faint" />
    </div>
  )
}
