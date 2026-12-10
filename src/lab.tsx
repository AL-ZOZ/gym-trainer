import { createRoot } from 'react-dom/client'
import './styles/app.css'
import Body3D from './components/Body3D'
import Mover3D from './components/Mover3D'
import MotionFigure from './components/MotionFigure'
import { moverFor } from './engine/mover'
import { EXERCISE_BY_ID } from './data/exercises'
import type { MoverId } from './engine/mover'
import type { MuscleId } from './data/types'
import { meshPick } from './engine/pick'
import { useState } from 'react'

// A review page for the figure: the movement card and the muscle map, laid out
// as the exercise screen shows them, with no navigation to click through.
//   /lab.html?id=barbell-bench-press          both cards
//   /lab.html?id=back-squat&only=figure       the figure alone, full height
const q = new URLSearchParams(window.location.search)
const id = (q.get('id') ?? 'barbell-bench-press') as MoverId
const only = q.get('only')
const exercise = EXERCISE_BY_ID[id]

const style = document.createElement('style')
style.textContent = `
  html, body { background: #0B0D10; margin: 0; height: 100%; }
  #lab { position: fixed; inset: 0; }
  .lab { position: absolute; inset: 0; display: flex; flex-direction: column; gap: 8px; padding: 10px; box-sizing: border-box; }
  .lab-card { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 6px; padding: 10px 12px;
    border-radius: 18px; background: linear-gradient(180deg, #161b24, #0f131a); border: 1px solid #1e2530; }
  .lab-card h3 { margin: 0; font-size: 13px; font-weight: 600; color: #93a0b0; letter-spacing: 0.01em; }
  .lab-slot { flex: 1 1 0; min-height: 0; }
  .lab-slot .mover3d { height: 100%; border-radius: 12px; background: none; }
  .lab-slot .exercise-body3d { height: 100%; }
  .lab-solo .lab-card { flex: 1 1 auto; }
`
document.head.appendChild(style)

function Muscle({ m }: { m: MuscleId }) {
  return (
    <div className="lab" id="muscle-lab">
      <div className="lab-card"><h3>{m}</h3><div className="lab-slot"><Body3D primary={[m]} /></div></div>
    </div>
  )
}

function Tap() {
  const [hit, setHit] = useState('none')
  return (
    <div className="lab" id="tap-lab">
      <div className="lab-card"><h3 id="hit">{hit}</h3><div className="lab-slot"><Body3D onPick={(k) => setHit(`${k}=${meshPick(k)?.muscle ?? 'null'}`)} /></div></div>
    </div>
  )
}

function Lab() {
  if (q.get('muscle')) return <Muscle m={q.get('muscle') as MuscleId} />
  if (q.get('tap')) return <Tap />
  return (
    <div className={only === 'figure' ? 'lab lab-solo' : 'lab'}>
      <div className="lab-card">
        <h3>الحركة</h3>
        <div className="lab-slot">
          {moverFor(id) ? <Mover3D id={moverFor(id)!} /> : <MotionFigure exerciseId={id} />}
        </div>
      </div>
      {only === 'figure' ? null : (
        <div className="lab-card">
          <h3>{exercise ? exercise.nameAr : 'خريطة العضلات'}</h3>
          <div className="lab-slot">
            <Body3D primary={exercise?.primary ?? []} secondary={exercise?.secondary ?? []} />
          </div>
        </div>
      )}
    </div>
  )
}

createRoot(document.getElementById('lab')!).render(<Lab />)
