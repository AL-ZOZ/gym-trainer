// What the Android back gesture should do, decided from what is on screen.
// Kept as a pure function so the behaviour can be tested without a device.
export type BackAction = 'leaveEditor' | 'askAboutSession' | 'closeExercise' | 'goHome' | 'exit'

export interface BackState {
  tab: 'home' | 'library' | 'body' | 'profile'
  editing: boolean
  openExercise: boolean
  inSession: boolean
}

// The order follows the order the screens are drawn in: the editor covers
// everything, then a running session, then an open exercise, then a tab.
export function backAction(state: BackState): BackAction {
  if (state.editing) return 'leaveEditor'
  if (state.inSession) return 'askAboutSession'
  if (state.openExercise) return 'closeExercise'
  if (state.tab !== 'home') return 'goHome'
  return 'exit'
}
