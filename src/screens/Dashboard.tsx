import { useTranslation } from 'react-i18next'
import { Card, KV, Pill, Stat } from '../components/ui'
import { ALL_EXERCISES, coveredMuscles } from '../data/exercises'
import { MUSCLES, MUSCLE_BY_ID } from '../data/muscles'
import { bmi, type Profile } from '../data/profile'
import CoachCard from '../components/CoachCard'
import NutritionCard from '../components/NutritionCard'
import TodayPlan from './TodayPlan'
import type { ProgramDay } from '../engine/types'

export default function Dashboard({
  profile,
  onOpenLibrary,
  onStartDay,
  onDaysChange,
  onOpenExercise,
}: {
  profile: Profile
  onOpenLibrary: () => void
  onStartDay: (day: ProgramDay) => void
  onDaysChange: (days: number) => void
  onOpenExercise: (id: string) => void
}) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const hour = new Date().getHours()
  const covered = coveredMuscles()
  const missing = MUSCLES.filter((m) => !covered.has(m.id))
  const index = bmi(profile)

  return (
    <main className="screen">
      <div>
        <h1>{hour < 12 ? t('dash.greetingMorning') : t('dash.greetingEvening')}</h1>
      </div>

      <div className="stats">
        <Stat value={ALL_EXERCISES.length} label={t('dash.stats.exercises')} />
        <Stat value={`${covered.size}/${MUSCLES.length}`} label={t('dash.stats.muscles')} />
        <Stat value={profile.daysPerWeek ?? '-'} label={t('dash.stats.days')} />
        <Stat value={profile.sessionMinutes ?? '-'} label={t('dash.stats.session')} />
      </div>

      <TodayPlan profile={profile} onStart={onStartDay} onDaysChange={onDaysChange} />

      <CoachCard profile={profile} onOpenExercise={onOpenExercise} />

      <NutritionCard profile={profile} />

      <Card>
        <div className="row between">
          <h2>{t('dash.profileTitle')}</h2>
          {profile.goal ? <Pill tone="accent">{t(`goal.${profile.goal}`)}</Pill> : null}
        </div>
        <KV k={t('field.experience')} v={profile.experience ? t(`level.${profile.experience}`) : t('dash.notSet')} />
        <KV k={t('field.place')} v={profile.place ? t(`place.${profile.place}`) : t('dash.notSet')} />
        <KV k={t('field.equipment')} v={profile.equipment.map((e) => t(`equip.${e}`)).join(' · ')} />
        {index !== null ? <KV k="BMI" v={index} /> : null}
        {profile.injuries.trim() ? <KV k={t('field.injuries')} v={profile.injuries.trim()} /> : null}
      </Card>

      <Card>
        <h2>{t('dash.coverageTitle')}</h2>
        <p className="sub">{t('dash.coverageLine', { covered: covered.size, total: MUSCLES.length })}</p>
        {missing.length > 0 && (
          <p className="sub">
            {t('dash.coverageMissing', {
              list: missing.map((m) => (ar ? m.nameAr : m.nameEn)).join(' · '),
            })}
          </p>
        )}
        <div className="row wrap">
          {MUSCLES.slice(0, 6).map((m) => (
            <Pill key={m.id} tone={covered.has(m.id) ? 'accent' : 'warn'}>
              {ar ? m.nameAr : m.nameEn}
            </Pill>
          ))}
          <Pill>+{MUSCLES.length - 6}</Pill>
        </div>
      </Card>

      <Card>
        <h2>{t('dash.libraryTitle')}</h2>
        <p className="sub">{t('dash.libraryLine', { count: ALL_EXERCISES.length })}</p>
        <button type="button" className="btn" onClick={onOpenLibrary}>
          {t('dash.openLibrary')}
        </button>
      </Card>

      <Card className="tight">
        <h3>{t('dash.nextTitle')}</h3>
        <p className="note">{t('dash.nextBody')}</p>
      </Card>

      <p className="note center">
        {MUSCLE_BY_ID.quads.nameEn} · {MUSCLE_BY_ID.quads.nameAr}
      </p>
    </main>
  )
}
