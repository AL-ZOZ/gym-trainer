import { db } from './db'
import { EMPTY_PROFILE, type Profile } from '../data/profile'
import type { Program } from '../engine/types'
import type { SessionLog } from '../engine/session'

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

export async function loadProgram(): Promise<Program | null> {
  return (await db.programs.get('current')) ?? null
}

export async function saveProgram(p: Program): Promise<Program> {
  await db.programs.put(p)
  return p
}

export async function clearProgram(): Promise<void> {
  await db.programs.clear()
}

export async function saveLog(log: SessionLog): Promise<SessionLog> {
  await db.logs.put(log)
  return log
}

export async function loadLogs(): Promise<SessionLog[]> {
  return db.logs.orderBy('date').reverse().toArray()
}
