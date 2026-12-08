import type { Exercise } from '../data/types'
import type { Avoided } from './types'

interface Rule {
  keys: RegExp
  ids: string[]
  reasonEn: string
  reasonAr: string
}

// Deliberately conservative and explainable: only exercises with a clear,
// well-documented conflict with the stated joint or movement are removed, and
// every removal is shown to the person with the reason.
const RULES: Rule[] = [
  {
    keys: /jump|قفز|نط/i,
    ids: ['jump-squat', 'box-jump', 'jump-lunge'],
    reasonEn: 'you asked to avoid jumping',
    reasonAr: 'إنت طلبت تتجنب القفز',
  },
  {
    keys: /knee|ركبة|ركبه|الركبة/i,
    ids: ['bulgarian-split-squat', 'walking-lunge', 'jump-squat', 'box-jump', 'jump-lunge'],
    reasonEn: 'knee-friendly selection',
    reasonAr: 'اختيار يراعي الركبة',
  },
  {
    keys: /lower back|back pain|ظهر|ضهر|أسفل الظهر/i,
    ids: ['conventional-deadlift', 'barbell-row', 'back-extension'],
    reasonEn: 'lower-back-friendly selection',
    reasonAr: 'اختيار يراعي أسفل الظهر',
  },
  {
    keys: /shoulder|كتف/i,
    ids: ['overhead-barbell-press', 'bench-dip', 'upright-row'],
    reasonEn: 'shoulder-friendly selection',
    reasonAr: 'اختيار يراعي الكتف',
  },
  {
    keys: /wrist|رسغ/i,
    ids: ['push-up', 'push-up-plus', 'barbell-wrist-curl', 'reverse-wrist-curl', 'farmers-carry'],
    reasonEn: 'wrist-friendly selection',
    reasonAr: 'اختيار يراعي الرسغ',
  },
  {
    keys: /elbow|كوع/i,
    ids: ['skull-crusher', 'preacher-curl', 'bench-dip'],
    reasonEn: 'elbow-friendly selection',
    reasonAr: 'اختيار يراعي الكوع',
  },
]

export function avoidedFor(injuries: string): Avoided[] {
  const text = (injuries ?? '').trim()
  if (!text) return []
  const out: Avoided[] = []
  const seen = new Set<string>()
  for (const rule of RULES) {
    if (!rule.keys.test(text)) continue
    for (const id of rule.ids) {
      if (seen.has(id)) continue
      seen.add(id)
      out.push({ exerciseId: id, reason: rule.reasonEn })
    }
  }
  return out
}

export function avoidReasonAr(injuries: string, exerciseId: string): string | null {
  const text = (injuries ?? '').trim()
  if (!text) return null
  for (const rule of RULES) {
    if (rule.keys.test(text) && rule.ids.includes(exerciseId)) return rule.reasonAr
  }
  return null
}

export function filterExercises(exercises: Exercise[], injuries: string): Exercise[] {
  const avoided = new Set(avoidedFor(injuries).map((a) => a.exerciseId))
  return exercises.filter((e) => !avoided.has(e.id))
}
