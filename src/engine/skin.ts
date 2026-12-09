// The figure as one skin. Every body part is a signed-distance primitive (a
// tapered capsule or an ellipsoid); they are blended with a smooth minimum, so
// shoulders, elbows, hips and knees melt into each other with no seam, and the
// surface is extracted as a single mesh with surface nets. Limb ends cannot be
// open, because the result is a closed solid.

import { RIG, add, dot, len, lerp, mul, sub, unit, type Joints, type Vec3 } from './mover'
import { cross } from './body'

export type Prim =
  | { k: 'rc'; a: Vec3; b: Vec3; r1: number; r2: number }
  | { k: 'el'; c: Vec3; x: Vec3; y: Vec3; z: Vec3; r: Vec3 }

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  z: lerp(a.z, b.z, t),
})

const rc = (a: Vec3, b: Vec3, r1: number, r2: number): Prim => ({ k: 'rc', a, b, r1, r2 })
const el = (c: Vec3, x: Vec3, y: Vec3, z: Vec3, rx: number, ry: number, rz: number): Prim => ({
  k: 'el',
  c,
  x,
  y,
  z,
  r: { x: rx, y: ry, z: rz },
})

export function skinPrims(j: Joints): Prim[] {
  const out: Prim[] = []
  const across = unit(sub(j.shoulders.l, j.shoulders.r))
  const spine = unit(sub(j.chest, j.pelvis))
  const f0 = cross(across, spine)
  const front = len(f0) > 0.5 ? unit(f0) : { x: 0, y: 0, z: 1 }
  const at = (u: number, dz = 0): Vec3 => add(add(j.pelvis, mul(spine, u * RIG.spine)), mul(front, dz))

  // Trunk: pelvis, waist, ribs, chest as shaped masses.
  out.push(el(at(-0.05, -0.01), across, spine, front, 0.148, 0.12, 0.1))
  out.push(el(at(0.3, 0.0), across, spine, front, 0.128, 0.11, 0.092))
  out.push(el(at(0.6, 0.012), across, spine, front, 0.152, 0.12, 0.108))
  out.push(el(at(0.88, 0.014), across, spine, front, 0.166, 0.1, 0.098))
  out.push(el(at(1.02, -0.012), across, spine, front, 0.1, 0.07, 0.07)) // trapezius

  // Neck and head with brow, jaw and nose.
  const up = unit(sub(j.head, j.neck))
  out.push(rc(at(1.0), j.neck, 0.062, 0.05))
  out.push(rc(j.neck, sub(j.head, mul(up, 0.04)), 0.05, 0.048))
  const hc = j.head
  out.push(el(hc, across, up, front, 0.076, 0.096, 0.09))
  out.push(el(add(add(hc, mul(front, 0.034)), mul(up, -0.066)), across, up, front, 0.052, 0.046, 0.058))
  out.push(el(add(add(hc, mul(front, 0.092)), mul(up, -0.014)), across, up, front, 0.013, 0.027, 0.024))
  out.push(el(add(add(hc, mul(front, 0.07)), mul(up, 0.036)), across, up, front, 0.058, 0.018, 0.03))

  for (const s of ['l', 'r'] as const) {
    const sh = j.shoulders[s]
    const e = j.elbows[s]
    const w = j.wrists[s]
    const h = j.hips[s]
    const k = j.knees[s]
    const a = j.ankles[s]
    const sg = s === 'l' ? 1 : -1
    out.push(el(add(sh, mul(across, sg * 0.004)), across, spine, front, 0.074, 0.08, 0.07)) // deltoid
    out.push(rc(sh, mix(sh, e, 0.38), 0.056, 0.054)) // biceps and triceps belly
    out.push(rc(mix(sh, e, 0.38), e, 0.054, 0.04))
    out.push(rc(e, mix(e, w, 0.3), 0.041, 0.045)) // forearm
    out.push(rc(mix(e, w, 0.3), w, 0.045, 0.029))
    const hd = j.hands[s]
    out.push(el(hd, across, spine, front, 0.052, 0.04, 0.042)) // fist
    out.push(rc(w, hd, 0.03, 0.034))
    out.push(el(h, across, spine, front, 0.1, 0.1, 0.1)) // hip
    out.push(rc(h, mix(h, k, 0.3), 0.092, 0.092)) // quads
    out.push(rc(mix(h, k, 0.3), k, 0.092, 0.056))
    out.push(rc(k, mix(k, a, 0.28), 0.058, 0.066)) // calf
    out.push(rc(mix(k, a, 0.28), a, 0.066, 0.038))
    const toe = j.toes[s]
    const heel = { x: a.x, y: 0.045, z: a.z }
    const toeLow = { x: toe.x, y: 0.03, z: toe.z }
    out.push(rc(heel, toeLow, 0.046, 0.032))
    out.push(rc(a, heel, 0.04, 0.046))
  }
  return out
}

