import { Link } from 'react-router-dom'
import { MessageSquarePlus, Upload } from 'lucide-react'
import { listConversations } from '../api/conversations'
import { getDashboard } from '../api/dashboard'
import Notice from '../components/Notice'
import PageHeader from '../components/PageHeader'
import Spinner from '../components/Spinner'
import BarChart from '../components/charts/BarChart'
import ActivityFeed from '../components/dashboard/ActivityFeed'
import StatStrip from '../components/dashboard/StatStrip'
import TopDocuments from '../components/dashboard/TopDocuments'
import { useAuth } from '../hooks/useAuth'
import { useResource } from '../hooks/useResource'
import { formatBytes, formatDuration, formatPercent, greeting, plural, timeAgo } from '../lib/format'

function Panel({ title, action, children, className = '' }) {
  return (
    <section className={`card p-5 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

const STEPS = [
  { title: 'Upload a document', body: 'PDFs, Word files, slides, spreadsheets or web pages.', to: '/library', cta: 'Open library' },
  { title: 'Ask a question', body: 'Write it the way you would ask a colleague.', to: '/chat', cta: 'Start a chat' },
  { title: 'Check the sources', body: 'Click any numbered reference to read the passage behind it.' },
]

function GettingStarted() {
  return (
    <section className="card overflow-hidden">
      <div className="bg-sidebar px-6 py-5 text-sidebar-ink">
        <h2 className="font-serif text-[20px] font-semibold">Set up your library in three steps</h2>
      </div>
      <ol className="grid gap-px bg-line md:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="bg-surface p-6">
            <span className="flex size-7 items-center justify-center rounded-full bg-gold-soft text-[13px] font-semibold text-gold-ink">
              {i + 1}
            </span>
            <h3 className="mt-3 font-semibold">{step.title}</h3>
            <p className="mt-1 text-[13px] text-ink-muted">{step.body}</p>
            {step.to && (
              <Link to={step.to} className="btn btn-secondary btn-sm mt-4">{step.cta}</Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

export default function DashboardPage() {
  const { user } = useAuth()
  const dashboard = useResource(getDashboard)
  const conversations = useResource(listConversations)
  const firstName = user.name.split(' ')[0]

  const header = (
    <PageHeader
      title={`${greeting()}, ${firstName}`}
      description="Your library at a glance."
      actions={
        <>
          <Link to="/library" className="btn btn-secondary"><Upload size={15} aria-hidden /> Upload</Link>
          <Link to="/chat" className="btn btn-primary"><MessageSquarePlus size={15} aria-hidden /> New chat</Link>
        </>
      }
    />
  )

  if (dashboard.loading) return <>{header}<div className="px-6 lg:px-10"><Spinner label="Loading your dashboard" /></div></>
  if (dashboard.error) return <>{header}<div className="px-6 lg:px-10"><Notice>{dashboard.error}</Notice></div></>

  const { totals, daily, top_documents: topDocuments, recent_activity: activity } = dashboard.data
  const recentChats = (conversations.data ?? []).slice(0, 5)

  return (
    <div className="pb-12">
      {header}
      <div className="space-y-6 px-6 lg:px-10">
        {totals.documents === 0 && <GettingStarted />}

        <StatStrip
          stats={[
            { label: 'Documents', value: totals.documents, detail: `${formatBytes(totals.storage_bytes)} stored` },
            { label: 'Questions, last 30 days', value: totals.questions_30d, detail: plural(totals.conversations, 'chat') },
            {
              label: 'Helpful answers',
              value: formatPercent(totals.helpful_rate),
              detail: totals.rated_answers ? `from ${plural(totals.rated_answers, 'rating')}` : 'Rate answers to track this',
            },
            { label: 'Average answer time', value: formatDuration(totals.avg_latency_ms), detail: 'search and writing' },
          ]}
        />

        <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Panel title="Activity, last 30 days">
            <BarChart
              label="Questions and uploads per day over the last 30 days"
              days={daily.days}
              series={[
                { key: 'questions', label: 'Questions', values: daily.questions, color: 'var(--chart-1)' },
                { key: 'uploads', label: 'Uploads', values: daily.uploads, color: 'var(--chart-2)' },
              ]}
            />
          </Panel>
          <Panel title="Most cited documents">
            <TopDocuments documents={topDocuments} />
          </Panel>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Panel
            title="Recent chats"
            action={<Link to="/chat" className="text-[13px] font-medium text-accent hover:underline">All chats</Link>}
          >
            {recentChats.length === 0 ? (
              <p className="text-ink-muted">Chats you start will appear here.</p>
            ) : (
              <ul className="-mx-2">
                {recentChats.map((chat) => (
                  <li key={chat.id}>
                    <Link to={`/chat/${chat.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-panel">
                      <span className="min-w-0 flex-1 truncate font-medium">{chat.title}</span>
                      <span className="shrink-0 text-[12px] text-ink-faint">{timeAgo(chat.updated_at)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Recent activity">
            <ActivityFeed events={activity} />
          </Panel>
        </div>
      </div>
    </div>
  )
}
