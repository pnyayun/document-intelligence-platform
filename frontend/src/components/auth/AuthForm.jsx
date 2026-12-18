import { useCallback } from 'react'
import { getClientConfig } from '../../api/system'
import { useAuth } from '../../hooks/useAuth'
import { useResource } from '../../hooks/useResource'
import Notice from '../Notice'
import Spinner from '../Spinner'
import GoogleButton from './GoogleButton'

export function Field({ label, id, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} className="field h-11 w-full px-3.5 text-[14px]" {...props} />
    </div>
  )
}

export function SubmitButton({ busy, children }) {
  return (
    <button type="submit" disabled={busy} className="btn btn-primary h-11 w-full text-[14px]">
      {busy ? <Spinner label="" /> : children}
    </button>
  )
}

export function GoogleSection({ run, setError }) {
  const { signInWithGoogle } = useAuth()
  const config = useResource(getClientConfig)
  const onCredential = useCallback(
    (credential) => run(() => signInWithGoogle(credential), 'Google sign-in failed. Try again.'),
    [run, signInWithGoogle],
  )

  if (!config.data?.google_client_id) return null
  return (
    <>
      <div className="my-6 flex items-center gap-3 text-[12px] text-ink-faint">
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
      <GoogleButton clientId={config.data.google_client_id} onCredential={onCredential} onError={setError} />
    </>
  )
}

export function FormError({ error }) {
  return error ? <div className="mb-5"><Notice>{error}</Notice></div> : null
}
