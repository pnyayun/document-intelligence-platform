import { http } from './client'

const data = (res) => res.data

export const getDashboard = () => http.get('/dashboard').then(data)
export const getAdminOverview = () => http.get('/admin/overview').then(data)
export const updateUser = (id, changes) => http.patch(`/admin/users/${id}`, changes).then(data)
