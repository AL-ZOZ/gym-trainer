import { useTranslation } from 'react-i18next'
import { Pill } from '../components/ui'
import { MUSCLE_BY_ID } from '../data/muscles'
import type { Exercise } from '../data/types'

export default function ExerciseDetail({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const e = exercise
  const primary = e.primary.map((m) => MUSCLE_BY_ID[m])
  const secondary = e.secondary.map((m) => MUSCLE_BY_ID[m])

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
