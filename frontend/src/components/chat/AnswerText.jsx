import { Fragment } from 'react'
import { parseAnswer } from '../../lib/answerText'

function Inline({ tokens, sourceCount, activeSource, onCite }) {
  return tokens.map((token, i) => {
    if (token.type === 'bold') return <strong key={i} className="font-semibold">{token.value}</strong>
    if (token.type === 'cite') {
      if (token.value < 1 || token.value > sourceCount) return <Fragment key={i}>[{token.value}]</Fragment>
      return (
        <button
          key={i}
          type="button"
          className="citation"
          aria-pressed={activeSource === token.value}
          aria-label={`Show source ${token.value}`}
          onClick={() => onCite(token.value)}
        >
          {token.value}
        </button>
      )
    }
    return <Fragment key={i}>{token.value}</Fragment>
  })
}

export default function AnswerText({ text, sourceCount, activeSource, onCite }) {
  const inline = (tokens) => (
    <Inline tokens={tokens} sourceCount={sourceCount} activeSource={activeSource} onCite={onCite} />
  )

  return (
    <div className="prose-answer">
      {parseAnswer(text ?? '').map((block, i) =>
        block.type === 'list' ? (
          <ul key={i}>
            {block.items.map((item, j) => (
              <li key={j}>{inline(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>
            {block.lines.map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(line)}
              </Fragment>
            ))}
          </p>
        ),
      )}
    </div>
  )
}
