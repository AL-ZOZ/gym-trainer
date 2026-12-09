import { useTranslation } from 'react-i18next'
import { MUSCLE_BY_ID } from '../data/muscles'
import { REGIONS, type AnatomyView } from '../data/anatomy'
import type { MuscleId } from '../data/types'

const VIEWBOX = '0 0 200 460'

function Silhouette({ view }: { view: AnatomyView }) {
  if (view === 'side') {
    return (
      <g className="body-figure">
        <ellipse cx="100" cy="40" rx="18" ry="22" />
        <rect x="94" y="54" width="12" height="18" rx="5" />
        <path d="M96,64 C108,64 114,80 114,100 C114,130 110,160 108,190 C106,210 104,222 102,236 L80,236 C78,210 76,190 78,160 C80,130 78,100 80,80 C82,70 88,64 96,64 Z" />
        <path d="M100,92 L98,160" strokeWidth="20" strokeLinecap="round" fill="none" />
        <path d="M98,160 L96,240" strokeWidth="16" strokeLinecap="round" fill="none" />
        <path d="M96,240 L94,320" strokeWidth="30" strokeLinecap="round" fill="none" />
        <path d="M94,320 L93,398" strokeWidth="22" strokeLinecap="round" fill="none" />
        <ellipse cx="103" cy="406" rx="14" ry="7" />
      </g>
    )
  }
  return (
    <g className="body-figure">
      <ellipse cx="100" cy="40" rx="18" ry="22" />
      <rect x="93" y="54" width="14" height="18" rx="6" />
      <path d="M100,64 C124,64 141,72 142,88 C141,112 134,140 128,168 C126,190 127,210 128,232 L72,232 C73,210 74,190 72,168 C66,140 59,112 58,88 C59,72 76,64 100,64 Z" />
      <path d="M74,228 L126,228 L122,252 C110,258 90,258 78,252 Z" />
      <path d="M68,92 L54,158" strokeWidth="22" strokeLinecap="round" fill="none" />
      <path d="M132,92 L146,158" strokeWidth="22" strokeLinecap="round" fill="none" />
      <path d="M54,158 L47,238" strokeWidth="17" strokeLinecap="round" fill="none" />
      <path d="M146,158 L153,238" strokeWidth="17" strokeLinecap="round" fill="none" />
      <path d="M87,244 L85,318" strokeWidth="32" strokeLinecap="round" fill="none" />
      <path d="M113,244 L115,318" strokeWidth="32" strokeLinecap="round" fill="none" />
      <path d="M85,318 L84,398" strokeWidth="23" strokeLinecap="round" fill="none" />
      <path d="M115,318 L116,398" strokeWidth="23" strokeLinecap="round" fill="none" />
      <ellipse cx="82" cy="406" rx="12" ry="7" />
      <ellipse cx="118" cy="406" rx="12" ry="7" />
    </g>
  )
}

export default function BodyMap({
  view,
  primary = [],
  secondary = [],
  selected = null,
  onSelect,
  compact = false,
}: {
  view: AnatomyView
  primary?: MuscleId[]
  secondary?: MuscleId[]
  selected?: MuscleId | null
  onSelect?: (id: MuscleId) => void
  compact?: boolean
}) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const highlighted = primary.length > 0 || secondary.length > 0

  const cls = (muscle: MuscleId) => {
    const classes = ['region']
    if (primary.includes(muscle)) classes.push('is-primary')
    else if (secondary.includes(muscle)) classes.push('is-secondary')
    else if (highlighted) classes.push('is-dim')
    if (selected === muscle) classes.push('is-selected')
    return classes.join(' ')
  }

  const label = (muscle: MuscleId) => {
    const m = MUSCLE_BY_ID[muscle]
    return ar ? m.nameAr : m.nameEn
  }

  return (
    <svg
      viewBox={VIEWBOX}
      className={`body-map${compact ? ' compact' : ''}`}
      role={onSelect ? 'group' : 'img'}
      aria-label={t(`anat.view.${view}`)}
    >
      <Silhouette view={view} />
      {REGIONS[view].map((region, index) => {
        const parts = region.mirror
          ? [...region.parts, ...region.parts.map((p) => ({ ...p, cx: 200 - p.cx, rot: -(p.rot ?? 0) }))]
          : region.parts
        return (
          <g key={`${region.muscle}-${index}`} className={cls(region.muscle)}>
            {parts.map((p, i) => (
              <ellipse
                key={i}
                cx={p.cx}
                cy={p.cy}
                rx={p.rx}
                ry={p.ry}
                transform={p.rot ? `rotate(${p.rot} ${p.cx} ${p.cy})` : undefined}
                data-muscle={region.muscle}
                role={onSelect ? 'button' : undefined}
                aria-label={onSelect ? label(region.muscle) : undefined}
                onClick={onSelect ? () => onSelect(region.muscle) : undefined}
              />
            ))}
          </g>
        )
      })}
    </svg>
  )
}
