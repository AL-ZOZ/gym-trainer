export type Level = 'beginner' | 'intermediate' | 'advanced'
export type Mechanics = 'compound' | 'isolation'
export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'cable'
  | 'smith'
  | 'bodyweight'
  | 'band'
  | 'kettlebell'
export type Category = 'chest' | 'back' | 'shoulders' | 'arms' | 'core' | 'legs' | 'fullbody'

export type MuscleId =
  | 'pec_major'
  | 'pec_minor'
  | 'delt_ant'
  | 'delt_lat'
  | 'delt_post'
  | 'traps'
  | 'lats'
  | 'rhomboids'
  | 'biceps'
  | 'triceps'
  | 'brachialis'
  | 'forearm_flex'
  | 'forearm_ext'
  | 'rectus_abdominis'
  | 'obliques_ext'
  | 'obliques_int'
  | 'transversus'
  | 'erector'
  | 'quads'
  | 'hamstrings'
  | 'glute_max'
  | 'glute_med'
  | 'adductors'
  | 'gastroc'
  | 'soleus'
  | 'tib_ant'

export interface Exercise {
  id: string
  nameEn: string
  nameAr: string
  category: Category
  equipment: Equipment
  level: Level
  mechanics: Mechanics
  // A hold is counted in seconds, not reps, and has no load to log.
  timed?: boolean
  primary: MuscleId[]
  secondary: MuscleId[]
  setupEn: string
  setupAr: string
  stepsEn: [string, string, string]
  stepsAr: [string, string, string]
  breathingEn: string
  breathingAr: string
  mistakesEn: [string, string]
  mistakesAr: [string, string]
  cueEn: string
  cueAr: string
}

export interface Muscle {
  id: MuscleId
  nameEn: string
  nameAr: string
  group: 'upper' | 'core' | 'lower'
  actionEn: string
  actionAr: string
}
