import { describe, expect, it } from 'vitest'
import { MESH_TO_MUSCLES } from '../src/data/anatomy3d'
import { meshPick } from '../src/engine/pick'

describe('tapping the model', () => {
  it('picks the muscle outright when the mesh holds only one', () => {
    expect(meshPick('quadriceps_l')).toEqual({ group: 'quadriceps_l', muscle: 'quads' })
    expect(meshPick('shin_muscles_r')).toEqual({ group: 'shin_muscles_r', muscle: 'tib_ant' })
  })

  it('asks which muscle when the mesh holds several', () => {
    const chest = meshPick('chest_muscles_l')
    expect(chest?.group).toBe('chest_muscles_l')
    expect(chest?.muscle).toBeNull()
    expect(meshPick('upper_arm_muscles_r')?.muscle).toBeNull()
  })

  it('ignores meshes that carry no muscle in the library', () => {
    expect(meshPick('hand_muscles_l')).toBeNull()
    expect(meshPick('heart')).toBeNull()
  })

  it('maps every grouped muscle mesh to at least one muscle', () => {
    for (const [mesh, muscles] of Object.entries(MESH_TO_MUSCLES)) {
      expect(muscles.length).toBeGreaterThan(0)
      expect(meshPick(mesh)?.muscle).toBe(muscles.length === 1 ? muscles[0] : null)
    }
  })
})
