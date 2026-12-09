import { describe, expect, it } from 'vitest'
import { backAction, type BackState } from '../src/navigation'

const base: BackState = { tab: 'home', editing: false, openExercise: false, inSession: false }

describe('android back button', () => {
  it('closes the app only from the home screen', () => {
    expect(backAction(base)).toBe('exit')
  })

  it('goes back to home from any other tab', () => {
    expect(backAction({ ...base, tab: 'library' })).toBe('goHome')
    expect(backAction({ ...base, tab: 'body' })).toBe('goHome')
    expect(backAction({ ...base, tab: 'profile' })).toBe('goHome')
  })

  it('closes an open exercise before touching the tab', () => {
    expect(backAction({ ...base, tab: 'library', openExercise: true })).toBe('closeExercise')
  })

  it('never drops a running session silently', () => {
    expect(backAction({ ...base, inSession: true })).toBe('askAboutSession')
    expect(backAction({ ...base, tab: 'profile', openExercise: true, inSession: true })).toBe('askAboutSession')
  })

  it('leaves the profile editor first, even over a session', () => {
    expect(backAction({ ...base, editing: true, inSession: true })).toBe('leaveEditor')
  })
})
