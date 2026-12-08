import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Card, Chip, Field, NumberInput, TextArea } from '../components/ui'
import {
  EQUIPMENT_LIST,
  GOALS,
  LEVELS,
  PLACES,
  validateBasics,
  validatePlace,
  validateSchedule,
  validateTraining,
  type FieldError,
  type Goal,
  type Lang,
  type Place,
  type Profile,
  type Sex,
} from '../data/profile'
import type { Equipment, Level } from '../data/types'

const SEXES: Sex[] = ['male', 'female', 'unspecified']

function errFor(errors: FieldError[], field: string, t: (k: string) => string): string | undefined {
  const e = errors.find((x) => x.field === field)
  if (!e) return undefined
  return t(`common.${e.code}`)
}

export default function Onboarding({
  initial,
  editing,
  onSave,
  onLang,
}: {
  initial: Profile
  editing: boolean
  onSave: (p: Profile) => void
  onLang: (l: Lang) => void
}) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<Profile>(initial)
  const [step, setStep] = useState(editing ? 3 : 0)
  const [attempted, setAttempted] = useState(false)

  const steps = useMemo(
    () => [
      t('onboarding.stepBasics'),
      t('onboarding.stepTraining'),
      t('onboarding.stepPlace'),
      t('onboarding.stepSchedule'),
      t('onboarding.stepReview'),
    ],
    [t],
  )

  const errors = useMemo(() => {
    if (step === 0) return validateBasics(draft)
    if (step === 1) return validateTraining(draft)
    if (step === 2) return validatePlace(draft)
    if (step === 3) return validateSchedule(draft)
    return []
  }, [draft, step])

  const canAdvance = errors.length === 0
  const visible = attempted ? errors : []
  const advance = () => {
    if (!canAdvance) {
      setAttempted(true)
      return
    }
    setAttempted(false)
    setStep((s) => Math.min(s + 1, steps.length - 1))
  }
  const submit = () => {
    if (!canAdvance) {
      setAttempted(true)
      return
    }
    onSave(draft)
  }
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) =>
    setDraft((d) => ({ ...d, [key]: value }))

  const toggleEquipment = (e: Equipment) =>
    setDraft((d) => ({
      ...d,
      equipment: d.equipment.includes(e) ? d.equipment.filter((x) => x !== e) : [...d.equipment, e],
    }))

  const last = step === steps.length - 1

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-name">{editing ? t('profile.title') : t('onboarding.title')}</span>
          <span className="brand-tag">{t('onboarding.subtitle')}</span>
        </div>
        <button
          type="button"
          dir="auto"
          className="lang-btn"
          onClick={() => {
            const next: Lang = draft.language === 'ar' ? 'en' : 'ar'
            set('language', next)
            onLang(next)
          }}
        >
          {draft.language === 'ar' ? 'EN' : 'عربي'}
        </button>
      </header>

      <div className="progress" aria-hidden="true">
        {steps.map((s, i) => (
          <span key={s} className={i <= step ? 'on' : ''} />
        ))}
      </div>

      <main className="screen" style={{ marginTop: 14 }}>
        <div className="row between">
          <h1>{steps[step]}</h1>
          <span className="pill">{t('common.step', { current: step + 1, total: steps.length })}</span>
        </div>

        {step === 0 && (
          <Card>
            <Field label={`${t('field.age')} (${t('field.ageUnit')})`} error={errFor(visible, 'age', t)}>
              <NumberInput value={draft.age} onChange={(v) => set('age', v)} invalid={!!errFor(visible, 'age', t)} placeholder="24" />
            </Field>
            <Field group label={t('field.sex')} hint={t('common.optional')}>
              <div className="row wrap">
                {SEXES.map((s) => (
                  <Chip key={s} active={draft.sex === s} onClick={() => set('sex', s)}>
                    {t(`field.sex${s === 'male' ? 'Male' : s === 'female' ? 'Female' : 'Unspecified'}`)}
                  </Chip>
                ))}
              </div>
            </Field>
            <Field label={`${t('field.height')} (${t('field.heightUnit')})`} error={errFor(visible, 'heightCm', t)}>
              <NumberInput value={draft.heightCm} onChange={(v) => set('heightCm', v)} invalid={!!errFor(visible, 'heightCm', t)} placeholder="175" />
            </Field>
            <Field label={`${t('field.weight')} (${t('field.weightUnit')})`} error={errFor(visible, 'weightKg', t)}>
              <NumberInput value={draft.weightKg} onChange={(v) => set('weightKg', v)} invalid={!!errFor(visible, 'weightKg', t)} placeholder="78" />
            </Field>
          </Card>
        )}

        {step === 1 && (
          <Card>
            <Field group label={t('field.experience')} error={errFor(visible, 'experience', t)}>
              <div className="row wrap">
                {LEVELS.map((l: Level) => (
                  <Chip key={l} active={draft.experience === l} onClick={() => set('experience', l)}>
                    {t(`level.${l}`)}
                  </Chip>
                ))}
              </div>
            </Field>
            <div className="divider" />
            <Field group label={t('field.goal')} error={errFor(visible, 'goal', t)}>
              <div className="row wrap">
                {GOALS.map((g: Goal) => (
                  <Chip key={g} active={draft.goal === g} onClick={() => set('goal', g)}>
                    {t(`goal.${g}`)}
                  </Chip>
                ))}
              </div>
            </Field>
          </Card>
        )}

        {step === 2 && (
          <Card>
            <Field group label={t('field.place')} error={errFor(visible, 'place', t)}>
              <div className="row wrap">
                {PLACES.map((p: Place) => (
                  <Chip key={p} active={draft.place === p} onClick={() => set('place', p)}>
                    {t(`place.${p}`)}
                  </Chip>
                ))}
              </div>
            </Field>
            <div className="divider" />
            <Field group label={t('field.equipment')} error={errFor(visible, 'equipment', t)}>
              <div className="row wrap">
                {EQUIPMENT_LIST.map((e) => (
                  <Chip key={e} active={draft.equipment.includes(e)} onClick={() => toggleEquipment(e)}>
                    {t(`equip.${e}`)}
                  </Chip>
                ))}
              </div>
            </Field>
          </Card>
        )}

        {step === 3 && (
          <Card>
            <Field label={t('field.days')} error={errFor(visible, 'daysPerWeek', t)}>
              <div className="row wrap">
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <Chip key={d} active={draft.daysPerWeek === d} onClick={() => set('daysPerWeek', d)}>
                    {d}
                  </Chip>
                ))}
              </div>
            </Field>
            <div className="divider" />
            <Field label={`${t('field.session')} (${t('field.minutesUnit')})`} error={errFor(visible, 'sessionMinutes', t)}>
              <div className="row wrap">
                {[30, 45, 60, 75, 90].map((m) => (
                  <Chip key={m} active={draft.sessionMinutes === m} onClick={() => set('sessionMinutes', m)}>
                    {m}
                  </Chip>
                ))}
              </div>
            </Field>
            <div className="divider" />
            <Field label={t('field.injuries')}>
              <TextArea value={draft.injuries} onChange={(v) => set('injuries', v)} hint={t('field.injuriesHint')} />
            </Field>
            <Field label={t('field.preferences')}>
              <TextArea value={draft.preferences} onChange={(v) => set('preferences', v)} hint={t('field.preferencesHint')} />
            </Field>
          </Card>
        )}

        {step === 4 && (
          <Card>
            <div className="kv"><span className="k">{t('field.age')}</span><span className="v">{draft.age ?? '-'}</span></div>
            <div className="kv"><span className="k">{t('field.sex')}</span><span className="v">{t(`field.sex${draft.sex === 'male' ? 'Male' : draft.sex === 'female' ? 'Female' : 'Unspecified'}`)}</span></div>
            <div className="kv"><span className="k">{t('field.height')}</span><span className="v">{draft.heightCm ? `${draft.heightCm} ${t('field.heightUnit')}` : '-'}</span></div>
            <div className="kv"><span className="k">{t('field.weight')}</span><span className="v">{draft.weightKg ? `${draft.weightKg} ${t('field.weightUnit')}` : '-'}</span></div>
            <div className="divider" />
            <div className="kv"><span className="k">{t('field.experience')}</span><span className="v">{draft.experience ? t(`level.${draft.experience}`) : '-'}</span></div>
            <div className="kv"><span className="k">{t('field.goal')}</span><span className="v">{draft.goal ? t(`goal.${draft.goal}`) : '-'}</span></div>
            <div className="kv"><span className="k">{t('field.place')}</span><span className="v">{draft.place ? t(`place.${draft.place}`) : '-'}</span></div>
            <div className="kv"><span className="k">{t('field.equipment')}</span><span className="v">{draft.equipment.map((e) => t(`equip.${e}`)).join(' · ')}</span></div>
            <div className="kv"><span className="k">{t('field.days')}</span><span className="v">{draft.daysPerWeek ?? '-'}</span></div>
            <div className="kv"><span className="k">{t('field.session')}</span><span className="v">{draft.sessionMinutes ? `${draft.sessionMinutes} ${t('field.minutesUnit')}` : '-'}</span></div>
            <p className="note">{t('onboarding.reviewNote')}</p>
          </Card>
        )}

        <div className="footer-bar">
          {step > 0 && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setAttempted(false)
                setStep((s) => s - 1)
              }}
            >
              {t('common.back')}
            </button>
          )}
          {!last && (
            <button type="button" className="btn" onClick={advance}>
              {t('common.next')}
            </button>
          )}
          {last && (
            <button type="button" className="btn" onClick={submit}>
              {t('onboarding.start')}
            </button>
          )}
        </div>
      </main>
    </div>
  )
}
