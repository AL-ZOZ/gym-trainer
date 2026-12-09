import type { ReactNode } from 'react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>
}

export function Pill({ children, tone }: { children: ReactNode; tone?: 'accent' | 'warn' }) {
  return <span className={`pill ${tone ?? ''}`}>{children}</span>
}

export function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="stat">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  )
}

export function Field({
  label,
  hint,
  error,
  group,
  children,
}: {
  label: string
  hint?: string
  error?: string
  group?: boolean
  children: ReactNode
}) {
  const body = (
    <>
      <span className="field-label">{label}</span>
      {children}
      {hint && !error ? <span className="field-hint">{hint}</span> : null}
      {error ? <span className="field-error">{error}</span> : null}
    </>
  )
  if (group) {
    return (
      <div className="field" role="group" aria-label={label}>
        {body}
      </div>
    )
  }
  return <label className="field">{body}</label>
}

export function NumberInput({
  value,
  onChange,
  invalid,
  placeholder,
}: {
  value: number | null
  onChange: (v: number | null) => void
  invalid?: boolean
  placeholder?: string
}) {
  return (
    <input
      className={`input ${invalid ? 'invalid' : ''}`}
      type="number"
      inputMode="numeric"
      placeholder={placeholder}
      value={value === null ? '' : String(value)}
      onChange={(e) => {
        const raw = e.target.value
        onChange(raw === '' ? null : Number(raw))
      }}
    />
  )
}

export function TextArea({
  value,
  onChange,
  placeholder,
  hint,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  hint?: string
}) {
  return (
    <>
      <textarea
        className="input"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint ? <span className="field-hint">{hint}</span> : null}
    </>
  )
}

export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button type="button" className="chip" aria-pressed={active} onClick={onClick}>
      {children}
    </button>
  )
}

export function KV({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="kv">
      <span className="k">{k}</span>
      <span className="v">{v}</span>
    </div>
  )
}

export function Icon({ name }: { name: 'home' | 'library' | 'body' | 'profile' }) {
  if (name === 'home') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5.5 9.5V21h13V9.5" />
      </svg>
    )
  }
  if (name === 'library') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 6h13M8 12h13M8 18h13" />
        <path d="M3 6h.01M3 12h.01M3 18h.01" />
      </svg>
    )
  }
  if (name === 'body') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="4.6" r="2.4" />
        <path d="M12 7.4v6.2" />
        <path d="M7 10.4c1.6 1 3.2 1.4 5 1.4s3.4-.4 5-1.4" />
        <path d="M12 13.6 9 21M12 13.6 15 21" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.5 21c1.2-4 4-6 7.5-6s6.3 2 7.5 6" />
    </svg>
  )
}

export function BottomNav({
  tab,
  onTab,
  labels,
}: {
  tab: 'home' | 'library' | 'body' | 'profile'
  onTab: (t: 'home' | 'library' | 'body' | 'profile') => void
  labels: Record<'home' | 'library' | 'body' | 'profile', string>
}) {
  const items: Array<'home' | 'library' | 'body' | 'profile'> = ['home', 'library', 'body', 'profile']
  return (
    <nav className="nav">
      <div className="nav-inner">
        {items.map((item) => (
          <button
            key={item}
            type="button"
            className="nav-item"
            aria-current={tab === item}
            onClick={() => onTab(item)}
          >
            <Icon name={item} />
            <span>{labels[item]}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}
