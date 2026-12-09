import type { MuscleId } from './types'

// The 3D body ships grouped muscle meshes (upper arm, back, calf...), not one
// mesh per muscle. This maps each mesh to the muscles it actually contains so
// the app can light up the right mesh for any muscle in the library.
export const MESH_TO_MUSCLES: Record<string, MuscleId[]> = {
  chest_muscles_l: ['pec_major', 'pec_minor'],
  chest_muscles_r: ['pec_major', 'pec_minor'],
  deltoid_l: ['delt_ant', 'delt_lat', 'delt_post'],
  deltoid_r: ['delt_ant', 'delt_lat', 'delt_post'],
  shoulder_muscles_l: ['delt_post', 'traps'],
  shoulder_muscles_r: ['delt_post', 'traps'],
  trapezius_l: ['traps'],
  trapezius_r: ['traps'],
  neck_muscles_l: ['traps'],
  neck_muscles_r: ['traps'],
  back_muscles_l: ['lats', 'rhomboids', 'erector'],
  back_muscles_r: ['lats', 'rhomboids', 'erector'],
  upper_arm_muscles_l: ['biceps', 'triceps', 'brachialis'],
  upper_arm_muscles_r: ['biceps', 'triceps', 'brachialis'],
  forearm_muscles_l: ['forearm_flex', 'forearm_ext'],
  forearm_muscles_r: ['forearm_flex', 'forearm_ext'],
  abdominal_muscles: ['rectus_abdominis', 'obliques_ext', 'obliques_int', 'transversus'],
  gluteal_l: ['glute_max', 'glute_med'],
  gluteal_r: ['glute_max', 'glute_med'],
  quadriceps_l: ['quads'],
  quadriceps_r: ['quads'],
  hamstrings_l: ['hamstrings'],
  hamstrings_r: ['hamstrings'],
  adductors_l: ['adductors'],
  adductors_r: ['adductors'],
  iliopsoas_l: ['quads'],
  iliopsoas_r: ['quads'],
  calf_l: ['gastroc', 'soleus'],
  calf_r: ['gastroc', 'soleus'],
  shin_muscles_l: ['tib_ant'],
  shin_muscles_r: ['tib_ant'],
}

export const MUSCLE_TO_MESHES: Partial<Record<MuscleId, string[]>> = (() => {
  const out: Partial<Record<MuscleId, string[]>> = {}
  for (const [mesh, muscles] of Object.entries(MESH_TO_MUSCLES)) {
    for (const muscle of muscles) {
      out[muscle] = [...(out[muscle] ?? []), mesh]
    }
  }
  return out
})()

export const GROUP_LABEL: Record<string, { ar: string; en: string }> = {
  chest_muscles_l: { ar: 'عضلات الصدر', en: 'Chest muscles' },
  chest_muscles_r: { ar: 'عضلات الصدر', en: 'Chest muscles' },
  deltoid_l: { ar: 'العضلة الدالية', en: 'Deltoid' },
  deltoid_r: { ar: 'العضلة الدالية', en: 'Deltoid' },
  shoulder_muscles_l: { ar: 'عضلات حزام الكتف', en: 'Shoulder girdle' },
  shoulder_muscles_r: { ar: 'عضلات حزام الكتف', en: 'Shoulder girdle' },
  trapezius_l: { ar: 'شبه المنحرفة', en: 'Trapezius' },
  trapezius_r: { ar: 'شبه المنحرفة', en: 'Trapezius' },
  neck_muscles_l: { ar: 'عضلات الرقبة', en: 'Neck muscles' },
  neck_muscles_r: { ar: 'عضلات الرقبة', en: 'Neck muscles' },
  back_muscles_l: { ar: 'عضلات الظهر', en: 'Back muscles' },
  back_muscles_r: { ar: 'عضلات الظهر', en: 'Back muscles' },
  upper_arm_muscles_l: { ar: 'عضلات الذراع العلوية', en: 'Upper arm' },
  upper_arm_muscles_r: { ar: 'عضلات الذراع العلوية', en: 'Upper arm' },
  forearm_muscles_l: { ar: 'عضلات الساعد', en: 'Forearm' },
  forearm_muscles_r: { ar: 'عضلات الساعد', en: 'Forearm' },
  abdominal_muscles: { ar: 'عضلات البطن', en: 'Abdominals' },
  gluteal_l: { ar: 'عضلات الألوية', en: 'Glutes' },
  gluteal_r: { ar: 'عضلات الألوية', en: 'Glutes' },
  quadriceps_l: { ar: 'رباعية الرؤوس', en: 'Quadriceps' },
  quadriceps_r: { ar: 'رباعية الرؤوس', en: 'Quadriceps' },
  hamstrings_l: { ar: 'الفخذ الخلفية', en: 'Hamstrings' },
  hamstrings_r: { ar: 'الفخذ الخلفية', en: 'Hamstrings' },
  adductors_l: { ar: 'المقربات', en: 'Adductors' },
  adductors_r: { ar: 'المقربات', en: 'Adductors' },
  iliopsoas_l: { ar: 'قابضة الورك', en: 'Hip flexor' },
  iliopsoas_r: { ar: 'قابضة الورك', en: 'Hip flexor' },
  calf_l: { ar: 'السمانة', en: 'Calf' },
  calf_r: { ar: 'السمانة', en: 'Calf' },
  shin_muscles_l: { ar: 'أمام الساق', en: 'Shin' },
  shin_muscles_r: { ar: 'أمام الساق', en: 'Shin' },
}
