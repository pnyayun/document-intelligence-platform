import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '../api/client'

/**
 * Loads data when `load` changes. `load` must be stable: define it at module
 * level or wrap it in useCallback, otherwise it refetches on every render.
 * `reload()` fetches again and keeps showing the current data meanwhile.
 */
export function useResource(load, fallbackError) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    load()
      .then((data) => active && setState({ data, error: null, loading: false }))
      .catch((error) => active && setState({ data: null, error: errorMessage(error, fallbackError), loading: false }))
    return () => {
      active = false
    }
  }, [load, fallbackError, version])

  const setData = useCallback(
    (update) => setState((prev) => ({ ...prev, data: typeof update === 'function' ? update(prev.data) : update })),
    [],
  )
  const reload = useCallback(() => setVersion((v) => v + 1), [])

  return { ...state, setData, reload }
}
