import { useState } from 'react'

export default function Composer({ onSubmit, disabled, placeholder }) {
  const [question, setQuestion] = useState('')
  const canSubmit = !disabled && question.trim().length > 0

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
    <form onSubmit={submit} className="flex items-end gap-2">
      <label htmlFor="question" className="sr-only">Question</label>
      <textarea
        id="question"
        rows={2}
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        maxLength={2000}
        className="field max-h-48 min-h-[44px] flex-1 resize-y px-3 py-2.5 text-[14px] leading-normal"
      />
      <button type="submit" disabled={!canSubmit} className="btn btn-primary h-[44px] px-4">
        Ask
      </button>
    </form>
  )
}
