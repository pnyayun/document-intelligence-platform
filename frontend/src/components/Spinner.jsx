import { LoaderCircle } from 'lucide-react'

export default function Spinner({ size = 14, label }) {
  return (
    <span className="inline-flex items-center gap-2 text-ink-muted">
      <LoaderCircle size={size} className="animate-spin" aria-hidden />
      {label && <span className="text-[13px]">{label}</span>}
    </span>
  )
}