const K = 0.035

function sdPrim(p: Prim, x: number, y: number, z: number): number {
  if (p.k === 'rc') {
    const bax = p.b.x - p.a.x
    const bay = p.b.y - p.a.y
    const baz = p.b.z - p.a.z
    const pax = x - p.a.x
    const pay = y - p.a.y
    const paz = z - p.a.z
    const l2 = bax * bax + bay * bay + baz * baz || 1e-9
    let t = (pax * bax + pay * bay + paz * baz) / l2
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const dx = pax - bax * t
    const dy = pay - bay * t
    const dz = paz - baz * t
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (p.r1 + (p.r2 - p.r1) * t)
  }
  const dx = x - p.c.x
  const dy = y - p.c.y
  const dz = z - p.c.z
  const qx = dx * p.x.x + dy * p.x.y + dz * p.x.z
  const qy = dx * p.y.x + dy * p.y.y + dz * p.y.z
  const qz = dx * p.z.x + dy * p.z.y + dz * p.z.z
  const k0 = Math.sqrt(qx * qx + qy * qy + qz * qz)
  const ax = qx / p.r.x
  const ay = qy / p.r.y
  const az = qz / p.r.z
  const k1 = Math.sqrt(ax * ax + ay * ay + az * az)
  const bx = qx / (p.r.x * p.r.x)
  const by = qy / (p.r.y * p.r.y)
  const bz = qz / (p.r.z * p.r.z)
  const g = Math.sqrt(bx * bx + by * by + bz * bz)
  if (g < 1e-9) return -Math.min(p.r.x, p.r.y, p.r.z)
  return (k1 * (k1 - 1)) / g + (k0 < 1e-9 ? 0 : 0)
}

function bounds(p: Prim): [Vec3, Vec3] {
  if (p.k === 'rc') {
    const r = Math.max(p.r1, p.r2)
    return [
      { x: Math.min(p.a.x, p.b.x) - r, y: Math.min(p.a.y, p.b.y) - r, z: Math.min(p.a.z, p.b.z) - r },
      { x: Math.max(p.a.x, p.b.x) + r, y: Math.max(p.a.y, p.b.y) + r, z: Math.max(p.a.z, p.b.z) + r },
    ]
  }
  const m = Math.max(p.r.x, p.r.y, p.r.z)
  return [
    { x: p.c.x - m, y: p.c.y - m, z: p.c.z - m },
    { x: p.c.x + m, y: p.c.y + m, z: p.c.z + m },
  ]
}

export interface Skin {
  positions: Float32Array
  index: Uint32Array
}

