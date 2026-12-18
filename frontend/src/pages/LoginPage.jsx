import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/auth/AuthLayout'
import { Field, FormError, GoogleSection, SubmitButton } from '../components/auth/AuthForm'
import { useAuthForm } from '../hooks/useAuthForm'
import { useAuth } from '../hooks/useAuth'

export default function LoginPage() {
  const { signIn } = useAuth()
  const { error, setError, busy, run } = useAuthForm()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const submit = (event) => {
    event.preventDefault()
    run(() => signIn(email, password), 'Sign-in failed. Try again.')
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your library.">
      <FormError error={error} />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <SubmitButton busy={busy}>Sign in</SubmitButton>
      </form>
      <GoogleSection run={run} setError={setError} />
      <p className="mt-8 text-center text-[13px] text-ink-muted">
        New to Folio?{' '}
        <Link to="/register" className="font-medium text-accent hover:underline">Create an account</Link>
      </p>
    </AuthLayout>
  )
}
