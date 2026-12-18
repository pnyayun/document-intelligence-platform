const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || '?'

export default function Avatar({ name, size = 32, className = '' }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gold font-semibold text-[#0e2a22] ${className}`}
    >
      {initials(name)}
    </span>
  )
}
