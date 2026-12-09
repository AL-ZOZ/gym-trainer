import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EXERCISE_BY_ID } from '../data/exercises'
import { MUSCLE_BY_ID } from '../data/muscles'
import { loadLogs } from '../db/repo'
import {
  recentSessions,
  setsByMuscle,
  totals,
  trainedExercises,
  weekStreak,
  weeklySeries,
} from '../engine/analytics'
import type { SessionLog } from '../engine/session'
import { countLabel } from '../i18n/count'
import { Pill, Stat } from './ui'

const WEEK_COUNT = 8

export default function ProgressCard({
  daysPerWeek = 3,
  onOpenExercise,
}: {
  daysPerWeek?: number
  onOpenExercise?: (id: string) => void
}) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const [logs, setLogs] = useState<SessionLog[] | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let alive = true
    void loadLogs().then((l) => {
      if (alive) setLogs(l)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!open) return
    document.body.classList.add('editing')
    return () => document.body.classList.remove('editing')
  }, [open])

  const num = (n: number) => Math.round(n).toLocaleString(ar ? 'ar-EG-u-nu-latn' : 'en-GB')

  const series = useMemo(() => weeklySeries(logs ?? [], WEEK_COUNT), [logs])
  const all = useMemo(() => totals(logs ?? []), [logs])
  const muscleRows = useMemo(() => setsByMuscle(logs ?? [], 4).slice(0, 6), [logs])
  const byExercise = useMemo(() => trainedExercises(logs ?? [], 6), [logs])
  const done = series.reduce((n, p) => n + p.sessions, 0)
  const planned = Math.max(0, daysPerWeek) * series.length
  const streak = weekStreak(series)
  const shortDate = (iso: string) =>
    new Date(iso).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short' })
  const thisWeek = series[series.length - 1]
  const lastWeek = series[series.length - 2]

  return (
    <div className="card">
      <div className="row between">
        <h2>{t('prog.title')}</h2>
        {streak > 1 ? <Pill tone="accent">{t('prog.streakPill', { weeks: num(streak) })}</Pill> : null}
      </div>

      {logs === null ? null : logs.length === 0 ? (
        <p className="sub">{t('prog.empty')}</p>
      ) : (
        <>
          <div className="stats">
            <Stat value={num(all.sessions)} label={t('prog.statSessions')} />
            <Stat value={num(all.volumeKg)} label={t('prog.statVolume')} />
            <Stat value={num(all.minutes)} label={t('prog.statMinutes')} />
            <Stat value={num(thisWeek.sessions)} label={t('prog.statThisWeek')} />
          </div>
          <p className="sub">
            {t('prog.weekLine', {
              volume: num(thisWeek.volumeKg),
              sets: countLabel(t, 'count.sets', thisWeek.sets),
            })}
          </p>
          <button type="button" className="btn ghost" onClick={() => setOpen(true)}>
            {t('prog.open')}
          </button>
        </>
      )}

      {open && logs ? (
        <div className="editor">
          <div className="editor-inner">
            <div className="row between">
              <h2>{t('prog.title')}</h2>
              <button type="button" className="btn ghost tiny" onClick={() => setOpen(false)}>
                {t('common.close')}
              </button>
            </div>

            <div className="stats">
              <Stat value={num(all.sessions)} label={t('prog.statSessions')} />
              <Stat value={num(all.sets)} label={t('prog.statSets')} />
              <Stat value={num(all.volumeKg)} label={t('prog.statVolume')} />
              <Stat value={num(streak)} label={t('prog.statStreak')} />
            </div>

            <div className="card tight">
              <div className="row between">
                <h3>{t('prog.last8')}</h3>
                <span className="sub">{t('prog.volumeLegend')}</span>
              </div>
              <div className="bars" dir="ltr">
                {series.map((p) => {
                  const max = Math.max(...series.map((s) => s.volumeKg), 1)
                  const height = Math.max(3, Math.round((p.volumeKg / max) * 100))
                  const [, mm, dd] = p.start.split('-')
                  return (
                    <div key={p.start} className="bar-col">
                      <div className="bar-track">
                        <div
                          className={`bar-fill${p.sessions === 0 ? ' is-empty' : ''}`}
                          style={{ height: `${p.sessions === 0 ? 3 : height}%` }}
                          title={`${num(p.volumeKg)} kg · ${countLabel(t, 'count.sessions', p.sessions)}`}
                        />
                      </div>
                      <span className="bar-label">{`${dd}/${mm}`}</span>
                    </div>
                  )
                })}
              </div>
              <p className="sub">
                {t('prog.compareLine', {
                  now: num(thisWeek.volumeKg),
                  before: num(lastWeek.volumeKg),
                })}
              </p>
            </div>

            <div className="card tight">
              <h3>{t('prog.adherenceTitle')}</h3>
              <p className="sub">
                {t('prog.adherenceLine', { done: num(done), planned: num(planned) })}
              </p>
              <div className="mbar">
                <div
                  className="mbar-fill"
                  style={{ width: `${pct({ done, planned })}%` }}
                />
              </div>
            </div>

            <div className="card tight">
              <h3>{t('prog.musclesTitle')}</h3>
              {muscleRows.length === 0 ? (
                <p className="sub">{t('prog.noMuscles')}</p>
              ) : (
                <div className="mbar-list">
                  {muscleRows.map((row) => (
                    <div key={row.muscle} className="mbar-row">
                      <span className="mbar-name">
                        {ar ? MUSCLE_BY_ID[row.muscle].nameAr : MUSCLE_BY_ID[row.muscle].nameEn}
                      </span>
                      <span className="mbar-track">
                        <span
                          className="mbar-fill"
                          style={{ width: `${Math.round((row.sets / muscleRows[0].sets) * 100)}%` }}
                        />
                      </span>
                      <span className="mbar-value">{num(row.sets)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card tight">
              <h3>{t('prog.byExerciseTitle')}</h3>
              {byExercise.length === 0 ? (
                <p className="sub">{t('prog.byExerciseEmpty')}</p>
              ) : (
                <ul className="plan-list">
                  {byExercise.map((row) => {
                    const ex = EXERCISE_BY_ID[row.exerciseId]
                    const moved = row.delta !== null && Math.abs(row.delta) >= 0.05
                    const bestText =
                      row.measure === 'load'
                        ? `${row.bestWeightKg}×${row.bestReps}`
                        : row.measure === 'time'
                          ? `${row.bestReps} ${t('unit.sec')}`
                          : `${row.bestReps} ${t('plan.reps')}`
                    const deltaUnit =
                      row.measure === 'load'
                        ? t('field.weightUnit')
                        : row.measure === 'time'
                          ? t('unit.sec')
                          : t('plan.reps')
                    return (
                      <li key={row.exerciseId}>
                        <button
                          type="button"
                          className="plan-row by-ex-row"
                          onClick={() => {
                            setOpen(false)
                            onOpenExercise?.(row.exerciseId)
                          }}
                        >
                          <span className="plan-name">
                            {ex ? (ar ? ex.nameAr : ex.nameEn) : row.exerciseId}
                          </span>
                          <span className="plan-dose">
                            {countLabel(t, 'count.sessions', row.sessions)}
                          </span>
                          <span className="plan-rest">
                            <span dir={row.measure === 'load' ? 'ltr' : undefined}>{bestText}</span>
                            {moved ? (
                              <span className="by-ex-delta">
                                {` ${row.delta! > 0 ? '▲' : '▼'} ${Math.abs(row.delta!)} ${deltaUnit}`}
                              </span>
                            ) : null}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
              <p className="note">{t('prog.byExerciseHint')}</p>
            </div>

            <div className="card tight">
              <h3>{t('prog.recentTitle')}</h3>
              <ul className="plan-list">
                {recentSessions(logs).map((log) => (
                  <li key={log.id} className="plan-row">
                    <span className="plan-name">{shortDate(log.date)}</span>
                    <span className="plan-dose">{countLabel(t, 'count.minutes', log.minutes)}</span>
                    <span className="plan-rest">
                      {t('prog.volumeShort', { kg: num(log.volumeKg) })}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="note">{t('prog.note')}</p>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function pct(a: { done: number; planned: number }): number {
  if (a.planned <= 0) return 0
  return Math.max(2, Math.min(100, Math.round((a.done / a.planned) * 100)))
}
