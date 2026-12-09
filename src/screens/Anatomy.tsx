import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import BodyMap from '../components/BodyMap'
import { Chip } from '../components/ui'
import { VIEWS, type AnatomyView } from '../data/anatomy'
import { ALL_EXERCISES } from '../data/exercises'
import { MUSCLES, MUSCLE_BY_ID } from '../data/muscles'
import type { Exercise, MuscleId } from '../data/types'

export default function Anatomy({ onOpenExercise }: { onOpenExercise: (e: Exercise) => void }) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const [view, setView] = useState<AnatomyView>('front')
  const [selected, setSelected] = useState<MuscleId | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })

  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)
  const pinch = useRef<{ dist: number; zoom: number } | null>(null)

  const training = useMemo(() => {
    if (!selected) return { primary: [] as Exercise[], secondary: [] as Exercise[] }
    return {
      primary: ALL_EXERCISES.filter((e) => e.primary.includes(selected)),
      secondary: ALL_EXERCISES.filter((e) => e.secondary.includes(selected) && !e.primary.includes(selected)),
    }
  }, [selected])

  const clampZoom = (z: number) => Math.min(3, Math.max(1, Math.round(z * 100) / 100))

  const onPointerDown = (e: React.PointerEvent) => {
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 1) drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom }
      drag.current = null
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      setZoom(clampZoom((pinch.current.zoom * dist) / Math.max(1, pinch.current.dist)))
      return
    }
    if (pointers.current.size === 1 && drag.current && zoom > 1) {
      setOffset({
        x: drag.current.ox + (e.clientX - drag.current.x),
        y: drag.current.oy + (e.clientY - drag.current.y),
      })
    }
  }

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    if (pointers.current.size === 0) drag.current = null
  }

  const muscle = selected ? MUSCLE_BY_ID[selected] : null

  return (
    <main className="screen anatomy-screen">
      <h1>{t('anat.title')}</h1>
      <p className="sub">{t('anat.subtitle')}</p>

      <div className="chip-row">
        {VIEWS.map((v) => (
          <Chip key={v} active={view === v} onClick={() => setView(v)}>
            {t(`anat.view.${v}`)}
          </Chip>
        ))}
      </div>

      <div
        className="anatomy-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(e) => {
          setZoom((z) => clampZoom(z + (e.deltaY < 0 ? 0.15 : -0.15)))
        }}
      >
        <div
          className="anatomy-transform"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}
        >
          <BodyMap
            view={view}
            selected={selected}
            onSelect={(m) => setSelected((cur) => (cur === m ? null : m))}
          />
        </div>
        <div className="anatomy-zoom">
          <button type="button" aria-label={t('anat.zoomIn')} onClick={() => setZoom((z) => clampZoom(z + 0.25))}>
            +
          </button>
          <button type="button" aria-label={t('anat.zoomOut')} onClick={() => setZoom((z) => clampZoom(z - 0.25))}>
            −
          </button>
          <button
            type="button"
            aria-label={t('anat.reset')}
            onClick={() => {
              setZoom(1)
              setOffset({ x: 0, y: 0 })
            }}
          >
            ⟲
          </button>
        </div>
        <div className="anatomy-legend">
          <span>
            <i className="dot primary" /> {t('anat.legendPrimary')}
          </span>
          <span>
            <i className="dot secondary" /> {t('anat.legendSecondary')}
          </span>
        </div>
      </div>

      {muscle ? (
        <div className="card">
          <div className="row between">
            <h3>{ar ? muscle.nameAr : muscle.nameEn}</h3>
            <button type="button" className="lang-btn" onClick={() => setSelected(null)}>
              {t('common.close')}
            </button>
          </div>
          <p className="sub" dir="auto">
            {ar ? muscle.actionAr : muscle.actionEn}
          </p>

          <h3 style={{ marginTop: 10 }}>{t('anat.trainsPrimary')}</h3>
          {training.primary.length === 0 ? (
            <p className="sub">{t('anat.noExercises')}</p>
          ) : (
            <div className="chip-row">
              {training.primary.map((e) => (
                <button key={e.id} type="button" className="chip" onClick={() => onOpenExercise(e)}>
                  {ar ? e.nameAr : e.nameEn}
                </button>
              ))}
            </div>
          )}

          {training.secondary.length > 0 && (
            <>
              <h3 style={{ marginTop: 10 }}>{t('anat.trainsSecondary')}</h3>
              <div className="chip-row">
                {training.secondary.map((e) => (
                  <button key={e.id} type="button" className="chip" onClick={() => onOpenExercise(e)}>
                    {ar ? e.nameAr : e.nameEn}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="card">
          <h3>{t('anat.browse')}</h3>
          {(['upper', 'core', 'lower'] as const).map((group) => (
            <div key={group}>
              <p className="sub" style={{ marginBottom: 4 }}>
                {t(`anat.group.${group}`)}
              </p>
              <div className="chip-row">
                {MUSCLES.filter((m) => m.group === group).map((m) => (
                  <button key={m.id} type="button" className="chip" onClick={() => setSelected(m.id)}>
                    {ar ? m.nameAr : m.nameEn}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  )
}
