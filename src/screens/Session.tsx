import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Card, Pill } from '../components/ui'
import { EXERCISE_BY_ID } from '../data/exercises'
import type { ProgramDay } from '../engine/types'
import {
  doneSets,
  draftApplies,
  finishSession,
  formatClock,
  historyLine,
  previousFor,
  startSession,
  suggestNext,
  type EntryLog,
  type SessionLog,
} from '../engine/session'
import { clearSessionDraft, loadLogs, loadSessionDraft, saveLog, saveSessionDraft } from '../db/repo'
import { countLabel } from '../i18n/count'

export default function Session({ day, onClose }: { day: ProgramDay; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const [entries, setEntries] = useState<EntryLog[]>(() => startSession(day))
  const [previous, setPrevious] = useState<Record<string, ReturnType<typeof previousFor>>>({})
  const [saved, setSaved] = useState<SessionLog | null>(null)
  const [startedAt, setStartedAt] = useState(() => Date.now())
  const [restUntil, setRestUntil] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (restUntil === null) return
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [restUntil])

  const restLeft = restUntil === null ? 0 : Math.max(0, Math.round((restUntil - now) / 1000))
  useEffect(() => {
    if (restUntil !== null && restLeft === 0 && now > restUntil) setRestUntil(null)
  }, [restLeft, restUntil, now])

  // Coming back to the same day picks the unfinished session back up instead
  // of starting from zero.
  useEffect(() => {
    void loadSessionDraft().then((draft) => {
      if (!draftApplies(draft, day.key, Date.now())) return
      if (!draft) return
      setEntries(draft.entries)
      setStartedAt(draft.startedAt)
    })
  }, [day.key])

  // Every change is written down, so a closed app costs at most the last set.
  useEffect(() => {
    if (saved) return
    const done = entries.reduce((n, e) => n + doneSets(e), 0)
    if (done === 0) return
    const id = window.setTimeout(() => {
      void saveSessionDraft({ dayKey: day.key, startedAt, updatedAt: Date.now(), entries })
    }, 300)
    return () => window.clearTimeout(id)
  }, [entries, startedAt, day.key, saved])

  useEffect(() => {
    void loadLogs().then((logs) => {
      const map: Record<string, ReturnType<typeof previousFor>> = {}
      for (const slot of day.slots) map[slot.exerciseId] = previousFor(logs, slot.exerciseId)
      setPrevious(map)
    })
  }, [day])

  const totalSets = useMemo(() => entries.reduce((n, e) => n + e.sets.length, 0), [entries])
  const done = useMemo(() => entries.reduce((n, e) => n + doneSets(e), 0), [entries])

  const patch = (exerciseId: string, index: number, next: Partial<{ reps: number; weightKg: number | null; done: boolean }>) => {
    setEntries((list) =>
      list.map((entry) =>
        entry.exerciseId !== exerciseId
          ? entry
          : {
              ...entry,
              sets: entry.sets.map((s, i) => (i === index ? { ...s, ...next } : s)),
            },
      ),
    )
  }

  const finish = async () => {
    const minutes = (Date.now() - startedAt) / 60000
    const log = finishSession(day.key, entries, minutes)
    await saveLog(log)
    await clearSessionDraft()
    setSaved(log)
  }

  if (saved) {
    const sets = saved.entries.reduce((n, e) => n + e.sets.length, 0)
    return (
      <div className="app">
      <main className="screen">
        <Card>
          <h1>{t('session.saved')}</h1>
          <p className="sub">
            {t('session.summaryLine', {
              sets: countLabel(t, 'count.sets', sets),
              volume: saved.volumeKg,
              min: saved.minutes < 1 ? t('session.underMinute') : countLabel(t, 'count.minutes', saved.minutes),
            })}
          </p>
          <button type="button" className="btn" onClick={onClose}>
            {t('session.close')}
          </button>
        </Card>
      </main>
      </div>
    )
  }

  return (
    <div className="app">
    <main className="screen">
      <div className="row between">
        <h1>{ar ? day.nameAr : day.nameEn}</h1>
        <button type="button" className="btn ghost" onClick={onClose}>
          {t('session.exit')}
        </button>
      </div>
      <p className="sub">{t('session.progress', { done, total: countLabel(t, 'count.sets', totalSets) })}</p>

      {day.slots.map((slot) => {
        const ex = EXERCISE_BY_ID[slot.exerciseId]
        if (!ex) return null
        const entry = entries.find((e) => e.exerciseId === slot.exerciseId)
        const suggestion = suggestNext(slot, previous[slot.exerciseId] ?? null)
        return (
          <Card key={slot.exerciseId}>
            <div className="row between">
              <h2>{ar ? ex.nameAr : ex.nameEn}</h2>
              <Pill>
                {ex.timed
                  ? t('session.holdPill', { sets: slot.sets, range: `${slot.repsLow}-${slot.repsHigh}` })
                  : t('dash.planSets', { sets: slot.sets, reps: `${slot.repsLow}-${slot.repsHigh}` })}
              </Pill>
            </div>
            <p className="note">
              {t(
                ex.timed
                  ? suggestion.text === 'first'
                    ? 'session.suggest.firstHold'
                    : suggestion.text === 'addLoad'
                      ? 'session.suggest.holdTop'
                      : 'session.suggest.addRepHold'
                  : `session.suggest.${suggestion.text}`,
                { reps: suggestion.reps, secs: suggestion.reps, weight: suggestion.weightKg ?? '-' },
              )}
            </p>
            {previous[slot.exerciseId] && previous[slot.exerciseId]!.length > 0 ? (
              <p className="note dim">
                {t('session.lastTime', { sets: historyLine(previous[slot.exerciseId]!) })}
              </p>
            ) : null}
            <ul className="set-list">
              {entry?.sets.map((set, i) => (
                <li key={i} className={`set-row${set.done ? ' is-done' : ''}${ex.timed ? ' is-timed' : ''}`}>
                  <span className="set-index">{i + 1}</span>
                  <input
                    className="input set-input"
                    type="number"
                    inputMode="numeric"
                    aria-label={ex.timed ? t('session.secs') : t('session.reps')}
                    placeholder={ex.timed ? t('session.secs') : t('session.reps')}
                    value={set.reps === 0 ? '' : set.reps}
                    onChange={(e) => patch(slot.exerciseId, i, { reps: Number(e.target.value) || 0 })}
                  />
                  {ex.timed ? null : (
                    <input
                      className="input set-input"
                      type="number"
                      inputMode="decimal"
                      aria-label={t('session.weight')}
                      placeholder={t('session.weight')}
                      value={set.weightKg ?? ''}
                      onChange={(e) =>
                        patch(slot.exerciseId, i, {
                          weightKg: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                    />
                  )}
                  <button
                    type="button"
                    className={`btn tiny${set.done ? ' is-done' : ''}`}
                    onClick={() => {
                      patch(slot.exerciseId, i, { done: !set.done })
                      if (!set.done) {
                        setNow(Date.now())
                        setRestUntil(Date.now() + slot.restSec * 1000)
                      }
                    }}
                  >
                    {set.done ? t('session.doneMark') : t('session.done')}
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )
      })}

      {restUntil !== null && restLeft > 0 ? (
        <div className="rest-bar">
          <span>
            {t('session.rest')} {formatClock(restLeft)}
          </span>
          <button type="button" className="btn tiny" onClick={() => setRestUntil(null)}>
            {t('session.skipRest')}
          </button>
        </div>
      ) : null}

      <button type="button" className="btn" onClick={() => void finish()}>
        {t('session.finish')}
      </button>
    </main>
    </div>
  )
}
