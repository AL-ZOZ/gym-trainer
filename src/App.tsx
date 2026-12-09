import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import { useTranslation } from 'react-i18next'
import { BottomNav } from './components/ui'
import { applyLang, type Lang } from './i18n'
import { loadLanguage, loadProfile, saveLanguage, saveProfile, clearProfile } from './db/repo'
import { EXERCISE_BY_ID } from './data/exercises'
import { EMPTY_PROFILE, type Profile } from './data/profile'
import type { Exercise } from './data/types'
import Onboarding from './screens/Onboarding'
import Dashboard from './screens/Dashboard'
import Library from './screens/Library'
import ExerciseDetail from './screens/ExerciseDetail'
import ProfileScreen from './screens/Profile'
import Session from './screens/Session'
import Anatomy from './screens/Anatomy'
import type { ProgramDay } from './engine/types'
import { backAction } from './navigation'

type Tab = 'home' | 'library' | 'body' | 'profile'

export default function App() {
  const { t } = useTranslation()
  const [ready, setReady] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [tab, setTab] = useState<Tab>('home')
  const [editing, setEditing] = useState(false)
  const [open, setOpen] = useState<Exercise | null>(null)
  const [sessionDay, setSessionDay] = useState<ProgramDay | null>(null)

  useEffect(() => {
    void (async () => {
      const lang = await loadLanguage()
      if (lang) applyLang(lang)
      const p = await loadProfile()
      if (p) {
        setProfile(p)
        applyLang(p.language)
      }
      setReady(true)
    })()
  }, [])

  // Android has a back gesture and the web view has no history to walk, so the
  // app decides what back means instead of closing over a running session.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const listener = CapApp.addListener('backButton', () => {
      const action = backAction({
        tab,
        editing,
        openExercise: open !== null,
        inSession: sessionDay !== null,
      })
      if (action === 'leaveEditor') {
        if (profile) setEditing(false)
        else void CapApp.exitApp()
        return
      }
      if (action === 'askAboutSession') {
        if (window.confirm(t('back.sessionConfirm'))) void CapApp.exitApp()
        return
      }
      if (action === 'closeExercise') {
        setOpen(null)
        return
      }
      if (action === 'goHome') {
        setTab('home')
        return
      }
      void CapApp.exitApp()
    })
    return () => {
      void listener.then((handle) => handle.remove())
    }
  }, [tab, editing, open, sessionDay, profile, t])

  const handleLang = (lang: Lang) => {
    applyLang(lang)
    void saveLanguage(lang)
    setProfile((p) => {
      if (!p) return p
      const next = { ...p, language: lang }
      void saveProfile(next)
      return next
    })
  }

  const handleSave = async (p: Profile) => {
    const saved = await saveProfile(p)
    applyLang(saved.language)
    await saveLanguage(saved.language)
    setProfile(saved)
    setEditing(false)
  }

  const handleDays = async (days: number) => {
    if (!profile) return
    const saved = await saveProfile({ ...profile, daysPerWeek: days })
    setProfile(saved)
  }

  const handleReset = async () => {
    await clearProfile()
    setProfile(null)
    setEditing(false)
    setTab('home')
  }

  if (!ready) {
    return (
      <div className="app">
        <p className="sub" style={{ marginTop: 40 }}>
          {t('common.loading')}
        </p>
      </div>
    )
  }

  if (!profile || editing) {
    return (
      <Onboarding
        initial={profile ?? { ...EMPTY_PROFILE, language: 'ar' }}
        editing={editing}
        onSave={handleSave}
        onLang={handleLang}
      />
    )
  }

  if (sessionDay) {
    return <Session day={sessionDay} onClose={() => setSessionDay(null)} />
  }

  if (open) {
    return <ExerciseDetail exercise={open} onClose={() => setOpen(null)} />
  }

  return (
    <>
      <div className="app">
        <header className="topbar">
          <div className="brand">
            <span className="brand-name">{t('app.name')}</span>
            <span className="brand-tag">{t('app.tagline')}</span>
          </div>
          <button type="button" dir="auto" className="lang-btn" onClick={() => handleLang(profile.language === 'ar' ? 'en' : 'ar')}>
            {profile.language === 'ar' ? 'EN' : 'عربي'}
          </button>
        </header>

        {tab === 'home' && (
          <Dashboard
            profile={profile}
            onOpenLibrary={() => setTab('library')}
            onStartDay={(day) => setSessionDay(day)}
            onDaysChange={(days) => void handleDays(days)}
            onOpenExercise={(id) => setOpen(EXERCISE_BY_ID[id] ?? null)}
          />
        )}
        {tab === 'library' && <Library onOpen={setOpen} />}
        {tab === 'body' && <Anatomy onOpenExercise={setOpen} />}
        {tab === 'profile' && (
          <ProfileScreen
            profile={profile}
            onEdit={() => setEditing(true)}
            onLang={handleLang}
            onReset={() => void handleReset()}
          />
        )}
      </div>

      <BottomNav
        tab={tab}
        onTab={setTab}
        labels={{ home: t('nav.home'), library: t('nav.library'), body: t('nav.body'), profile: t('nav.profile') }}
      />
    </>
  )
}
