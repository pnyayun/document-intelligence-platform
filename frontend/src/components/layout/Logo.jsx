import { APP_NAME } from '../../config'

export function LogoMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="var(--gold)" />
      <path d="M11 8h10.5v3.2h-6.7v4.1h5.9v3.2h-5.9V24H11z" fill="#0e2a22" />
    </svg>
  )
}

export default function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <span className="font-serif text-[21px] font-semibold tracking-tight">{APP_NAME}</span>
    </span>
  )
}
