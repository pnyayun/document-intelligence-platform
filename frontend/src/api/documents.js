import { http } from './client'

const data = (res) => res.data

export const listDocuments = (params = {}) => http.get('/documents', { params }).then(data)
export const getDocument = (id) => http.get(`/documents/${id}`).then(data)
export const moveDocument = (id, collectionId) => http.patch(`/documents/${id}`, { collection_id: collectionId }).then(data)
export const deleteDocument = (id) => http.delete(`/documents/${id}`)

export const uploadDocument = (file, { collectionId, onProgress } = {}) => {
  const form = new FormData()
  form.append('file', file)
  if (collectionId) form.append('collection_id', collectionId)
  return http
    .post('/documents', form, {
      timeout: 600_000,
      onUploadProgress: (event) => event.total && onProgress?.(event.loaded / event.total),
    })
    .then(data)
}

export const listCollections = () => http.get('/collections').then(data)
export const createCollection = (name) => http.post('/collections', { name }).then(data)
export const renameCollection = (id, name) => http.patch(`/collections/${id}`, { name }).then(data)
export const deleteCollection = (id) => http.delete(`/collections/${id}`)
