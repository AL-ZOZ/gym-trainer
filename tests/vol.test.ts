import { it } from 'vitest'
import { EMPTY_PROFILE } from '../src/data/profile'
import { buildProgram } from '../src/engine/plan'
import { weeklyVolume, untrained, underTrained } from '../src/engine/volume'

it('volume report', () => {
  const p = buildProgram({ ...EMPTY_PROFILE, age: 24, heightCm: 175, weightKg: 78, experience: 'intermediate', goal: 'hypertrophy', place: 'commercialGym', equipment: ['barbell','dumbbell','cable','machine','bodyweight'] as any, daysPerWeek: 4, sessionMinutes: 60 })
  console.log(weeklyVolume(p).map((v) => `${v.muscle}:${v.sets}`).join(' '))
  console.log('untrained:', untrained(p).map((v) => v.muscle).join(','))
  console.log('under:', underTrained(p).map((v) => `${v.muscle}:${v.sets}`).join(','))
})
