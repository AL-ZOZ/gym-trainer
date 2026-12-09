import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from './ui'
import { coachAnswer, type CoachAnswer } from '../engine/coach'
import { loadLogs, loadProgram } from '../db/repo'
import { EXERCISE_BY_ID } from '../data/exercises'
import { MUSCLE_BY_ID } from '../data/muscles'
import type { Profile } from '../data/profile'
import type { Program } from '../engine/types'
import type { SessionLog } from '../engine/session'
import { MAX_WEEKLY_SETS, MIN_WEEKLY_SETS } from '../engine/volume'
import { countLabel } from '../i18n/count'

export default function CoachCard({
  profile,
  onOpenExercise,
}: {
  profile: Profile
  onOpenExercise: (id: string) => void
}) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const sep = ar ? '، ' : ', '
  const [program, setProgram] = useState<Program | null>(null)
  const [logs, setLogs] = useState<SessionLog[]>([])
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<CoachAnswer | null>(null)

  useEffect(() => {
    void loadProgram().then(setProgram)
    void loadLogs().then(setLogs)
  }, [])

  const ask = (q: string) => {
    setQuestion(q)
    setAnswer(coachAnswer(q, { profile, program, logs, today: new Date() }))
  }

  const name = (id: string) => {
    const ex = EXERCISE_BY_ID[id]
    return ex ? (ar ? ex.nameAr : ex.nameEn) : id
  }

  const dayLabel = (key: string) => {
    const d = program?.days.find((x) => x.key === key)
    return d ? (ar ? d.nameAr : d.nameEn) : key
  }

  const muscleName = (id: string) => {
    const m = MUSCLE_BY_ID[id as keyof typeof MUSCLE_BY_ID]
    return m ? (ar ? m.nameAr : m.nameEn) : id
  }

  const renderAnswer = () => {
    if (!answer) return null
    if (answer.intent === 'today') {
      if (answer.rest) return <p className="sub">{t('coach.answerRest')}</p>
      if (!answer.dayKey) return <p className="sub">{t('coach.answerNoPlan')}</p>
      return (
        <p className="sub">
          {t('coach.answerToday', {
            day: answer.dayKey,
            count: answer.exerciseCount,
            minutes: answer.minutes,
          })}
        </p>
      )
    }
    if (answer.intent === 'week') {
      const done = answer.weekSessions ?? 0
      const planned = answer.weekPlanned ?? 0
      const left = Math.max(0, planned - done)
      return (
        <div>
          <p className="sub">
            {t('coach.answerWeek', { done: countLabel(t, 'count.sessions', done), planned })}
          </p>
          {planned === 0 ? null : left > 0 ? (
            <p className="sub">{t('coach.answerWeekLeft', { left: countLabel(t, 'count.sessions', left) })}</p>
          ) : (
            <p className="sub">{t('coach.answerWeekDone')}</p>
          )}
          {answer.deloadDue ? (
            <p className="sub">{t('coach.answerDeload', { week: answer.programWeek ?? 0 })}</p>
          ) : null}
        </div>
      )
    }
    if (answer.intent === 'volume') {
      const list = answer.muscles ?? []
      const low = list.filter((m) => m.sets > 0 && m.sets < MIN_WEEKLY_SETS).slice(0, 4)
      const high = list.filter((m) => m.sets > MAX_WEEKLY_SETS).slice(0, 3)
      return (
        <div>
          {low.length > 0 ? (
            <p className="sub">{t('coach.answerVolumeUnder', { list: low.map((m) => muscleName(m.muscle)).join('، ') })}</p>
          ) : (
            <p className="sub">{t('coach.answerVolumeOk', { min: MIN_WEEKLY_SETS, max: MAX_WEEKLY_SETS })}</p>
          )}
          {high.length > 0 ? (
            <p className="sub">{t('coach.answerVolumeOver', { list: high.map((m) => muscleName(m.muscle)).join('، ') })}</p>
          ) : null}
        </div>
      )
    }
    if (answer.intent === 'progress') {
      const lifts = (answer.lifts ?? []).slice(0, 3)
      if (lifts.length === 0) return <p className="sub">{t('coach.answerNoLogs')}</p>
      return (
        <div>
          {lifts.map((l) => (
            <p className="sub" key={l.exerciseId}>
              {name(l.exerciseId)}: {l.bestWeightKg}×{l.bestReps} ·{' '}
              {l.delta === null || Math.abs(l.delta) < 0.05
                ? t('coach.deltaFlat')
                : t('coach.deltaUp', { kg: Math.abs(l.delta) })}
            </p>
          ))}
        </div>
      )
    }
    if (answer.intent === 'stall') {
      const stalled = (answer.stalled ?? []).slice(0, 3)
      if (stalled.length === 0) return <p className="sub">{t('coach.answerNoStall')}</p>
      return <p className="sub">{t('coach.answerStall', { list: stalled.map(name).join('، ') })}</p>
    }
    if (answer.intent === 'exercise' && answer.exerciseId) {
      const ex = EXERCISE_BY_ID[answer.exerciseId]
      if (!ex) return null
      return (
        <div>
          <p className="sub">{ar ? ex.cueAr : ex.cueEn}</p>
          <button type="button" className="btn ghost tiny" onClick={() => onOpenExercise(ex.id)}>
            {t('coach.open')}
          </button>
        </div>
      )
    }
    if (answer.intent === 'bodypart' && answer.category) {
      const part = t(`cat.${answer.category}`)
      const plan = (answer.planExercises ?? []).map(name)
      const library = (answer.libraryExercises ?? []).map(name)
      const sets = answer.sets ?? 0
      const setsLabel = countLabel(t, 'count.sets', sets)
      if (plan.length === 0) {
        return (
          <div>
            <p className="sub">{t('coach.answerBodyLibrary', { part, list: library.join(sep) })}</p>
            {library.length > 0 ? (
              <div className="chip-row">
                {(answer.libraryExercises ?? []).map((id) => (
                  <button key={id} type="button" className="chip" onClick={() => onOpenExercise(id)}>
                    {name(id)}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )
      }
      return (
        <div>
          <p className="sub">
            {t('coach.answerBodyPlan', {
              part,
              list: plan.join(sep),
              days: (answer.dayKeys ?? []).map(dayLabel).join(sep),
              sets: setsLabel,
            })}
          </p>
          {sets < MIN_WEEKLY_SETS ? (
            <p className="sub">{t('coach.answerBodyLow', { min: MIN_WEEKLY_SETS })}</p>
          ) : null}
          {sets > MAX_WEEKLY_SETS ? (
            <p className="sub">{t('coach.answerBodyHigh', { max: MAX_WEEKLY_SETS })}</p>
          ) : null}
        </div>
      )
    }
    if (answer.intent === 'pain') {
      const avoid = (answer.avoid ?? []).map(name)
      if (avoid.length === 0) return <p className="sub">{t('coach.answerPainNoList')}</p>
      return <p className="sub">{t('coach.answerPain', { list: avoid.join(sep) })}</p>
    }
    return <p className="sub">{t('coach.answerFallback')}</p>
  }

  return (
    <Card>
      <h2>{t('coach.title')}</h2>
      <p className="sub">{t('coach.hint')}</p>
      <div className="chip-row">
        {(['qToday', 'qWeek', 'qVolume', 'qProgress', 'qStall', 'qPain'] as const).map((k) => (
          <button key={k} type="button" className="chip" onClick={() => ask(t(`coach.${k}`))}>
            {t(`coach.${k}`)}
          </button>
        ))}
      </div>
      <div className="row">
        <input
          className="input"
          value={question}
          placeholder={t('coach.placeholder')}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && question.trim()) ask(question.trim())
          }}
        />
        <button type="button" className="btn" onClick={() => question.trim() && ask(question.trim())}>
          {t('coach.ask')}
        </button>
      </div>
      {renderAnswer()}
    </Card>
  )
}
