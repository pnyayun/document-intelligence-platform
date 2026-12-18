import Notice from '../Notice'
import Spinner from '../Spinner'
import AnswerText from './AnswerText'
import { plural } from '../../lib/format'

export default function Exchange({ exchange, selected, activeSource, onCite, onSelect }) {
  const { question, scopeName, status, answer, sources, error } = exchange

  return (
    <article className={`border-l-2 pl-5 ${selected ? 'border-accent' : 'border-transparent'}`}>
      <h2 className="text-[15px] font-semibold">{question}</h2>
      <p className="mt-0.5 text-[12px] text-ink-faint">{scopeName || 'All documents'}</p>

      <div className="mt-3">
        {status === 'pending' && <Spinner label="Searching your documents" />}
        {status === 'error' && <Notice>{error}</Notice>}
        {status === 'done' && (
          <>
            <AnswerText
              text={answer}
              sourceCount={sources.length}
              activeSource={selected ? activeSource : null}
              onCite={onCite}
            />
            {!selected && sources.length > 0 && (
              <button type="button" onClick={onSelect} className="btn btn-quiet mt-2 -ml-3">
                Show {plural(sources.length, 'source')}
              </button>
            )}
          </>
        )}
      </div>
    </article>
  )
}
