import { NavLink } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { APP_NAME } from '../config'
import { useTheme } from '../hooks/useTheme'

const LINKS = [
  { to: '/', label: 'Ask', end: true },
  { to: '/library', label: 'Library' },
  { to: '/history', label: 'History' },
]

const linkClass = ({ isActive }) =>
  [
    'block rounded px-3 py-1.5 text-[14px] transition-colors',
    isActive ? 'bg-canvas font-medium text-ink shadow-[inset_2px_0_0_var(--accent)]' : 'text-ink-muted hover:text-ink',
  ].join(' ')

export default function Sidebar() {
  const { dark, toggle } = useTheme()

  return (
    <aside className="flex shrink-0 items-center gap-6 border-b border-line bg-panel px-4 py-2 md:w-52 md:flex-col md:items-stretch md:border-r md:border-b-0 md:px-3 md:py-5">
      <span className="font-serif text-[20px] font-semibold tracking-tight md:px-3">{APP_NAME}</span>

      <nav aria-label="Main" className="flex gap-1 md:mt-4 md:flex-1 md:flex-col">
        {LINKS.map(({ to, label, end }) => (
          <NavLink key={to} to={to} end={end} className={linkClass}>
            {label}
          </NavLink>
        ))}
      </nav>

      <button type="button" onClick={toggle} className="btn btn-quiet ml-auto md:ml-0 md:justify-start">
        {dark ? <Sun size={15} aria-hidden /> : <Moon size={15} aria-hidden />}
        <span className="hidden md:inline">{dark ? 'Light theme' : 'Dark theme'}</span>
        <span className="sr-only md:hidden">{dark ? 'Switch to light theme' : 'Switch to dark theme'}</span>
      </button>
    </aside>
  )
}
