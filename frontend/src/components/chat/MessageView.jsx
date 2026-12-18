import { useState } from 'react'
import { Check, Copy, ThumbsDown, ThumbsUp } from 'lucide-react'
import Avatar from '../Avatar'
import { LogoMark } from '../layout/Logo'
import Notice from '../Notice'
import Spinner from '../Spinner'
import AnswerText from './AnswerText'
import SourceList from './SourceList'
import { formatDuration, plural } from '../../lib/format'

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <button type="button" onClick={copy} className="icon-btn" title="Copy answer">
      {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
      <span className="sr-only">{copied ? 'Copied' : 'Copy answer'}</span>
    </button>
  )
}

function Rating({ value, onRate }) {
  const button = (target, Icon, label) => (
    <button
      type="button"
      aria-pressed={value === target}
      onClick={() => onRate(value === target ? 0 : target)}
      className={`icon-btn ${value === target ? 'bg-accent-soft text-accent' : ''}`}
      title={label}
    >
      <Icon size={15} aria-hidden />
      <span className="sr-only">{label}</span>
    </button>
  )
  return (
    <>
      {button(1, ThumbsUp, 'Helpful')}
      {button(-1, ThumbsDown, 'Not helpful')}
    </>
  )
}

export function UserMessage({ message, userName }) {
  return (
    <div className="flex justify-end gap-3">
      <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-sidebar px-4 py-3 text-[14px] leading-relaxed whitespace-pre-wrap text-sidebar-ink">
        {message.content}
      </div>
      <Avatar name={userName} size={30} className="hidden sm:inline-flex" />
    </div>
  )
}

export function AssistantMessage({ message, selected, activeSource, onCite, onSelect, onRate }) {
  const [showSources, setShowSources] = useState(false)
  const { content, sources = [], streaming, error } = message
  const waiting = streaming && !content

  return (
    <div className="flex gap-3">
      <span className="hidden sm:block"><LogoMark size={30} /></span>
      <div className={`min-w-0 flex-1 rounded-2xl border px-5 py-4 transition-colors ${selected ? 'border-gold/60 bg-surface shadow-card' : 'border-line bg-surface'}`}>
        {waiting && <Spinner label={sources.length ? 'Writing the answer' : 'Searching your documents'} />}
        {error && <Notice>{error}</Notice>}
        {content && (
          <div className={streaming ? 'stream-caret' : ''}>
            <AnswerText text={content} sourceCount={sources.length} activeSource={selected ? activeSource : null} onCite={onCite} />
          </div>
        )}

        {!streaming && !error && content && (
          <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-line pt-2 text-[12px] text-ink-faint">
            {sources.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onSelect()
                  setShowSources(!showSources)
                }}
                className="btn btn-quiet btn-sm -ml-2"
              >
                {plural(sources.length, 'source')}
              </button>
            )}
            {message.latency_ms && <span className="px-1">{formatDuration(message.latency_ms)}</span>}
            <span className="flex-1" />
            <CopyButton text={content} />
            {onRate && <Rating value={message.feedback} onRate={onRate} />}
          </div>
        )}

        {/* On narrow screens the sources open under the answer instead of in a side panel. */}
        {showSources && sources.length > 0 && (
          <div className="mt-3 xl:hidden">
            <SourceList sources={sources} activeSource={selected ? activeSource : null} onSelect={onCite} />
          </div>
        )}
      </div>
    </div>
  )
}
