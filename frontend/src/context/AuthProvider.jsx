import { useEffect, useMemo, useState } from 'react'
import * as authApi from '../api/auth'
import { setUnauthorizedHandler } from '../api/client'
import { AuthContext } from './authContext'

export default function AuthProvider({ children }) {
  // undefined while checking the session, null when signed out
  const [user, setUser] = useState(undefined)

  useEffect(() => {
    authApi.getMe().then(setUser).catch(() => setUser(null))
    setUnauthorizedHandler(() => setUser(null))
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading: user === undefined,
      signIn: async (email, password) => setUser(await authApi.login(email, password)),
      signUp: async (fields) => setUser(await authApi.register(fields)),
      signInWithGoogle: async (credential) => setUser(await authApi.loginWithGoogle(credential)),
      signOut: async () => {
        await authApi.logout().catch(() => {})
        setUser(null)
      },
      setUser,
    }),
    [user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
