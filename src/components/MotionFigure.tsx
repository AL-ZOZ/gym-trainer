import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { patternFor } from '../data/motion'
import { ease, figureAt, interpolate, loadLine } from '../engine/motion'
import type { Figure, Point } from '../engine/motion'

// The animated figure: two poses from data/motion.ts, interpolated in the
// browser. Nothing is downloaded and nothing loops when the card is paused or
// the system asks for reduced motion.
export default function MotionFigure({ exerciseId, compact = false }: { exerciseId: string; compact?: boolean }) {
  const { t, i18n } = useTranslation()
  const ar = i18n.language === 'ar'
  const pattern = patternFor(exerciseId)
  const load = pattern.load ?? 'bar'
  const anchor = pattern.anchor ?? 'hands'
  const [playing, setPlaying] = useState(true)
  const [phase, setPhase] = useState(0)
  const frame = useRef<number | null>(null)

  useEffect(() => {
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!playing || reduced) return
    const start = performance.now()
    const tick = (now: number) => {
      const elapsed = (now - start) / 1000
      const cycle = (elapsed % pattern.tempoSec) / pattern.tempoSec
      setPhase(cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2)
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
    }
  }, [playing, pattern.tempoSec])

  const t01 = ease(phase)
  const figure = figureAt(interpolate(pattern.from, pattern.to, t01), pattern.feetPlanted)

  // One viewBox for both ends of the movement, so the picture does not jump
  // around while the figure moves inside it.
  const bounds = useMemo(() => {
    const frames = [figureAt(pattern.from, pattern.feetPlanted), figureAt(pattern.to, pattern.feetPlanted)]
    const xs: number[] = []
    const ys: number[] = []
    for (const f of frames) {
      for (const p of [
        f.head,
        f.shoulder,
        f.elbow,
        f.wrist,
        f.hip,
        f.knee,
        f.ankle,
        f.toe,
        f.farAnkle,
        f.farToe,
        f.farWrist,
      ]) {
        xs.push(p.x)
        ys.push(p.y - (p === f.head ? f.headR : 0))
        ys.push(p.y + (p === f.head ? f.headR : 0))
      }
      for (const p of loadLine(f, load, anchor)) {
        xs.push(p.x)
        ys.push(p.y)
      }
    }
    return {
      minX: Math.min(...xs) - 6,
      maxX: Math.max(...xs) + 6,
      minY: Math.min(...ys) - 6,
      maxY: Math.max(...ys, 94) + 2,
    }
  }, [pattern, load, anchor])
  const viewBox = `${bounds.minX.toFixed(1)} ${bounds.minY.toFixed(1)} ${(bounds.maxX - bounds.minX).toFixed(1)} ${(bounds.maxY - bounds.minY).toFixed(1)}`

  const { torso, trail, load: bar } = useMemo(() => {
    const f: Figure = figure
    const dx = f.shoulder.x - f.hip.x
    const dy = f.shoulder.y - f.hip.y
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const hipW = 3.6
    const shW = 5.4
    const torsoPts = [
      { x: f.hip.x + nx * hipW, y: f.hip.y + ny * hipW },
      { x: f.shoulder.x + nx * shW, y: f.shoulder.y + ny * shW },
      { x: f.shoulder.x - nx * shW, y: f.shoulder.y - ny * shW },
      { x: f.hip.x - nx * hipW, y: f.hip.y - ny * hipW },
    ]
    const pts: Point[] = []
    for (let i = 0; i <= 8; i += 1) {
      const g = figureAt(interpolate(pattern.from, pattern.to, ease(i / 8)), pattern.feetPlanted)
      pts.push(g.wrist)
    }
    const spread =
      anchor !== 'shoulders' &&
      Math.abs(pts[0].x - pts[pts.length - 1].x) + Math.abs(pts[0].y - pts[pts.length - 1].y) > 10
    return {
      torso: torsoPts,
      trail: spread ? pts : [],
      load: loadLine(f, load, anchor),
    }
  }, [figure, pattern, anchor, load])

  const label = ar ? pattern.nameAr : pattern.nameEn
  const benchX1 = Math.min(figure.hip.x, figure.head.x) - 8
  const benchX2 = Math.max(figure.hip.x, figure.head.x) + 12
  const floorX1 = bounds.minX + 1
  const floorX2 = bounds.maxX - 1

  return (
    <div className={`motion${compact ? ' motion-compact' : ''}`}>
      <svg viewBox={viewBox} role="img" aria-label={`${t('motion.label')}: ${label}`}>
        {figure.bench !== null ? (
          <g className="motion-bench">
            <rect x={benchX1} y={figure.bench} width={benchX2 - benchX1} height="3.4" rx="1.4" />
            <line x1={benchX1 + 5} y1={figure.bench + 3} x2={benchX1 + 5} y2={figure.ground} />
            <line x1={benchX2 - 5} y1={figure.bench + 3} x2={benchX2 - 5} y2={figure.ground} />
          </g>
        ) : (
          <line className="motion-ground" x1={floorX1} y1={figure.ground} x2={floorX2} y2={figure.ground} />
        )}

        {trail.length > 0 && (
          <polyline
            className="motion-trail"
            points={trail.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
          />
        )}

        <g className="motion-far">
          <polyline points={ptsOf(figure.farShoulder, figure.farElbow, figure.farWrist)} />
          <polyline points={ptsOf(figure.hip, figure.farKnee, figure.farAnkle, figure.farToe)} />
        </g>

        <polygon className="motion-torso" points={torso.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')} />
        <polyline className="motion-limb" points={ptsOf(figure.hip, figure.knee, figure.ankle, figure.toe)} />
        <polyline className="motion-limb" points={ptsOf(figure.shoulder, figure.elbow, figure.wrist)} />
        <circle className="motion-head" cx={figure.head.x} cy={figure.head.y} r={figure.headR} />

        {bar.length === 2 && (
          <g className="motion-load">
            <line x1={bar[0].x} y1={bar[0].y} x2={bar[1].x} y2={bar[1].y} />
            {load === 'dumbbell' && (
              <>
                <circle cx={bar[0].x} cy={bar[0].y} r="2.6" />
                <circle cx={bar[1].x} cy={bar[1].y} r="2.6" />
              </>
            )}
          </g>
        )}
      </svg>

      <div className="motion-foot">
        <span className="motion-name">{label}</span>
        <button type="button" className="chip tiny" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>
          {playing ? t('motion.pause') : t('motion.play')}
        </button>
      </div>
    </div>
  )
}

function ptsOf(...pts: Point[]): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
}
