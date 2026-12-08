import type { TFunction } from 'i18next'

// Arabic needs real plural categories: one, two, a few (3-10), many (11-99).
// i18next picks the right suffix from the count, so every visible number goes
// through here instead of a bare "{{n}} مجموعة".
export function countLabel(t: TFunction, base: string, n: number, extra: Record<string, unknown> = {}): string {
  return t(base, { count: n, ...extra }) as string
}
