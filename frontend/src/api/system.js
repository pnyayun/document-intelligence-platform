import { http } from './client'

export const getClientConfig = () => http.get('/config').then((res) => res.data)
