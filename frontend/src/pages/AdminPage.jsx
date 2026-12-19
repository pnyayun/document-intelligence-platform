import { useState } from 'react'
import { errorMessage } from '../api/client'
import { getAdminOverview, updateUser } from '../api/dashboard'
import Avatar from '../components/Avatar'
import Notice from '../components/Notice'
import PageHeader from '../components/PageHeader'
import Spinner from '../components/Spinner'
import BarChart from '../components/charts/BarChart'
import StatStrip from '../components/dashboard/StatStrip'
import { useAuth } from '../hooks/useAuth'
import { useResource } from '../hooks/useResource'
import { formatDate, plural, timeAgo } from '../lib/format'

function Panel({ title, children }) {
  return (
    <section className="card p-5">
      <h2 className="mb-4 text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function UserRow({ row, isSelf, onChange }) {
  const [busy, setBusy] = useState(false)
  const change = async (changes) => {
    setBusy(true)
    await onChange(row.id, changes)
    setBusy(false)
  }

  return (
    <tr className={row.is_active ? '' : 'opacity-60'}>
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Avatar name={row.name || row.email} size={30} />
          <div className="min-w-0">
            <p className="truncate font-medium">{row.name}{isSelf && <span className="ml-1.5 text-[12px] font-normal text-ink-faint">(you)</span>}</p>
            <p className="truncate text-[12px] text-ink-muted">{row.email}</p>
          </div>
        </div>
      </td>
      <td className="px-3 py-2.5">
        <label className="sr-only" htmlFor={`role-${row.id}`}>Role for {row.email}</label>
        <select
          id={`role-${row.id}`}
          value={row.role}
          disabled={isSelf || busy}
          onChange={(event) => change({ role: event.target.value })}
          className="cursor-pointer rounded-md border border-line bg-surface px-2 py-1 text-[13px] disabled:cursor-default disabled:opacity-70"
        >
          <option value="user">Member</option>
          <option value="admin">Admin</option>
        </select>
      </td>
      <td className="px-3 py-2.5 text-right tabular-nums">{row.documents}</td>
      <td className="px-3 py-2.5 text-right tabular-nums">{row.questions}</td>
      <td className="px-3 py-2.5 whitespace-nowrap text-ink-muted">{formatDate(row.created_at)}</td>
      <td className="px-3 py-2.5 whitespace-nowrap text-ink-muted">{row.last_seen_at ? timeAgo(row.last_seen_at) : 'Never'}</td>
      <td className="px-3 py-2.5">
        <label className="inline-flex cursor-pointer items-center gap-2 text-[13px]">
          <input
            type="checkbox"
            role="switch"
            checked={row.is_active}
            disabled={isSelf || busy}
            onChange={(event) => change({ is_active: event.target.checked })}
            className="peer sr-only"
          />
          <span className="relative h-5 w-9 rounded-full bg-line-strong transition-colors peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent peer-disabled:opacity-50 after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4" />
          <span className="text-ink-muted">{row.is_active ? 'Active' : 'Disabled'}</span>
        </label>
      </td>
    </tr>
  )
}

export default function AdminPage() {
  const { user } = useAuth()
  const overview = useResource(getAdminOverview, 'The admin overview could not be loaded.')
  const [error, setError] = useState(null)

  const handleChange = async (id, changes) => {
    try {
      const updated = await updateUser(id, changes)
      overview.setData((data) => ({
        ...data,
        users: data.users.map((row) => (row.id === id ? { ...row, ...updated } : row)),
      }))
    } catch (err) {
      setError(errorMessage(err, 'The user could not be updated.'))
    }
  }

  const data = overview.data

  return (
    <div>
      <PageHeader title="Admin" description="Everyone using this workspace, and how much they use it." />
      <div className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        {overview.loading && <Spinner label="Loading overview" />}
        {overview.error && <Notice>{overview.error}</Notice>}
        {error && <Notice onDismiss={() => setError(null)}>{error}</Notice>}

        {data && (
          <>
            <StatStrip
              stats={[
                { label: 'Users', value: data.totals.users, detail: `${data.totals.active_users_7d} active this week` },
                { label: 'Documents', value: data.totals.documents, detail: 'across all users' },
                { label: 'Questions, last 30 days', value: data.totals.questions_30d, detail: 'across all users' },
                {
                  label: 'Sign-ups, last 30 days',
                  value: data.daily.signups.reduce((sum, n) => sum + n, 0),
                  detail: plural(data.totals.users, 'account') + ' in total',
                },
              ]}
            />

            <div className="grid gap-6 lg:grid-cols-2">
              <Panel title="Questions per day">
                <BarChart
                  label="Questions asked per day over the last 30 days"
                  days={data.daily.days}
                  series={[{ key: 'questions', label: 'Questions', values: data.daily.questions, color: 'var(--chart-1)' }]}
                  height={200}
                />
              </Panel>
              <Panel title="Active users per day">
                <BarChart
                  label="Users active per day over the last 30 days"
                  days={data.daily.days}
                  series={[{ key: 'active', label: 'Active users', values: data.daily.active_users, color: 'var(--chart-2)' }]}
                  height={200}
                />
              </Panel>
            </div>

            <section className="card relative overflow-x-auto p-0">
              <h2 className="border-b border-line px-4 py-3 text-[15px] font-semibold">Users</h2>
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-line text-[12px] text-ink-muted">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium">User</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Role</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Documents</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Questions</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Joined</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Last seen</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.users.map((row) => (
                    <UserRow key={row.id} row={row} isSelf={row.id === user.id} onChange={handleChange} />
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}
      </div>
    </div>
  )
}
