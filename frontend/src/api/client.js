import axios from 'axios'

export const http = axios.create({ baseURL: '/api', timeout: 60_000 })

export function errorMessage(error, fallback = 'Something went wrong. Try again.') {
  const response = error?.response
  if (response?.status === 413) return 'This file is larger than the upload limit.'
  if (response?.data?.error) return response.data.error
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. Try again.'
  if (!response) return "Can't reach the server. Check that the backend is running."
  return fallback
}
