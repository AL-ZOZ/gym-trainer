import * as THREE from 'three'
import { RIG, solveTwoBone, type Joints, type Vec3 } from '../engine/mover'

const V = (p: Vec3) => new THREE.Vector3(p.x, p.y, p.z)

// Drives a rigged human mesh (Quaternius Universal Base Characters, CC0) from
// the same solved joints the clay figure uses. Directions come from the joints;
// the two-bone solver uses the mesh's own bone lengths, so the hands still land
// on the bar whatever the mesh's proportions are.
export class HumanRig {
  readonly holder = new THREE.Group()
  private bones = new Map<string, THREE.Bone>()
  private rest = new Map<string, { p: THREE.Vector3; q: THREE.Quaternion }>()
  private len: Record<string, number> = {}

  constructor(scene: THREE.Object3D) {
    this.holder.add(scene)
    scene.traverse((o) => {
      if ((o as THREE.Bone).isBone) {
        this.bones.set(o.name, o as THREE.Bone)
        this.rest.set(o.name, { p: o.position.clone(), q: o.quaternion.clone() })
      }
    })
    this.dress(scene)
    this.holder.updateMatrixWorld(true)
    const d = (a: string, b: string) => this.pos(a).distanceTo(this.pos(b))
    const legs = d('thigh_l', 'calf_l') + d('calf_l', 'foot_l')
    const s = (RIG.thigh + RIG.shin) / legs
    this.holder.scale.setScalar(s)
    this.holder.updateMatrixWorld(true)
    for (const side of ['l', 'r']) {
      this.len[`up_${side}`] = d(`upperarm_${side}`, `lowerarm_${side}`)
      this.len[`fore_${side}`] = d(`lowerarm_${side}`, `hand_${side}`)
      this.len[`thigh_${side}`] = d(`thigh_${side}`, `calf_${side}`)
      this.len[`calf_${side}`] = d(`calf_${side}`, `foot_${side}`)
    }
  }

