import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Body3D from '../components/Body3D'
import MotionFigure from '../components/MotionFigure'
import Mover3D from '../components/Mover3D'
import { moverFor } from '../engine/mover'
import { Pill, Stat } from '../components/ui'
import { MUSCLE_BY_ID } from '../data/muscles'
import type { Exercise } from '../data/types'
import { loadLogs } from '../db/repo'
import { countLabel } from '../i18n/count'
import {
  exerciseHistory,
  metricOf,
  personalBest,
  totalVolume,
  trendSinceFirst,
  type HistoryPoint,
} from '../engine/history'

export default function ExerciseDetail({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const e = exercise
  const [points, setPoints] = useState<HistoryPoint[] | null>(null)
  const [bodyReady, setBodyReady] = useState(false)

  useEffect(() => {
    let alive = true
    void loadLogs().then((logs) => {
      if (alive) setPoints(exerciseHistory(logs, e.id))
    })
    return () => {
      alive = false
    }
  }, [e.id])

  const best = points && points.length > 0 ? personalBest(points)! : null
  const bestText = !best
    ? '-'
    : e.timed
      ? `${best.bestReps} ${t('unit.sec')}`
      : best.bestWeightKg > 0
        ? `${best.bestWeightKg}×${best.bestReps}`
        : `${best.bestReps} ${t('plan.reps')}`

  const primary = e.primary.map((m) => MUSCLE_BY_ID[m])
  const secondary = e.secondary.map((m) => MUSCLE_BY_ID[m])


  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

  const shortDate = (iso: string) => new Date(iso).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'numeric' })

  const trendText = () => {
    if (!points || points.length < 2) return ''
    const delta = trendSinceFirst(points)
    if (delta === null) return ''
    if (Math.abs(delta) < 0.05) return t('ex.trendFlat')
    return t(delta > 0 ? 'ex.trendUp' : 'ex.trendDown', { kg: Math.abs(delta) })
  }

  return (
    <div className="sheet">
      <div className="sheet-inner">
        <header className="topbar">
          <div className="brand">
            <span className="brand-name">{ar ? e.nameAr : e.nameEn}</span>
            <span className="brand-tag" dir={ar ? 'ltr' : 'rtl'}>
              {ar ? e.nameEn : e.nameAr}
            </span>
          </div>
          <button type="button" className="lang-btn" onClick={onClose}>
            {t('common.close')}
          </button>
        </header>

        <main className="screen">
          <div className="row wrap">
            <Pill tone="accent">{t(`cat.${e.category}`)}</Pill>
            <Pill>{t(`level.${e.level}`)}</Pill>
            <Pill>{t(`mechanics.${e.mechanics}`)}</Pill>
            <Pill>{t(`equip.${e.equipment}`)}</Pill>
          </div>

          <div className="card">
            <h3>{t('motion.title')}</h3>
            {moverFor(e.id) ? <Mover3D id={moverFor(e.id)!} /> : <MotionFigure exerciseId={e.id} />}
          </div>

          <div className="card">
            <h3>{t('ex.primary')}</h3>
            <div className="row wrap">
              {primary.map((m) => (
                <Pill key={m.id} tone="accent">
                  {ar ? m.nameAr : m.nameEn}
                </Pill>
              ))}
            </div>
            {secondary.length > 0 && (
              <>
                <h3 style={{ marginTop: 6 }}>{t('ex.secondary')}</h3>
                <div className="row wrap">
                  {secondary.map((m) => (
                    <Pill key={m.id}>{ar ? m.nameAr : m.nameEn}</Pill>
                  ))}
                </div>
              </>
            )}
            <p className="note">{t('ex.estimateNote')}</p>
          </div>

          <div className="card">
            <h3>{t('ex.muscleMap')}</h3>
            <div className="exercise-body3d">
              <Body3D primary={e.primary} secondary={e.secondary} onReady={() => setBodyReady(true)} />
            </div>
            {!bodyReady && <p className="note">{t('anat.loading')}</p>}
            <p className="note">{t('ex.muscleMapHint')}</p>
          </div>

          <div className="card">
            <div className="row between">
              <h3>{t('ex.historyTitle')}</h3>
              {points && points.length > 0 ? <Pill>{countLabel(t, 'count.sessions', points.length)}</Pill> : null}
            </div>
            {points === null ? null : points.length === 0 ? (
              <p className="sub">{t('ex.historyEmpty')}</p>
            ) : (
              <>
                <div className="stats three">
                  <Stat
                    value={<span dir={best && best.bestWeightKg > 0 ? 'ltr' : undefined}>{bestText}</span>}
                    label={e.timed ? t('ex.bestHold') : t('ex.bestSet')}
                  />
                  {best && best.e1rm > 0 ? <Stat value={best.e1rm} label={t('ex.e1rm')} /> : null}
                  {totalVolume(points) > 0 ? (
                    <Stat value={totalVolume(points)} label={t('ex.totalVolume')} />
                  ) : null}
                </div>
                <div className="hist-bars">
                  {(() => {
                    const recent = points.slice(-8)
                    const max = Math.max(...recent.map(metricOf), 1)
                    return recent.map((p, i) => (
                      <div className="hist-bar" key={p.date} title={`${fmtDate(p.date)} · ${Math.round(metricOf(p) * 10) / 10}`}>
                        <div
                          className={`hist-bar-fill${i === recent.length - 1 ? '' : ' dim'}`}
                          style={{ height: `${Math.max(6, Math.round((metricOf(p) / max) * 64))}px` }}
                        />
                        <span className="hist-bar-label">{shortDate(p.date)}</span>
                      </div>
                    ))
                  })()}
                </div>
                <h3 style={{ marginTop: 10 }}>{t('ex.recentSessions')}</h3>
                {[...points]
                  .reverse()
                  .slice(0, 3)
                  .map((p) => (
                    <div className="hist-row" key={p.date}>
                      <span className="hist-date">{fmtDate(p.date)}</span>
                      <span className="hist-figures">
                        {countLabel(t, 'count.sets', p.sets)} ·{' '}
                        <span dir={p.bestWeightKg ? 'ltr' : undefined}>
                          {e.timed
                            ? `${p.bestReps} ${t('unit.sec')}`
                            : p.bestWeightKg
                              ? `${p.bestWeightKg}×${p.bestReps}`
                              : `${p.bestReps} ${t('plan.reps')}`}
                        </span>
                        {p.volumeKg > 0 ? ` · ${p.volumeKg} ${t('field.weightUnit')}` : ''}
                      </span>
                    </div>
                  ))}
                {trendText() ? <p className="note dim hist-trend">{trendText()}</p> : null}
              </>
            )}
          </div>

          <div className="card">
            <h3>{t('ex.setup')}</h3>
            <p className="sub">{ar ? e.setupAr : e.setupEn}</p>
          </div>

          <div className="card">
            <h3>{t('ex.steps')}</h3>
            <ol className="steps-list">
              {(ar ? e.stepsAr : e.stepsEn).map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>

          <div className="card tight">
            <h3>{t('ex.breathing')}</h3>
            <p className="sub">{ar ? e.breathingAr : e.breathingEn}</p>
          </div>

          <div className="card">
            <h3>{t('ex.mistakes')}</h3>
            {(ar ? e.mistakesAr : e.mistakesEn).map((m, i) => (
              <div className="mistake" key={i}>
                <span>{m}</span>
              </div>
            ))}
          </div>

          <div className="card accent">
            <h3>{t('ex.cue')}</h3>
            <p className="sub" style={{ color: 'var(--text)' }}>
              {ar ? e.cueAr : e.cueEn}
            </p>
          </div>
        </main>
      </div>
    </div>
  )
}
