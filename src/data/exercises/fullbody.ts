import type { Exercise } from '../types'

export const FULLBODY: Exercise[] = [
  {
    id: 'kettlebell-swing',
    nameEn: 'Kettlebell Swing',
    nameAr: 'تمرين الكيتل بل (سوينج)',
    category: 'fullbody',
    equipment: 'kettlebell',
    level: 'intermediate',
    mechanics: 'compound',
    primary: ['glute_max', 'hamstrings'],
    secondary: ['erector', 'transversus', 'lats', 'quads', 'forearm_flex'],
    setupEn: 'Stand with the kettlebell about a foot in front, hinge at the hips and grip it with both hands.',
    setupAr: 'قف والكيتل بل على بعد قدم قدامك، وانزل من الورك وامسكه بالإيدين.',
    stepsEn: [
      'Hike the bell back between the legs like a rugby pass.',
      'Snap the hips forward and let the bell float to chest height.',
      'Let it fall back and absorb it with the hips, not the arms.',
    ],
    stepsAr: [
      'ارجع بالكيتل بل بين الرجلين زي تمريرة رجبى.',
      'دفّ الحوض للأمام وسيب الكيتل بل يطلع لمستوى الصدر.',
      'سيبه ينزل واستقبله بالحوض مش بالذراعين.',
    ],
    breathingEn: 'Inhale on the back swing, exhale sharply at the top.',
    breathingAr: 'شهيق في الرجوع لورا، وزفير حاد فوق.',
    mistakesEn: ['Lifting the bell with the shoulders like a front raise.', 'Squatting instead of hinging.'],
    mistakesAr: ['رفع الكيتل بل بالكتفين زي الرفرفة الأمامية.', 'عمل سكوات بدل الانحناء من الورك.'],
    cueEn: 'The arms are ropes: the hips throw the bell.',
    cueAr: 'الذراعين حبال: الحوض هو اللي يرمي الكيتل بل.',
  },
]
