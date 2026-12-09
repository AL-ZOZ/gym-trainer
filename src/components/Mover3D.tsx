import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { buildSkin, skinPrims } from '../engine/skin'
import { HumanRig } from './humanRig'
import { MOVER_AT, MOVER_CYCLE, MOVERS, type Joints, type MoverId } from '../engine/mover'

const BODY = '#cdb29c'
const BAR = '#b6bcc3'
const PLATE = '#3a3f45'
const BENCH = '#4a4f55'

const v3 = (p: { x: number; y: number; z: number }) => new THREE.Vector3(p.x, p.y, p.z)


export default function Mover3D({ id }: { id: MoverId }) {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.setSize(host.clientWidth, host.clientHeight, false)
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, host.clientWidth / host.clientHeight, 0.1, 30)

    // A studio environment, so the surface has something to reflect and the
    // form reads as volume rather than as flat colour.
    const pmrem = new THREE.PMREMGenerator(renderer)
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04)
    scene.environment = envRT.texture

    const bodyMat = new THREE.MeshStandardMaterial({
      color: BODY,
      roughness: 0.55,
      metalness: 0.0,
      envMapIntensity: 0.55,
    })
    // The rigged human mesh gets a warmer, less shiny skin than the clay surface,
    // so it reads as a person under the same studio light.
    const humanMat = new THREE.MeshStandardMaterial({
      color: '#c69a76',
      roughness: 0.85,
      metalness: 0.0,
      envMapIntensity: 0.3,
    })
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#3b332c', roughness: 0.35, metalness: 0 })
    const browMat = new THREE.MeshStandardMaterial({ color: '#5b4636', roughness: 0.8, metalness: 0 })
    const barMat = new THREE.MeshStandardMaterial({ color: BAR, roughness: 0.28, metalness: 0.85, envMapIntensity: 0.9 })
    const plateMat = new THREE.MeshStandardMaterial({ color: PLATE, roughness: 0.55, metalness: 0.35 })
    const benchMat = new THREE.MeshStandardMaterial({ color: BENCH, roughness: 0.8, metalness: 0.05 })

    scene.add(new THREE.HemisphereLight(0xdde6f0, 0x14181d, 0.55))
    const key = new THREE.DirectionalLight(0xfff2e2, 1.75)
    key.position.set(2.4, 3.6, 2.8)
    scene.add(key)
    const fill = new THREE.DirectionalLight(0xbcd0e6, 0.35)
    fill.position.set(-3.0, 1.4, 1.2)
    scene.add(fill)
    const rim = new THREE.DirectionalLight(0x9fc0f0, 0.85)
    rim.position.set(-1.6, 1.8, -3.0)
    scene.add(rim)

    const figure = new THREE.Group()
    scene.add(figure)

    const params = new URLSearchParams(window.location.search)
    const yawQ = Number(params.get('yaw') ?? '0')
    if (yawQ) figure.rotation.y = yawQ
    const pose = MOVERS[id]
    const cycle = MOVER_CYCLE[id]
    const skinMesh = new THREE.Mesh(new THREE.BufferGeometry(), bodyMat)
    skinMesh.frustumCulled = false
    figure.add(skinMesh)
    let lastJ: Joints | null = null
    let human: HumanRig | null = null
    // The rigged human mesh is the figure. The clay surface stays as the
    // fallback if the model cannot be loaded, so the screen never goes empty.
    if (params.get('figure') !== 'clay') {
      new GLTFLoader().load(`${import.meta.env.BASE_URL}models/human_mh.glb`, (g) => {
        const root = g.scene
        root.traverse((o) => {
          const m = o as THREE.Mesh
          if (m.isMesh) {
            m.material = /brow/i.test(m.name) ? browMat : /eye/i.test(m.name) ? eyeMat : humanMat
            m.frustumCulled = false
          }
        })
        human = new HumanRig(root)
        figure.add(human.holder)
        skinMesh.visible = false
        if (lastJ) human.apply(lastJ)
      }, undefined, () => {
        skinMesh.visible = true
        human = null
      })
    }
    const setSkin = (j: Joints) => {
      lastJ = j
      if (human) {
        human.apply(j)
        return []

      }
      const sk = buildSkin(skinPrims(j))
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(sk.positions, 3))
      geo.setIndex(new THREE.BufferAttribute(sk.index, 1))
      geo.computeVertexNormals()
      skinMesh.geometry.dispose()
      skinMesh.geometry = geo
      return sk.positions
    }

    // The bar: shaft, sleeves and a plate each side.
    const barGroup = new THREE.Group()
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.34, 16), barMat)
    shaft.rotation.z = Math.PI / 2
    barGroup.add(shaft)
    for (const side of [-1, 1]) {
      for (const [offset, radius, thick] of [
        [0.4, 0.1, 0.022],
        [0.45, 0.1, 0.022],
        [0.5, 0.078, 0.018],
      ] as const) {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, thick, 28), plateMat)
        plate.rotation.z = Math.PI / 2
        plate.position.x = side * offset
        barGroup.add(plate)
      }
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 14), barMat)
      collar.rotation.z = Math.PI / 2
      collar.position.x = side * 0.56
      barGroup.add(collar)
    }
    barGroup.visible = false
    scene.add(barGroup)

    // A flat bench: the pad top sits at RIG.benchTop so the back rests on it.
    const bench = new THREE.Group()
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.075, 1.3), benchMat)
    pad.position.set(0, 0.4125, 0.02)
    bench.add(pad)
    for (const z of [-0.5, 0.54]) {
      for (const x of [-0.14, 0.14]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.375, 0.05), benchMat)
        leg.position.set(x, 0.1875, z)
        bench.add(leg)
      }
    }
    bench.visible = false
    scene.add(bench)

    const shadowTex = (() => {
      const c = document.createElement('canvas')
      c.width = c.height = 128
      const g = c.getContext('2d')!
      const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62)
      grad.addColorStop(0, 'rgba(0,0,0,0.5)')
      grad.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = grad
      g.fillRect(0, 0, 128, 128)
      return new THREE.CanvasTexture(c)
    })()
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 1.3),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.002
    scene.add(shadow)

    // Frame the whole rep from the surface itself, not from a box round the
    // joints: the extreme points of every ring, the bar and the pad. A box
    // round the joints leaves the figure small in a tall frame, because the
    // empty corners of the box still have to fit.
    const points: THREE.Vector3[] = []
    for (let i = 0; i <= 16; i++) {
      const j = pose((i / 16) * cycle)
      const sp = buildSkin(skinPrims(j)).positions
      for (let q = 0; q < sp.length; q += 12) points.push(new THREE.Vector3(sp[q], sp[q + 1], sp[q + 2]))
      // The head comes from the model, not from the procedural skin, so frame a
      // generous sphere round the head joint as well or the crown leaves the
      // top of the shot in the tall phases.
      const hc = v3(j.head)
      const up = new THREE.Vector3().subVectors(hc, v3(j.neck)).normalize()
      const hub = hc.clone().addScaledVector(up, 0.05)
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2
        points.push(hub.clone().add(new THREE.Vector3(Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13)))
        points.push(hub.clone().add(new THREE.Vector3(Math.cos(a) * 0.09, up.y * 0.14, Math.sin(a) * 0.09)))
      }
      points.push(hub.clone().addScaledVector(up, 0.19))
      if (j.bar) {
        const b = v3(j.bar.center)
        for (const x of [-0.58, 0.58]) {
          for (const y of [-0.1, 0.1]) {
            points.push(new THREE.Vector3(b.x + x, b.y + y, b.z))
          }
        }
      }
      if (j.bench) {
        for (const x of [-0.17, 0.17]) {
          for (const z of [-0.63, 0.67]) points.push(new THREE.Vector3(x, 0, z))
        }
      }
    }
    const centre = new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3())
    const yaw = 0.52
    const lying = pose(0).bench
    const dir = lying
      ? new THREE.Vector3(0.62, 0.85, 0.5).normalize()
      : new THREE.Vector3(Math.cos(yaw), 0.22, Math.sin(yaw)).normalize()
    camera.aspect = host.clientWidth / Math.max(host.clientHeight, 1)
    camera.updateProjectionMatrix()
    let dist = 3
    for (let i = 0; i < 18; i++) {
      camera.position.copy(centre).addScaledVector(dir, dist)
      camera.lookAt(centre)
      camera.updateMatrixWorld(true)
      let worst = 0
      for (const point of points) {
        const p = point.clone().project(camera)
        worst = Math.max(worst, Math.abs(p.x), Math.abs(p.y))
      }
      if (!Number.isFinite(worst) || worst <= 0) break
      const next = dist * (worst / 0.94)
      if (Math.abs(next - dist) < 0.004) break
      dist = next
    }
    camera.position.copy(centre).addScaledVector(dir, dist)
    camera.lookAt(centre)
    camera.updateMatrixWorld(true)

    const apply = (j: Joints) => {
      setSkin(j)
      if (j.bar) {
        barGroup.visible = true
        barGroup.position.copy(v3(j.bar.center))
        barGroup.rotation.set(0, 0, j.bar.tilt)
      } else {
        barGroup.visible = false
      }
      bench.visible = j.bench
      shadow.visible = !j.bench
      host.dataset.phase = j.phase
    }

    // A frozen time makes a frame repeatable for screenshots and for the video.
    const frozenParam = params.get('mt')
    const frozenAt = frozenParam === null ? null : Number(frozenParam)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    const forced = () => {
      const w = window as unknown as { __moverT?: number }
      return typeof w.__moverT === 'number' ? w.__moverT : null
    }

    let raf = 0
    const start = performance.now()
    const draw = (now: number) => {
      const f = forced()
      const t = f ?? (frozenAt ?? (reduce ? cycle * 0.35 : (now - start) / 1000))
      apply(pose(t))
      renderer.render(scene, camera)
      if (!reduce && f === null && frozenAt === null) raf = requestAnimationFrame(draw)
    }
    apply(pose(frozenAt ?? cycle * 0.35))
    renderer.render(scene, camera)
    if (!reduce && frozenAt === null) raf = requestAnimationFrame(draw)

    // Still frames on demand, for review and for capture: set the moment, draw
    // once. By time in seconds, or by progress through the rep (0 to 1).
    const w = window as unknown as {
      __moverDraw?: (t: number) => void
      __moverDrawP?: (p: number) => void
      __moverReady?: boolean
    }
    w.__moverDraw = (t: number) => {
      cancelAnimationFrame(raf)
      apply(pose(t))
      renderer.render(scene, camera)
    }
    w.__moverDrawP = (p: number) => {
      cancelAnimationFrame(raf)
      apply(MOVER_AT[id](p))
      renderer.render(scene, camera)
    }
    w.__moverReady = true

    const onResize = () => {
      const width = host.clientWidth
      const height = host.clientHeight
      if (!width || !height) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
    }
    const ro = new ResizeObserver(onResize)
    ro.observe(host)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      delete (window as unknown as { __moverDraw?: unknown }).__moverDraw
      delete (window as unknown as { __moverDrawP?: unknown }).__moverDrawP
      delete (window as unknown as { __moverReady?: unknown }).__moverReady
      renderer.dispose()
      envRT.dispose()
      pmrem.dispose()
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
      })
      bodyMat.dispose()
      humanMat.dispose()
      eyeMat.dispose()
      browMat.dispose()
      barMat.dispose()
      plateMat.dispose()
      benchMat.dispose()
      shadowTex.dispose()
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement)
    }
  }, [id])

  return <div className="mover3d" ref={hostRef} />
}
