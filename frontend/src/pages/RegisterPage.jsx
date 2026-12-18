import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/auth/AuthLayout'
import { Field, FormError, GoogleSection, SubmitButton } from '../components/auth/AuthForm'
import { useAuthForm } from '../hooks/useAuthForm'
import { useAuth } from '../hooks/useAuth'

export default function RegisterPage() {
  const { signUp } = useAuth()
  const { error, setError, busy, run } = useAuthForm()
  const [fields, setFields] = useState({ name: '', email: '', password: '' })
  const set = (key) => (event) => setFields((current) => ({ ...current, [key]: event.target.value }))

  const submit = (event) => {
    event.preventDefault()
    run(() => signUp(fields), 'Your account could not be created. Try again.')
  }

  return (
    <AuthLayout title="Create your account" subtitle="Your documents and chats stay private to you.">
      <FormError error={error} />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name" id="name" autoComplete="name" required value={fields.name} onChange={set('name')} />
        <Field label="Email" id="email" type="email" autoComplete="email" required value={fields.email} onChange={set('email')} />
        <div>
          <Field
            label="Password"
            id="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={fields.password}
            onChange={set('password')}
          />
          <p className="mt-1.5 text-[12px] text-ink-faint">At least 8 characters.</p>
        </div>
        <SubmitButton busy={busy}>Create account</SubmitButton>
      </form>
      <GoogleSection run={run} setError={setError} />
      <p className="mt-8 text-center text-[13px] text-ink-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-accent hover:underline">Sign in</Link>
      </p>
    </AuthLayout>
  )
}
