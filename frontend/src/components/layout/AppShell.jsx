import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { FolderOpen, LayoutDashboard, LogOut, Menu, MessagesSquare, Moon, Settings, ShieldCheck, Sun, X } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useTheme } from '../../hooks/useTheme'
import Avatar from '../Avatar'
import Logo from './Logo'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/chat', label: 'Chat', icon: MessagesSquare },
  { to: '/library', label: 'Library', icon: FolderOpen },
]

const ADMIN_NAV = { to: '/admin', label: 'Admin', icon: ShieldCheck }

const linkClass = ({ isActive }) =>
  [
    'flex items-center gap-3 rounded-lg px-3 py-2 text-[14px] transition-colors',
    isActive
      ? 'bg-sidebar-raised font-medium text-sidebar-ink shadow-[inset_3px_0_0_var(--gold)]'
      : 'text-sidebar-muted hover:bg-sidebar-raised/60 hover:text-sidebar-ink',
  ].join(' ')

function UserMenu() {
  const { user, signOut } = useAuth()
  const { dark, toggle } = useTheme()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (event) => !ref.current?.contains(event.target) && setOpen(false)
    const escape = (event) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  const item = 'flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] text-ink hover:bg-panel'

  return (
    <div ref={ref} className="relative">
      {open && (
        <div role="menu" className="card absolute right-0 bottom-full left-0 mb-2 p-1.5">
          <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); navigate('/settings') }}>
            <Settings size={15} aria-hidden /> Account settings
          </button>
          <button role="menuitem" type="button" className={item} onClick={toggle}>
            {dark ? <Sun size={15} aria-hidden /> : <Moon size={15} aria-hidden />}
            {dark ? 'Light theme' : 'Dark theme'}
          </button>
          <div className="my-1 border-t border-line" />
          <button role="menuitem" type="button" className={item} onClick={signOut}>
            <LogOut size={15} aria-hidden /> Sign out
          </button>
        </div>
      )}
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left hover:bg-sidebar-raised/60"
      >
        <Avatar name={user.name} size={34} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-sidebar-ink">{user.name}</span>
          <span className="block truncate text-[12px] text-sidebar-muted">{user.email}</span>
        </span>
      </button>
    </div>
  )
}

export default function AppShell() {
  const { user } = useAuth()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const nav = user.role === 'admin' ? [...NAV, ADMIN_NAV] : NAV

  // Close the mobile menu after navigating.
  const [lastPath, setLastPath] = useState(location.pathname)
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname)
    setMobileOpen(false)
  }

  return (
    <div className="flex h-full">
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-sidebar px-3 py-5 transition-transform lg:static lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between px-2 text-sidebar-ink">
          <Logo />
          <button type="button" className="icon-btn text-sidebar-muted hover:bg-sidebar-raised lg:hidden" onClick={() => setMobileOpen(false)}>
            <X size={18} aria-hidden />
            <span className="sr-only">Close menu</span>
          </button>
        </div>

        <nav aria-label="Main" className="mt-8 flex flex-1 flex-col gap-1">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={linkClass}>
              <Icon size={18} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>

        <UserMenu />
      </aside>

      {mobileOpen && <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setMobileOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2.5 lg:hidden">
          <button type="button" className="icon-btn" onClick={() => setMobileOpen(true)}>
            <Menu size={18} aria-hidden />
            <span className="sr-only">Open menu</span>
          </button>
          <Logo />
        </header>
        <main className="relative min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
