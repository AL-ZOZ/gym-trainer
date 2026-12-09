import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Chip } from '../components/ui'
import { ALL_EXERCISES } from '../data/exercises'
import { moverFor } from '../engine/mover'
import type { Category, Equipment, Exercise } from '../data/types'

const CATEGORIES: Category[] = ['chest', 'back', 'shoulders', 'arms', 'core', 'legs', 'fullbody']
const EQUIPMENT: Equipment[] = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'band', 'kettlebell']

export default function Library({ onOpen }: { onOpen: (e: Exercise) => void }) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [equipment, setEquipment] = useState<Equipment | 'all'>('all')

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    return ALL_EXERCISES.filter((e) => {
      if (category !== 'all' && e.category !== category) return false
      if (equipment !== 'all' && e.equipment !== equipment) return false
      if (!q) return true
      return (
        e.nameEn.toLowerCase().includes(q) ||
        e.nameAr.includes(query.trim()) ||
        e.primary.some((m) => m.includes(q))
      )
    })
  }, [query, category, equipment])

  return (
    <main className="screen">
      <h1>{t('lib.title')}</h1>
      <input
        className="input"
        value={query}
        placeholder={t('lib.search')}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="chip-row">
        <Chip active={category === 'all'} onClick={() => setCategory('all')}>
          {t('common.all')}
        </Chip>
        {CATEGORIES.map((c) => (
          <Chip key={c} active={category === c} onClick={() => setCategory(c)}>
            {t(`cat.${c}`)}
          </Chip>
        ))}
      </div>

      <div className="chip-row">
        <Chip active={equipment === 'all'} onClick={() => setEquipment('all')}>
          {t('common.all')}
        </Chip>
        {EQUIPMENT.map((eq) => (
          <Chip key={eq} active={equipment === eq} onClick={() => setEquipment(eq)}>
            {t(`equip.${eq}`)}
          </Chip>
        ))}
      </div>

      <p className="sub">{t('lib.results', { count: results.length })}</p>

      {results.length === 0 ? (
        <p className="sub">{t('lib.empty')}</p>
      ) : (
        <div className="list">
          {results.map((e, i) => (
            <button key={e.id} type="button" className="ex-row" onClick={() => onOpen(e)}>
              <span className="ex-num">{String(i + 1).padStart(2, '0')}</span>
              <span className="ex-main">
                <span className="ex-name">{ar ? e.nameAr : e.nameEn}</span>
                <span className="ex-alt" dir={ar ? 'ltr' : 'rtl'}>
                  {ar ? e.nameEn : e.nameAr}
                </span>
              </span>
              <span className="pill">{t(`equip.${e.equipment}`)}</span>
              {moverFor(e.id) ? <span className="pill pill-3d">3D</span> : null}
            </button>
          ))}
        </div>
      )}
    </main>
  )
}