// Surface nets over the blended field.
export function buildSkin(prims: Prim[], voxel = 0.022): Skin {
  const lo = { x: 1e9, y: 1e9, z: 1e9 }
  const hi = { x: -1e9, y: -1e9, z: -1e9 }
  const pad = K + voxel * 2
  for (const p of prims) {
    const [a, b] = bounds(p)
    lo.x = Math.min(lo.x, a.x - pad)
    lo.y = Math.min(lo.y, a.y - pad)
    lo.z = Math.min(lo.z, a.z - pad)
    hi.x = Math.max(hi.x, b.x + pad)
    hi.y = Math.max(hi.y, b.y + pad)
    hi.z = Math.max(hi.z, b.z + pad)
  }
  const nx = Math.ceil((hi.x - lo.x) / voxel) + 1
  const ny = Math.ceil((hi.y - lo.y) / voxel) + 1
  const nz = Math.ceil((hi.z - lo.z) / voxel) + 1
  const field = new Float32Array(nx * ny * nz).fill(1)
  const idx = (i: number, j: number, k: number) => i + nx * (j + ny * k)

  for (const p of prims) {
    const [a, b] = bounds(p)
    const i0 = Math.max(0, Math.floor((a.x - pad - lo.x) / voxel))
    const i1 = Math.min(nx - 1, Math.ceil((b.x + pad - lo.x) / voxel))
    const j0 = Math.max(0, Math.floor((a.y - pad - lo.y) / voxel))
    const j1 = Math.min(ny - 1, Math.ceil((b.y + pad - lo.y) / voxel))
    const k0 = Math.max(0, Math.floor((a.z - pad - lo.z) / voxel))
    const k1 = Math.min(nz - 1, Math.ceil((b.z + pad - lo.z) / voxel))
    for (let k = k0; k <= k1; k++) {
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const d = sdPrim(p, lo.x + i * voxel, lo.y + j * voxel, lo.z + k * voxel)
          const n = idx(i, j, k)
          const f = field[n]
          const h = Math.max(K - Math.abs(f - d), 0) / K
          field[n] = Math.min(f, d) - h * h * K * 0.25
        }
      }
    }
  }

  const cellVert = new Int32Array(nx * ny * nz).fill(-1)
  const pos: number[] = []
  const corners = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ]
  const edges = [
    [0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7],
  ]
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const v: number[] = []
        let mask = 0
        for (let c = 0; c < 8; c++) {
          const f = field[idx(i + corners[c][0], j + corners[c][1], k + corners[c][2])]
          v.push(f)
          if (f < 0) mask |= 1 << c
        }
        if (mask === 0 || mask === 255) continue
        let sx = 0, sy = 0, sz = 0, cnt = 0
        for (const [a, b] of edges) {
          if (v[a] < 0 === v[b] < 0) continue
          const t = v[a] / (v[a] - v[b])
          sx += corners[a][0] + (corners[b][0] - corners[a][0]) * t
          sy += corners[a][1] + (corners[b][1] - corners[a][1]) * t
          sz += corners[a][2] + (corners[b][2] - corners[a][2]) * t
          cnt++
        }
        cellVert[idx(i, j, k)] = pos.length / 3
        pos.push(lo.x + (i + sx / cnt) * voxel, lo.y + (j + sy / cnt) * voxel, lo.z + (k + sz / cnt) * voxel)
      }
    }
  }

  const tri: number[] = []
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (flip) tri.push(a, b, c, a, c, d)
    else tri.push(a, c, b, a, d, c)
  }
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const f0 = field[idx(i, j, k)] < 0
        const fx = field[idx(i + 1, j, k)] < 0
        const fy = field[idx(i, j + 1, k)] < 0
        const fz = field[idx(i, j, k + 1)] < 0
        if (f0 !== fx) {
          quad(cellVert[idx(i, j - 1, k - 1)], cellVert[idx(i, j, k - 1)], cellVert[idx(i, j, k)], cellVert[idx(i, j - 1, k)], f0)
        }
        if (f0 !== fy) {
          quad(cellVert[idx(i - 1, j, k - 1)], cellVert[idx(i - 1, j, k)], cellVert[idx(i, j, k)], cellVert[idx(i, j, k - 1)], f0)
        }
        if (f0 !== fz) {
          quad(cellVert[idx(i - 1, j - 1, k)], cellVert[idx(i, j - 1, k)], cellVert[idx(i, j, k)], cellVert[idx(i - 1, j, k)], f0)
        }
      }
    }
  }
  void dot
  return { positions: new Float32Array(pos), index: new Uint32Array(tri) }
}
