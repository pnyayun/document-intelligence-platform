/** Downloads a conversation as a Markdown file, with each answer's sources listed under it. */
export function exportChatAsMarkdown(chat) {
  const lines = [`# ${chat.title}`, '']
  for (const message of chat.messages) {
    if (message.role === 'user') {
      lines.push(`**Question:** ${message.content}`, '')
      continue
    }
    lines.push(message.content, '')
    if (message.sources?.length) {
      lines.push('Sources:')
      for (const source of message.sources) {
        const page = source.page ? `, page ${source.page}` : ''
        lines.push(`${source.number}. ${source.document_name}${page}: "${source.text.replace(/\s+/g, ' ').slice(0, 200)}…"`)
      }
      lines.push('')
    }
    lines.push('---', '')
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), {
    href: url,
    download: `${chat.title.replace(/[^\w\- ]+/g, '').trim() || 'chat'}.md`,
  })
  link.click()
  URL.revokeObjectURL(url)
}
