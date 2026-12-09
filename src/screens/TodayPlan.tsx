import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import DayEditor from '../components/DayEditor'
import { Card, Pill } from '../components/ui'
import { EXERCISE_BY_ID } from '../data/exercises'
import type { Profile } from '../data/profile'
import {
  alternativesFor,
  buildProgram,
  clockText,
  dayIndexFor,
  estimateProgramMinutes,
  swapSlot,
} from '../engine/plan'
import type { Program, ProgramDay } from '../engine/types'
import { loadProgram, saveProgram } from '../db/repo'
import { countLabel } from '../i18n/count'

export default function TodayPlan({
  profile,
  onStart,
  onDaysChange,
}: {
  profile: Profile
  onStart: (day: ProgramDay) => void
  onDaysChange: (days: number) => void
}) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const [program, setProgram] = useState<Program | null>(null)
  const [busy, setBusy] = useState(false)
  const [picker, setPicker] = useState<number | null>(null)
  const [editing, setEditing] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    loadProgram().then((p) => {
      if (alive) setProgram(p)
    })
    return () => {
      alive = false
    }
  }, [])

  const build = async () => {
    setBusy(true)
    const next = buildProgram(profile)
    await saveProgram(next)
    setProgram(next)
    setBusy(false)
  }

  useEffect(() => {
    if (!program) return
    if (program.daysPerWeek === profile.daysPerWeek) return
    const next = buildProgram(profile)
    void saveProgram(next).then(() => setProgram(next))
    // Rebuilding on a schedule change keeps the plan honest about the days he trains.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.daysPerWeek])

  const swap = async (day: ProgramDay, index: number, replacement: Parameters<typeof swapSlot>[3]) => {
    const next = swapSlot(program!, day.key, index, replacement, profile.experience ?? 'beginner', program!.goal)
    await saveProgram(next)
    setProgram(next)
    setPicker(null)
  }

  if (!program) {
    return (
      <Card>
        <h2>{t('dash.planTitle')}</h2>
        <p className="sub">{t('dash.planEmpty')}</p>
        <button type="button" className="btn" onClick={build} disabled={busy}>
          {t('dash.planBuild')}
        </button>
      </Card>
    )
  }

  const index = dayIndexFor(new Date(), program.daysPerWeek)
  const day = index >= 0 ? program.days[index] : null

  return (
    <Card>
      <div className="row between">
        <h2>{t('dash.planTitle')}</h2>
        <span className="row tight">
          {day ? (
            <button type="button" className="btn ghost tiny" onClick={() => setEditing(day.key)}>
              {t('plan.editToday')}
            </button>
          ) : null}
          <button type="button" className="btn ghost" onClick={build} disabled={busy}>
            {t('dash.planRebuild')}
          </button>
        </span>
      </div>
      {day ? (
        <>
          <div className="row between">
            <h3>{ar ? day.nameAr : day.nameEn}</h3>
            <Pill tone="accent">
              {countLabel(t, 'count.minutes', estimateProgramMinutes(day, profile.experience ?? 'beginner'))}
            </Pill>
          </div>
          <p className="sub">{countLabel(t, 'count.exercises', day.slots.length)}</p>
          <button type="button" className="btn" onClick={() => onStart(day)}>
            {t('dash.planStart')}
          </button>
          <ul className="plan-list">
            {day.slots.map((slot, i) => {
              const ex = EXERCISE_BY_ID[slot.exerciseId]
              if (!ex) return null
              return (
                <li key={`${slot.exerciseId}-${i}`} className="plan-item">
                  <div className="plan-row">
                    <span className="plan-name">{ar ? ex.nameAr : ex.nameEn}</span>
                    <span className="plan-dose">
                      {t('dash.planSets', { sets: slot.sets, reps: `${slot.repsLow}-${slot.repsHigh}` })}
                    </span>
                    <span className="plan-rest">{t('dash.planRestClock', { time: clockText(slot.restSec) })}</span>
                    <button
                      type="button"
                      className="btn tiny"
                      onClick={() => setPicker(picker === i ? null : i)}
                    >
                      {t('dash.planSwap')}
                    </button>
                  </div>
                  {picker === i ? (
                    <div className="swap-panel">
                      <p className="sub">{t('dash.planSwapTitle')}</p>
                      <div className="row wrap">
                        {alternativesFor(profile, day, slot.exerciseId).map((alt) => (
                          <button
                            key={alt.id}
                            type="button"
                            className="btn tiny"
                            onClick={() => void swap(day, i, alt)}
                          >
                            {ar ? alt.nameAr : alt.nameEn}
                          </button>
                        ))}
                      </div>
                      <button type="button" className="btn ghost tiny" onClick={() => setPicker(null)}>
                        {t('dash.planCancel')}
                      </button>
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <p className="sub">{t('dash.planRestBody')}</p>
      )}
      <div className="row between days-row">
        <span className="sub">{t('dash.planDays')}</span>
        <span className="days-stepper">
          <button type="button" className="btn tiny" onClick={() => onDaysChange(Math.max(1, program.daysPerWeek - 1))}>−</button>
          <strong>{program.daysPerWeek}</strong>
          <button type="button" className="btn tiny" onClick={() => onDaysChange(Math.min(7, program.daysPerWeek + 1))}>+</button>
        </span>
      </div>

      <details className="week">
        <summary>{t('dash.planWeek')}</summary>
        <p className="sub">
          {countLabel(t, 'count.exercises', program.days.reduce((n, d) => n + d.slots.length, 0))} ·{' '}
          {t('plan.tapDay')}
        </p>
        <ul className="plan-list">
          {program.days.map((d, i) => (
            <li key={`${d.key}-${i}`}>
              <button
                type="button"
                className={`plan-row week-row week-btn${i === index ? ' is-today' : ''}`}
                onClick={() => setEditing(d.key)}
              >
                <span className="plan-name">{ar ? d.nameAr : d.nameEn}</span>
                <span className="plan-dose">
                  {i === index ? `${t('dash.planToday')} · ` : ''}
                  {countLabel(t, 'count.exercises', d.slots.length)}
                </span>
                <span className="plan-rest">
                  {countLabel(t, 'count.minutes', estimateProgramMinutes(d, profile.experience ?? 'beginner'))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </details>

      {program.avoided.length > 0 ? (
        <p className="note">
          {t('dash.planAvoided', {
            list: program.avoided
              .map((a) => EXERCISE_BY_ID[a.exerciseId])
              .filter(Boolean)
              .map((e) => (ar ? e.nameAr : e.nameEn))
              .join(' · '),
          })}
        </p>
      ) : null}

      {editing ? (
        <DayEditor
          program={program}
          dayKey={editing}
          profile={profile}
          onChange={(next) => {
            void saveProgram(next).then(() => setProgram(next))
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </Card>
  )
}
