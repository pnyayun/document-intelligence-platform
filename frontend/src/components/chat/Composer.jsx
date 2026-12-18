import { useState } from 'react'
import { ArrowUp, Square } from 'lucide-react'

export default function Composer({ onSubmit, onStop, streaming, disabled, placeholder }) {
  const [question, setQuestion] = useState('')
  const canSubmit = !disabled && !streaming && question.trim().length > 0

  const submit = (event) => {
    event.preventDefault()
    if (!canSubmit) return
    onSubmit(question.trim())
    setQuestion('')
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
  }

  return (
    <form
      onSubmit={submit}
      className="flex items-end gap-2 rounded-2xl border border-line-strong bg-surface p-2 shadow-card focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/15"
    >
      <label htmlFor="question" className="sr-only">Question</label>
      <textarea
        id="question"
        rows={1}
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        maxLength={2000}
        className="field-sizing-content max-h-48 min-h-10 flex-1 resize-none bg-transparent px-2.5 py-2 text-[14px] leading-normal text-ink placeholder:text-ink-faint focus:outline-none"
      />
      {streaming ? (
        <button type="button" onClick={onStop} className="btn btn-secondary size-10 shrink-0 rounded-xl p-0" title="Stop">
          <Square size={14} aria-hidden fill="currentColor" />
          <span className="sr-only">Stop answering</span>
        </button>
      ) : (
        <button type="submit" disabled={!canSubmit} className="btn btn-primary size-10 shrink-0 rounded-xl p-0" title="Send">
          <ArrowUp size={18} aria-hidden />
          <span className="sr-only">Send</span>
        </button>
      )}
    </form>
  )
}
