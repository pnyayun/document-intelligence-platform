/**
 * Parses an answer into blocks (paragraphs and bullet lists) made of inline
 * tokens: plain text, **bold** text and citations like [2] or [1, 3].
 */

// Models differ in how they mark citations: [1], [1, 3], or full-width 【1】 / 【1†L3】.
const INLINE = /\*\*(.+?)\*\*|[[【]\s*(\d+(?:\s*,\s*\d+)*)\s*(?:†[^\]】]*)?[\]】]/g
const BULLET = /^\s*(?:[-*•]|\d+\.)\s+/

export function parseInline(text) {
  const tokens = []
  let last = 0
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) tokens.push({ type: 'text', value: text.slice(last, match.index) })
    if (match[1] !== undefined) {
      tokens.push({ type: 'bold', value: match[1] })
    } else {
      for (const n of match[2].split(',')) tokens.push({ type: 'cite', value: Number(n.trim()) })
    }
    last = match.index + match[0].length
  }
  if (last < text.length) tokens.push({ type: 'text', value: text.slice(last) })
  return tokens
}

export function parseAnswer(text = '') {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const lines = block.split('\n').filter((line) => line.trim())
      if (lines.every((line) => BULLET.test(line))) {
        return { type: 'list', items: lines.map((line) => parseInline(line.replace(BULLET, ''))) }
      }
      return { type: 'paragraph', lines: lines.map(parseInline) }
    })
}
