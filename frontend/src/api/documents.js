import { http } from './client'

export const listDocuments = () => http.get('/documents').then((res) => res.data)

export const uploadDocument = (file, onProgress) => {
  const form = new FormData()
  form.append('file', file)
  return http
    .post('/documents', form, {
      timeout: 300_000,
      onUploadProgress: (event) => event.total && onProgress?.(event.loaded / event.total),
    })
    .then((res) => res.data)
}

export const deleteDocument = (id) => http.delete(`/documents/${id}`)
