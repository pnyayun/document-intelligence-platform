import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '../api/client'

/**
 * Loads data once on mount. `load` must be a stable function (defined at module
 * level), otherwise it refetches on every render.
 */
export function useResource(load, fallbackError) {
  const [state, setState] = useState({ data: null, error: null, loading: true })

  useEffect(() => {
    let active = true
    load()
      .then((data) => active && setState({ data, error: null, loading: false }))
      .catch((error) => active && setState({ data: null, error: errorMessage(error, fallbackError), loading: false }))
    return () => {
      active = false
    }
  }, [load, fallbackError])

  const setData = useCallback(
    (update) => setState((prev) => ({ ...prev, data: typeof update === 'function' ? update(prev.data) : update })),
    [],
  )

  return { ...state, setData }
}