  // Shorts and a fitted top, painted per vertex from the skin weights: a vertex
  // belongs to the pelvis and upper thigh bones for shorts, to the spine and
  // shoulders for the top, and to the arm bones for bare skin. Painted colours
  // ride the skin, so the clothes move with the body.
  private dress(root: THREE.Object3D) {
    const SKIN = new THREE.Color('#c69a76')
    const SHORTS = new THREE.Color('#252b34')
    const TOP = new THREE.Color('#d9d3c7')
    const EYES = new THREE.Color('#3b332c')
    const BROWS = new THREE.Color('#5b4636')
    root.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh || !m.geometry) return
      const g = m.geometry as THREE.BufferGeometry
      if (/eye|brow/i.test(m.name)) {
        const tone = /brow/i.test(m.name) ? BROWS : EYES
        const n = g.getAttribute('position').count
        const c = new Float32Array(n * 3)
        for (let i = 0; i < n; i++) {
          c[i * 3] = tone.r
          c[i * 3 + 1] = tone.g
          c[i * 3 + 2] = tone.b
        }
        g.setAttribute('color', new THREE.BufferAttribute(c, 3))
        return
      }
      const skinned = m as THREE.SkinnedMesh
      const ji = g.getAttribute('skinIndex')
      const jw = g.getAttribute('skinWeight')
      const pos = g.getAttribute('position')
      if (!ji || !jw || !pos || !skinned.skeleton) return
      const bones = skinned.skeleton.bones
      g.computeBoundingBox()
      const bb = g.boundingBox!
      const hgt = bb.max.y - bb.min.y || 1
      const c = new Float32Array(pos.count * 3)
      for (let i = 0; i < pos.count; i++) {
        let best = -1
        let bi = 0
        for (let k = 0; k < 4; k++) {
          const w = jw.getComponent(i, k)
          if (w > best) {
            best = w
            bi = ji.getComponent(i, k)
          }
        }
        const bone = bones[bi]?.name ?? ''
        const h = (pos.getComponent(i, 1) - bb.min.y) / hgt
        const arm = /upperarm|lowerarm|hand|index|middle|pinky|ring|thumb/i.test(bone)
        const head = /neck|head/i.test(bone)
        const col = arm || head ? SKIN : h < 0.6 ? (h > 0.42 ? SHORTS : SKIN) : h < 0.81 ? TOP : SKIN
        c[i * 3] = col.r
        c[i * 3 + 1] = col.g
        c[i * 3 + 2] = col.b
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    })
  }

  private b(n: string) {
    return this.bones.get(n)!
  }
  private pos(n: string) {
    return this.b(n).getWorldPosition(new THREE.Vector3())
  }

  private aim(name: string, child: string, target: THREE.Vector3) {
    const bone = this.b(name)
    bone.updateWorldMatrix(true, false)
    const p = bone.getWorldPosition(new THREE.Vector3())
    const cur = this.pos(child).sub(p).normalize()
    const want = target.clone().sub(p).normalize()
    const q = new THREE.Quaternion().setFromUnitVectors(cur, want)
    const wq = bone.getWorldQuaternion(new THREE.Quaternion())
    const pq = bone.parent!.getWorldQuaternion(new THREE.Quaternion())
    bone.quaternion.copy(pq.invert().multiply(q.multiply(wq)))
    bone.updateMatrixWorld(true)
  }

  apply(j: Joints) {
    for (const [name, r] of this.rest) {
      const bone = this.b(name)
      bone.position.copy(r.p)
      bone.quaternion.copy(r.q)
    }
    this.holder.position.set(0, 0, 0)
    this.holder.updateMatrixWorld(true)
    const delta = V(j.pelvis).sub(this.pos('pelvis'))
    this.holder.position.add(delta)
    this.holder.updateMatrixWorld(true)

    const spine = V(j.chest).sub(V(j.pelvis)).normalize()
    const chain: Array<[string, string]> = [
      ['pelvis', 'spine_01'],
      ['spine_01', 'spine_02'],
      ['spine_02', 'spine_03'],
      ['spine_03', 'neck_01'],
    ]
    for (const [a, c] of chain) {
      const len = this.pos(c).distanceTo(this.pos(a))
      this.aim(a, c, this.pos(a).add(spine.clone().multiplyScalar(len)))
    }
    this.aim('neck_01', 'Head', V(j.head))

    for (const s of ['l', 'r'] as const) {
      this.aim(`clavicle_${s}`, `upperarm_${s}`, V(j.shoulders[s]))
      const sh = this.pos(`upperarm_${s}`)
      const wrist = V(j.wrists[s])
      const mid = sh.clone().add(wrist).multiplyScalar(0.5)
      const pole = V(j.elbows[s]).sub(mid)
      const elbow = V(solveTwoBone(sh, wrist, this.len[`up_${s}`], this.len[`fore_${s}`], pole))
      this.aim(`upperarm_${s}`, `lowerarm_${s}`, elbow)
      this.aim(`lowerarm_${s}`, `hand_${s}`, wrist)
      this.aim(`hand_${s}`, `middle_01_${s}`, V(j.hands[s]))

      const hip = this.pos(`thigh_${s}`)
      const ankle = V(j.ankles[s])
      const hmid = hip.clone().add(ankle).multiplyScalar(0.5)
      const knee = V(solveTwoBone(hip, ankle, this.len[`thigh_${s}`], this.len[`calf_${s}`], V(j.knees[s]).sub(hmid)))
      this.aim(`thigh_${s}`, `calf_${s}`, knee)
      this.aim(`calf_${s}`, `foot_${s}`, ankle)
      this.aim(`foot_${s}`, `ball_${s}`, V(j.toes[s]))
    }
    // Curl the fingers into a fist, so the hand closes on the bar.
    for (const s of ['l', 'r'] as const) {
      const curl = [1.1, 1.2, 0.7]
      for (const f of ['index', 'middle', 'pinky', 'ring']) {
        curl.forEach((a, k) => this.b(`${f}_0${k + 1}_${s}`).rotateX(a))
      }
    }
    this.holder.updateMatrixWorld(true)
  }
}
