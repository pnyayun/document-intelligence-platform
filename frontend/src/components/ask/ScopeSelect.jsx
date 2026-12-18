import { ChevronDown } from 'lucide-react'

export default function ScopeSelect({ documents, value, onChange }) {
  return (
    <div className="relative">
      <label htmlFor="scope" className="sr-only">Search in</label>
      <select
        id="scope"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="field h-8 max-w-64 cursor-pointer appearance-none truncate pr-8 pl-3 text-[13px]"
      >
        <option value="">All documents</option>
        {documents.map((doc) => (
          <option key={doc.id} value={doc.id}>
            {doc.filename}
          </option>
        ))}
      </select>
      <ChevronDown size={14} aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-faint" />
    </div>
  )
}
