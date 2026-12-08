import { db } from './db'
import { EMPTY_PROFILE, type Profile } from '../data/profile'

export async function loadProfile(): Promise<Profile | null> {
  const row = await db.profiles.get('current')
  return row ?? null
}

export async function saveProfile(p: Profile): Promise<Profile> {
  const row: Profile = { ...p, id: 'current', updatedAt: new Date().toISOString() }
  await db.profiles.put(row)
  return row
}

export async function clearProfile(): Promise<void> {
  await db.profiles.clear()
  await db.settings.clear()
}

export async function loadLanguage(): Promise<'ar' | 'en' | null> {
  const row = await db.settings.get('language')
  if (row?.value === 'ar' || row?.value === 'en') return row.value
  return null
}

export async function saveLanguage(lang: 'ar' | 'en'): Promise<void> {
  await db.settings.put({ key: 'language', value: lang })
}

export function freshProfile(language: 'ar' | 'en'): Profile {
  return { ...EMPTY_PROFILE, language }
}
