import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { changePassword, updateProfile } from '../api/auth'
import { errorMessage } from '../api/client'
import Avatar from '../components/Avatar'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { formatDate } from '../lib/format'

function Section({ title, description, children }) {
  return (
    <section className="grid gap-4 border-b border-line py-8 last:border-0 md:grid-cols-[220px_1fr]">
      <div>
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {description && <p className="mt-1 text-[13px] text-ink-muted">{description}</p>}
      </div>
      <div className="max-w-md">{children}</div>
    </section>
  )
}

function Status({ state }) {
  if (!state) return null
  return (
    <p role="status" className={`text-[13px] ${state.ok ? 'text-accent' : 'text-danger'}`}>
      {state.message}
    </p>
  )
}

function ProfileForm({ user, onSaved }) {
  const [name, setName] = useState(user.name)
  const [saving, setSaving] = useState(false)
  const [state, setState] = useState(null)

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault()
        setSaving(true)
        try {
          onSaved(await updateProfile(name))
          setState({ ok: true, message: 'Profile saved.' })
        } catch (error) {
          setState({ ok: false, message: errorMessage(error, 'Your profile could not be saved.') })
        } finally {
          setSaving(false)
        }
      }}
    >
      <div className="flex items-center gap-3">
        <Avatar name={name || user.email} size={44} />
        <div className="text-[13px]">
          <p className="font-medium">{user.email}</p>
          <p className="text-ink-muted">
            {user.role === 'admin' ? 'Administrator' : 'Member'} since {formatDate(user.created_at)}
          </p>
        </div>
      </div>
      <div>
        <label htmlFor="name" className="label">Name</label>
        <input id="name" className="field w-full" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={saving || name.trim() === user.name}>
          {saving ? 'Saving…' : 'Save profile'}
        </button>
        <Status state={state} />
      </div>
    </form>
  )
}

function PasswordForm({ user, onSaved }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [saving, setSaving] = useState(false)
  const [state, setState] = useState(null)

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault()
        setSaving(true)
        try {
          await changePassword(current, next)
          setCurrent('')
          setNext('')
          onSaved({ ...user, has_password: true })
          setState({ ok: true, message: 'Password updated.' })
        } catch (error) {
          setState({ ok: false, message: errorMessage(error, 'Your password could not be changed.') })
        } finally {
          setSaving(false)
        }
      }}
    >
      {user.has_password && (
        <div>
          <label htmlFor="current-password" className="label">Current password</label>
          <input id="current-password" type="password" autoComplete="current-password" className="field w-full" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        </div>
      )}
      <div>
        <label htmlFor="new-password" className="label">New password</label>
        <input id="new-password" type="password" autoComplete="new-password" minLength={8} className="field w-full" value={next} onChange={(e) => setNext(e.target.value)} required />
        <p className="mt-1 text-[12px] text-ink-faint">At least 8 characters.</p>
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : user.has_password ? 'Change password' : 'Set password'}
        </button>
        <Status state={state} />
      </div>
    </form>
  )
}

function ThemeChoice() {
  const { dark, setTheme } = useTheme()
  const options = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
  ]
  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-3">
      {options.map(({ value, label, icon: Icon }) => {
        const active = (value === 'dark') === dark
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(value)}
            className={`flex cursor-pointer items-center gap-2.5 rounded-xl border-2 px-4 py-3 text-[14px] font-medium ${
              active ? 'border-accent bg-accent-soft text-accent' : 'border-line hover:border-line-strong'
            }`}
          >
            <Icon size={16} aria-hidden /> {label}
          </button>
        )
      })}
    </div>
  )
}

export default function SettingsPage() {
  const { user, setUser } = useAuth()

  return (
    <div>
      <PageHeader title="Account settings" description="Your profile, sign-in and appearance." />
      <div className="mx-auto max-w-4xl px-6">
        <Section title="Profile" description="How your name appears across Folio.">
          <ProfileForm user={user} onSaved={setUser} />
        </Section>
        <Section
          title="Password"
          description={
            user.has_google && !user.has_password
              ? 'You sign in with Google. Add a password to also sign in with your email.'
              : 'Use a password you don’t use anywhere else.'
          }
        >
          <PasswordForm user={user} onSaved={setUser} />
        </Section>
        <Section title="Appearance" description="Saved on this device.">
          <ThemeChoice />
        </Section>
      </div>
    </div>
  )
}
