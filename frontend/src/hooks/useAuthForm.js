import { useCallback, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'

/** Shared submit and error handling for the sign-in and sign-up forms. */
export function useAuthForm() {
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const destination = location.state?.from?.pathname ?? '/'

  const run = useCallback(
    async (action, fallback) => {
      setBusy(true)
      setError(null)
      try {
        await action()
        navigate(destination, { replace: true })
      } catch (err) {
        setError(errorMessage(err, fallback))
        setBusy(false)
      }
    },
    [navigate, destination],
  )

  return { error, setError, busy, run }
}
