import { useCallback, useState } from 'react'

const STORAGE_KEY = 'theme'

// index.html applies the saved theme before first paint; this hook reads it back.
export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))

  const toggle = useCallback(() => {
    setDark((current) => {
      const next = !current
      document.documentElement.classList.toggle('dark', next)
      localStorage.setItem(STORAGE_KEY, next ? 'dark' : 'light')
      return next
    })
  }, [])

  return { dark, toggle }
}
