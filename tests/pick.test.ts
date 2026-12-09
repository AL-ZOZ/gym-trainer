import { describe, expect, it } from 'vitest'
import { MESH_TO_MUSCLES } from '../src/data/anatomy3d'
import { meshPick } from '../src/engine/pick'

describe('tapping the model', () => {
  it('picks the exact muscle, one mesh per muscle and side', () => {
    expect(meshPick('quads_l')).toEqual({ group: 'quads_l', muscle: 'quads' })
    expect(meshPick('lats_r')).toEqual({ group: 'lats_r', muscle: 'lats' })
    expect(meshPick('rectus_abdominis_l')).toEqual({ group: 'rectus_abdominis_l', muscle: 'rectus_abdominis' })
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
