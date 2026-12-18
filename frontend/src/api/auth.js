import { http } from './client'

const data = (res) => res.data

export const getMe = () => http.get('/auth/me').then(data)
export const login = (email, password) => http.post('/auth/login', { email, password }).then(data)
export const register = ({ name, email, password }) => http.post('/auth/register', { name, email, password }).then(data)
export const loginWithGoogle = (credential) => http.post('/auth/google', { credential }).then(data)
export const logout = () => http.post('/auth/logout')
export const updateProfile = (name) => http.patch('/auth/me', { name }).then(data)
export const changePassword = (currentPassword, newPassword) =>
  http.post('/auth/password', { current_password: currentPassword, new_password: newPassword })
