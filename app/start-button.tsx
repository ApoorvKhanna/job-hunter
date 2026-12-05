'use client'

import { useEffect, useRef } from 'react'
import { track } from '@/lib/track'

/**
 * The start button, the same one ThreeCut and Vaaya use (Vaaya's StartButton,
 * design-system/primitives/StartButton.tsx): a pill with a chip on the left
 * carrying a gliding strip of pixel chevrons. On hover the chip floods the
 * whole button and the chevrons ride to the right edge. Styles are `.sbtn` in
 * app/globals.css, coloured from the theme tokens so it reads in both themes.
 */

// One chevron as [firstCol, lastCol] per row: 5 columns wide, 10 tall,
// stamped every PITCH columns; the strip slides one PITCH per period, so the
// loop never pulses.
const CHEVRON: Array<[number, number]> = [
  [0, 0],
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [3, 4],
  [2, 3],
  [1, 2],
  [0, 1],
  [0, 0],
]
const PITCH = 6
const REPS = 4
const PERIOD_MS = 1200
const CELLS: Array<{ x: number; y: number }> = []
for (let c = 0; c < REPS; c++)
  for (let y = 0; y < CHEVRON.length; y++) {
    const [a, b] = CHEVRON[y]
    for (let x = a; x <= b; x++) CELLS.push({ x: x + c * PITCH, y })
  }

/** `size`: hero (78px tall), section (0.8 of that), bar (fits the top bar at 34px). */
export function StartButton({ href, children, size = 'hero', from }: { href: string; children: React.ReactNode; size?: 'hero' | 'section' | 'bar'; from: string }) {
  const g = useRef<SVGGElement>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    let start: number | undefined
    const tick = (t: number) => {
      if (start === undefined) start = t
      const off = -PITCH * (1 - ((t - start) % PERIOD_MS) / PERIOD_MS)
      g.current?.setAttribute('transform', `translate(${off} 0)`)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <a className={`sbtn sbtn-${size}`} href={href} onClick={() => track('signin_started', { from })}>
      <span className="sbtn-rest" aria-hidden="true">
        <span className="sbtn-t">{children}</span>
      </span>
      <span className="sbtn-flood">
        <span className="sbtn-fl">
          <span className="sbtn-t">{children}</span>
        </span>
        <span className="sbtn-slot">
          <svg className="sbtn-px" viewBox="0 0 12 10" shapeRendering="crispEdges" aria-hidden="true">
            <g ref={g}>
              {CELLS.map((c) => (
                <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width={1.02} height={1.02} fill="currentColor" />
              ))}
            </g>
          </svg>
        </span>
      </span>
    </a>
  )
}
