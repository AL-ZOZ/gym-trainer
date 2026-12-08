import type { Muscle, MuscleId } from './types'

export const MUSCLES: Muscle[] = [
  { id: 'pec_major', nameEn: 'Pectoralis Major', nameAr: 'العضلة الصدرية الكبرى', group: 'upper', actionEn: 'Adducts and internally rotates the arm, flexes the shoulder.', actionAr: 'تقرّب الذراع وتديرها للداخل، وتثني مفصل الكتف.' },
  { id: 'pec_minor', nameEn: 'Pectoralis Minor', nameAr: 'العضلة الصدرية الصغرى', group: 'upper', actionEn: 'Draws the shoulder blade forward and down.', actionAr: 'تسحب لوح الكتف للأمام وللأسفل.' },
  { id: 'delt_ant', nameEn: 'Anterior Deltoid', nameAr: 'العضلة الدالية الأمامية', group: 'upper', actionEn: 'Flexes and internally rotates the shoulder.', actionAr: 'تثني مفصل الكتف وتديره للداخل.' },
  { id: 'delt_lat', nameEn: 'Lateral Deltoid', nameAr: 'العضلة الدالية الجانبية', group: 'upper', actionEn: 'Abducts the arm away from the body.', actionAr: 'تبعّد الذراع عن الجسم.' },
  { id: 'delt_post', nameEn: 'Posterior Deltoid', nameAr: 'العضلة الدالية الخلفية', group: 'upper', actionEn: 'Extends and externally rotates the shoulder.', actionAr: 'تمدّ مفصل الكتف وتديره للخارج.' },
  { id: 'traps', nameEn: 'Trapezius', nameAr: 'العضلة شبه المنحرفة', group: 'upper', actionEn: 'Elevates, retracts and rotates the shoulder blade; extends the neck.', actionAr: 'ترفع لوح الكتف وتقرّبه للعمود الفقري وتديره، وتمدّ الرقبة.' },
  { id: 'lats', nameEn: 'Latissimus Dorsi', nameAr: 'العضلة الظهرية العريضة', group: 'upper', actionEn: 'Extends, adducts and internally rotates the arm.', actionAr: 'تمدّ الذراع وتقرّبها للجسم وتديرها للداخل.' },
  { id: 'rhomboids', nameEn: 'Rhomboids', nameAr: 'العضلات المعينية', group: 'upper', actionEn: 'Retracts and downwardly rotates the shoulder blade.', actionAr: 'تقرّب لوح الكتف ناحية العمود الفقري وتديره لأسفل.' },
  { id: 'biceps', nameEn: 'Biceps Brachii', nameAr: 'العضلة ذات الرأسين العضدية', group: 'upper', actionEn: 'Flexes the elbow and supinates the forearm.', actionAr: 'تثني مفصل الكوع وتدير الساعد للخارج.' },
  { id: 'triceps', nameEn: 'Triceps Brachii', nameAr: 'العضلة ثلاثية الرؤوس العضدية', group: 'upper', actionEn: 'Extends the elbow; the long head also extends the shoulder.', actionAr: 'تمدّ مفصل الكوع، والرأس الطويل يمتد بالكتف أيضًا.' },
  { id: 'brachialis', nameEn: 'Brachialis', nameAr: 'العضلة العضدية', group: 'upper', actionEn: 'Flexes the elbow in every forearm position.', actionAr: 'تثني الكوع في كل أوضاع الساعد.' },
  { id: 'forearm_flex', nameEn: 'Forearm Flexors', nameAr: 'عضلات الساعد القابضة', group: 'upper', actionEn: 'Flex the wrist and fingers, and support the grip.', actionAr: 'تثني الرسغ والأصابع وتدعم القبضة.' },
  { id: 'forearm_ext', nameEn: 'Forearm Extensors', nameAr: 'عضلات الساعد الباسطة', group: 'upper', actionEn: 'Extend the wrist and stabilise the grip.', actionAr: 'تمدّ الرسغ وتثبّت القبضة.' },
  { id: 'rectus_abdominis', nameEn: 'Rectus Abdominis', nameAr: 'العضلة المستقيمة البطنية', group: 'core', actionEn: 'Flexes the trunk and resists extension of the spine.', actionAr: 'تثني الجذع وتقاوم انبساط العمود الفقري.' },
  { id: 'obliques_ext', nameEn: 'External Oblique', nameAr: 'العضلة المائلة الخارجية', group: 'core', actionEn: 'Rotates and side-bends the trunk.', actionAr: 'تدير الجذع وتثنيه للجانب.' },
  { id: 'obliques_int', nameEn: 'Internal Oblique', nameAr: 'العضلة المائلة الداخلية', group: 'core', actionEn: 'Rotates the trunk to the same side and compresses the abdomen.', actionAr: 'تدير الجذع لنفس الجهة وتضغط البطن.' },
  { id: 'transversus', nameEn: 'Transverse Abdominis', nameAr: 'العضلة المستعرضة البطنية', group: 'core', actionEn: 'Compresses the abdomen and braces the spine.', actionAr: 'تضغط البطن وتثبّت العمود الفقري.' },
  { id: 'erector', nameEn: 'Erector Spinae', nameAr: 'العضلة الناصبة للفقرات', group: 'core', actionEn: 'Extends and holds the spine upright.', actionAr: 'تمدّ العمود الفقري وتحافظ على استقامته.' },
  { id: 'quads', nameEn: 'Quadriceps', nameAr: 'العضلة رباعية الرؤوس', group: 'lower', actionEn: 'Extends the knee; the rectus femoris also flexes the hip.', actionAr: 'تمدّ الركبة، والمستقيمة الفخذية تثني الورك أيضًا.' },
  { id: 'hamstrings', nameEn: 'Hamstrings', nameAr: 'عضلات الفخذ الخلفية', group: 'lower', actionEn: 'Flex the knee and extend the hip.', actionAr: 'تثني الركبة وتمدّ الورك.' },
  { id: 'glute_max', nameEn: 'Gluteus Maximus', nameAr: 'العضلة الألوية الكبرى', group: 'lower', actionEn: 'Extends and externally rotates the hip.', actionAr: 'تمدّ الورك وتديره للخارج.' },
  { id: 'glute_med', nameEn: 'Gluteus Medius', nameAr: 'العضلة الألوية المتوسطة', group: 'lower', actionEn: 'Abducts the hip and stabilises the pelvis.', actionAr: 'تبعّد الورك وتثبّت الحوض.' },
  { id: 'adductors', nameEn: 'Hip Adductors', nameAr: 'العضلات المقربة للفخذ', group: 'lower', actionEn: 'Draw the thigh toward the midline.', actionAr: 'تقرّب الفخذ ناحية خط المنتصف.' },
  { id: 'gastroc', nameEn: 'Gastrocnemius', nameAr: 'العضلة التوأمية (السمانة)', group: 'lower', actionEn: 'Points the foot down and bends the knee.', actionAr: 'تمدّ القدم لأسفل وتثني الركبة.' },
  { id: 'soleus', nameEn: 'Soleus', nameAr: 'العضلة النعلية', group: 'lower', actionEn: 'Points the foot down with the knee bent.', actionAr: 'تمدّ القدم لأسفل والركبة مثنية.' },
  { id: 'tib_ant', nameEn: 'Tibialis Anterior', nameAr: 'العضلة الظنبوبية الأمامية', group: 'lower', actionEn: 'Lifts the foot upward and controls the descent of the heel.', actionAr: 'ترفع مشط القدم وتتحكم في نزول الكعب.' },
]

export const MUSCLE_BY_ID: Record<MuscleId, Muscle> = Object.fromEntries(
  MUSCLES.map((m) => [m.id, m]),
) as Record<MuscleId, Muscle>
