// A chat searches all documents, one collection or one document; a <select> value encodes which.

export const scopeValue = ({ documentId, collectionId }) =>
  documentId ? `document:${documentId}` : collectionId ? `collection:${collectionId}` : ''

export const parseScope = (value) => {
  const [kind, id] = (value || '').split(':')
  return { documentId: kind === 'document' ? id : null, collectionId: kind === 'collection' ? id : null }
}

export function scopeLabel(chat, library) {
  if (chat.document_id) return library?.documents.find((d) => d.id === chat.document_id)?.filename ?? 'One document'
  if (chat.collection_id) return library?.collections.find((c) => c.id === chat.collection_id)?.name ?? 'One collection'
  return 'All documents'
}
