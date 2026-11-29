import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { whenIdle } from './whenIdle.ts'

/** The WebGL terrain is the heaviest part of the page, so its code loads in a separate chunk. */
const Topography = lazy(() => import('./Component/Topography.tsx'))

interface BackgroundProps {
  children?: ReactNode
}

/**
 * The gradient and landing content paint first. Static contours load during idle time.
 */
export default function Background({ children }: BackgroundProps) {
  const [showTerrain, setShowTerrain] = useState(false)

  useEffect(() => whenIdle(() => setShowTerrain(true), 1200), [])

  return (
    <section className="relative isolate min-h-svh overflow-hidden bg-[linear-gradient(180deg,var(--color-paper)_0%,var(--color-ink-50)_30%,var(--color-ink-100)_50%,var(--color-ink-200)_68%,var(--color-ink-400)_86%,var(--color-ink-600)_100%)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[78%] opacity-45"
      >
        {showTerrain && (
          <Suspense fallback={null}>
            <Topography
              color="#000000"
              rippleColor="#009689"
              lightMode
              lineCount={20}
              lineWidth={1}
              elevation={0.9}
              tilt={28}
              speed={0}
              direction="forward"
              morph={0}
              glow={0}
              fog={0.5}
              depthOfField={0}
              brightness={1.1}
              mouseInteraction={false}
              parallax={0}
              clickEffect="none"
              autoPulse={0}
              intro={false}
              markers="none"
              dpr={Math.min(window.devicePixelRatio || 1, 1.5)}
              maxFps={60}
              meshScale={1}
            />
          </Suspense>
        )}
      </div>
      <main tabIndex={-1} className="relative min-h-svh outline-none">{children}</main>
    </section>
  )
}
