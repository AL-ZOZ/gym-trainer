import { describe, expect, it } from 'vitest'
import { GROUP_LABEL, MESH_TO_MUSCLES, MUSCLE_TO_MESHES } from '../src/data/anatomy3d'
import { MUSCLES, MUSCLE_BY_ID } from '../src/data/muscles'
import type { MuscleId } from '../src/data/types'

describe('3D body mapping', () => {
  it('gives every muscle at least one mesh to light up', () => {
    for (const m of MUSCLES) {
      const meshes = MUSCLE_TO_MESHES[m.id]
      expect(meshes && meshes.length > 0, `${m.id} has no mesh`).toBe(true)
    }
  })

  it('only maps meshes to muscles that exist', () => {
    for (const [mesh, muscles] of Object.entries(MESH_TO_MUSCLES)) {
      expect(muscles.length, `${mesh} maps to nothing`).toBeGreaterThan(0)
      for (const m of muscles) expect(MUSCLE_BY_ID[m], `${mesh} -> ${m}`).toBeDefined()
    }
  })

  it('keeps the reverse map consistent with the forward one', () => {
    for (const [mesh, muscles] of Object.entries(MESH_TO_MUSCLES)) {
      for (const m of muscles) {
        expect(MUSCLE_TO_MESHES[m]).toContain(mesh)
      }
    }
    for (const [muscle, meshes] of Object.entries(MUSCLE_TO_MESHES)) {
      for (const mesh of meshes ?? []) {
        expect(MESH_TO_MUSCLES[mesh], `${mesh} missing`).toBeDefined()
        expect(MESH_TO_MUSCLES[mesh]).toContain(muscle as MuscleId)
      }
    }
  })

  it('labels every mesh group it can show', () => {
    for (const mesh of Object.keys(MESH_TO_MUSCLES)) {
      const label = GROUP_LABEL[mesh]
      expect(label, `${mesh} has no label`).toBeDefined()
      expect(label.ar.length).toBeGreaterThan(0)
      expect(label.en.length).toBeGreaterThan(0)
    }
  })
})
