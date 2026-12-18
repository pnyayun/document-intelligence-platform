import { useCallback, useSyncExternalStore } from 'react'

const STORAGE_KEY = 'theme'
const root = document.documentElement

// index.html applies the saved theme before first paint. The <html> class is the single
// source of truth, so every component using this hook stays in step.
function subscribe(onChange) {
  const observer = new MutationObserver(onChange)
  observer.observe(root, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

const isDark = () => root.classList.contains('dark')

export function useTheme() {
  const dark = useSyncExternalStore(subscribe, isDark)

  const setTheme = useCallback((next) => {
    root.classList.toggle('dark', next === 'dark')
    localStorage.setItem(STORAGE_KEY, next)
  }, [])

  const toggle = useCallback(() => setTheme(isDark() ? 'light' : 'dark'), [setTheme])

  return { dark, toggle, setTheme }
}
