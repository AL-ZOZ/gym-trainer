import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Card, Pill } from '../components/ui'
import { EXERCISE_BY_ID } from '../data/exercises'
import type { Profile } from '../data/profile'
import { buildProgram, dayIndexFor, estimateProgramMinutes } from '../engine/plan'
import type { Program, ProgramDay } from '../engine/types'
import { loadProgram, saveProgram } from '../db/repo'

export default function TodayPlan({ profile, onStart }: { profile: Profile; onStart: (day: ProgramDay) => void }) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const [program, setProgram] = useState<Program | null>(null)
  const [busy, setBusy] = useState(false)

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
        <button type="button" className="btn ghost" onClick={build} disabled={busy}>
          {t('dash.planRebuild')}
        </button>
      </div>
      {day ? (
        <>
          <div className="row between">
            <h3>{ar ? day.nameAr : day.nameEn}</h3>
            <Pill tone="accent">{t('dash.planMinutes', { n: estimateProgramMinutes(day, profile.experience ?? 'beginner') })}</Pill>
          </div>
          <p className="sub">{t('dash.planExercises', { n: day.slots.length })}</p>
          <button type="button" className="btn" onClick={() => onStart(day)}>
            {t('dash.planStart')}
          </button>
          <ul className="plan-list">
            {day.slots.map((slot) => {
              const ex = EXERCISE_BY_ID[slot.exerciseId]
              if (!ex) return null
              return (
                <li key={slot.exerciseId} className="plan-row">
                  <span className="plan-name">{ar ? ex.nameAr : ex.nameEn}</span>
                  <span className="plan-dose">
                    {t('dash.planSets', { sets: slot.sets, reps: `${slot.repsLow}-${slot.repsHigh}` })}
                  </span>
                  <span className="plan-rest">{t('dash.planRestSec', { sec: slot.restSec })}</span>
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <p className="sub">{t('dash.planRestBody')}</p>
      )}
      <details className="week">
        <summary>{t('dash.planWeek')}</summary>
        <p className="sub">{t('dash.planWeekLine', { n: program.days.length })}</p>
        <ul className="plan-list">
          {program.days.map((d, i) => (
            <li key={`${d.key}-${i}`} className={`plan-row week-row${i === index ? ' is-today' : ''}`}>
              <span className="plan-name">{ar ? d.nameAr : d.nameEn}</span>
              <span className="plan-dose">
                {i === index ? `${t('dash.planToday')} · ` : ''}
                {t('dash.planExercises', { n: d.slots.length })}
              </span>
              <span className="plan-rest">
                {t('dash.planMinutes', { n: estimateProgramMinutes(d, profile.experience ?? 'beginner') })}
              </span>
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
    </Card>
  )
}
