import axios from 'axios'

export const CSRF_COOKIE = 'csrf_token'
export const CSRF_HEADER = 'X-CSRF-Token'

// The session lives in an HttpOnly cookie; axios echoes the CSRF cookie on
// same-origin requests so the server can reject cross-site form posts.
export const http = axios.create({
  baseURL: '/api',
  timeout: 60_000,
  withCredentials: true,
  xsrfCookieName: CSRF_COOKIE,
  xsrfHeaderName: CSRF_HEADER,
})

let onUnauthorized = () => {}
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler
}

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url ?? ''
    if (error.response?.status === 401 && !url.startsWith('/auth/')) onUnauthorized()
    return Promise.reject(error)
  },
)

export function readCookie(name) {
  return document.cookie
    .split('; ')
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1)
}

export function errorMessage(error, fallback = 'Something went wrong. Try again.') {
  const response = error?.response
  if (response?.status === 413) return 'This file is larger than the upload limit.'
  if (response?.data?.error) return response.data.error
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. Try again.'
  if (!response) return "Can't reach the server. Check that the backend is running."
  return fallback
}
