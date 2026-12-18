import { useEffect, useRef } from 'react'

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client'
let scriptPromise

function loadGoogleScript() {
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.onload = resolve
    script.onerror = () => {
      scriptPromise = undefined
      reject(new Error('Google sign-in could not load.'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

/** Renders Google's own sign-in button and passes the ID token to `onCredential`. */
export default function GoogleButton({ clientId, onCredential, onError }) {
  const container = useRef(null)
  const callback = useRef(onCredential)

  useEffect(() => {
    callback.current = onCredential
  }, [onCredential])

  useEffect(() => {
    let cancelled = false
    loadGoogleScript()
      .then(() => {
        if (cancelled || !container.current) return
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => callback.current(response.credential),
        })
        window.google.accounts.id.renderButton(container.current, {
          theme: document.documentElement.classList.contains('dark') ? 'filled_black' : 'outline',
          size: 'large',
          width: container.current.offsetWidth,
          text: 'continue_with',
        })
      })
      .catch((error) => onError?.(error.message))
    return () => {
      cancelled = true
    }
  }, [clientId, onError])

  return <div ref={container} className="flex h-10 w-full justify-center" />
}
