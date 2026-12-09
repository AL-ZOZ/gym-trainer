import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { MESH_TO_MUSCLES } from '../data/anatomy3d'
import type { MuscleId } from '../data/types'

const BASE = '#8f3b32'
const DIM = '#412523'
const PRIMARY = '#b6f24a'
const SECONDARY = '#6f8f3a'
const SELECTED = '#ffffff'
const GROUP_TINT = '#d7eaae'

export default function Body3D({
  primary = [],
  secondary = [],
  selected = null,
  group = null,
  onPick,
  onReady,
}: {
  primary?: MuscleId[]
  secondary?: MuscleId[]
  selected?: MuscleId | null
  group?: string | null
  onPick?: (meshKey: string) => void
  onReady?: () => void
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const meshes = useRef<Map<string, THREE.Mesh>>(new Map())
  const paintRef = useRef<() => void>(() => {})
  const state = useRef({ primary, secondary, selected, group, onPick, onReady })
  state.current = { primary, secondary, selected, group, onPick, onReady }

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
    renderer.setSize(host.clientWidth, host.clientHeight)
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.touchAction = 'none'
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(34, host.clientWidth / host.clientHeight, 0.1, 30)
    let distance = 3.1
    const focus = new THREE.Vector3(0, 0.95, 0)
    const pivot = new THREE.Group()
    scene.add(pivot)

    const placeCamera = () => {
      camera.position.set(focus.x, focus.y, distance)
      camera.lookAt(focus)
    }
    placeCamera()

    scene.add(new THREE.HemisphereLight(0xffffff, 0x1b2430, 2.0))
    const key = new THREE.DirectionalLight(0xffffff, 2.3)
    key.position.set(1.6, 3.2, 2.4)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0x88aaff, 1.1)
    rim.position.set(-2, 1.6, -2.2)
    scene.add(rim)

    const render = () => renderer.render(scene, camera)

    const paint = () => {
      const { primary: p, secondary: s, selected: sel, group: grp } = state.current
      const highlighted = p.length > 0 || s.length > 0
      for (const [name, mesh] of meshes.current) {
        const muscles = MESH_TO_MUSCLES[name] ?? []
        const mat = mesh.material as THREE.MeshStandardMaterial
        let ghost = false
        const isSelected = sel ? muscles.includes(sel) : false
        const isPrimary = muscles.some((m) => p.includes(m))
        const isSecondary = !isPrimary && muscles.some((m) => s.includes(m))
        if (isSelected) {
          mat.color.set(SELECTED)
          mat.emissive.set(PRIMARY)
          mat.emissiveIntensity = 0.45
        } else if (isPrimary) {
          mat.color.set(PRIMARY)
          mat.emissive.set('#000000')
          mat.emissiveIntensity = 0
        } else if (isSecondary) {
          mat.color.set(SECONDARY)
          mat.emissive.set('#000000')
          mat.emissiveIntensity = 0
        } else if (grp && mesh.name === grp) {
          // the group just tapped, before a muscle inside it is chosen
          mat.color.set(GROUP_TINT)
          mat.emissive.set(PRIMARY)
          mat.emissiveIntensity = 0.14
        } else if (highlighted) {
          mat.color.set(DIM)
          mat.emissive.set('#000000')
          mat.emissiveIntensity = 0
          ghost = true
        } else {
          mat.color.set(BASE)
          mat.emissive.set('#000000')
          mat.emissiveIntensity = 0
        }
        // Muscles that are not lit fade back, so deep ones (lats, rectus abdominis, rhomboids) show through.
        if (mat.transparent !== ghost) {
          mat.transparent = ghost
          mat.needsUpdate = true
        }
        mat.opacity = ghost ? 0.13 : 1
        mat.depthWrite = !ghost
        mesh.renderOrder = ghost ? 2 : 1
      }
      render()
    }
    paintRef.current = paint

    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    loader.load(
      '/models/anatomy-male.glb',
      (gltf) => {
        const root = gltf.scene
        root.traverse((o) => {
          const mesh = o as THREE.Mesh
          if (!mesh.isMesh) return
          // gltfpack keeps the name on the parent node, not on the mesh node
          if (mesh.parent && /^mesh_\d+$/.test(mesh.name)) mesh.name = mesh.parent.name
          let node: THREE.Object3D | null = mesh
          let system = ''
          while (node && !system) {
            if (node.name === 'muscles' || node.name === 'skeleton') system = node.name
            node = node.parent
          }
          if (system === 'skeleton') {
            mesh.material = new THREE.MeshStandardMaterial({
              color: new THREE.Color('#3a4048'),
              roughness: 0.9,
              metalness: 0,
            })
            return
          }
          if (system !== 'muscles') {
            mesh.visible = false
            return
          }
          mesh.material = new THREE.MeshStandardMaterial({
            color: new THREE.Color(BASE),
            roughness: 0.62,
            metalness: 0.06,
            side: THREE.DoubleSide,
          })
          meshes.current.set(mesh.name, mesh)
        })
        pivot.add(root)
        const box = new THREE.Box3().setFromObject(root)
        const size = box.getSize(new THREE.Vector3())
        const center = box.getCenter(new THREE.Vector3())
        focus.set(center.x, center.y, center.z)
        root.position.sub(center)
        pivot.position.copy(center)
        const fit = (size.y / 2 / Math.tan((camera.fov * Math.PI) / 360)) * 1.1
        distance = Math.max(1.6, fit)
        placeCamera()
        paint()
        state.current.onReady?.()
      },
      undefined,
      (err) => {
        host.dataset.error = String(err)
      },
    )

    let yaw = new URLSearchParams(window.location.search).get('yaw') === 'back' ? Math.PI : 0
    pivot.rotation.y = yaw
    let pitch = 0
    let dragging = false
    let moved = 0
    let last = { x: 0, y: 0 }
    const pointers = new Map<number, { x: number; y: number }>()
    let pinchStart = 0
    let pinchDistance = distance

    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size === 1) {
        dragging = true
        moved = 0
        last = { x: e.clientX, y: e.clientY }
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        pinchStart = Math.hypot(a.x - b.x, a.y - b.y)
        pinchDistance = distance
      }
    }

    const onMove = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size === 2 && pinchStart > 0) {
        const [a, b] = [...pointers.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        distance = Math.min(6, Math.max(1.2, (pinchDistance * pinchStart) / Math.max(1, d)))
        placeCamera()
        render()
        return
      }
      if (!dragging) return
      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      moved += Math.abs(dx) + Math.abs(dy)
      last = { x: e.clientX, y: e.clientY }
      yaw += dx * 0.008
      pitch = Math.max(-0.6, Math.min(0.6, pitch + dy * 0.005))
      pivot.rotation.y = yaw
      pivot.rotation.x = pitch
      render()
    }

    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId)
      if (pointers.size < 2) pinchStart = 0
      const wasDrag = moved > 8
      dragging = false
      if (wasDrag || pointers.size > 0) return
      const rect = renderer.domElement.getBoundingClientRect()
      const visible = [...meshes.current.values()].filter((m) => m.visible)
      const raycaster = new THREE.Raycaster()
      // A finger is not a mouse: if the exact point misses (a gap between the
      // arm and the torso, say) try a few points a few pixels out before
      // deciding the tap hit nothing.
      const probes: Array<[number, number]> = [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]]
      for (const [dx, dy] of probes) {
        const ndc = new THREE.Vector2(
          ((e.clientX + dx - rect.left) / rect.width) * 2 - 1,
          -((e.clientY + dy - rect.top) / rect.height) * 2 + 1,
        )
        raycaster.setFromCamera(ndc, camera)
        const all = raycaster.intersectObjects(visible, false)
        const hit = all[0]
        if (hit) {
          state.current.onPick?.((hit.object as THREE.Mesh).name)
          return
        }
      }
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      distance = Math.min(6, Math.max(1.2, distance + (e.deltaY > 0 ? 0.25 : -0.25)))
      placeCamera()
      render()
    }

    const canvas = renderer.domElement
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)
    canvas.addEventListener('wheel', onWheel, { passive: false })

    const resize = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      render()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)

    render()

    return () => {
      ro.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('wheel', onWheel)
      meshes.current.clear()
      renderer.dispose()
      if (canvas.parentElement === host) host.removeChild(canvas)
    }
  }, [])

  useEffect(() => {
    paintRef.current()
  }, [primary, secondary, selected, group])

  return <div ref={hostRef} className="body3d" />
}
