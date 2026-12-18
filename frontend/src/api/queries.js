import { http } from './client'

export const askQuestion = ({ question, documentId }) =>
  http
    .post('/queries', { question, document_id: documentId || null }, { timeout: 120_000 })
    .then((res) => res.data)

export const listQueries = () => http.get('/queries').then((res) => res.data)

export const deleteQuery = (id) => http.delete(`/queries/${id}`)
