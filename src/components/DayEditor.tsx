import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EXERCISE_BY_ID } from '../data/exercises'
import type { Profile } from '../data/profile'
import {
  alternativesFor,
  dayCandidates,
  estimateProgramMinutes,
  insertSlot,
  moveSlot,
  removeSlot,
  setSlotReps,
  setSlotRest,
  setSlotSets,
  swapSlot,
} from '../engine/plan'
import type { Program } from '../engine/types'
import { countLabel } from '../i18n/count'

// Hand editing for one training day. Everything saves as he taps, so there is
// no save button to forget: the plan on the dashboard is the plan he just set.
export default function DayEditor({
  program,
  dayKey,
  profile,
  onChange,
  onClose,
}: {
  program: Program
  dayKey: string
  profile: Profile
  onChange: (next: Program) => void
  onClose: () => void
}) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const [swapAt, setSwapAt] = useState<number | null>(null)
  // The editor covers the whole screen, so the tab bar underneath it would only
  // be in the way of the last exercise.
  useEffect(() => {
    document.body.classList.add('editing')
    return () => document.body.classList.remove('editing')
  }, [])
  const day = program.days.find((d) => d.key === dayKey)
  if (!day) return null

  const level = profile.experience ?? 'beginner'
  const apply = (next: Program) => {
    setSwapAt(null)
    onChange(next)
  }
  const name = (id: string) => {
    const ex = EXERCISE_BY_ID[id]
    return ex ? (ar ? ex.nameAr : ex.nameEn) : id
  }
  // 90 reads as 1:30 on a watch and in the session timer, so the editor uses
  // the same shape instead of a raw second count.
  const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
  const candidates = dayCandidates(profile, day)

  return (
    <div className="editor">
      <div className="editor-inner">
        <div className="row between">
          <h2>{ar ? day.nameAr : day.nameEn}</h2>
          <button type="button" className="btn ghost tiny" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>
        <p className="sub">
          {countLabel(t, 'count.exercises', day.slots.length)} ·{' '}
          {countLabel(t, 'count.minutes', estimateProgramMinutes(day, level))}
        </p>

        <ul className="plan-list">
          {day.slots.map((slot, i) => (
            <li key={`${slot.exerciseId}-${i}`} className="plan-item">
              <div className="plan-row">
                <span className="plan-name">{name(slot.exerciseId)}</span>
                <span className="plan-dose">
                  {t('dash.planSets', { sets: slot.sets, reps: `${slot.repsLow}-${slot.repsHigh}` })}
                </span>
              </div>
              <div className="row wrap editor-controls">
                <span className="stepper">
                  <button
                    type="button"
                    className="btn tiny"
                    aria-label={t('plan.fewer')}
                    disabled={slot.sets <= 1}
                    onClick={() => apply(setSlotSets(program, day.key, i, slot.sets - 1))}
                  >
                    −
                  </button>
                  <strong>{countLabel(t, 'count.sets', slot.sets)}</strong>
                  <button
                    type="button"
                    className="btn tiny"
                    aria-label={t('plan.more')}
                    disabled={slot.sets >= 8}
                    onClick={() => apply(setSlotSets(program, day.key, i, slot.sets + 1))}
                  >
                    +
                  </button>
                </span>
                <span className="stepper">
                  <button
                    type="button"
                    className="btn tiny"
                    aria-label={t('plan.repsFewer')}
                    disabled={slot.repsLow <= 1}
                    onClick={() => apply(setSlotReps(program, day.key, i, -1))}
                  >
                    −
                  </button>
                  <strong>{`${slot.repsLow}-${slot.repsHigh} ${t('plan.reps')}`}</strong>
                  <button
                    type="button"
                    className="btn tiny"
                    aria-label={t('plan.repsMore')}
                    disabled={slot.repsHigh >= 30}
                    onClick={() => apply(setSlotReps(program, day.key, i, 1))}
                  >
                    +
                  </button>
                </span>
                <span className="stepper">
                  <button
                    type="button"
                    className="btn tiny"
                    aria-label={t('plan.restLess')}
                    disabled={slot.restSec <= 15}
                    onClick={() => apply(setSlotRest(program, day.key, i, slot.restSec - 15))}
                  >
                    −
                  </button>
                  <strong>{`${clock(slot.restSec)} ${t('plan.rest')}`}</strong>
                  <button
                    type="button"
                    className="btn tiny"
                    aria-label={t('plan.restMore')}
                    disabled={slot.restSec >= 300}
                    onClick={() => apply(setSlotRest(program, day.key, i, slot.restSec + 15))}
                  >
                    +
                  </button>
                </span>
                <span className="stepper">
                  <button
                    type="button"
                    className="btn tiny"
                    aria-label={t('plan.moveUp')}
                    disabled={i === 0}
                    onClick={() => apply(moveSlot(program, day.key, i, i - 1))}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn tiny"
                    aria-label={t('plan.moveDown')}
                    disabled={i === day.slots.length - 1}
                    onClick={() => apply(moveSlot(program, day.key, i, i + 1))}
                  >
                    ↓
                  </button>
                </span>
                <button
                  type="button"
                  className="btn tiny"
                  onClick={() => setSwapAt(swapAt === i ? null : i)}
                >
                  {t('dash.planSwap')}
                </button>
                <button
                  type="button"
                  className="btn tiny ghost"
                  aria-label={`${t('plan.remove')}: ${name(slot.exerciseId)}`}
                  disabled={day.slots.length <= 1}
                  onClick={() => apply(removeSlot(program, day.key, i))}
                >
                  {t('plan.remove')}
                </button>
              </div>
              {swapAt === i ? (
                <div className="swap-panel">
                  <p className="sub">{t('dash.planSwapTitle')}</p>
                  <div className="row wrap">
                    {alternativesFor(profile, day, slot.exerciseId).map((alt) => (
                      <button
                        key={alt.id}
                        type="button"
                        className="btn tiny"
                        onClick={() =>
                          apply(swapSlot(program, day.key, i, alt, level, program.goal))
                        }
                      >
                        {ar ? alt.nameAr : alt.nameEn}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>

        <div className="editor-add">
          <h3>{t('plan.addTitle')}</h3>
          {candidates.length > 0 ? (
            <div className="row wrap">
              {candidates.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="btn tiny"
                  onClick={() => apply(insertSlot(program, day.key, c, level, program.goal))}
                >
                  + {ar ? c.nameAr : c.nameEn}
                </button>
              ))}
            </div>
          ) : (
            <p className="sub">{t('plan.addEmpty')}</p>
          )}
        </div>

        <p className="note">{t('plan.editHint')}</p>
      </div>
    </div>
  )
}
