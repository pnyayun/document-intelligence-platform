import { CSRF_COOKIE, CSRF_HEADER, http, readCookie } from './client'

const data = (res) => res.data

export const listConversations = () => http.get('/conversations').then(data)
export const getConversation = (id) => http.get(`/conversations/${id}`).then(data)
export const createConversation = ({ documentId, collectionId } = {}) =>
  http.post('/conversations', { document_id: documentId || null, collection_id: collectionId || null }).then(data)
export const renameConversation = (id, title) => http.patch(`/conversations/${id}`, { title }).then(data)
export const deleteConversation = (id) => http.delete(`/conversations/${id}`)
export const rateMessage = (conversationId, messageId, value) =>
  http.put(`/conversations/${conversationId}/messages/${messageId}/feedback`, { value }).then(data)

/**
 * Sends a question and calls `onEvent` for each server-sent event
 * ({type: 'sources' | 'token' | 'done' | 'error', ...}). Uses fetch because
 * EventSource can't POST.
 */
export async function streamMessage(conversationId, content, onEvent, signal) {
  const response = await fetch(`/api/conversations/${conversationId}/messages`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: readCookie(CSRF_COOKIE) ?? '' },
    body: JSON.stringify({ content }),
    signal,
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    onEvent({ type: 'error', message: body.error ?? 'The question could not be sent. Try again.' })
    return
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let boundary
    while ((boundary = buffer.indexOf('\n\n')) !== -1) {
      const frame = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)
      if (frame.startsWith('data: ')) onEvent(JSON.parse(frame.slice(6)))
    }
  }
}
