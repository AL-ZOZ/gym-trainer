import * as THREE from 'three'
import { RIG, solveTwoBone, type Joints, type Vec3 } from '../engine/mover'

const V = (p: Vec3) => new THREE.Vector3(p.x, p.y, p.z)

// Logical bone name -> bone name in the MakeHuman-derived skeleton. The side is
// an L / R suffix. (three strips the dots from glTF node names, so the bones
// arrive as `upperleg01L`, not `upperleg01.L`.)
const NAMES: Record<string, string> = {
  pelvis: 'root',
  spine_01: 'spine05',
  spine_02: 'spine03',
  spine_03: 'spine01',
  neck_01: 'neck01',
  Head: 'head',
  clavicle: 'clavicle',
  upperarm: 'upperarm01',
  lowerarm: 'lowerarm01',
  hand: 'wrist',
  middle_01: 'finger3-1',
  thigh: 'upperleg01',
  calf: 'lowerleg01',
  foot: 'foot',
  ball: 'toe1-1',
}
const side = (s: 'l' | 'r') => (s === 'l' ? 'L' : 'R')

// 'thigh_l' -> 'upperleg01.L', 'middle_02_l' -> 'finger3-2.L'.
const DIGIT: Record<string, number> = { thumb: 1, index: 2, middle: 3, ring: 4, pinky: 5 }
function realName(n: string): string {
  const m = /^(.*)_(l|r)$/.exec(n)
  if (!m) return NAMES[n] ?? n
  const sfx = side(m[2] as 'l' | 'r')
  const d = /^(thumb|index|middle|ring|pinky)_0(\d)$/.exec(m[1])
  if (d) return `finger${DIGIT[d[1]]}-${d[2]}${sfx}`
  return `${NAMES[m[1]] ?? m[1]}${sfx}`
}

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

  // Shorts and a t-shirt cut straight into the body mesh. Each garment is a band
  // of the body's own rest height, and the triangles are clipped against the two
  // planes that bound the band, so the hem is an exact line rather than a
  // gradient, and the cloth sits on the skin instead of floating off it. The cut
  // vertices carry interpolated skin weights, so the garment moves with the body.
  private dress(root: THREE.Object3D) {
    const found: THREE.SkinnedMesh[] = []
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh
      if (m.isMesh && m.skeleton) found.push(m)
    })
    if (!found.length) return
    const src = found.reduce((a, b) => (b.geometry.getAttribute('position').count > a.geometry.getAttribute('position').count ? b : a))
    const geo = src.geometry as THREE.BufferGeometry
    const pos = geo.getAttribute('position')
    const nor = geo.getAttribute('normal')
    const ji = geo.getAttribute('skinIndex')
    const jw = geo.getAttribute('skinWeight')
    const idx = geo.getIndex()
    if (!pos || !nor || !ji || !jw || !idx) return
    geo.computeBoundingBox()
    const bb = geo.boundingBox!
    const hgt = bb.max.y - bb.min.y || 1
    const y = (k: number) => bb.min.y + hgt * k
    // Shorts from mid thigh to the waist, the t-shirt from the waist to the
    // shoulders. Both are cut into the body surface, so the hem is a clean line
    // that moves with the skin.
    type V = { p: THREE.Vector3; n: THREE.Vector3; j: number[]; w: number[] }
    const read = (i: number): V => ({
      p: new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)),
      n: new THREE.Vector3(nor.getX(i), nor.getY(i), nor.getZ(i)),
      j: [ji.getX(i), ji.getY(i), ji.getZ(i), ji.getW(i)],
      w: [jw.getX(i), jw.getY(i), jw.getZ(i), jw.getW(i)],
    })
    // Blend the skin weights properly, and identically whichever way round the
    // two vertices come: a point that two triangles share has to end up on the
    // same bone weights or the seam opens when the pose moves.
    const blend = (a: V, b: V, t: number): { j: number[]; w: number[] } => {
      const m = new Map<number, number>()
      for (let i = 0; i < 4; i++) {
        if (a.w[i] > 0) m.set(a.j[i], (m.get(a.j[i]) ?? 0) + a.w[i] * (1 - t))
        if (b.w[i] > 0) m.set(b.j[i], (m.get(b.j[i]) ?? 0) + b.w[i] * t)
      }
      const ent = [...m.entries()].sort((p, q) => q[1] - p[1] || p[0] - q[0]).slice(0, 4)
      const sum = ent.reduce((acc, e) => acc + e[1], 0) || 1
      const j = [0, 0, 0, 0]
      const w = [0, 0, 0, 0]
      ent.forEach((e, i) => {
        j[i] = e[0]
        w[i] = e[1] / sum
      })
      return { j, w }
    }
    const mix = (a: V, b: V, t: number): V => ({
      p: a.p.clone().lerp(b.p, t),
      n: a.n.clone().lerp(b.n, t).normalize(),
      ...blend(a, b, t),
    })
    // Keep the part of the triangle where keep() is not negative. The cut point
    // on an edge depends only on that edge's two endpoints, so two triangles
    // sharing an edge always cut at the same place and the seam stays closed.
    const cut = (tri: V[], keep: (p: THREE.Vector3) => number): V[] => {
      const out: V[] = []
      for (let k = 0; k < tri.length; k++) {
        const a = tri[k]
        const b = tri[(k + 1) % tri.length]
        const da = keep(a.p)
        const db = keep(b.p)
        if (da >= 0) out.push(a)
        if (da >= 0 !== db >= 0) out.push(mix(a, b, da / (da - db)))
      }
      return out
    }
    // Every triangle is cut against every band edge, so two neighbours always
    // meet on the same line: the hem comes out watertight and straight instead
    // of following the triangle grid.
    const buckets: V[][][] = [[], [], []]
    const midX = (bb.min.x + bb.max.x) / 2
    // The shirt's top edge dips at the neck and climbs over the shoulders, so it
    // reads as a neckline and a short sleeve instead of one flat line.
    const neck = (p: THREE.Vector3) => {
      const d = Math.abs(p.x - midX) / hgt
      const t = Math.min(Math.max((d - 0.055) / 0.075, 0), 1)
      return y(0.815) + hgt * 0.022 * t * t * (3 - 2 * t)
    }
    const waist = y(0.585)
    const hem = y(0.40)
    // A vertical plane either side of the spine is the cleanest way to end the
    // sleeve: in the rest A-pose everything wider than the deltoid is arm, so the
    // garment keeps a straight edge instead of a per-triangle ragged one. The
    // last region catches whatever no band claims (hands, head, feet) and leaves
    // it skin.
    const armEdge = 0.235
    const inTorso = (p: THREE.Vector3) => armEdge - Math.abs(p.x - midX)
    // Regions are tried independently, not as else-if, so each triangle must
    // match exactly one: a plain catch-all would also push every garment
    // triangle into the skin bucket, and the two surfaces would fight for the
    // same depth and show up as a sawtooth hem. The last region is therefore
    // "outside every band", written as one keep that takes the max of the three
    // ways of being outside.
    const outside = (p: THREE.Vector3) =>
      Math.max(hem - p.y, p.y - neck(p), Math.abs(p.x - midX) - armEdge)
    const regions: Array<{ keep: Array<(p: THREE.Vector3) => number>; mat: number }> = [
      { keep: [(p) => p.y - hem, (p) => waist - p.y, inTorso], mat: 1 },
      { keep: [(p) => p.y - waist, (p) => neck(p) - p.y, inTorso], mat: 2 },
      { keep: [outside], mat: 0 },
    ]
    // Split every triangle once before cutting. The collar is a curve, and a
    // boundary can only bend at the points where it crosses a mesh edge, so on
    // the coarse original grid the neckline came out as a zigzag of triangle
    // edges at phone size. Halving the edges halves the zigzag, and the cut
    // still lands on shared edge points, so the seam stays closed.
    const sub = (tri: V[]): V[][] => {
      const [a, b, c] = tri
      const ab = mix(a, b, 0.5)
      const bc = mix(b, c, 0.5)
      const ca = mix(c, a, 0.5)
      return [
        [a, ab, ca],
        [ab, b, bc],
        [ca, bc, c],
        [ab, bc, ca],
      ]
    }


    const skin = (Array.isArray(src.material) ? src.material[0] : src.material) as THREE.Material
    // The dense base mesh needs neither the subdivision (its grid is already
    // finer than the collar curve) nor the cut on triangles that sit wholly
    // above the neckline or wholly below the hem, so skip both: 96k triangles
    // through the cutter took seconds on load.
    const dense = pos.count > 20000
    let neckTop = 0
    for (let f = 0; f < idx.count; f += 3) {
      const tri: V[] = [read(idx.getX(f)), read(idx.getX(f + 1)), read(idx.getX(f + 2))]
      if (dense) {
        let lo = Infinity
        let hi = -Infinity
        for (const v of tri) {
          lo = Math.min(lo, v.p.y)
          hi = Math.max(hi, v.p.y)
        }
        if (!neckTop) neckTop = y(0.845) + hgt * 0.032
        if (lo >= neckTop || hi <= hem) {
          buckets[0].push(tri)
          continue
        }
      }
      for (const piece0 of dense ? [tri] : sub(tri)) {
        for (const r of regions) {
          let piece = piece0
          for (const keep of r.keep) {
            piece = cut(piece, keep)
            if (piece.length < 3) break
          }
          if (piece.length < 3) continue
          for (let k = 1; k + 1 < piece.length; k++) buckets[r.mat].push([piece[0], piece[k], piece[k + 1]])
        }
      }
    }
    const P: number[] = []
    const N: number[] = []
    const J: number[] = []
    const W: number[] = []
    const groups: Array<{ start: number; count: number; materialIndex: number }> = []
    let v = 0
    buckets.forEach((tris, mat) => {
      if (!tris.length) return
      const start = v
      for (const t of tris) {
        for (const vert of t) {
          P.push(vert.p.x, vert.p.y, vert.p.z)
          N.push(vert.n.x, vert.n.y, vert.n.z)
          J.push(vert.j[0], vert.j[1], vert.j[2], vert.j[3])
          W.push(vert.w[0], vert.w[1], vert.w[2], vert.w[3])
          v++
        }
      }
      groups.push({ start, count: v - start, materialIndex: mat })
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3))
    g.setAttribute('skinIndex', new THREE.Float32BufferAttribute(J, 4))
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4))
    for (const gr of groups) g.addGroup(gr.start, gr.count, gr.materialIndex)
    src.material = [
      skin,
      new THREE.MeshStandardMaterial({ color: '#252b34', roughness: 0.88, metalness: 0 }),
      new THREE.MeshStandardMaterial({ color: '#dcd6ca', roughness: 0.9, metalness: 0 }),
    ]
    src.geometry.dispose()
    src.geometry = g
  }

  private b(n: string) {
    const bone = this.bones.get(realName(n))
    if (!bone) throw new Error(`missing bone ${realName(n)} (from ${n})`)
    return bone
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
    // A bent-over row gives a head target well above the shoulders, and aiming
    // the neck straight at it made him look at the ceiling. Keep the neck within
    // 40 degrees of the spine, so the head follows the torso and still takes the
    // pose's own turn.
    {
      const neck = this.pos('neck_01')
      const want = V(j.head).sub(neck).normalize()
      const ang = want.angleTo(spine)
      const limit = 0.7
      const dir = ang > limit ? spine.clone().lerp(want, limit / ang).normalize() : want
      this.aim('neck_01', 'Head', neck.clone().add(dir.multiplyScalar(this.pos('Head').distanceTo(neck) || 0.2)))
    }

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
    // Curl the fingers into a fist, so the hand closes on the bar, and bring the
    // thumb across them: without the thumb the hand reads as a mitten at phone
    // size, which is what it looked like.
    for (const s of ['l', 'r'] as const) {
      const curl = [1.0, 1.1, 0.65]
      for (const f of ['index', 'middle', 'pinky', 'ring']) {
        curl.forEach((a, k) => this.b(`${f}_0${k + 1}_${s}`).rotateX(a))
      }
      this.b(`thumb_01_${s}`).rotateX(0.5)
      this.b(`thumb_02_${s}`).rotateX(0.55)
      this.b(`thumb_03_${s}`).rotateX(0.4)
    }
    this.holder.updateMatrixWorld(true)
  }
}
