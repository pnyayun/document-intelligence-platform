import { X } from 'lucide-react'

export default function Notice({ children, onDismiss }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded border border-danger/40 bg-danger-soft px-3 py-2 text-[13px] text-danger">
      <p className="flex-1">{children}</p>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="shrink-0 cursor-pointer opacity-70 hover:opacity-100">
          <X size={14} aria-hidden />
          <span className="sr-only">Dismiss</span>
        </button>
      )}
    </div>
  )
}
