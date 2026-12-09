import { useTranslation } from 'react-i18next'
import { Card, Pill, Stat } from './ui'
import { nutritionTargets } from '../engine/nutrition'
import type { Profile } from '../data/profile'

const FIELD_KEY: Record<string, string> = {
  age: 'field.age',
  heightCm: 'field.height',
  weightKg: 'field.weight',
}

export default function NutritionCard({ profile }: { profile: Profile }) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const sep = ar ? '، ' : ', '
  const targets = nutritionTargets(profile)

  return (
    <Card>
      <div className="row between">
        <h2>{t('nutrition.title')}</h2>
        <Pill>{t('nutrition.optional')}</Pill>
      </div>
      {!targets.complete ? (
        <p className="sub">
          {t('nutrition.needProfile', {
            fields: targets.missing.map((f) => t(FIELD_KEY[f])).join(sep),
          })}
        </p>
      ) : (
        <>
          <div className="stats">
            <Stat value={targets.calories} label={t('nutrition.calories')} />
            <Stat value={`${targets.proteinG} ${t('nutrition.gram')}`} label={t('nutrition.protein')} />
            <Stat value={`${targets.fatG} ${t('nutrition.gram')}`} label={t('nutrition.fat')} />
            <Stat value={`${targets.carbsG} ${t('nutrition.gram')}`} label={t('nutrition.carbs')} />
          </div>
          <p className="sub">
            {t('nutrition.why', { bmr: targets.bmr, maintenance: targets.maintenance })}
          </p>
          <p className="sub faint">{t('nutrition.note')}</p>
        </>
      )}
    </Card>
  )
}
