import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Card, Chip, KV } from '../components/ui'
import type { Lang, Profile as ProfileModel } from '../data/profile'

export default function Profile({
  profile,
  onEdit,
  onLang,
  onReset,
}: {
  profile: ProfileModel
  onEdit: () => void
  onLang: (l: Lang) => void
  onReset: () => void
}) {
  const { t } = useTranslation()
  const [confirming, setConfirming] = useState(false)

  return (
    <main className="screen">
      <h1>{t('profile.title')}</h1>

      <Card>
        <h2>{t('profile.language')}</h2>
        <div className="row wrap">
          <Chip active={profile.language === 'ar'} onClick={() => onLang('ar')}>
            العربية
          </Chip>
          <Chip active={profile.language === 'en'} onClick={() => onLang('en')}>
            English
          </Chip>
        </div>
        <p className="note">{t('profile.languageHint')}</p>
      </Card>

      <Card>
        <div className="row between">
          <h2>{t('dash.profileTitle')}</h2>
          <button type="button" className="btn ghost" style={{ padding: '7px 14px' }} onClick={onEdit}>
            {t('common.edit')}
          </button>
        </div>
        <KV k={t('field.age')} v={profile.age ?? '-'} />
        <KV k={t('field.height')} v={profile.heightCm ? `${profile.heightCm} ${t('field.heightUnit')}` : '-'} />
        <KV k={t('field.weight')} v={profile.weightKg ? `${profile.weightKg} ${t('field.weightUnit')}` : '-'} />
        <KV k={t('field.experience')} v={profile.experience ? t(`level.${profile.experience}`) : '-'} />
        <KV k={t('field.goal')} v={profile.goal ? t(`goal.${profile.goal}`) : '-'} />
        <KV k={t('field.place')} v={profile.place ? t(`place.${profile.place}`) : '-'} />
        <KV k={t('field.days')} v={profile.daysPerWeek ?? '-'} />
        <KV k={t('field.session')} v={profile.sessionMinutes ? `${profile.sessionMinutes} ${t('field.minutesUnit')}` : '-'} />
        {profile.injuries.trim() ? <KV k={t('field.injuries')} v={profile.injuries.trim()} /> : null}
        {profile.preferences.trim() ? <KV k={t('field.preferences')} v={profile.preferences.trim()} /> : null}
      </Card>

      <Card className="tight">
        <h3>{t('profile.dataTitle')}</h3>
        <p className="note">{t('profile.dataBody')}</p>
        <p className="note">
          {t('profile.version')} 0.1.0 · {profile.updatedAt ? new Date(profile.updatedAt).toLocaleDateString() : '-'}
        </p>
      </Card>

      <Card className="tight">
        <h3>{t('profile.sources')}</h3>
        <p className="note">{t('profile.sourcesBody')}</p>
      </Card>

      {!confirming ? (
        <button type="button" className="btn danger" onClick={() => setConfirming(true)}>
          {t('profile.reset')}
        </button>
      ) : (
        <Card className="tight">
          <p className="sub">{t('profile.resetConfirm')}</p>
          <div className="footer-bar">
            <button type="button" className="btn ghost" onClick={() => setConfirming(false)}>
              {t('profile.resetNo')}
            </button>
            <button type="button" className="btn danger" onClick={onReset}>
              {t('profile.resetYes')}
            </button>
          </div>
        </Card>
      )}
    </main>
  )
}
